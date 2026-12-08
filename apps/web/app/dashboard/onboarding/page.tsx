'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { ApiError, postJson } from '../../../src/lib/api';
import {
  AMVA_CITIES,
  AMVA_CITY_LABELS,
  type AmvaCity,
  type MyBusiness,
} from '../../../src/lib/business';
import { fetchVerticals, type Vertical } from '../../../src/lib/taxonomy';

const INITIAL = {
  verticalId: '',
  name: '',
  city: 'MEDELLIN' as AmvaCity,
  addressLine: '',
  whatsapp: '',
  sellerType: 'NATURAL',
  sellerFormality: 'INFORMAL',
  legalName: '',
  legalIdType: 'CC',
  legalIdNumber: '',
  notificationAddress: '',
  notificationPhone: '',
  acceptTerms: false,
};

const ERROR_MESSAGES: Record<string, string> = {
  WHATSAPP_TAKEN: 'Ese WhatsApp ya está registrado en esta vertical.',
  DUPLICATE_BUSINESS: 'Ya existe un negocio con ese nombre y esa dirección en esta vertical.',
  OWNER_LIMIT_REACHED: 'Llegaste al máximo de 3 negocios por persona.',
  NEW_BUSINESS_TOO_SOON: 'Debes esperar 24 horas antes de crear otro negocio.',
  SIGNUPS_CLOSED: 'Las altas están cerradas por ahora. Escríbenos para una invitación.',
  VERTICAL_NOT_FOUND: 'La vertical seleccionada no existe.',
  VERTICAL_INACTIVE: 'La vertical seleccionada no está disponible.',
  ALREADY_HAS_BUSINESS: 'Ya tienes un negocio. Te llevamos a su panel.',
  INVALID_LEGAL_NAME: 'Escribe el nombre completo del titular tal como aparece en su documento.',
  INVALID_LEGAL_ID: 'Revisa el número de documento: no tiene un formato válido.',
  INVALID_NOTIFICATION_ADDRESS: 'Escribe una dirección de notificación de al menos 5 caracteres.',
  INVALID_NOTIFICATION_PHONE: 'Escribe un teléfono de notificación de al menos 7 dígitos.',
  LEGAL_PROFILE_INCOMPLETE: 'Completa la identificación legal para continuar.',
  TERMS_NOT_ACCEPTED: 'Debes aceptar los términos y el acuerdo de comerciantes.',
};

