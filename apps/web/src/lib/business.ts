import { getJson, patchJson } from './api';

/** Tipos del contrato E2 (negocio, plan y suscripción). */

export const AMVA_CITY_LABELS = {
  MEDELLIN: 'Medellín',
  BELLO: 'Bello',
  ITAGUI: 'Itagüí',
  ENVIGADO: 'Envigado',
  SABANETA: 'Sabaneta',
  LA_ESTRELLA: 'La Estrella',
  CALDAS: 'Caldas',
  COPACABANA: 'Copacabana',
  GIRARDOTA: 'Girardota',
  BARBOSA: 'Barbosa',
} as const;

export type AmvaCity = keyof typeof AMVA_CITY_LABELS;

export const AMVA_CITIES = Object.keys(AMVA_CITY_LABELS) as AmvaCity[];

export interface Plan {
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
}

export interface Subscription {
  id: string;
  status: 'TRIALING' | 'ACTIVE' | 'SUSPENDED' | 'EXPIRED' | 'CANCELLED';
  currentPeriodStart: string;
  currentPeriodEnd: string;
  plan: Plan;
}

export interface Business {
  id: string;
  name: string;
  slug: string;
  city: AmvaCity;
  addressLine: string;
  whatsapp: string;
  /** Identidad pública de la tienda (F1/F2 de tiendas digitales). */
  description: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  status: 'APPROVED' | 'SUSPENDED';
  verticalId: string;
  verticalName: string;
  flaggedForReview: boolean;
  /** Identificación del oferente; solo la ven el dueño y administración. */
  legal?: LegalProfileView;
  createdAt: string;
}

export interface MyBusiness {
  business: Business;
  membershipRole: 'OWNER' | 'MANAGER' | 'STAFF';
  subscription: Subscription | null;
}

export interface AdminBusiness extends Business {
  owner: { id: string; name: string; email: string } | null;
  subscriptionStatus: Subscription['status'] | null;
  planName: string | null;
}

export type LegalReviewStatus = 'PENDING' | 'REVIEWED' | 'OBSERVED';

export interface LegalProfileView {
  sellerType: 'NATURAL' | 'LEGAL';
  sellerFormality: 'INFORMAL' | 'FORMAL_RUT';
  legalName: string | null;
  legalIdType: 'CC' | 'CE' | 'PASSPORT' | 'NIT' | null;
  legalIdNumber: string | null;
  rutNumber: string | null;
  notificationAddress: string | null;
  notificationPhone: string | null;
  legalReviewStatus: LegalReviewStatus;
  legalReviewNote: string | null;
  legalReviewedAt: string | null;
}

export const LEGAL_REVIEW_LABELS: Record<LegalReviewStatus, string> = {
  PENDING: 'Pendiente de revisión',
  REVIEWED: 'Verificado',
  OBSERVED: 'Con observaciones',
};

export const LEGAL_ID_TYPE_LABELS: Record<string, string> = {
  CC: 'Cédula de ciudadanía',
  CE: 'Cédula de extranjería',
  PASSPORT: 'Pasaporte',
  NIT: 'NIT',
};

export function fetchAdminBusiness(id: string): Promise<AdminBusiness> {
  return getJson<AdminBusiness>(`/admin/businesses/${id}`);
}

export function reviewAdminBusinessLegal(
  id: string,
  status: 'REVIEWED' | 'OBSERVED',
  note: string | null,
): Promise<AdminBusiness> {
  return patchJson<AdminBusiness>(`/admin/businesses/${id}/legal-review`, { status, note });
}

const STATUS_LABELS: Record<Subscription['status'], string> = {
  TRIALING: 'Prueba',
  ACTIVE: 'Activa',
  SUSPENDED: 'Suspendida',
  EXPIRED: 'Vencida',
  CANCELLED: 'Cancelada',
};

export function subscriptionLabel(subscription: Subscription | null): string {
  if (!subscription) return 'Sin suscripción';
  return `Plan ${subscription.plan.name} · ${STATUS_LABELS[subscription.status]}`;
}

/** «Vence el 12 de enero de 2027» a partir de una fecha ISO. */
export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(iso));
}

export function cityLabel(city: AmvaCity): string {
  return AMVA_CITY_LABELS[city] ?? city;
}
