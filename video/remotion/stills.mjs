// node stills.mjs 3,10,20 → out/stills/s_XXX.png (seconds)
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
import path from 'node:path';
import fs from 'node:fs';
fs.mkdirSync('out/stills', {recursive: true});
const secs = (process.argv[2] || '3').split(',').map(Number);
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts')});
const composition = await selectComposition({serveUrl, id: 'ForensicExplainer'});
for (const s of secs) {
  await renderStill({composition, serveUrl, frame: Math.round(s * 30), output: `out/stills/s_${String(s).padStart(6, '0')}.png`, scale: 0.5});
  process.stdout.write(`${s} `);
}
console.log('done');
