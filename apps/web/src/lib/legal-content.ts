import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Documentos legales publicados en el sitio.
 *
 * `version` debe coincidir con la versión de `apps/api/src/modules/businesses/domain/legal-documents.ts`:
 * es la que queda registrada cuando un negocio acepta el texto.
 */
export interface LegalPage {
  slug: string;
  file: string;
  title: string;
  description: string;
  version: string;
  updatedAt: string;
}

export const LEGAL_PAGES: LegalPage[] = [
  {
    slug: 'terminos',
    file: 'terminos-y-condiciones.md',
    title: 'Términos y Condiciones',
    description:
      'Reglas de uso del marketplace, responsabilidades de compradores y negocios, y límites de la plataforma.',
    version: '1.0',
    updatedAt: '8 de diciembre de 2026',
  },
  {
    slug: 'privacidad',
    file: 'politica-de-privacidad.md',
    title: 'Política de Privacidad',
    description:
      'Qué datos personales trata MarketCentral, para qué, cuánto tiempo los conserva y cómo ejercer tus derechos.',
    version: '1.0',
    updatedAt: '8 de diciembre de 2026',
  },
  {
    slug: 'comerciantes',
    file: 'acuerdo-comerciantes.md',
    title: 'Acuerdo de Comerciantes',
    description:
      'Condiciones que acepta un negocio al vender: identificación, contenido, artículos prohibidos y procedencia lícita.',
    version: '1.0',
    updatedAt: '8 de diciembre de 2026',
  },
  {
    slug: 'productos-prohibidos',
    file: 'politica-productos-prohibidos.md',
    title: 'Productos prohibidos',
    description:
      'Lista de artículos que no se pueden publicar en MarketCentral y cómo se aplica la moderación.',
    version: '1.0',
    updatedAt: '8 de diciembre de 2026',
  },
];

export const LEGAL_PAGE_BY_SLUG = new Map(LEGAL_PAGES.map((page) => [page.slug, page]));

/** Lee el Markdown de un documento. Only server-side: usa el sistema de archivos. */
export function readLegalPage(slug: string): { page: LegalPage; markdown: string } | null {
  const page = LEGAL_PAGE_BY_SLUG.get(slug);
  if (!page) return null;
  try {
    const markdown = readFileSync(
      join(process.cwd(), 'content', 'legal', page.file),
      'utf8',
    ).replace(/\r\n/g, '\n');
    return { page, markdown };
  } catch {
    // Si el archivo no viaja en el despliegue, no rompemos la página: se avisa.
    return {
      page,
      markdown:
        'El texto de este documento no está disponible en este despliegue. Escríbenos para entregártelo.',
    };
  }
}
