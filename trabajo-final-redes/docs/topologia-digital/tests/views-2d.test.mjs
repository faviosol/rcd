import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildPresentation, renderSvg, renderHtml, parseHttpConfig } from '../src/views-2d.mjs';

const fixture = JSON.parse(await readFile(new URL('../ejemplos/prueba/modelo.json', import.meta.url)));
const config = await readFile(new URL('../../../configuracion/servidor/nginx/rcd-http.conf', import.meta.url), 'utf8');
const declared = parseHttpConfig(config);

test('dos vistas separan alojamiento, redes y comunicación sin acreditar tráfico', () => {
  const view = buildPresentation(fixture, declared);
  assert.deepEqual(Object.keys(view.scenes), ['topologia', 'http']);
  assert.ok(view.scenes.topologia.groups.some(g => g.kind === 'hosting'));
  assert.ok(view.scenes.topologia.edges.some(e => e.kind === 'membership'));
  assert.ok(view.scenes.http.edges.some(e => e.kind === 'communication'));
  assert.ok(Object.values(view.scenes).every(s => s.edges.every(e => e.verified === false)));
  assert.match(renderSvg(view, 'http'), /Sin pruebas de conectividad/);
  assert.match(renderSvg(view, 'topologia'), /PRUEBA/);
});

test('IP, nombre y publicación proceden del JSON, sin inferir la IP por servicio', () => {
  const model = structuredClone(fixture);
  const c = model.observed.ubuntu.containers[0];
  c.addresses[0].address = '172.18.0.99';
  c.publishedPorts[0].hostPort = 9091;
  c.name = 'backend-observado';
  const view = buildPresentation(model, declared);
  const topology = renderSvg(view, 'topologia');
  assert.match(topology, /172\.18\.0\.99/);
  assert.match(topology, /backend-observado/);
  const http = renderSvg(view, 'http');
  assert.match(http, /127\.0\.0\.1:9091/);
  assert.match(http, /Sin publicación coincidente/);
  assert.match(http, /8081/); // Destino declarado, distinto del puerto observado.
});

test('redirigir al cliente, terminar TLS y administrar por SSH son caminos diferentes', () => {
  const scene = buildPresentation(fixture, declared).scenes.http;
  assert.ok(scene.edges.some(e => e.from === 'http80' && e.to === 'redirect'));
  assert.ok(scene.edges.some(e => e.from === 'ufw' && e.to === 'ssh'));
  assert.ok(!scene.edges.some(e => e.from === 'ssh' && e.to === 'tls'));
  assert.ok(!scene.edges.some(e => e.from === 'http80' && e.to === 'tls'));
  const svg = renderSvg(buildPresentation(fixture, declared), 'http');
  assert.match(svg, /TLSv1\.2 TLSv1\.3/);
  assert.match(svg, /Configuración declarada/);
  assert.match(svg, /Puerto interno: 80/);
});

test('observaciones ausentes no se sustituyen por configuración esperada', () => {
  const model = structuredClone(fixture);
  model.observed.ubuntu = null;
  model.observed.windows = null;
  const svg = renderSvg(buildPresentation(model, declared), 'topologia');
  assert.match(svg, /Sin observación/);
  assert.doesNotMatch(svg, /172\.18\.0\.31/);
});

test('procedencia, fechas y texto no confiable sobreviven como datos escapados', () => {
  const model = structuredClone(fixture);
  model.observed.ubuntu.containers[0].name = '</script><script>alert(1)</script>';
  const view = buildPresentation(model, declared);
  const html = renderHtml(view, 'http');
  assert.match(html, /observedAt/);
  assert.match(html, /sha256/);
  assert.ok(!html.includes('</script><script>alert(1)</script>'));
  assert.match(html, /Exportar SVG/);
  assert.match(html, /Exportar PNG/);
  assert.match(html, /toBlob/);
  assert.match(html, /2000-/);
});

test('configuración HTTP no reconocida falla sin inventar rutas o TLS', () => {
  assert.throws(() => parseHttpConfig('server { listen 80; }'), /configuración HTTP/i);
});
