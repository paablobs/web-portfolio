// Offers play mode on desktop and loads the game only once a cat is chosen.

import type { CatName } from './game'

export const DESKTOP_QUERY = '(hover: hover) and (pointer: fine) and (min-width: 1024px)'
const CAT_KEY = 'pixel-portfolio:cat'

export function initializePlay(container: HTMLElement, load = () => import('./game')) {
  const start = container.querySelector<HTMLButtonElement>('[data-play-start]')
  const picker = container.querySelector<HTMLDialogElement>('[data-play-picker]')
  if (!start || !picker) return

  const desktop = window.matchMedia(DESKTOP_QUERY)
  let game: { stop: () => void } | null = null
  let loading = false

  const sync = () => {
    if (!desktop.matches) {
      if (picker.open) picker.close()
      game?.stop()
      game = null
    }
    start.hidden = !desktop.matches || game !== null || loading
  }

  const remembered = () => {
    try {
      return sessionStorage.getItem(CAT_KEY)
    } catch {
      return null
    }
  }

  const begin = async (name: CatName) => {
    if (loading || game) return
    loading = true
    // Hidden while loading, so a second picker cannot open over the game.
    sync()
    try {
      sessionStorage.setItem(CAT_KEY, name)
    } catch {
      // The choice is only a convenience for the next visit to the picker.
    }
    try {
      const { startGame } = await load()
      // The window may have shrunk while the game was downloading.
      if (!desktop.matches) return
      game = startGame(container, name, () => {
        game = null
        sync()
        // The header is sticky: focusing it must not move the page.
        start.focus({ preventScroll: true })
      })
    } catch (error) {
      // Offline, or an old tab after a new deployment: offer Play again.
      console.error(error)
    } finally {
      loading = false
      sync()
    }
  }

  start.addEventListener('click', () => {
    picker.showModal()
    const last = remembered()
    if (last) picker.querySelector<HTMLElement>(`[data-play-choose="${last}"]`)?.focus()
  })
  picker.querySelectorAll<HTMLElement>('[data-play-choose]').forEach(button => {
    button.addEventListener('click', () => {
      picker.close()
      void begin(button.dataset.playChoose as CatName)
    })
  })
  picker.querySelector('[data-play-cancel]')?.addEventListener('click', () => picker.close())
  desktop.addEventListener('change', sync)
  sync()
}
