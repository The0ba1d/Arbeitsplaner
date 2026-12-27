// Baut die fertige Version für Steam: node bauen.mjs [win32|linux|darwin] …
import { packager } from '@electron/packager';
import { cpSync, rmSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), game = join(here, 'spiel'), plats = process.argv.slice(2);
rmSync(game, { recursive: true, force: true });
for (const f of ['index.html', 'js', 'css', 'fonts', 'vendor']) cpSync(join(here, '..', f), join(game, f), { recursive: true });
try {
  const out = await packager({ dir: here, out: join(here, 'fertig'), overwrite: true, name: 'Reel in the Moon', executableName: 'ReelInTheMoon', platform: plats.length ? plats : ['win32'], arch: 'x64', appVersion: JSON.parse(readFileSync(join(here, 'package.json'))).version, asar: { unpack: '**/steamworks.js/dist/**' }, ignore: f => /^\/(fertig|bauen\.mjs|STEAMWORKS\.md|\.gitignore|package-lock\.json)/.test(f) || (f.startsWith('/node_modules/') && !f.startsWith('/node_modules/steamworks.js')) });
  for (const o of out) try { for (const l of readdirSync(join(o, 'locales'))) if (!/^(de|en-US)\.pak$/.test(l)) rmSync(join(o, 'locales', l)); } catch { /* macOS legt Sprachen anders ab */ }
  console.log('Fertig:\n' + out.join('\n'));
} finally { rmSync(game, { recursive: true, force: true }); }
