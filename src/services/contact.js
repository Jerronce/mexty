export async function sendMessageToJerry({ name, email, message, priority = 'normal' }) {
  const payload = {
    subject: `[Mexty ${priority.toUpperCase()}] Message from ${name || 'website visitor'}`,
    text: [
      `Name: ${name || 'Not provided'}`,
      `Email: ${email || 'Not provided'}`,
      `Priority: ${priority}`,
      '',
      message
    ].join('\n'),
    replyTo: email || undefined,
    html: `
      <p><strong>Name:</strong> ${escapeHtml(name || 'Not provided')}</p>
      <p><strong>Email:</strong> ${escapeHtml(email || 'Not provided')}</p>
      <p><strong>Priority:</strong> ${escapeHtml(priority)}</p>
      <p>${escapeHtml(message).replace(/\n/g, '<br/>')}</p>
    `
  };

  const mailto = [
    'mailto:support@praetechnologies.online',
    `?subject=${encodeURIComponent(payload.subject)}`,
    `&body=${encodeURIComponent(payload.text)}`
  ].join('');

  window.location.href = mailto;
  return { ok: true, message: 'Your email app is opening so you can send the message.' };
}

export function buildMailtoLink({ name, email, message, priority = 'normal' }) {
  const params = new URLSearchParams({
    name: name || '',
    email: email || '',
    priority,
    message: message || ''
  });
  return `/?contact=${params.toString()}`;
}

function escapeHtml(value) {
  return String(value || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}
