/**
 * Documentos legales cuya aceptación registra la plataforma (D-46).
 *
 * La fuente de verdad es `docs/legal/*.md`. El hash SHA-256 se calcula sobre el
 * contenido normalizado a LF; la prueba `legal-documents.spec.ts` verifica que
 * siga coincidiendo, de modo que editar un documento obliga a actualizar aquí.
 */
export type LegalDocumentType = 'TERMS' | 'MERCHANT_AGREEMENT' | 'PRIVACY';

export interface LegalDocumentMeta {
  type: LegalDocumentType;
  file: string;
  version: string;
  contentHash: string;
}

export const LEGAL_DOCUMENT_VERSION = '1.0';

export const LEGAL_DOCUMENTS: readonly LegalDocumentMeta[] = [
  {
    type: 'TERMS',
    file: 'terminos-y-condiciones.md',
    version: LEGAL_DOCUMENT_VERSION,
    contentHash: '4a5307944c598c633d6a9f2c8164ce0669a0d95fa6c0d517612c1f752260ad05',
  },
  {
    type: 'MERCHANT_AGREEMENT',
    file: 'acuerdo-comerciantes.md',
    version: LEGAL_DOCUMENT_VERSION,
    contentHash: '1af4e74cddb948e22d070d3219d5233eea17e94743ea6553a48f4d1153669c5c',
  },
  {
    type: 'PRIVACY',
    file: 'politica-de-privacidad.md',
    version: LEGAL_DOCUMENT_VERSION,
    contentHash: '922618e6f138371e8e0c377c88bc1f6d365b2eacf455eed76b9795b4045b2ba2',
  },
];

/** Documentos que el registro de un negocio debe aceptar. */
export const BUSINESS_ACCEPTANCE_DOCUMENTS: readonly LegalDocumentType[] = [
  'TERMS',
  'MERCHANT_AGREEMENT',
  'PRIVACY',
];

export function findLegalDocument(type: LegalDocumentType): LegalDocumentMeta {
  const document = LEGAL_DOCUMENTS.find((item) => item.type === type);
  if (!document) throw new Error(`Documento legal no configurado: ${type}`);
  return document;
}
