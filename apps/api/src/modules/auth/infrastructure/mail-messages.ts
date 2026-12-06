import type { EmailContent } from './mail-format.js';

/**
 * Redacción de los correos, independiente del proveedor.
 *
 * Cada adaptador recibe ya el asunto, el destinatario y el contenido, y solo se
 * encarga de transportarlo. Así, cambiar de Resend a Brevo no cambia ni una
 * palabra de lo que lee el usuario.
 */
export interface EmailMessage extends EmailContent {
  to: string;
  subject: string;
}

function siteUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
}

export function verificationEmail(input: {
  to: string;
  name: string;
  token: string;
}): EmailMessage {
  return {
    to: input.to,
    subject: 'Confirma tu correo en MarketCentral',
    heading: `Hola ${input.name}, confirma tu correo`,
    body: 'Este enlace vence en 24 horas. Si no creaste una cuenta, ignora este mensaje.',
    action: 'Confirmar mi correo',
    url: `${siteUrl()}/verify-email?token=${encodeURIComponent(input.token)}`,
  };
}

export function passwordResetEmail(input: {
  to: string;
  name: string;
  token: string;
}): EmailMessage {
  return {
    to: input.to,
    subject: 'Restablece tu contraseña de MarketCentral',
    heading: `Hola ${input.name}, restablece tu contraseña`,
    body: 'Este enlace vence en 1 hora. Si no lo solicitaste, tu contraseña sigue siendo la misma.',
    action: 'Crear una contraseña nueva',
    url: `${siteUrl()}/reset-password?token=${encodeURIComponent(input.token)}`,
  };
}

export function subscriptionExpiryEmail(input: {
  to: string;
  name: string;
  businessName: string;
  planName: string;
  daysLeft: number;
  endsAt: Date;
}): EmailMessage {
  return {
    to: input.to,
    subject: `Tu plan ${input.planName} vence en ${input.daysLeft} día(s)`,
    heading: `Tu plan vence pronto, ${input.name}`,
    body: `El plan ${input.planName} de ${input.businessName} termina el ${input.endsAt.toISOString().slice(0, 10)}. Tus publicaciones dejarán de aparecer en el catálogo público cuando venza.`,
    action: 'Renovar mi plan',
    url: `${siteUrl()}/dashboard/suscripcion`,
  };
}

export function newLeadEmail(input: {
  to: string;
  name: string;
  businessName: string;
  buyerName: string;
  listingTitle: string | null;
  messagePreview: string;
  leadId: string;
}): EmailMessage {
  return {
    to: input.to,
    subject: 'Tienes un contacto nuevo en MarketCentral',
    heading: `${input.buyerName} quiere hablar contigo`,
    body: `${input.listingTitle ? `Sobre «${input.listingTitle}». ` : ''}Mensaje: ${input.messagePreview}`,
    action: 'Ver la bandeja de contactos',
    url: `${siteUrl()}/dashboard/leads`,
  };
}
