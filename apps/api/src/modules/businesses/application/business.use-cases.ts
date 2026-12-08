import { createHmac } from 'node:crypto';

import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  canEditBusiness,
  ADDRESS_LINE_MAX,
  BUSINESS_DESCRIPTION_MAX,
  BUSINESS_DESCRIPTION_MIN,
  BUSINESS_NAME_MAX,
  BUSINESS_NAME_MIN,
  isLegalProfileComplete,
  isValidDescription,
  normalizeDescription,
} from '../domain/business.js';
import { BusinessError } from '../domain/business-error.js';
import { normalizeWhatsapp } from '../domain/business.js';
import type { LegalProfileInput, LegalReviewStatus } from '../domain/business.js';
import { acceptancesFor, normalizeLegal } from './create-business.use-case.js';
import type { BusinessContext, BusinessRepository, UpdateBusinessInput } from './ports.js';
import { BUSINESS_REPOSITORY } from './tokens.js';

/**
 * Lectura del negocio del actor (E2-H3).
 *
 * El tenant se resuelve por `user_id` de la sesión: no hay ningún parámetro
 * `businessId` en la entrada, así que un cliente no puede pedir otro negocio.
 */
@Injectable()
export class GetMyBusinessUseCase {
  constructor(@Inject(BUSINESS_REPOSITORY) private readonly businesses: BusinessRepository) {}

  async execute(userId: string): Promise<BusinessContext> {
    const context = await this.businesses.findByUserId(userId);
    if (!context) {
      throw new BusinessError('BUSINESS_NOT_FOUND', 'Todavía no tienes un negocio registrado');
    }
    return context;
  }
}

/** Edición del perfil por parte de un miembro con permiso de escritura (E2-H4). */
@Injectable()
export class UpdateBusinessUseCase {
  constructor(@Inject(BUSINESS_REPOSITORY) private readonly businesses: BusinessRepository) {}

  async execute(userId: string, changes: UpdateBusinessInput): Promise<BusinessContext> {
    const context = await this.businesses.findByUserId(userId);
    if (!context) {
      throw new BusinessError('BUSINESS_NOT_FOUND', 'Todavía no tienes un negocio registrado');
    }
    if (!canEditBusiness(context.membershipRole)) {
      throw new BusinessError('FORBIDDEN', 'Tu rol no permite editar el negocio');
    }

    const data: UpdateBusinessInput = {};

    if (changes.name !== undefined) {
      const name = changes.name.trim();
      if (name.length < BUSINESS_NAME_MIN || name.length > BUSINESS_NAME_MAX) {
        throw new BusinessError('INVALID_NAME', 'El nombre debe tener entre 2 y 80 caracteres');
      }
      data.name = name;
    }

    if (changes.city !== undefined) data.city = changes.city;

    if (changes.addressLine !== undefined) {
      const addressLine = changes.addressLine.trim();
      if (addressLine.length < 5 || addressLine.length > ADDRESS_LINE_MAX) {
        throw new BusinessError(
          'INVALID_ADDRESS',
          'La dirección es obligatoria y no puede superar 160 caracteres',
        );
      }
      data.addressLine = addressLine;
    }

    if (changes.whatsapp !== undefined) {
      const whatsapp = normalizeWhatsapp(changes.whatsapp);
      if (!whatsapp) {
        throw new BusinessError('INVALID_WHATSAPP', 'El WhatsApp debe ser un celular colombiano');
      }
      data.whatsapp = whatsapp;
    }

    if (changes.description !== undefined) {
      const description = normalizeDescription(changes.description);
      if (!isValidDescription(description)) {
        throw new BusinessError(
          'INVALID_DESCRIPTION',
          `La descripción debe tener entre ${BUSINESS_DESCRIPTION_MIN} y ${BUSINESS_DESCRIPTION_MAX} caracteres`,
        );
      }
      data.description = description;
    }

    if (Object.keys(data).length === 0) {
      throw new BusinessError('INVALID_INPUT', 'No hay campos para actualizar');
    }

    const business = await this.businesses.updateProfile(context.business.id, data);
    return { ...context, business };
  }
}

function hashIp(config: ConfigService, ip?: string): string {
  return createHmac('sha256', config.get<string>('IP_HASH_SECRET') ?? 'dev-secret')
    .update(ip ?? 'unknown')
    .digest('hex');
}

/**
 * Completa o corrige el perfil legal del negocio propio (D-46).
 *
 * El `userId` sale de la sesión; el `businessId` del negocio del actor. Si el
 * cliente acepta los documentos en esta llamada, se registran aceptaciones
 * nuevas (nunca se sobrescriben las anteriores).
 */
@Injectable()
export class UpdateLegalProfileUseCase {
  constructor(
    @Inject(BUSINESS_REPOSITORY) private readonly businesses: BusinessRepository,
    @Inject(ConfigService) private readonly config: ConfigService,
  ) {}

  async execute(
    userId: string,
    input: LegalProfileInput,
    acceptTerms: boolean | undefined,
    ip?: string,
  ): Promise<BusinessContext> {
    const context = await this.businesses.findByUserId(userId);
    if (!context) {
      throw new BusinessError('BUSINESS_NOT_FOUND', 'Todavía no tienes un negocio registrado');
    }
    if (!canEditBusiness(context.membershipRole)) {
      throw new BusinessError('FORBIDDEN', 'Tu rol no permite editar el negocio');
    }

    const legal = normalizeLegal(input);
    const acceptances = acceptTerms === true ? acceptancesFor() : [];
    const business = await this.businesses.updateLegalProfile(
      context.business.id,
      userId,
      legal,
      acceptances,
      hashIp(this.config, ip),
    );
    return { ...context, business };
  }
}

/** Revisión documental del perfil legal: solo SUPER_ADMIN (control de acceso en el guard). */
@Injectable()
export class ReviewLegalProfileUseCase {
  constructor(@Inject(BUSINESS_REPOSITORY) private readonly businesses: BusinessRepository) {}

  async execute(
    businessId: string,
    reviewerId: string,
    status: Exclude<LegalReviewStatus, 'PENDING'>,
    note: string | null,
  ) {
    const business = await this.businesses.findById(businessId);
    if (!business) {
      throw new BusinessError('BUSINESS_NOT_FOUND', 'El negocio no existe');
    }
    if (status === 'REVIEWED' && !isLegalProfileComplete(business.legal)) {
      throw new BusinessError(
        'LEGAL_PROFILE_INCOMPLETE',
        'No se puede marcar como revisado un perfil legal incompleto',
      );
    }
    return this.businesses.markLegalReview(businessId, reviewerId, status, note, new Date());
  }
}

