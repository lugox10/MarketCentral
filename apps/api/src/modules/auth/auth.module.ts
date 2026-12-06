import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { GetCurrentUserUseCase, LogoutUseCase } from './application/session.use-cases.js';
import { LoginUseCase } from './application/login.use-case.js';
import { RegisterUseCase } from './application/register.use-case.js';
import { ResendVerificationUseCase, VerifyEmailUseCase } from './application/email.use-cases.js';
import {
  RequestPasswordResetUseCase,
  ResetPasswordUseCase,
} from './application/password.use-cases.js';
import {
  MAIL_SENDER,
  PASSWORD_HASHER,
  RESET_TOKEN_REPOSITORY,
  SESSION_REPOSITORY,
  USER_REPOSITORY,
  VERIFICATION_TOKEN_REPOSITORY,
} from './application/tokens.js';
import { Argon2PasswordHasher } from './infrastructure/argon2-password-hasher.js';
import { AuthController } from './infrastructure/auth.controller.js';
import { BrevoMailSender } from './infrastructure/brevo-mail-sender.js';
import { ConsoleMailSender } from './infrastructure/console-mail-sender.js';
import { ResendMailSender } from './infrastructure/resend-mail-sender.js';
import {
  PrismaResetTokenRepository,
  PrismaSessionRepository,
  PrismaUserRepository,
  PrismaVerificationTokenRepository,
} from './infrastructure/prisma.repositories.js';
import { SessionGuard } from './infrastructure/session.guard.js';

export type MailProvider = 'brevo' | 'resend' | 'console';

/**
 * Elige el transporte de correo.
 *
 * `MAIL_PROVIDER` manda cuando está definido. Si no, se deduce de la clave
 * presente: Brevo primero (300 envíos/día gratis frente a 100 de Resend) y
 * Resend después, para no romper un despliegue existente que solo tenga
 * `RESEND_API_KEY`. Sin claves se cae a consola, que es lo que usan las
 * pruebas y el desarrollo local.
 */
export function resolveMailProvider(config: ConfigService): MailProvider {
  const explicit = config.get<string>('MAIL_PROVIDER')?.trim().toLowerCase();
  if (explicit === 'brevo' || explicit === 'resend' || explicit === 'console') return explicit;

  if (config.get<string>('BREVO_API_KEY')?.trim()) return 'brevo';
  if (config.get<string>('RESEND_API_KEY')?.trim()) return 'resend';
  return 'console';
}

/**
 * Módulo Auth (E1). Los adaptadores se enlazan a los puertos de la capa de
 * aplicación: cambiar Prisma, Argon2 o el correo no toca los casos de uso.
 */
@Module({
  controllers: [AuthController],
  providers: [
    RegisterUseCase,
    LoginUseCase,
    LogoutUseCase,
    GetCurrentUserUseCase,
    VerifyEmailUseCase,
    ResendVerificationUseCase,
    RequestPasswordResetUseCase,
    ResetPasswordUseCase,
    SessionGuard,
    { provide: USER_REPOSITORY, useClass: PrismaUserRepository },
    { provide: SESSION_REPOSITORY, useClass: PrismaSessionRepository },
    { provide: VERIFICATION_TOKEN_REPOSITORY, useClass: PrismaVerificationTokenRepository },
    { provide: RESET_TOKEN_REPOSITORY, useClass: PrismaResetTokenRepository },
    { provide: PASSWORD_HASHER, useClass: Argon2PasswordHasher },
    {
      provide: MAIL_SENDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const provider = resolveMailProvider(config);
        if (provider === 'brevo') return new BrevoMailSender(config);
        if (provider === 'resend') return new ResendMailSender(config);
        return new ConsoleMailSender();
      },
    },
  ],
  exports: [USER_REPOSITORY, SESSION_REPOSITORY, SessionGuard, MAIL_SENDER],
})
export class AuthModule {}
