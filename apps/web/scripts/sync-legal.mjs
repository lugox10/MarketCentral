#!/usr/bin/env node
/**
 * Copia los documentos legales canónicos de `docs/legal/` a `content/legal/`
 * para que Next pueda renderizarlos en las páginas públicas.
 *
 * La fuente de verdad es `docs/legal/`. Este script no transforma el texto.
 */
import { cpSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const appRoot = resolve(here, '..');
const source = resolve(appRoot, '../../docs/legal');
const target = join(appRoot, 'content/legal');

if (!existsSync(source)) {
  console.error(`No existe la carpeta de documentos legales: ${source}`);
  process.exit(1);
}

mkdirSync(target, { recursive: true });

const files = readdirSync(source).filter(
  (file) => file.endsWith('.md') && file !== 'README.md',
);
for (const file of files) {
  cpSync(join(source, file), join(target, file));
}

console.log(`Documentos legales sincronizados: ${files.join(', ')}`);
