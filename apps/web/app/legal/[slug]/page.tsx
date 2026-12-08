import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Markdown } from '../../../src/components/markdown';
import { PublicShell } from '../../../src/components/public-shell';
import { LEGAL_PAGES, readLegalPage } from '../../../src/lib/legal-content';
import { SITE_URL } from '../../../src/lib/public-catalog';

export const dynamic = 'force-static';

export function generateStaticParams(): Array<{ slug: string }> {
  return LEGAL_PAGES.map((page) => ({ slug: page.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = LEGAL_PAGES.find((item) => item.slug === slug);
  if (!page) return { title: 'Documento no encontrado · MarketCentral' };
  return {
    title: `${page.title} · MarketCentral`,
    description: page.description,
    alternates: { canonical: `${SITE_URL}/legal/${page.slug}` },
    openGraph: {
      title: page.title,
      description: page.description,
      url: `${SITE_URL}/legal/${page.slug}`,
    },
  };
}

export default async function LegalPageView({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<React.ReactElement> {
  const { slug } = await params;
  const document = readLegalPage(slug);
  if (!document) notFound();

  const { page, markdown } = document;
  const others = LEGAL_PAGES.filter((item) => item.slug !== page.slug);

  return (
    <PublicShell fillViewport={false}>
      <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
        <nav aria-label="Migas de pan" className="text-xs text-stone-500">
          <Link href="/" className="hover:text-brand-700">
            Inicio
          </Link>
          <span className="mx-2">/</span>
          <span className="text-stone-700">Legal</span>
        </nav>

        <header className="mt-4 border-b border-stone-200 pb-6">
          <p className="text-xs font-medium tracking-wide text-stone-500 uppercase">Legal</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-stone-900">
            {page.title}
          </h1>
          <p className="mt-2 text-sm text-stone-600">{page.description}</p>
          <p className="mt-3 text-xs text-stone-500">
            Versión {page.version} · Actualizado el {page.updatedAt}
          </p>
        </header>

        <article className="mt-8">
          <Markdown markdown={markdown} />
        </article>

        <aside className="mt-10 rounded-xl border border-stone-200 bg-white p-5">
          <p className="text-sm font-semibold text-stone-900">Otros documentos legales</p>
          <ul className="mt-3 space-y-2 text-sm">
            {others.map((item) => (
              <li key={item.slug}>
                <Link
                  href={`/legal/${item.slug}`}
                  className="text-brand-700 underline underline-offset-2 hover:text-brand-800"
                >
                  {item.title}
                </Link>
              </li>
            ))}
          </ul>
        </aside>

        <p className="mt-6 text-xs text-stone-500">
          MarketCentral no intermedia en la compra: el pago se acuerda directamente con cada
          negocio. Este texto es un borrador operativo y no sustituye asesoría jurídica.
        </p>
      </main>
    </PublicShell>
  );
}