export default function OnboardingPage(): React.ReactElement {
  const router = useRouter();
  const [form, setForm] = useState(INITIAL);
  const [verticals, setVerticals] = useState<Vertical[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchVerticals()
      .then((items) => {
        if (!active) return;
        const available = items.filter((item) => item.isActive !== false);
        setVerticals(available);
        setForm((current) => ({
          ...current,
          verticalId: current.verticalId || (available[0]?.id ?? ''),
        }));
      })
      .catch(() => {
        if (active) setError('No se pudieron cargar las verticales disponibles.');
      });
    return () => {
      active = false;
    };
  }, []);

  function update<K extends keyof typeof INITIAL>(key: K, value: (typeof INITIAL)[K]): void {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    if (!form.acceptTerms) {
      setError(ERROR_MESSAGES.TERMS_NOT_ACCEPTED ?? null);
      return;
    }
    setSaving(true);
    try {
      await postJson<MyBusiness>('/businesses', {
        verticalId: form.verticalId,
        name: form.name,
        city: form.city,
        addressLine: form.addressLine.trim(),
        whatsapp: form.whatsapp,
        legal: {
          sellerType: form.sellerType,
          sellerFormality: form.sellerFormality,
          legalName: form.legalName.trim(),
          legalIdType: form.legalIdType,
          legalIdNumber: form.legalIdNumber.trim(),
          notificationAddress: form.notificationAddress.trim() || form.addressLine.trim(),
          notificationPhone: form.notificationPhone.trim() || form.whatsapp,
        },
        acceptTerms: true,
      });
      router.replace('/dashboard/negocio');
    } catch (cause: unknown) {
      if (cause instanceof ApiError && cause.status === 401) {
        router.replace('/login');
        return;
      }
      if (cause instanceof ApiError && cause.code && ERROR_MESSAGES[cause.code]) {
        const mapped = ERROR_MESSAGES[cause.code];
        if (cause.code === 'ALREADY_HAS_BUSINESS') {
          router.replace('/dashboard/negocio');
          return;
        }
        setError(mapped ?? cause.message);
        return;
      }
      if (cause instanceof ApiError && cause.status === 409) {
        router.replace('/dashboard/negocio');
        return;
      }
      setError(cause instanceof ApiError ? cause.message : 'No se pudo crear el negocio.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl px-6 py-12">
      <h1 className="text-2xl font-semibold text-stone-900">Crea tu negocio</h1>
      <p className="mt-1 text-sm text-stone-600">
        Con estos datos aparecerás en el catálogo público. Empiezas con el plan Free y solo puedes
        tener un negocio por vertical.
      </p>

      <form onSubmit={(event) => void submit(event)} className="mt-8 space-y-5">
        <div>
          <label htmlFor="verticalId" className="block text-sm font-medium text-stone-800">
            Vertical
          </label>
          <select
            id="verticalId"
            name="verticalId"
            required
            value={form.verticalId}
            onChange={(event) => update('verticalId', event.target.value)}
            className="mt-1 w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm"
          >
            {verticals.length === 0 ? <option value="">Cargando…</option> : null}
            {verticals.map((vertical) => (
              <option key={vertical.id} value={vertical.id}>
                {vertical.name}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-stone-500">
            Cada vertical se factura por separado y tiene su propio catálogo.
          </p>
        </div>

        <div>
          <label htmlFor="name" className="block text-sm font-medium text-stone-800">
            Nombre del negocio
          </label>
          <input
            id="name"
            name="name"
            required
            minLength={2}
            maxLength={80}
            value={form.name}
            onChange={(event) => update('name', event.target.value)}
            className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2 text-sm"
            placeholder="Prendería La 70"
          />
        </div>

        <div>
          <label htmlFor="city" className="block text-sm font-medium text-stone-800">
            Municipio
          </label>
          <select
            id="city"
            name="city"
            value={form.city}
            onChange={(event) => update('city', event.target.value as AmvaCity)}
            className="mt-1 w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm"
          >
            {AMVA_CITIES.map((city) => (
              <option key={city} value={city}>
                {AMVA_CITY_LABELS[city]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="addressLine" className="block text-sm font-medium text-stone-800">
            Dirección
          </label>
          <input
            id="addressLine"
            name="addressLine"
            required
            minLength={5}
            maxLength={160}
            value={form.addressLine}
            onChange={(event) => update('addressLine', event.target.value)}
            className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2 text-sm"
            placeholder="Calle 70 # 45-12, local 3"
          />
          <p className="mt-1 text-xs text-stone-500">
            Obligatoria: nos ayuda a evitar negocios duplicados.
          </p>
        </div>

        <div>
          <label htmlFor="whatsapp" className="block text-sm font-medium text-stone-800">
            WhatsApp comercial
          </label>
          <input
            id="whatsapp"
            name="whatsapp"
            required
            inputMode="tel"
            value={form.whatsapp}
            onChange={(event) => update('whatsapp', event.target.value)}
            className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2 text-sm"
            placeholder="3001234567"
          />
          <p className="mt-1 text-xs text-stone-500">
            Celular colombiano de 10 dígitos; se guarda como +57… y es único por vertical.
          </p>
        </div>

        <section className="space-y-4 rounded-lg border border-stone-200 bg-stone-50/60 p-4">
          <div>
            <h2 className="text-sm font-semibold text-stone-900">
              Identificación legal del titular
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              La exige el artículo 53 de la Ley 1480 de 2011. No se muestra en tu perfil público:
              solo la ve el equipo de MarketCentral para verificar el negocio.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="sellerType" className="block text-sm font-medium text-stone-800">
                Tipo de vendedor
              </label>
              <select
                id="sellerType"
                name="sellerType"
                value={form.sellerType}
                onChange={(event) => update('sellerType', event.target.value)}
                className="mt-1 w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm"
              >
                <option value="NATURAL">Persona natural</option>
                <option value="LEGAL">Persona jurídica</option>
              </select>
            </div>
            <div>
              <label htmlFor="sellerFormality" className="block text-sm font-medium text-stone-800">
                Formalidad
              </label>
              <select
                id="sellerFormality"
                name="sellerFormality"
                value={form.sellerFormality}
                onChange={(event) => update('sellerFormality', event.target.value)}
                className="mt-1 w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm"
              >
                <option value="INFORMAL">Aún no tengo RUT (vendedor informal)</option>
                <option value="FORMAL_RUT">Tengo RUT</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="legalName" className="block text-sm font-medium text-stone-800">
              Nombre completo o razón social
            </label>
            <input
              id="legalName"
              name="legalName"
              required
              minLength={3}
              maxLength={120}
              value={form.legalName}
              onChange={(event) => update('legalName', event.target.value)}
              className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2 text-sm"
              placeholder="Andrés Lugo"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="legalIdType" className="block text-sm font-medium text-stone-800">
                Tipo de documento
              </label>
              <select
                id="legalIdType"
                name="legalIdType"
                value={form.legalIdType}
                onChange={(event) => update('legalIdType', event.target.value)}
                className="mt-1 w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm"
              >
                <option value="CC">Cédula de ciudadanía</option>
                <option value="CE">Cédula de extranjería</option>
                <option value="PASSPORT">Pasaporte</option>
                <option value="NIT">NIT</option>
              </select>
            </div>
            <div>
              <label htmlFor="legalIdNumber" className="block text-sm font-medium text-stone-800">
                Número de documento
              </label>
              <input
                id="legalIdNumber"
                name="legalIdNumber"
                required
                minLength={5}
                maxLength={20}
                value={form.legalIdNumber}
                onChange={(event) => update('legalIdNumber', event.target.value)}
                className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2 text-sm"
                placeholder="1023456789"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="notificationAddress"
                className="block text-sm font-medium text-stone-800"
              >
                Dirección de notificación
              </label>
              <input
                id="notificationAddress"
                name="notificationAddress"
                maxLength={160}
                value={form.notificationAddress}
                onChange={(event) => update('notificationAddress', event.target.value)}
                className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2 text-sm"
                placeholder={form.addressLine || 'Calle 70 # 45-12, local 3'}
              />
              <p className="mt-1 text-xs text-stone-500">
                Si la dejas vacía usamos la dirección del negocio.
              </p>
            </div>
            <div>
              <label
                htmlFor="notificationPhone"
                className="block text-sm font-medium text-stone-800"
              >
                Teléfono de notificación
              </label>
              <input
                id="notificationPhone"
                name="notificationPhone"
                inputMode="tel"
                maxLength={20}
                value={form.notificationPhone}
                onChange={(event) => update('notificationPhone', event.target.value)}
                className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2 text-sm"
                placeholder={form.whatsapp || '3001234567'}
              />
              <p className="mt-1 text-xs text-stone-500">
                Si lo dejas vacío usamos el WhatsApp comercial.
              </p>
            </div>
          </div>

          <label className="flex items-start gap-3 rounded-lg border border-stone-200 bg-white p-3 text-xs text-stone-700">
            <input
              type="checkbox"
              checked={form.acceptTerms}
              onChange={(event) => update('acceptTerms', event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-stone-300 text-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
            />
            <span>
              Declaro que la información es veraz y acepto los{' '}
              <a
                href="/legal/terminos"
                target="_blank"
                rel="noreferrer"
                className="text-brand-700 underline underline-offset-2"
              >
                Términos y Condiciones
              </a>{' '}
              y el{' '}
              <a
                href="/legal/comerciantes"
                target="_blank"
                rel="noreferrer"
                className="text-brand-700 underline underline-offset-2"
              >
                Acuerdo de Comerciantes
              </a>
              , incluida la política de productos prohibidos.
            </span>
          </label>
        </section>

        {error ? (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={saving || form.verticalId === ''}
          className="w-full rounded-md bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800 disabled:opacity-60"
        >
          {saving ? 'Creando…' : 'Crear negocio'}
        </button>
      </form>
    </div>
  );
}
