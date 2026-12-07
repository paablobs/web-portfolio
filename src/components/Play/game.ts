// The playable cat. Loaded on demand by play.ts, so phones never download it.
// It moves a sprite over the real page: platforms are elements marked with
// `data-platform`, and the content itself is never changed.

import { CAT_HEIGHT, CAT_WIDTH, platformUnder, postHold, step, type Cat, type Input, type Platform, type World } from './physics'

export type CatName = 'fluffy' | 'tuxedo'

interface Ledge extends Platform {
  element: HTMLElement
}

const FOUND_KEY = 'pixel-portfolio:found'
const SLEEP_AFTER = 5000
type Action = 'left' | 'right' | 'up' | 'down' | 'jump'
const ACTIONS: Record<string, Action> = {
  ArrowLeft: 'left', a: 'left',
  ArrowRight: 'right', d: 'right',
  ArrowUp: 'up', w: 'up',
  ArrowDown: 'down', s: 'down',
  ' ': 'jump',
}
const CONTROLS = 'a, button, input, select, textarea, summary, [contenteditable]'

function readFound(): Set<string> {
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(FOUND_KEY) ?? '[]')
    return new Set(Array.isArray(stored) ? stored.map(String) : [])
  } catch {
    return new Set()
  }
}

function saveFound(found: Set<string>) {
  try {
    sessionStorage.setItem(FOUND_KEY, JSON.stringify([...found]))
  } catch {
    // Private modes can refuse storage; the marks then last only for this page.
  }
}

// The letter printed on the key, as the controls bar names it. Layouts without
// Latin letters fall back to the key's position.
function keyName({ key, code }: KeyboardEvent) {
  if (/^[a-z]$/i.test(key)) return key.toLowerCase()
  if (/^Key[A-Z]$/.test(code) && key.length === 1 && !/^[ -~]$/.test(key)) return code.slice(3).toLowerCase()
  return key
}

