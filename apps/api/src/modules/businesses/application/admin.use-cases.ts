import { Inject, Injectable } from '@nestjs/common';

import { isLegalProfileComplete } from '../domain/business.js';
import type { BusinessStatus } from '../domain/business.js';
import { BusinessError } from '../domain/business-error.js';
import type { BusinessProfile, BusinessRepository, BusinessWithOwner } from './ports.js';
import { BUSINESS_REPOSITORY } from './tokens.js';

/**
 * Listado global para Súper Admin (E2).
 * Es una lectura de sistema: no pasa por el aislamiento por tenant, y solo
 * llega aquí un actor con rol `SUPER_ADMIN` por el `RolesGuard`.
 */
@Injectable()
export class ListBusinessesUseCase {
  constructor(@Inject(BUSINESS_REPOSITORY) private readonly businesses: BusinessRepository) {}

  execute(): Promise<BusinessWithOwner[]> {
    return this.businesses.listAll();
  }
}

/** Cambio de estado APPROVED ⇄ SUSPENDED (E2, moderación reactiva). */
@Injectable()
export class UpdateBusinessStatusUseCase {
  constructor(@Inject(BUSINESS_REPOSITORY) private readonly businesses: BusinessRepository) {}

  async execute(businessId: string, status: BusinessStatus): Promise<BusinessProfile> {
    const existing = await this.businesses.findById(businessId);
    if (!existing) {
      throw new BusinessError('BUSINESS_NOT_FOUND', 'El negocio no existe');
    }
    // Art. 53, Ley 1480: reactivar un negocio exige identificación completa del
    // oferente. Se puede suspender aunque el perfil legal esté a medias.
    if (status === 'APPROVED' && !isLegalProfileComplete(existing.legal)) {
      throw new BusinessError(
        'LEGAL_PROFILE_INCOMPLETE',
        'Completa la identificación legal del vendedor antes de aprobar el negocio',
      );
    }
    return this.businesses.updateStatus(businessId, status);
  }
}

/** Ficha completa de un negocio para el panel de administración. */
@Injectable()
export class GetBusinessDetailUseCase {
  constructor(@Inject(BUSINESS_REPOSITORY) private readonly businesses: BusinessRepository) {}

  async execute(businessId: string): Promise<BusinessProfile> {
    const business = await this.businesses.findById(businessId);
    if (!business) {
      throw new BusinessError('BUSINESS_NOT_FOUND', 'El negocio no existe');
    }
    return business;
  }
}
