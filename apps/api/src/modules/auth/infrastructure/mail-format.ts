/**
 * Utilidades compartidas por los adaptadores de correo.
 *
 * Están aquí (y no dentro de un adaptador) porque Resend y Brevo solo se
 * diferencian en el transporte: el HTML, el texto y el enmascarado de
 * destinatarios deben ser idénticos en ambos para que cambiar de proveedor no
 * cambie lo que ve el usuario.
 */

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function maskEmail(email: string): string {
  const [user = '', domain] = email.split('@');
  if (!domain) return '***';
  const visible = user.slice(0, 2);
  return `${visible}${'*'.repeat(Math.max(1, user.length - 2))}@${domain}`;
}

export interface SenderAddress {
  name?: string;
  email: string;
}

/**
 * Acepta `Nombre <correo@dominio>` o `correo@dominio`.
 *
 * `MAIL_FROM` se escribe a mano en el panel del proveedor y ambos formatos son
 * habituales; los adaptadores necesitan la forma separada nombre/correo.
 */
export function parseSenderAddress(from: string): SenderAddress {
  const match = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(from);
  if (match) {
    const name = match[1]?.replace(/^"|"$/g, '').trim();
    return { ...(name ? { name } : {}), email: (match[2] ?? '').trim() };
  }
  return { email: from.trim() };
}

export interface EmailContent {
  heading: string;
  body: string;
  action: string;
  url: string;
}

/** Cuerpo HTML común: texto plano, un botón y la nota de no intermediación. */
export function renderEmailHtml(content: EmailContent): string {
  return [
    '<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#1c1917">',
    `<h1 style="font-size:20px;line-height:1.3;margin:0 0 12px">${escapeHtml(content.heading)}</h1>`,
    `<p style="font-size:15px;line-height:1.6;margin:0 0 20px">${escapeHtml(content.body)}</p>`,
    `<p style="margin:0 0 24px"><a href="${escapeHtml(content.url)}" style="background:#047857;color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:8px;display:inline-block">${escapeHtml(content.action)}</a></p>`,
    '<p style="font-size:12px;color:#78716c;margin:0">MarketCentral no intermedia en la compra: el pago se acuerda con cada negocio.</p>',
    '</div>',
  ].join('');
}

/** Alternativa en texto plano, obligatoria para clientes que no renderizan HTML. */
export function renderEmailText(content: EmailContent): string {
  return `${content.heading}\n\n${content.body}\n\n${content.action}: ${content.url}\n`;
}
