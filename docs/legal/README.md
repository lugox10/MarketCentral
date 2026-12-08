# Documentos legales de MarketCentral

Esta carpeta es la **fuente única** de los textos legales que publica la aplicación.

| Documento | Archivo | Versión | Estado | Ruta pública |
| --- | --- | --- | --- | --- |
| Términos y Condiciones | `terminos-y-condiciones.md` | 1.0 | Borrador | `/legal/terminos` |
| Política de Privacidad | `politica-de-privacidad.md` | 1.0 | Borrador | `/legal/privacidad` |
| Acuerdo de Comerciantes | `acuerdo-comerciantes.md` | 1.0 | Borrador | `/legal/acuerdo-comerciantes` |
| Productos Prohibidos | `politica-productos-prohibidos.md` | 1.0 | Borrador | `/legal/productos-prohibidos` |

## Cómo se publican

El script `apps/web/scripts/sync-legal.mjs` copia estos archivos a `apps/web/content/legal/` antes del
build, y la aplicación los renderiza en las rutas indicadas. Así un cambio aquí se refleja en la web
sin duplicar el texto.

```bash
pnpm --filter @marketcentral/web legal:sync
```

## Cómo se versiona

1. Se edita el Markdown y se sube la versión (`1.0` → `1.1`) en la cabecera del documento.
2. Se actualiza `apps/api/src/modules/businesses/domain/legal-documents.ts` con la versión y el hash
   SHA-256 del archivo. La prueba `legal-documents.spec.ts` falla si el hash no coincide, lo que
   obliga a actualizarlo.
3. Las aceptaciones anteriores se conservan; una versión nueva puede exigir nueva aceptación.

## Estado

Los textos son **borradores** redactados con base en la Ley 1480 de 2011 (protección al consumidor y
portales de contacto) y la Ley 1581 de 2012 (protección de datos). **No sustituyen la revisión de un
abogado.** Antes de un lanzamiento comercial conviene:

- revisar la clasificación como portal de contacto (art. 53, Ley 1480);
- revisar el régimen de operadores de plataforma de la DIAN;
- completar los datos del responsable (nombre/razón social, NIT, domicilio, correo de privacidad);
- validar la política de conservación y el procedimiento de incidentes.
