import { renderToStaticMarkup } from 'react-dom/server';

import { Markdown } from '../src/components/markdown';
import { LEGAL_PAGES } from '../src/lib/legal-content';

describe('documentos legales publicados', () => {
  it('expone los cuatro documentos con versión explícita', () => {
    expect(LEGAL_PAGES.map((page) => page.slug)).toEqual([
      'terminos',
      'privacidad',
      'comerciantes',
      'productos-prohibidos',
    ]);
    for (const page of LEGAL_PAGES) {
      expect(page.version).toMatch(/^\d+\.\d+$/);
      expect(page.file.endsWith('.md')).toBe(true);
    }
  });

  it('renderiza títulos, listas, negrita y enlaces sin HTML crudo', () => {
    const html = renderToStaticMarkup(
      <Markdown
        markdown={
          '# Título\n\nTexto con **negrita** y [enlace](/legal/privacidad).\n\n- uno\n- dos\n'
        }
      />,
    );

    expect(html).toContain('<h1');
    expect(html).toContain('<strong>negrita</strong>');
    expect(html).toContain('href="/legal/privacidad"');
    expect(html).toContain('<li>uno</li>');
  });

  it('escapa HTML embebido en lugar de interpretarlo', () => {
    const html = renderToStaticMarkup(
      <Markdown markdown={'Antes <script>alert(1)</script> después'} />,
    );

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });
});
