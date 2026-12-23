// Birko TASK-052 — the libraries publish TypeScript SOURCE and import each other with the TypeScript convention,
// './x.js' naming './x.ts'. Node strips the types itself (24+) but resolves the specifier as written, so this maps a
// relative '.js' import to the '.ts' file beside it when only the TypeScript exists. Nothing else is rewritten.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export async function resolve(specifier, context, next) {
  if (/^\.{1,2}\//.test(specifier) && specifier.endsWith('.js') && context.parentURL?.startsWith('file:')) {
    const ts = new URL(specifier.replace(/\.js$/, '.ts'), context.parentURL);
    if (existsSync(fileURLToPath(ts))) return next(ts.href, context);
  }
  return next(specifier, context);
}
