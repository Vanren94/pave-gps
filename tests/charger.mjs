import fs from 'node:fs'; import zlib from 'node:zlib'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { lirePaquet } from '../site/js/paquet.js';
const ici = path.dirname(fileURLToPath(import.meta.url));
export const paquet = (n) => { const b = zlib.gunzipSync(fs.readFileSync(path.join(ici, '../site/data', n))); return lirePaquet(new Uint8Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))); };
