import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { startGame } from './game'
import { DESKTOP_QUERY, initializePlay } from './play'

let container: HTMLElement
let desktop: { matches: boolean; change: () => void }
let frames: FrameRequestCallback[]
let time: number

const $ = <E extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<E>(selector)!

const advance = (count: number) => {
  for (let index = 0; index < count; index++) {
    time += 1000 / 60
    for (const frame of frames.splice(0)) frame(time)
  }
}

const KEY_NAMES: Record<string, string> = { Space: ' ', KeyD: 'd', KeyE: 'e' }

const key = (code: string, target: EventTarget = document.body, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', { code, key: KEY_NAMES[code] ?? code, bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  return event
}

beforeEach(() => {
  document.body.innerHTML = `
    <main data-portfolio>
      <header data-header data-hidden-class="header--hidden"><a data-nav href="#work">Projects</a></header>
      <section id="work">
        <div data-platform data-section-title></div>
        <article data-platform data-find="project-nout"><a href="/projects/nout/">Nout</a></article>
      </section>
      <div data-lane="tuxedo"></div>
      <div data-play-root data-found-label="Found">
        <button data-play-start hidden>Play</button>
        <dialog data-play-picker>
          <button data-play-choose="fluffy">Fluffy</button>
          <button data-play-choose="tuxedo">Tuxedo</button>
          <button data-play-cancel>Cancel</button>
        </dialog>
        <div data-play-error hidden><button data-play-dismiss>Close</button></div>
        <div data-play-post hidden></div>
        <div data-play-actor hidden><span data-play-prompt hidden></span></div>
        <div data-play-hud hidden><button data-play-exit>Exit</button></div>
      </div>
    </main>`
  container = $('main')
  container.scrollTo = vi.fn()
  let listener = () => {}
  desktop = { matches: true, change: () => listener() }
  vi.stubGlobal('matchMedia', (query: string) => query === DESKTOP_QUERY
    ? Object.assign(desktop, { addEventListener: (_: string, callback: () => void) => { listener = callback } })
    : { matches: false })
  frames = []
  time = 0
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback))
  vi.stubGlobal('cancelAnimationFrame', () => { frames = [] })
  // jsdom has no modal dialog support.
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
})

afterEach(() => {
  // Ends any game still listening on the window.
  key('Escape')
  vi.unstubAllGlobals()
  sessionStorage.clear()
  document.body.innerHTML = ''
})

const choose = async (name: string) => {
  $('[data-play-start]').click()
  $(`[data-play-choose="${name}"]`).click()
  await vi.waitFor(() => expect($('[data-play-actor]').hidden).toBe(false))
}

describe('offering play mode', () => {
  it('shows the Play button only on desktop and follows window changes', () => {
    desktop.matches = false
    initializePlay(container)
    expect($('[data-play-start]').hidden).toBe(true)
    desktop.matches = true
    desktop.change()
    expect($('[data-play-start]').hidden).toBe(false)
  })

  it('does not load the game until a cat is chosen', async () => {
    const load = vi.fn(() => import('./game'))
    initializePlay(container, load)
    $('[data-play-start]').click()
    expect($<HTMLDialogElement>('[data-play-picker]').open).toBe(true)
    $('[data-play-cancel]').click()
    expect(load).not.toHaveBeenCalled()
    await choose('tuxedo')
    expect(load).toHaveBeenCalledOnce()
    expect($('[data-play-actor]').dataset.cat).toBe('tuxedo')
    expect($('[data-lane="tuxedo"]').style.visibility).toBe('hidden')
    expect($('[data-play-start]').hidden).toBe(true)
    expect(sessionStorage.getItem('pixel-portfolio:cat')).toBe('tuxedo')
  })

  it('offers Play again when the game fails to download', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    initializePlay(container, () => Promise.reject(new Error('offline')))
    $('[data-play-start]').click()
    $('[data-play-choose="fluffy"]').click()
    expect($('[data-play-start]').hidden).toBe(true)
    await vi.waitFor(() => expect($('[data-play-start]').hidden).toBe(false))
    expect($('[data-play-actor]').hidden).toBe(true)
    expect(error).toHaveBeenCalledOnce()
    expect($('[data-play-error]').hidden).toBe(false)
    expect(document.activeElement).toBe($('[data-play-start]'))
    $('[data-play-dismiss]').click()
    expect($('[data-play-error]').hidden).toBe(true)
    error.mockRestore()
  })

  it('ends play when the window stops being a desktop one', async () => {
    initializePlay(container)
    await choose('fluffy')
    desktop.matches = false
    desktop.change()
    expect($('[data-play-actor]').hidden).toBe(true)
    expect($('[data-play-start]').hidden).toBe(true)
    expect(key('ArrowDown').defaultPrevented).toBe(false)
  })

  it('exits with Escape and returns focus to Play', async () => {
    initializePlay(container)
    await choose('fluffy')
    expect(document.activeElement).toBe(container)
    key('Escape')
    expect($('[data-play-actor]').hidden).toBe(true)
    expect($('[data-lane="tuxedo"]').style.visibility).toBe('')
    expect(container.dataset.playing).toBeUndefined()
    expect(document.activeElement).toBe($('[data-play-start]'))
  })
})

