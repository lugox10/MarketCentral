import { Injectable, Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';

import type { MailSender } from '../application/ports.js';
import { maskEmail, renderEmailHtml, renderEmailText } from './mail-format.js';
import {
  type EmailMessage,
  newLeadEmail,
  passwordResetEmail,
  subscriptionExpiryEmail,
  verificationEmail,
} from './mail-messages.js';

interface ResendPayload {
  from: string;
  to: string[];
  subject: string;
  html: string;
  text: string;
  reply_to?: string;
}

/**
 * Adaptador de producción sobre la API HTTP de Resend.
 *
 * Se eligió Resend sobre SMTP porque expone un endpoint JSON simple (sin
 * dependencias nuevas: `fetch` nativo) y devuelve el id del mensaje, que sirve
 * para rastrear entregas. Si no hay credenciales configuradas el módulo
 * registra `ConsoleMailSender` en su lugar, de modo que el desarrollo local y
 * las pruebas nunca dependen de la red.
 *
 * Regla de privacidad: los logs solo llevan el destinatario enmascarado y el
 * código HTTP del proveedor; nunca el cuerpo del correo ni tokens.
 *
 * La redacción de los mensajes vive en `mail-messages.ts` para que Brevo envíe
 * exactamente el mismo contenido.
 */
@Injectable()
export class ResendMailSender implements MailSender {
  private readonly logger = new Logger('MailSender');
  private readonly apiKey: string;
  private readonly from: string;
  private readonly replyTo?: string;
  private readonly endpoint = 'https://api.resend.com/emails';

  constructor(config: ConfigService) {
    this.apiKey = config.get<string>('RESEND_API_KEY') ?? '';
    this.from = config.get<string>('MAIL_FROM') ?? 'MarketCentral <no-responder@marketcentral.app>';
    this.replyTo = config.get<string>('MAIL_REPLY_TO') || undefined;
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
    const payload: ResendPayload = {
      from: this.from,
      to: [message.to],
      subject: message.subject,
      html: renderEmailHtml(message),
      text: renderEmailText(message),
      ...(this.replyTo ? { reply_to: this.replyTo } : {}),
    };

    const response = await fetch(this.endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      // Solo estado y destinatario enmascarado: el cuerpo puede repetir datos personales.
      this.logger.error(
        `Resend rechazó el correo para ${maskEmail(message.to)} con estado ${response.status}`,
      );
      throw new Error(`No se pudo enviar el correo (estado ${response.status})`);
    }

    this.logger.log(`Correo enviado a ${maskEmail(message.to)}`);
  }
}

// Se reexportan para no romper importaciones existentes de pruebas y utilidades.
export { escapeHtml, maskEmail } from './mail-format.js';
