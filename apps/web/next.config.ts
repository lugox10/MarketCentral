import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadEnvConfig } from '@next/env';
import type { NextConfig } from 'next';

/**
 * Web app de MarketCentral.
 *
 * Notas de bootstrap:
 * - El entorno vive en la raíz del monorepo (`.env`), no en `apps/web`, para que
 *   API y web lean el mismo archivo. `loadEnvConfig` con la raíz permite que
 *   `next dev`/`next build`/`next start` resuelvan `NEXT_PUBLIC_API_URL` igual
 *   que lo hace `@nestjs/config` en la API.
 * - `transpilePackages` permite consumir los paquetes del workspace escritos en TS.
 */
const here = path.dirname(fileURLToPath(import.meta.url));
loadEnvConfig(path.resolve(here, '../..'));

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Se incrusta en el bundle del servidor y del cliente: así `next start` no
  // depende de que la variable exista en el shell (Next solo lee `.env` de
  // `apps/web`, y el entorno de este monorepo vive en la raíz).
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001',
  },

  transpilePackages: ['@marketcentral/ui', '@marketcentral/api-client'],

  /**
   * Proxy del API para que el navegador hable con el mismo origen que la web.
   *
   * Motivo: la API vive en `onrender.com` y la web en `vercel.app`; son **sitios
   * distintos**, así que la cookie de sesión sería de terceros y el navegador la
   * descarta (SameSite=Lax no la envía en XHR cross-site). Al pasar por
   * `/backend/*`, el `Set-Cookie` lo recibe el dominio de la web y la sesión
   * funciona sin relajar la seguridad de la cookie.
   *
   * `API_PROXY_TARGET` permite apuntar a otro backend (staging, local). Si no
   * está definido se usa la API de producción como destino, para que el proxy
   * nunca quede desactivado por una variable olvidada: un rewrite ausente se
   * manifiesta como un 404 de Vercel y deja la web sin sesión.
   */
  async rewrites() {
    const target = (process.env.API_PROXY_TARGET ?? 'https://marketcentral-api.onrender.com')
      .trim()
      .replace(/\/+$/, '');
    return [{ source: '/backend/:path*', destination: `${target}/:path*` }];
  },
};

export default nextConfig;
