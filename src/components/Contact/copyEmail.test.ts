// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { initializeCopyEmail } from './copyEmail'

const setClipboard = (clipboard?: { writeText: (text: string) => Promise<void> }) =>
  Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true })
const button = () => document.querySelector<HTMLButtonElement>('button')!
const status = () => document.querySelector<HTMLElement>('[data-copy-status]')!
const click = async () => {
  button().click()
  await vi.advanceTimersByTimeAsync(0)
}

describe('copy email', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    document.body.innerHTML = `
      <main>
        <button data-copy-email="me@example.com" data-copied-label="Copied" data-failed-label="Failed" hidden>Copy</button>
        <span data-copy-status></span>
      </main>`
  })
  afterEach(() => {
    vi.useRealTimers()
    setClipboard(undefined)
  })

  it('stays hidden without clipboard access', () => {
    setClipboard(undefined)
    initializeCopyEmail(document.querySelector('main')!)
    expect(button().hidden).toBe(true)
  })

  it('copies the address, announces it and restores the label', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    setClipboard({ writeText })
    initializeCopyEmail(document.querySelector('main')!)
    expect(button().hidden).toBe(false)
    await click()
    expect(writeText).toHaveBeenCalledWith('me@example.com')
    expect(button().textContent).toBe('Copied')
    expect(status().textContent).toBe('Copied')
    vi.advanceTimersByTime(2000)
    expect(button().textContent).toBe('Copy')
    expect(status().textContent).toBe('')
  })

  it('keeps the message for its full time after a second click', async () => {
    setClipboard({ writeText: vi.fn().mockResolvedValue(undefined) })
    initializeCopyEmail(document.querySelector('main')!)
    await click()
    vi.advanceTimersByTime(1500)
    await click()
    vi.advanceTimersByTime(1500)
    expect(button().textContent).toBe('Copied')
  })

  it('says so when copying is refused', async () => {
    setClipboard({ writeText: vi.fn().mockRejectedValue(new Error('denied')) })
    initializeCopyEmail(document.querySelector('main')!)
    await click()
    expect(button().textContent).toBe('Failed')
    expect(status().textContent).toBe('Failed')
  })
})
