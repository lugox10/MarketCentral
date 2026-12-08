 
import { Inject, Injectable } from '@nestjs/common';

import { MEDIA_STORAGE } from '../../../common/media/media.tokens.js';
import type { MediaStorage } from '../../../common/media/media-storage.js';
import { PrismaService } from '../../../prisma/prisma.service.js';
import { OutboxService } from '../../outbox/application/outbox.service.js';
import type {
  AcceptanceInput,
  BusinessContext,
  BusinessImageKind,
  BusinessProfile,
  BusinessRepository,
  BusinessWithOwner,
  CreateBusinessInput,
  PlanRepository,
  PlanSummary,
  SubscriptionView,
  UpdateBusinessInput,
  VerticalRecord,
} from '../application/ports.js';
import type { BusinessStatus, LegalProfile, LegalProfileInput, LegalReviewStatus } from '../domain/business.js';

type BusinessRow = {
  id: string;
  name: string;
  slug: string;
  city: string;
  addressLine: string;
  whatsapp: string;
  description: string | null;
  logoKey: string | null;
  coverKey: string | null;
  verticalId: string;
  flaggedForReview: boolean;
  status: string;
  sellerType: string | null;
  sellerFormality: string | null;
  legalName: string | null;
  legalIdType: string | null;
  legalIdNumber: string | null;
  rutNumber: string | null;
  notificationAddress: string | null;
  notificationPhone: string | null;
  legalReviewStatus: string;
  legalReviewedAt: Date | null;
  legalReviewNote: string | null;
  createdAt: Date;
  vertical?: { name: string } | null;
};

type SubscriptionWithPlan = {
  id: string;
  status: string;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  plan: {
    id: string;
    code: string;
    name: string;
    priceCop: number;
    currency: string;
    maxListings: number;
    maxCategories: number;
    featuredSlots: number;
    trialMonths: number;
    trialDays: number | null;
    billingPeriodDays: number | null;
    isActive: boolean;
  };
};

function toPlan(plan: SubscriptionWithPlan['plan']): PlanSummary {
  return {
    id: plan.id,
    code: plan.code,
    name: plan.name,
    priceCop: plan.priceCop,
    currency: plan.currency,
    maxListings: plan.maxListings,
    maxCategories: plan.maxCategories,
    featuredSlots: plan.featuredSlots,
    trialMonths: plan.trialMonths,
    trialDays: plan.trialDays,
    billingPeriodDays: plan.billingPeriodDays,
    isActive: plan.isActive,
  };
}

function toLegal(business: BusinessRow): LegalProfile {
  return {
    sellerType: business.sellerType as LegalProfile['sellerType'],
    sellerFormality: business.sellerFormality as LegalProfile['sellerFormality'],
    legalName: business.legalName,
    legalIdType: business.legalIdType as LegalProfile['legalIdType'],
    legalIdNumber: business.legalIdNumber,
    rutNumber: business.rutNumber,
    notificationAddress: business.notificationAddress,
    notificationPhone: business.notificationPhone,
    legalReviewStatus: business.legalReviewStatus as LegalReviewStatus,
    legalReviewedAt: business.legalReviewedAt,
    legalReviewNote: business.legalReviewNote,
  };
}

function toProfile(
  business: BusinessRow,
  urlFor: (key: string | null) => string | null,
): BusinessProfile {
  return {
    id: business.id,
    name: business.name,
    slug: business.slug,
    city: business.city as BusinessProfile['city'],
    addressLine: business.addressLine,
    whatsapp: business.whatsapp,
    description: business.description,
    logoUrl: urlFor(business.logoKey),
    coverUrl: urlFor(business.coverKey),
    verticalId: business.verticalId,
    verticalName: business.vertical?.name ?? null,
    flaggedForReview: business.flaggedForReview,
    status: business.status as BusinessProfile['status'],
    legal: toLegal(business),
    createdAt: business.createdAt,
  };
}

function toSubscription(subscription: SubscriptionWithPlan | null): SubscriptionView | null {
  if (!subscription) return null;
  return {
    id: subscription.id,
    status: subscription.status as SubscriptionView['status'],
    currentPeriodStart: subscription.currentPeriodStart,
    currentPeriodEnd: subscription.currentPeriodEnd,
    plan: toPlan(subscription.plan),
  };
}

