// Optional developer-only test. Use Node 24 and @napi-rs/canvas with the receipts folder.
import fs from 'node:fs';
import { DOMMatrix, Path2D, ImageData, createCanvas } from '@napi-rs/canvas';
Uint8Array.prototype.toHex ??= function () {return Buffer.from(this).toString("hex")};
Object.assign(globalThis, {DOMMatrix, Path2D, ImageData});
const reader = await import('../apps/web/src/pdf/documents.js');
const dir = 'research/training/datasets/pilot/receipts/';
const rows = fs.readFileSync(dir+'labels.csv','utf8').trim().split(/\r?\n/).slice(1);
const issues = [];
for (const line of rows) {
  const [name, scenario, ...expected] = line.split(',');
  const file = new File([fs.readFileSync(dir+name)], name, {type:'application/pdf'});
  const {doc,report} = await reader.inspect(file, ()=>{}, ()=>{}, ()=>true);
  const p = report.pages[0];
  const result = [p.math ? (p.math.matches?'pass':'fail') : 'skip', Number(p.markup.length>0),
    Number(p.findings.some(t=>t.includes('Invisible'))), Number(!p.characters && p.images>0)];
  if (String(result)!==String(expected)) issues.push([name,result,expected]);
  if (scenario === 'raster') {
    globalThis.document = { createElement: () => createCanvas(1, 1) };
    const pixels = await reader.pagePixels(doc,1);
    delete globalThis.document;
    if (pixels.length !== 224*224*4 || !pixels.some(v => v < 180))
      throw Error('Missing raster data');
  }
  await doc.destroy();
}
console.log('Receipt cases', rows.length, 'failures', issues.length, issues.slice(0,3));
if (issues.length || rows.length !== 120) process.exitCode=1;
