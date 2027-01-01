'use strict';
// This form sends contact information only to M.F.T. Operations. It never sends
// form values to analytics, URLs, localStorage, sessionStorage, or third parties.
(() => {
  const form = document.querySelector('[data-program-waitlist]');
  if (!form) return;
  const endpoint = 'https://ops.mft.care/api/couples-family-care/waitlist';
  const status = document.querySelector('[data-program-status]');
  const help = document.querySelector('[data-program-error-help]');
  const button = form.querySelector('button[type="submit"]');
  const fields = form.elements;
  let requestId;
  let submitting = false;
  button.disabled = false;
  fields.phone.addEventListener('input', () => fields.phone.setCustomValidity(''));

  function message(text, isError) {
    status.textContent = text;
    status.dataset.state = isError ? 'error' : 'received';
    help.hidden = !isError;
    status.focus();
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submitting) return;
    for (const field of ['name', 'email', 'phone']) fields[field].value = fields[field].value.trim();
    if (fields.phone.value.replace(/\D/g, '').length < 7) fields.phone.setCustomValidity('Please enter a phone number with at least seven digits.');
    if (!form.reportValidity()) return;
    submitting = true;
    button.disabled = true;
    button.textContent = 'Sending your request…';
    form.setAttribute('aria-busy', 'true');
    help.hidden = true;
    status.textContent = '';
    let timeout;
    try {
      // Keep the same key for retries if the connection is interrupted after
      // Operations saved the request, preventing duplicate waitlist entries.
      requestId = requestId || crypto.randomUUID();
      const controller = new AbortController();
      timeout = setTimeout(() => controller.abort(), 20000);
      const response = await fetch(endpoint, {
        method: 'POST', mode: 'cors', credentials: 'omit', cache: 'no-store',
        referrerPolicy: 'no-referrer', redirect: 'error', signal: controller.signal,
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({name: fields.name.value, email: fields.email.value, phone: fields.phone.value, acknowledged: fields.acknowledged.checked, requestId, website: fields.website.value})
      });
      const result = await response.json();
      if (![200, 201, 202].includes(response.status) || result.received !== true) throw new Error('Request not confirmed');
      form.reset();
      form.hidden = true;
      message('Thank you. Your program waitlist request has been received. Our support team will contact you about next steps and availability. This request does not reserve an appointment or guarantee a placement.', false);
    } catch (_) {
      message('We could not confirm that your request was received. Please try again, or contact Support@mft.care. Please include contact information only.', true);
    } finally {
      clearTimeout(timeout);
      submitting = false;
      button.disabled = false;
      button.textContent = 'Join the Program Waitlist';
      form.removeAttribute('aria-busy');
    }
  });
})();