/** Adaptador Prisma del puerto `BusinessRepository` (E2 + E5 fase 1). */
@Injectable()
export class PrismaBusinessRepository implements BusinessRepository {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(MEDIA_STORAGE) private readonly media: MediaStorage,
    @Inject(OutboxService) private readonly outbox: OutboxService,
  ) {}

  /** Resuelve las URL públicas de logo/portada y arma la proyección del perfil. */
  private profile(business: BusinessRow): BusinessProfile {
    return toProfile(business, (key) => (key ? this.media.publicUrl(key) : null));
  }

  async findByUserId(userId: string): Promise<BusinessContext | null> {
    const membership = await this.prisma.businessMembership.findFirst({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      include: {
        business: {
          include: {
            vertical: { select: { name: true } },
            subscription: { include: { plan: true } },
          },
        },
      },
    });
    if (!membership) return null;

    return {
      business: this.profile(membership.business),
      membershipRole: membership.role,
      subscription: toSubscription(membership.business.subscription),
    };
  }

  async createWithOwner(input: CreateBusinessInput): Promise<BusinessContext> {
    const created = await this.prisma.$transaction(async (tx) => {
      const business = await tx.business.create({
        data: {
          name: input.name,
          slug: input.slug,
          city: input.city,
          addressLine: input.addressLine,
          whatsapp: input.whatsapp,
          fingerprint: input.fingerprint,
          verticalId: input.verticalId,
          ownerUserId: input.ownerUserId,
          flaggedForReview: input.flaggedForReview,
          sellerType: input.legal?.sellerType ?? null,
          sellerFormality: input.legal?.sellerFormality ?? null,
          legalName: input.legal?.legalName ?? null,
          legalIdType: input.legal?.legalIdType ?? null,
          legalIdNumber: input.legal?.legalIdNumber ?? null,
          rutNumber: input.legal?.rutNumber ?? null,
          notificationAddress: input.legal?.notificationAddress ?? null,
          notificationPhone: input.legal?.notificationPhone ?? null,
        },
        include: { vertical: { select: { name: true } } },
      });

      await tx.businessMembership.create({
        data: { businessId: business.id, userId: input.ownerUserId, role: 'OWNER' },
      });

      if (input.legal) {
        await tx.contractAcceptance.createMany({
          data: input.acceptances.map((acceptance) => ({
            userId: input.ownerUserId,
            businessId: business.id,
            documentType: acceptance.documentType,
            version: acceptance.version,
            contentHash: acceptance.contentHash,
            ipHash: input.ipHash,
          })),
        });
      }

      const subscription = await tx.subscription.create({
        data: {
          businessId: business.id,
          planId: input.planId,
          status: input.subscriptionStatus,
          currentPeriodStart: input.now,
          currentPeriodEnd: input.periodEnd,
        },
        include: { plan: true },
      });

      await this.outbox.enqueue(tx, {
        type: 'BusinessRegistered',
        dedupeId: business.id,
        payload: {
          businessId: business.id,
          businessSlug: business.slug,
          verticalId: business.verticalId,
          city: business.city,
          flaggedForReview: business.flaggedForReview,
          createdAt: business.createdAt.toISOString(),
        },
      });

      return { business, subscription };
    });

    return {
      business: this.profile(created.business),
      membershipRole: 'OWNER',
      subscription: toSubscription(created.subscription),
    };
  }

  async updateProfile(businessId: string, data: UpdateBusinessInput): Promise<BusinessProfile> {
    const updated = await this.prisma.business.update({
      where: { id: businessId },
      data,
      include: { vertical: { select: { name: true } } },
    });
    return this.profile(updated);
  }

  async setImageKey(
    businessId: string,
    kind: BusinessImageKind,
    key: string | null,
  ): Promise<BusinessProfile> {
    const updated = await this.prisma.business.update({
      where: { id: businessId },
      data: kind === 'logo' ? { logoKey: key } : { coverKey: key },
      include: { vertical: { select: { name: true } } },
    });
    return this.profile(updated);
  }

  async findImageKey(businessId: string, kind: BusinessImageKind): Promise<string | null> {
    const row = await this.prisma.business.findUnique({
      where: { id: businessId },
      select: { logoKey: true, coverKey: true },
    });
    if (!row) return null;
    return kind === 'logo' ? row.logoKey : row.coverKey;
  }

  async updateStatus(businessId: string, status: BusinessStatus): Promise<BusinessProfile> {
    const updated = await this.prisma.business.update({
      where: { id: businessId },
      data: { status },
      include: { vertical: { select: { name: true } } },
    });
    return this.profile(updated);
  }

  async updateLegalProfile(
    businessId: string,
    userId: string,
    legal: LegalProfileInput,
    acceptances: AcceptanceInput[],
    ipHash: string,
  ): Promise<BusinessProfile> {
    const updated = await this.prisma.$transaction(async (tx) => {
      if (acceptances.length > 0) {
        await tx.contractAcceptance.createMany({
          data: acceptances.map((acceptance) => ({
            userId,
            businessId,
            documentType: acceptance.documentType,
            version: acceptance.version,
            contentHash: acceptance.contentHash,
            ipHash,
          })),
        });
      }
      return tx.business.update({
        where: { id: businessId },
        data: {
          sellerType: legal.sellerType,
          sellerFormality: legal.sellerFormality,
          legalName: legal.legalName,
          legalIdType: legal.legalIdType,
          legalIdNumber: legal.legalIdNumber,
          rutNumber: legal.rutNumber ?? null,
          notificationAddress: legal.notificationAddress,
          notificationPhone: legal.notificationPhone,
        },
        include: { vertical: { select: { name: true } } },
      });
    });
    return this.profile(updated);
  }

  async markLegalReview(
    businessId: string,
    reviewerId: string,
    status: LegalReviewStatus,
    note: string | null,
    now: Date,
  ): Promise<BusinessProfile> {
    const updated = await this.prisma.business.update({
      where: { id: businessId },
      data: {
        legalReviewStatus: status,
        legalReviewNote: note,
        legalReviewedAt: now,
        legalReviewedByUserId: reviewerId,
      },
      include: { vertical: { select: { name: true } } },
    });
    return this.profile(updated);
  }

  async findById(businessId: string): Promise<BusinessProfile | null> {
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
      include: { vertical: { select: { name: true } } },
    });
    return business ? this.profile(business) : null;
  }

  async listAll(): Promise<BusinessWithOwner[]> {
    const businesses = await this.prisma.business.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        vertical: { select: { name: true } },
        subscription: { include: { plan: true } },
        memberships: {
          where: { role: 'OWNER' },
          take: 1,
          include: { user: { select: { id: true, name: true, email: true } } },
        },
      },
    });

    return businesses.map((business) => ({
      ...this.profile(business),
      owner: business.memberships[0]?.user ?? null,
      subscriptionStatus: business.subscription?.status ?? null,
      planName: business.subscription?.plan.name ?? null,
    }));
  }

  async findVertical(verticalId: string): Promise<VerticalRecord | null> {
    return this.prisma.vertical.findUnique({ where: { id: verticalId } });
  }

  async findFirstActiveVertical(): Promise<VerticalRecord | null> {
    return this.prisma.vertical.findFirst({ where: { isActive: true }, orderBy: { name: 'asc' } });
  }

  async countByOwner(userId: string): Promise<number> {
    return this.prisma.business.count({ where: { ownerUserId: userId } });
  }

  async lastCreatedAtByOwner(userId: string): Promise<Date | null> {
    const last = await this.prisma.business.findFirst({
      where: { ownerUserId: userId },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });
    return last?.createdAt ?? null;
  }

  async findWhatsappInVertical(verticalId: string, whatsapp: string): Promise<boolean> {
    const found = await this.prisma.business.findFirst({
      where: { verticalId, whatsapp },
      select: { id: true },
    });
    return found !== null;
  }

  async listFingerprints(verticalId: string): Promise<string[]> {
    const rows = await this.prisma.business.findMany({
      where: { verticalId },
      select: { fingerprint: true },
    });
    return rows.map((row) => row.fingerprint);
  }

  async countActiveListings(businessId: string): Promise<number> {
    // Las publicaciones llegan en la fase 3; hasta entonces el cupo es 0.
    const delegate = (
      this.prisma as unknown as { listing?: { count: (args: unknown) => Promise<number> } }
    ).listing;
    if (!delegate) return 0;
    return delegate.count({
      where: { businessId, status: { in: ['DRAFT', 'PUBLISHED', 'PAUSED'] } },
    });
  }
}

/** Adaptador Prisma del catálogo de planes. */
@Injectable()
export class PrismaPlanRepository implements PlanRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async findByCode(code: string): Promise<PlanSummary | null> {
    const plan = await this.prisma.plan.findUnique({
      where: { code: code as 'FREE' | 'BASE' | 'PRO' },
    });
    return plan ? toPlan(plan) : null;
  }
}
