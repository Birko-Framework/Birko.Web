// Loaded with `node --import ./test/register.mjs --test …` (the root package.json's `test` script).
import { register } from 'node:module';

register('./resolve-ts.mjs', import.meta.url);
