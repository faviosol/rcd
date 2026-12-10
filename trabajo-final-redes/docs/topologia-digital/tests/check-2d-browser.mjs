// Comprobación local y exportación real mediante navegador instalado; sin dependencias.
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const output = resolve(root, 'evidencias/topologia/visualizacion-2d');
const executable = process.argv[2] ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const profile = await mkdtemp(join(tmpdir(), 'rcd-2d-browser-'));
console.log(`Perfil temporal (retirar al terminar): ${profile}`);
const browser = spawn(executable, ['--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--disable-sync', '--disable-background-networking', '--no-default-browser-check', '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
let ws, counter = 0, sessionId, browserError;
browser.on('error', error => { browserError = error; });
browser.stderr.on('data', () => {});
const pending = new Map(), exceptions = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function send(method, params = {}, session = sessionId) {
  const id = ++counter;
  return new Promise((ok, fail) => {
    const timer = setTimeout(() => { pending.delete(id); fail(new Error(`CDP agotado: ${method}`)); }, 20000);
    pending.set(id, { ok: value => { clearTimeout(timer); ok(value); }, fail: error => { clearTimeout(timer); fail(error); } });
    ws.send(JSON.stringify({ id, method, params, ...(session ? { sessionId: session } : {}) }));
  });
}
async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
try {
  let port;
  for (let i = 0; i < 100; i++) {
    if (browserError) throw browserError;
    try { port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).trim().split(/\r?\n/); break; } catch { await sleep(100); }
  }
  if (!port) throw new Error('Navegador no disponible en el plazo previsto.');
  ws = new WebSocket(`ws://127.0.0.1:${port[0]}${port[1]}`);
  ws.addEventListener('message', event => {
    const message = JSON.parse(event.data), item = pending.get(message.id);
    if (item) { pending.delete(message.id); message.error ? item.fail(new Error(JSON.stringify(message.error))) : item.ok(message.result); }
    else if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params);
  });
  await new Promise((ok, fail) => { ws.addEventListener('open', ok, { once: true }); ws.addEventListener('error', fail, { once: true }); });
  const target = await send('Target.createTarget', { url: 'about:blank' }, null);
  sessionId = (await send('Target.attachToTarget', { targetId: target.targetId, flatten: true }, null)).sessionId;
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Network.setBlockedURLs', { urls: ['http://*', 'https://*'] });
  for (const key of ['topologia', 'http']) {
    const navigation = await send('Page.navigate', { url: pathToFileURL(resolve(output, `${key}.html`)).href });
    assert.ok(!navigation.errorText, navigation.errorText);
    for (let i = 0; i < 100; i++) {
      if (await evaluate(`document.readyState === 'complete' && typeof window.rcdExport === 'function'`)) break;
      await sleep(50);
    }
    const metrics = await evaluate(`(() => {
      const svg=document.querySelector('svg'), cards=[...svg.querySelectorAll('[data-node]')];
      const box=e=>{const b=e.getBBox();return {x:b.x,y:b.y,w:b.width,h:b.height}};
      const overlap=(a,b)=>a.x<b.x+b.w-1&&a.x+a.w>b.x+1&&a.y<b.y+b.h-1&&a.y+a.h>b.y+1;
      const overflow=[], collisions=[], crossings=[];
      for(const card of cards){const r=box(card.querySelector('rect'));for(const t of card.querySelectorAll('text')){if(!t.textContent.trim())continue;const b=box(t);if(b.x<r.x+8||b.x+b.w>r.x+r.w-8||b.y<r.y+6||b.y+b.h>r.y+r.h-6)overflow.push({node:card.dataset.node,text:t.textContent,box:b,card:r});}}
      for(let i=0;i<cards.length;i++)for(let j=i+1;j<cards.length;j++)if(overlap(box(cards[i].querySelector('rect')),box(cards[j].querySelector('rect'))))collisions.push([cards[i].dataset.node,cards[j].dataset.node]);
      for(const e of svg.querySelectorAll('[data-from]')){const p=e.querySelector('polyline').points;for(const c of cards){if([e.dataset.from,e.dataset.to].includes(c.dataset.node))continue;const r=box(c.querySelector('rect'));for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i];if(a.x===b.x?a.x>r.x&&a.x<r.x+r.w&&Math.max(a.y,b.y)>r.y&&Math.min(a.y,b.y)<r.y+r.h:a.y>r.y&&a.y<r.y+r.h&&Math.max(a.x,b.x)>r.x&&Math.min(a.x,b.x)<r.x+r.w)crossings.push({edge:[e.dataset.from,e.dataset.to],node:c.dataset.node});}}}
      const texts=[...svg.querySelectorAll('text')].filter(t=>t.textContent.trim()),textCollisions=[];
      for(let i=0;i<texts.length;i++)for(let j=i+1;j<texts.length;j++)if(overlap(box(texts[i]),box(texts[j])))textCollisions.push([texts[i].textContent,texts[j].textContent]);
      return {nodes:cards.length,width:svg.viewBox.baseVal.width,height:svg.viewBox.baseVal.height,minFont:Math.min(...texts.map(t=>parseFloat(getComputedStyle(t).fontSize))),overflow,collisions,crossings,textCollisions};
    })()`);
    console.log(`${key}: ${JSON.stringify(metrics)}`);
    assert.equal(metrics.overflow.length, 0, 'Texto fuera de tarjeta');
    assert.equal(metrics.collisions.length, 0, 'Tarjetas superpuestas');
    assert.equal(metrics.crossings.length, 0, 'Conexión atraviesa otra tarjeta');
    assert.equal(metrics.textCollisions.length, 0, 'Textos superpuestos');
    assert.ok(metrics.minFont >= 22);
    // Ejercitar el control de tamaño mediante su interfaz pública.
    assert.equal(await evaluate(`document.getElementById('zoom').click();document.getElementById('zoom').getAttribute('aria-pressed')`), 'true');
    assert.equal(await evaluate(`document.getElementById('zoom').click();document.getElementById('zoom').getAttribute('aria-pressed')`), 'false');
    const png = await evaluate(`(async()=>{const blob=await window.rcdExport('png');return await new Promise((ok,fail)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=fail;r.readAsDataURL(blob);});})()`);
    const bytes = Buffer.from(png, 'base64');
    assert.equal(bytes.subarray(1, 4).toString(), 'PNG');
    assert.equal(bytes.readUInt32BE(16), metrics.width * 2);
    assert.equal(bytes.readUInt32BE(20), metrics.height * 2);
    await writeFile(resolve(output, `${key}.png`), bytes);
    const exported = await evaluate(`(async()=>await (await window.rcdExport('svg')).text())()`);
    assert.ok(exported.includes('<metadata>') && exported.includes('Sin pruebas de conectividad'));
    // El SVG independiente debe abrir también como XML válido.
    await send('Page.navigate', { url: pathToFileURL(resolve(output, `${key}.svg`)).href });
    await sleep(100);
    assert.equal(await evaluate(`document.querySelectorAll('parsererror').length`), 0);
  }
  assert.deepEqual(exceptions, []);
  console.log('Navegador: ambas vistas, geometría, controles y exportaciones SVG/PNG correctos.');
} finally {
  if (ws?.readyState === WebSocket.OPEN) { try { await send('Browser.close', {}, null); } catch {} ws.close(); }
  if (browser.exitCode === null) browser.kill();
}