export function startGame(container: HTMLElement, name: CatName, onExit: () => void) {
  const find = <E extends HTMLElement = HTMLElement>(selector: string) => container.querySelector<E>(selector)!
  const root = find('[data-play-root]')
  const actor = find('[data-play-actor]')
  const prompt = find('[data-play-prompt]')
  const post = find('[data-play-post]')
  const hud = find('[data-play-hud]')
  const exit = find<HTMLButtonElement>('[data-play-exit]')
  const header = find('[data-header]')
  const lane = container.querySelector<HTMLElement>(`[data-lane="${name}"]`)
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const listeners = new AbortController()
  const found = readFound()
  // Keyed by physical key, so release matches press whatever Shift does.
  const held = new Map<string, Action>()
  const pressed = { jump: false, up: false, down: false }
  // Both are assigned before the first frame is requested.
  let world!: Omit<World, 'platforms'> & { platforms: Ledge[] }
  let cat!: Cat
  let following = true
  let cameraTop = container.scrollTop
  let frame = 0
  let previous: number | undefined
  let idle = 0
  let walked = 0
  let landing = 0

  // Position of an element inside the scrollable content.
  const box = (element: Element) => {
    const outer = container.getBoundingClientRect()
    const rect = element.getBoundingClientRect()
    return {
      top: rect.top - outer.top + container.scrollTop,
      bottom: rect.bottom - outer.top + container.scrollTop,
      left: rect.left - outer.left,
      right: rect.right - outer.left,
    }
  }

  const measure = () => {
    // The post would otherwise count towards the height being measured.
    post.style.height = '0px'
    const platforms: Ledge[] = [...container.querySelectorAll<HTMLElement>('[data-platform]')].map(element => {
      const { top, left, right } = box(element)
      const surface = element.querySelector('[data-surface]')
      return { element, top: surface ? box(surface).top : top, left, right }
    })
    const ground = container.querySelector('[data-play-floor]')
    const floor = ground ? box(ground).bottom - 1 : container.scrollHeight
    // One cat below the header, so the cat never covers it.
    const ceiling = header.offsetHeight + CAT_HEIGHT
    const content = container.querySelector('[data-section-title]')
    const x = Math.max(12, (content ? box(content).left : 0) - 24)
    world = { width: container.clientWidth, floor, ceiling, post: x, platforms }
    post.style.transform = `translate(${x}px, ${header.offsetHeight}px)`
    post.style.height = `${Math.max(0, floor - header.offsetHeight)}px`
  }

  const draw = () => {
    actor.style.transform = `translate(${Math.round(cat.x - CAT_WIDTH / 2)}px, ${Math.round(cat.y - CAT_HEIGHT)}px)`
    actor.dataset.mode = cat.mode
    actor.dataset.facing = cat.facing === 1 ? 'right' : 'left'
    const striding = Math.floor(walked / 140) % 2 === 1
    actor.dataset.pose =
      cat.mode === 'air' ? 'step'
        : cat.mode === 'climb' ? (striding ? 'step' : 'stand')
          : landing > 0 ? 'crouch'
            : walked > 0 ? (striding ? 'step' : 'stand')
              : idle > SLEEP_AFTER ? 'sleep' : 'stand'
  }

  const linkOf = (element: HTMLElement) =>
    element.matches('a') ? element as HTMLAnchorElement
      : element.dataset.find ? element.querySelector<HTMLAnchorElement>('a[href]') : null

  const standingOn = () => cat.mode === 'ground' ? platformUnder(world.platforms, cat.x, cat.y)?.element : undefined

  const mark = (element: HTMLElement) => {
    element.dataset.found = root.dataset.foundLabel
  }

  const visit = () => {
    const element = standingOn()
    const id = element?.dataset.find
    if (element && id && !element.dataset.found) {
      mark(element)
      found.add(id)
      saveFound(found)
    }
    prompt.hidden = !element || !linkOf(element)
  }

  const scrollCamera = (top: number) => {
    container.scrollTo({ top, behavior: 'instant' })
    // Read back what the browser really did, to tell it apart from the visitor.
    cameraTop = container.scrollTop
  }

  const follow = (dt: number) => {
    const view = container.clientHeight
    const current = container.scrollTop
    const onScreen = cat.y - current
    // Keep the cat inside the middle band of the window.
    const wanted = onScreen < view * 0.4 ? cat.y - view * 0.4 : onScreen > view * 0.7 ? cat.y - view * 0.7 : current
    const target = Math.min(Math.max(wanted, 0), Math.max(0, container.scrollHeight - view))
    const distance = target - current
    if (Math.abs(distance) < 1) return
    const eased = distance * Math.min(1, dt * 10)
    // Browsers round scroll positions, so a step under a pixel would stall.
    const move = reducedMotion.matches ? distance : Math.abs(eased) < 1 ? Math.sign(distance) : eased
    scrollCamera(current + move)
  }

  const update = (dt: number) => {
    const actions = new Set(held.values())
    const direction = (Number(actions.has('right')) - Number(actions.has('left'))) as Input['direction']
    const input: Input = {
      direction,
      // A tap shorter than a frame is released before it is seen as held.
      up: actions.has('up') || pressed.up,
      down: actions.has('down'),
      jumpPressed: pressed.jump,
      upPressed: pressed.up,
      downPressed: pressed.down,
    }
    pressed.jump = pressed.up = pressed.down = false
    const before = cat.mode
    cat = step(cat, input, world, dt)

    const ms = dt * 1000
    const climbing = cat.mode === 'climb' && (input.up || input.down)
    walked = climbing || (cat.mode === 'ground' && direction !== 0) ? walked + ms : 0
    idle = cat.mode === 'ground' && direction === 0 ? idle + ms : 0
    landing = before === 'air' && cat.mode === 'ground' ? 120 : Math.max(0, landing - ms)

    draw()
    visit()
    if (following) follow(dt)
  }

  const tick = (time: number) => {
    // A long pause, such as a hidden tab, must not teleport the cat.
    if (previous !== undefined) update(Math.min((time - previous) / 1000, 1 / 30))
    previous = time
    frame = requestAnimationFrame(tick)
  }

  const place = (x: number, y: number, mode: Cat['mode']) => {
    cat = { x, y, vy: 0, facing: 1, mode }
    idle = walked = landing = 0
    draw()
  }

  // Drops the cat in just below the header of the current view.
  const drop = () => {
    const content = container.querySelector('[data-section-title]')
    place((content ? box(content).left : 0) + 100, Math.min(container.scrollTop + world.ceiling, world.floor), 'air')
  }

  // Header and in-page links move the cat along with the view.
  const travel = (id: string) => {
    measure()
    if (id === 'top') {
      scrollCamera(0)
      drop()
      following = true
      return true
    }
    const title = document.getElementById(id)?.querySelector('[data-section-title]')
    const ledge = world.platforms.find(item => item.element === title)
    if (!ledge) return false
    place(ledge.left + 60, ledge.top, 'ground')
    following = true
    scrollCamera(Math.max(0, ledge.top - container.clientHeight * 0.4))
    return true
  }

  const stop = () => {
    listeners.abort()
    cancelAnimationFrame(frame)
    observer?.disconnect()
    delete container.dataset.playing
    container.removeAttribute('tabindex')
    actor.hidden = post.hidden = hud.hidden = prompt.hidden = true
    if (lane) lane.style.visibility = ''
    container.querySelectorAll<HTMLElement>('[data-found]').forEach(element => delete element.dataset.found)
  }

  const quit = () => {
    stop()
    onExit()
  }

  const { signal } = listeners
  const releaseKeys = () => held.clear()

  window.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault()
      quit()
      return
    }
    // Leave browser shortcuts alone; their key-up may never arrive.
    if (event.ctrlKey || event.metaKey || event.altKey) return releaseKeys()
    // Space and Enter belong to a focused link or button.
    const name = keyName(event)
    const onControl = event.target instanceof Element && event.target.closest(CONTROLS)
    if (onControl && (name === ' ' || name === 'Enter')) return
    if (name === 'e' || name === 'Enter') {
      event.preventDefault()
      const element = standingOn()
      if (event.repeat || !element) return
      releaseKeys()
      linkOf(element)?.click()
      return
    }
    const action = ACTIONS[name]
    if (!action) return
    event.preventDefault()
    following = true
    idle = 0
    if (!event.repeat && (action === 'jump' || action === 'up' || action === 'down')) pressed[action] = true
    held.set(event.code, action)
  }, { signal })
  window.addEventListener('keyup', event => held.delete(event.code), { signal })
  window.addEventListener('blur', releaseKeys, { signal })

  // Any scroll the camera did not make (wheel, scrollbar, find in page, Tab)
  // releases it until the cat moves again.
  container.addEventListener('scroll', () => {
    if (Math.abs(container.scrollTop - cameraTop) > 1) following = false
  }, { signal, passive: true })

  container.addEventListener('click', event => {
    // Ctrl, Cmd, Shift or Alt clicks belong to the browser: new tab, new window.
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    const link = (event.target as Element).closest('a')
    // The root address renders the same page as its canonical /en/ one.
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    const here = [location.pathname, canonical && new URL(canonical.href).pathname]
    if (!link || link.target || !link.hash || !here.includes(link.pathname)) return
    const id = link.hash.slice(1)
    if (!travel(id)) return
    event.preventDefault()
    history.replaceState(null, '', link.hash)
    container.focus({ preventScroll: true })
  }, { signal })
  exit.addEventListener('click', quit, { signal })

  const remeasure = () => {
    const element = cat.mode === 'ground' ? standingOn() : undefined
    measure()
    const ledge = world.platforms.find(item => item.element === element)
    if (ledge) cat = { ...cat, x: Math.min(Math.max(cat.x, ledge.left), ledge.right), y: ledge.top }
    // The post moves with the page, and a climbing cat moves with it.
    if (cat.mode === 'climb') cat = { ...cat, x: postHold(world) }
    cat = { ...cat, y: Math.min(cat.y, world.floor) }
    draw()
  }
  window.addEventListener('resize', remeasure, { signal })
  const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => remeasure())

  container.dataset.playing = ''
  header.classList.remove(header.dataset.hiddenClass ?? '')
  actor.dataset.cat = name
  actor.hidden = post.hidden = hud.hidden = false
  if (lane) lane.style.visibility = 'hidden'
  container.querySelectorAll<HTMLElement>('[data-find]').forEach(element => {
    if (found.has(element.dataset.find!)) mark(element)
  })
  // Focus leaves the Play button, so Space does not press it again.
  container.tabIndex = -1
  container.focus({ preventScroll: true })

  measure()
  drop()
  container.querySelectorAll('section').forEach(section => observer?.observe(section))
  document.fonts?.ready.then(() => { if (!signal.aborted) remeasure() })
  frame = requestAnimationFrame(tick)

  return { stop }
}
