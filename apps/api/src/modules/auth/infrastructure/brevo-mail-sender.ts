import { Injectable, Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';

import type { MailSender } from '../application/ports.js';
import { maskEmail, parseSenderAddress, renderEmailHtml, renderEmailText } from './mail-format.js';
import {
  type EmailMessage,
  newLeadEmail,
  passwordResetEmail,
  subscriptionExpiryEmail,
  verificationEmail,
} from './mail-messages.js';

interface BrevoPayload {
  sender: { email: string; name?: string };
  to: Array<{ email: string }>;
  subject: string;
  htmlContent: string;
  textContent: string;
  replyTo?: { email: string };
}

/**
 * Adaptador de producción sobre la API transaccional de Brevo (v3).
 *
 * Motivo: el plan gratuito da 300 correos al día frente a los 100 de Resend, y
 * Brevo cubre también SMS y WhatsApp cuando se conecte la automatización, así
 * que no hay que añadir otro proveedor más adelante.
 *
 * Diferencias con Resend que resuelve este adaptador:
 * - autenticación por cabecera `api-key`, no `Authorization: Bearer`;
 * - remitente en forma `{ name, email }` (Brevo no acepta `Nombre <correo>`);
 * - cuerpo `htmlContent`/`textContent` y destinatarios como objetos.
 *
 * Igual que Resend, no registra el cuerpo del correo ni tokens: solo el
 * destinatario enmascarado y el estado del proveedor.
 */
@Injectable()
export class BrevoMailSender implements MailSender {
  private readonly logger = new Logger('MailSender');
  private readonly apiKey: string;
  private readonly sender: { email: string; name?: string };
  private readonly replyTo?: { email: string };
  private readonly endpoint = 'https://api.brevo.com/v3/smtp/email';

  constructor(config: ConfigService) {
    this.apiKey = config.get<string>('BREVO_API_KEY') ?? '';
    this.sender = parseSenderAddress(
      config.get<string>('MAIL_FROM') ?? 'MarketCentral <no-responder@marketcentral.app>',
    );
    const replyTo = config.get<string>('MAIL_REPLY_TO')?.trim();
    this.replyTo = replyTo ? { email: replyTo } : undefined;
  }

  async sendVerificationEmail(input: { to: string; name: string; token: string }): Promise<void> {
    await this.send(verificationEmail(input));
  }

  async sendPasswordResetEmail(input: { to: string; name: string; token: string }): Promise<void> {
    await this.send(passwordResetEmail(input));
  }

  async sendSubscriptionExpiryEmail(input: {
    to: string;
    name: string;
    businessName: string;
    planName: string;
    daysLeft: number;
    endsAt: Date;
  }): Promise<void> {
    await this.send(subscriptionExpiryEmail(input));
  }

  async sendNewLeadEmail(input: {
    to: string;
    name: string;
    businessName: string;
    buyerName: string;
    listingTitle: string | null;
    messagePreview: string;
    leadId: string;
  }): Promise<void> {
    await this.send(newLeadEmail(input));
  }

  private async send(message: EmailMessage): Promise<void> {
    const payload: BrevoPayload = {
      sender: this.sender,
      to: [{ email: message.to }],
      subject: message.subject,
      htmlContent: renderEmailHtml(message),
      textContent: renderEmailText(message),
      ...(this.replyTo ? { replyTo: this.replyTo } : {}),
    };

    const response = await fetch(this.endpoint, {
      method: 'POST',
      headers: {
        'api-key': this.apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      this.logger.error(
        `Brevo rechazó el correo para ${maskEmail(message.to)} con estado ${response.status}`,
      );
      throw new Error(`No se pudo enviar el correo (estado ${response.status})`);
    }

    this.logger.log(`Correo enviado a ${maskEmail(message.to)}`);
  }
}
