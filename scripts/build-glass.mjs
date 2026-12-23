#!/usr/bin/env node
// Lasinapit (Dev-kokeilu, 22.12.2026): kokoaa glass/aurora-glass.src.js + liquid-glass-web-react (MIT) yhdeksi
// tiedostoksi lib/aurora-glass.js (IIFE, globaali AuroraGlass). Sovellus lataa sen vain, kun html.glass on päällä.
// Aja lähteen tai riippuvuuden muuttuessa: node scripts/build-glass.mjs   (kehitysriippuvuudet: esbuild, liquid-glass-web-react)
import {build} from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lic = fs.readFileSync(path.join(ROOT, 'glass', 'LICENSE-liquid-glass-web-react.txt'), 'utf8').trim();
await build({
  entryPoints: [path.join(ROOT, 'glass', 'aurora-glass.src.js')],
  outfile: path.join(ROOT, 'lib', 'aurora-glass.js'),
  bundle: true, minify: true, format: 'iife', globalName: 'AuroraGlass', target: ['safari15', 'chrome100'],
  banner: {js: '/* Aurora Atlas lasinapit (Dev-kokeilu). Lähde glass/aurora-glass.src.js.\n * Sisältää liquid-glass-web-react 0.1.1:\n' +
    lic.split('\n').map(l => ' * ' + l).join('\n') + '\n */'},
  legalComments: 'none',
  alias: {'react': path.join(ROOT, 'glass', 'react-stub.js'), 'react/jsx-runtime': path.join(ROOT, 'glass', 'react-stub.js')},
});
console.log('lib/aurora-glass.js', Math.round(fs.statSync(path.join(ROOT, 'lib', 'aurora-glass.js')).size / 1024), 'kt');
