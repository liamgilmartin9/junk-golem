// npm run build: makes index.html from src/ and data/, and copies it to dist/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildGame } from './build-game.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const html = buildGame(ROOT);
fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
for (const file of ['index.html', 'dist/index.html']) {
  fs.writeFileSync(path.join(ROOT, file), html);
  console.log(`Built ${file} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);
}
