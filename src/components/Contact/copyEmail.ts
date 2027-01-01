// Reveals the copy button where the browser allows writing to the clipboard.

const MESSAGE_MS = 2000

export function initializeCopyEmail(container: HTMLElement) {
  const button = container.querySelector<HTMLButtonElement>('[data-copy-email]')
  const status = container.querySelector<HTMLElement>('[data-copy-status]')
  if (!button || !status || !navigator.clipboard) return

  const { copyEmail = '', copiedLabel = '', failedLabel = '' } = button.dataset
  const label = button.textContent
  let timer: ReturnType<typeof setTimeout> | undefined

  const show = (message: string) => {
    button.textContent = message
    // Screen readers do not reliably announce a change in the button's own text.
    status.textContent = message
    clearTimeout(timer)
    timer = setTimeout(() => {
      button.textContent = label
      status.textContent = ''
    }, MESSAGE_MS)
  }

  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(copyEmail)
      show(copiedLabel)
    } catch {
      show(failedLabel)
    }
  })
  button.hidden = false
}