describe('playing', () => {
  it('captures movement keys only while playing', () => {
    expect(key('ArrowDown').defaultPrevented).toBe(false)
    startGame(container, 'fluffy', () => {})
    expect(key('ArrowDown').defaultPrevented).toBe(true)
    expect(key('Space').defaultPrevented).toBe(true)
  })

  it('leaves Space and Enter to a focused button, and browser shortcuts to the browser', () => {
    startGame(container, 'fluffy', () => {})
    const exit = $('[data-play-exit]')
    expect(key('Space', exit).defaultPrevented).toBe(false)
    expect(key('Enter', exit).defaultPrevented).toBe(false)
    expect(key('KeyD', document.body, { ctrlKey: true }).defaultPrevented).toBe(false)
  })

  it('marks what the cat reaches, remembers it and opens its link with E', () => {
    // jsdom has no layout: give the card a box below the header.
    $('article').getBoundingClientRect = () => ({ top: 200, bottom: 300, left: 0, right: 500 }) as DOMRect
    Object.defineProperty($('header'), 'offsetHeight', { value: 100 })
    Object.defineProperty(container, 'clientWidth', { value: 1200 })
    Object.defineProperty(container, 'scrollHeight', { value: 2000 })
    const opened = vi.fn((event: Event) => event.preventDefault())
    $('article a').addEventListener('click', opened)

    const game = startGame(container, 'fluffy', () => {})
    // The cat drops in below the header and lands on the card.
    advance(60)
    expect($('article').dataset.found).toBe('Found')
    expect($('[data-play-prompt]').hidden).toBe(false)
    expect(JSON.parse(sessionStorage.getItem('pixel-portfolio:found')!)).toEqual(['project-nout'])
    key('KeyE')
    expect(opened).toHaveBeenCalledOnce()

    game.stop()
    expect($('article').dataset.found).toBeUndefined()
    startGame(container, 'fluffy', () => {})
    expect($('article').dataset.found).toBe('Found')
  })

  it('reads the letters printed on the keys, with a fallback for other alphabets', () => {
    startGame(container, 'fluffy', () => {})
    // AZERTY: the key labelled A sits where QWERTY has Q.
    expect(key('KeyQ', document.body, { key: 'a' }).defaultPrevented).toBe(true)
    // Dvorak: the key at the QWERTY W position types a comma.
    expect(key('KeyW', document.body, { key: ',' }).defaultPrevented).toBe(false)
    expect(key('KeyW', document.body, { key: 'ц' }).defaultPrevented).toBe(true)
  })

  it('stops following the cat once the visitor scrolls', () => {
    Object.defineProperty(container, 'clientHeight', { value: 100 })
    Object.defineProperty(container, 'scrollHeight', { value: 2000 })
    startGame(container, 'fluffy', () => {})
    advance(30)
    expect(container.scrollTo).toHaveBeenCalled()
    container.scrollTop = 900
    container.dispatchEvent(new Event('scroll'))
    vi.mocked(container.scrollTo).mockClear()
    advance(30)
    expect(container.scrollTo).not.toHaveBeenCalled()
  })

  it('leaves modified clicks on in-page links to the browser', () => {
    startGame(container, 'fluffy', () => {})
    const prevented: boolean[] = []
    // Runs after the game's own handler; also stops jsdom from navigating.
    const record = (event: Event) => {
      prevented.push(event.defaultPrevented)
      event.preventDefault()
    }
    document.addEventListener('click', record)
    for (const init of [{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }, {}]) {
      $('[data-nav]').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }))
    }
    document.removeEventListener('click', record)
    expect(prevented).toEqual([false, false, false, true])
  })

  it('grabs the post on a very quick tap and stays on it when the page is resized', () => {
    const title = $('[data-section-title]')
    let left = 0
    title.getBoundingClientRect = () => ({ top: 900, bottom: 900, left, right: left }) as DOMRect
    $('article').getBoundingClientRect = () => ({ top: 200, bottom: 300, left: 0, right: 500 }) as DOMRect
    Object.defineProperty($('header'), 'offsetHeight', { value: 100 })
    Object.defineProperty(container, 'clientWidth', { value: 1200 })
    Object.defineProperty(container, 'scrollHeight', { value: 2000 })
    const release = (code: string) => window.dispatchEvent(new KeyboardEvent('keyup', { code }))
    const actor = $('[data-play-actor]')

    startGame(container, 'fluffy', () => {})
    advance(60)
    key('ArrowLeft')
    advance(10)
    release('ArrowLeft')
    key('ArrowUp')
    release('ArrowUp')
    advance(1)
    expect(actor.dataset.mode).toBe('climb')

    left = 300
    window.dispatchEvent(new Event('resize'))
    advance(5)
    expect(actor.dataset.mode).toBe('climb')
    // The post is 24px left of the content; the cat is 80px wide.
    expect(actor.style.transform).toContain('translate(236px')
  })
})
