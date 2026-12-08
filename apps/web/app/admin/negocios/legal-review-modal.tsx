'use client';

import { useEffect, useState } from 'react';

import { ApiError } from '../../../src/lib/api';
import {
  fetchAdminBusiness,
  LEGAL_ID_TYPE_LABELS,
  LEGAL_REVIEW_LABELS,
  reviewAdminBusinessLegal,
  type AdminBusiness,
} from '../../../src/lib/business';
import { Modal } from '../../../src/components/modal';
import { Banner, buttonStyles, cx, Field, inputStyles } from '../../../src/components/taxonomy-ui';

const TONE: Record<string, string> = {
  PENDING: 'bg-amber-50 text-amber-800',
  REVIEWED: 'bg-emerald-50 text-emerald-700',
  OBSERVED: 'bg-red-50 text-red-700',
};

export function LegalReviewModal({
  businessId,
  businessName,
  onClose,
  onReviewed,
}: {
  businessId: string;
  businessName: string;
  onClose: () => void;
  onReviewed: () => void;
}): React.ReactElement {
  const [detail, setDetail] = useState<AdminBusiness | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<'REVIEWED' | 'OBSERVED' | null>(null);

  useEffect(() => {
    let active = true;
    fetchAdminBusiness(businessId)
      .then((row) => {
        if (active) setDetail(row);
      })
      .catch((cause: unknown) => {
        if (active)
          setError(cause instanceof ApiError ? cause.message : 'No se pudo cargar la ficha.');
      });
    return () => {
      active = false;
    };
  }, [businessId]);

  const legal = detail?.legal ?? null;

  async function review(status: 'REVIEWED' | 'OBSERVED'): Promise<void> {
    if (status === 'OBSERVED' && note.trim().length < 5) {
      setError('Explica en una nota qué falta o qué debe corregir el negocio.');
      return;
    }
    setBusy(status);
    setError(null);
    try {
      await reviewAdminBusinessLegal(businessId, status, note.trim() || null);
      onReviewed();
      onClose();
    } catch (cause: unknown) {
      setError(cause instanceof ApiError ? cause.message : 'No se pudo guardar la revisión.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <Modal
      open
      title={`Revisión legal · ${businessName}`}
      description="Compara los datos declarados con el documento del titular. No guardamos copias de documentos: solo el resultado de la revisión."
      onClose={onClose}
      footer={
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className={buttonStyles('secondary')}>
            Cerrar
          </button>
          <button
            type="button"
            onClick={() => void review('OBSERVED')}
            disabled={busy !== null || !legal}
            className={buttonStyles('secondary')}
          >
            {busy === 'OBSERVED' ? 'Guardando…' : 'Pedir correcciones'}
          </button>
          <button
            type="button"
            onClick={() => void review('REVIEWED')}
            disabled={busy !== null || !legal}
            className={buttonStyles('primary')}
          >
            {busy === 'REVIEWED' ? 'Guardando…' : 'Marcar verificado'}
          </button>
        </div>
      }
    >
      {error ? <Banner tone="error" message={error} /> : null}
      {!detail && !error ? <p className="text-sm text-stone-600">Cargando ficha…</p> : null}

      {legal ? (
        <div className="space-y-4 text-sm">
          <div className="flex items-center gap-2">
            <span className={cx('rounded px-2 py-0.5 text-xs', TONE[legal.legalReviewStatus])}>
              {LEGAL_REVIEW_LABELS[legal.legalReviewStatus]}
            </span>
            {legal.legalReviewedAt ? (
              <span className="text-xs text-stone-500">
                Revisado el {new Date(legal.legalReviewedAt).toLocaleDateString('es-CO')}
              </span>
            ) : null}
          </div>

          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-stone-500">Titular</dt>
              <dd className="font-medium text-stone-900">{legal.legalName ?? 'Sin diligenciar'}</dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500">Tipo de vendedor</dt>
              <dd className="text-stone-800">
                {legal.sellerType === 'LEGAL' ? 'Persona jurídica' : 'Persona natural'} ·{' '}
                {legal.sellerFormality === 'FORMAL_RUT' ? 'con RUT' : 'sin RUT'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500">Documento</dt>
              <dd className="text-stone-800">
                {legal.legalIdType
                  ? `${LEGAL_ID_TYPE_LABELS[legal.legalIdType] ?? legal.legalIdType} `
                  : ''}
                {legal.legalIdNumber ?? '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500">RUT</dt>
              <dd className="text-stone-800">{legal.rutNumber ?? 'No declarado'}</dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500">Dirección de notificación</dt>
              <dd className="text-stone-800">{legal.notificationAddress ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500">Teléfono de notificación</dt>
              <dd className="text-stone-800">{legal.notificationPhone ?? '—'}</dd>
            </div>
          </dl>

          {legal.legalReviewNote ? (
            <div className="rounded-md bg-stone-50 p-3 text-xs text-stone-700">
              <p className="font-semibold text-stone-800">Última nota</p>
              <p className="mt-1">{legal.legalReviewNote}</p>
            </div>
          ) : null}

          <Field
            id="legal-review-note"
            label="Nota de revisión"
            hint="Obligatoria si pides correcciones. No escribas números de documento completos."
          >
            <textarea
              id="legal-review-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={500}
              className={cx(inputStyles, 'min-h-20 resize-y')}
              placeholder="Ej.: la cédula no coincide con el nombre del titular."
            />
          </Field>
        </div>
      ) : null}
    </Modal>
  );
}
