import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

import {
  BUSINESS_ACCEPTANCE_DOCUMENTS,
  LEGAL_DOCUMENTS,
  findLegalDocument,
} from '../src/modules/businesses/domain/legal-documents.js';

/**
 * Los hashes de `legal-documents.ts` son la evidencia de qué versión aceptó cada
 * negocio. Si alguien edita un documento sin subir la versión y el hash, esta
 * prueba falla: es el recordatorio de que hay que versionar el texto.
 */
const DOCS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'docs', 'legal');

function sha256Lf(path: string): string {
  const content = readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
  return createHash('sha256').update(content, 'utf8').digest('hex');
}

describe('documentos legales versionados', () => {
  it.each(LEGAL_DOCUMENTS.map((document) => [document.type, document] as const))(
    'el hash de %s coincide con docs/legal/%s',
    (_type, document) => {
      const actual = sha256Lf(join(DOCS_DIR, document.file));
      expect(actual).toBe(document.contentHash);
    },
  );

  it('los tres documentos de aceptación existen en el catálogo', () => {
    for (const type of BUSINESS_ACCEPTANCE_DOCUMENTS) {
      expect(() => findLegalDocument(type)).not.toThrow();
    }
    expect(BUSINESS_ACCEPTANCE_DOCUMENTS).toHaveLength(3);
  });

  it('cada documento declara la versión vigente', () => {
    for (const document of LEGAL_DOCUMENTS) {
      expect(document.version).toMatch(/^\d+\.\d+$/);
    }
  });
});

