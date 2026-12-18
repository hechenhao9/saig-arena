// Export the 3 sample reports as A4 PDFs (via Edge CDP Page.printToPDF, offline file://).
// Usage: node scripts/pdf.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch, sleep } from './cdp.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const INDEX = pathToFileURL(join(ROOT, 'index.html')).href;
const OUT = join(ROOT, '样例报告');
mkdirSync(OUT, { recursive: true });

const SAMPLES = [
  { id: 'huachen', name: '华辰精密部件' },
  { id: 'qian', name: '栖岸便利' },
  { id: 'qinghe', name: '清禾财税咨询' },
];

const page = await launch({ width: 1100, height: 1400, port: 9363 });
try {
  for (const s of SAMPLES) {
    await page.goto(`${INDEX}?demo=report&sample=${s.id}`, 1400);
    await page.waitFor("document.querySelector('#reportBody .report')");
    const info = await page.eval(`(function(){
      var r=document.querySelector('#reportBody .report');
      return {name:(r&&r.querySelector('h1'))?r.querySelector('h1').innerText:'', view:document.body.getAttribute('data-view'), h:document.documentElement.scrollHeight};
    })()`);
    const res = await page.send('Page.printToPDF', {
      printBackground: true, preferCSSPageSize: false, paperWidth: 8.27, paperHeight: 11.69,
      marginTop: 0.4, marginBottom: 0.45, marginLeft: 0.4, marginRight: 0.4, displayHeaderFooter: false,
    });
    const buf = Buffer.from(res.data, 'base64');
    const file = join(OUT, `${s.name}-AI转型诊断.pdf`);
    writeFileSync(file, buf);
    console.log(JSON.stringify({ file, bytes: buf.length, view: info.view, title: info.name.slice(0, 40) }));
  }
} finally {
  await page.close();
}
