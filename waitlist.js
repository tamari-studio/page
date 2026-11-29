// The waitlist form in the closing section (#waitlist), and the "Join the waitlist" buttons that
// lead to it (marked data-waitlist).
//
// The form works without this script: a plain post to the Worker in waitlist-worker/, which sends
// the visitor back to #joined or #not-joined. With the script, the form posts in place and shows the
// same lines, and it adds two fields: `plan`, the data-subject of the button that led to the form,
// and `ref`, the ?ref= of the page address (?ref=t1, ?ref=li ...), so sign-ups can be counted by
// where they came from. Nothing is sent until someone submits the form.
//
// Until waitlist-worker/deploy.sh has written the Worker address into the form's action, the form
// falls back to an email to BRAND.contactUrl.

{
  const form = document.querySelector('[data-waitlist-form]')
  const { email, plan, ref } = form.elements
  const button = form.querySelector('button[type="submit"]')
  const joined = document.getElementById('joined')
  const failed = document.getElementById('not-joined')
  const failedText = failed.textContent
  const live = !form.getAttribute('action').includes('WAITLIST_URL')

  ref.value = (new URLSearchParams(location.search).get('ref') || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40)

  for (const link of document.querySelectorAll('[data-waitlist]')) {
    link.addEventListener('click', () => {
      plan.value = link.dataset.subject || 'Waitlist'
      // After the jump to #waitlist, which would take the focus away again. The link scrolls.
      setTimeout(() => email.focus({ preventScroll: true }))
    })
  }

  const show = (line) => {
    for (const each of [joined, failed]) each.classList.toggle('is-shown', each === line)
  }
  const reasons = {
    email: 'That doesn’t look like an email address. Check it and try again.',
    rate: 'Too many tries at once. Wait a minute and try again.',
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (!live) {
      const body = `Please add ${email.value} to the waitlist.`
      location.href = `${BRAND.contactUrl}?subject=${encodeURIComponent(plan.value)}&body=${encodeURIComponent(body)}`
      return
    }
    button.disabled = true
    let error = ''
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      })
      const result = await response.json().catch(() => ({}))
      if (!result.ok) error = result.error || 'unknown'
    } catch {
      error = 'network'
    }
    button.disabled = false
    if (error) {
      failed.textContent = reasons[error] || failedText
      show(failed)
    } else {
      email.value = ''
      show(joined)
    }
  })
}
