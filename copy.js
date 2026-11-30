// The "Copy prompt" button next to the install prompt. Without JavaScript the button stays hidden
// and the prompt is still there to select (user-select: all).
document.querySelectorAll('[data-copy]').forEach((button) => {
  const source = document.getElementById(button.dataset.copy)
  if (!source || !navigator.clipboard) return
  const label = button.textContent
  button.hidden = false
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(source.textContent.trim())
      button.textContent = 'Copied'
    } catch {
      button.textContent = 'Select the text to copy'
    }
    setTimeout(() => { button.textContent = label }, 2000)
  })
})
