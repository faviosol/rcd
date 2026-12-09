// Adaptación semántica y disposición 2D puras: no recolectan ni modifican el modelo.
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);
const ipv4 = item => (item?.addresses ?? []).filter(a => a.family === 'inet' || !a.family).map(a => `${a.address}/${a.prefixLength}`).join(', ') || 'Sin IPv4 observada';
const status = value => value ?? 'Sin observación';
const stamp = value => value ? value.replace('T', ' ').replace(/\.\d+Z$/, 'Z').replace('Z', ' UTC') : 'fecha no disponible';

// Subconjunto explícito de la configuración versionada; no es un parser general Nginx.
export function parseHttpConfig(text) {
  const redirect = text.match(/return\s+(301|302|307|308)\s+(https:\/\/[^;]+);/);
  const tls = text.match(/ssl_protocols\s+([^;]+);/);
  const routes = [...text.matchAll(/location\s+(\/[^\s{]+)\s*\{\s*proxy_pass\s+http:\/\/([^:;\s]+):(\d+)([^;]*);\s*\}/g)]
    .map(m => ({ path: m[1], address: m[2], port: Number(m[3]), upstreamPath: m[4] }));
  if (!redirect || !tls || !routes.length || !/listen\s+443\s+ssl/.test(text)) {
    throw new Error('La configuración HTTP no coincide con el subconjunto admitido; revisar antes de dibujar.');
  }
  return { redirectCode: redirect[1], redirectTarget: redirect[2], tls: tls[1], routes };
}

export function buildPresentation(model, declaredHttp) {
  if (model.schemaVersion !== 'rcd.topology/v1') throw new Error('Esquema de modelo no compatible.');
  const u = model.observed?.ubuntu ?? {}, w = model.observed?.windows ?? {}, expected = model.expected ?? {};
  const interfaces = u.interfaces ?? [], containers = u.containers ?? [], network = u.network;
  const nat = interfaces.find(i => i.name === expected.ubuntu?.natInterface);
  const host = interfaces.find(i => i.name === expected.ubuntu?.hostOnlyInterface);
  const loopback = interfaces.find(i => i.name === expected.ubuntu?.loopbackInterface);
  const bridge = interfaces.find(i => network?.subnets?.some(s => i.addresses?.some(a => a.address === s.gateway)));
  const defaultRoute = u.routes?.find(r => r.destination === 'default');
  const make = (id, title, height) => ({ id, title, width: 1920, height, nodes: [], groups: [], edges: [], notes: [] });
  const add = (s, id, x, y, width, height, title, lines, source, tone = 'observed') => s.nodes.push({ id, x, y, width, height, title, lines, source, tone });
  const group = (s, id, x, y, width, height, title, inferred = false) => s.groups.push({ id, x, y, width, height, title, kind: 'hosting', inferred });
  const edge = (s, from, to, points, kind, label = '', inferred = false) => s.edges.push({ from, to, points, kind, label, inferred, verified: false });
  const n = Math.max(containers.length, 1), topologyBottom = Math.max(1340, 790 + n * 170);
  const t = make('topologia', 'Topología de red', topologyBottom + 360);
  group(t, 'windows', 40, 200, 1840, topologyBottom - 170, 'WINDOWS · alojamiento del hipervisor');
  group(t, 'virtualbox', 440, 255, 1390, topologyBottom - 265, 'VIRTUALBOX · inventario de VM');
  group(t, 'ubuntu', 900, 310, 890, topologyBottom - 350, `UBUNTU · asociación con ${w.virtualbox?.vmName ?? 'VM sin observar'} inferida`, true);
  add(t, 'windows-adapter', 80, 660, 310, 185, 'Adaptador Windows', [status(w.adapters?.[0]?.name), ...((w.adapters ?? []).map(a => ipv4(a))), `Estado: ${status(w.adapters?.[0]?.status)}`], '/observed/windows/adapters');
  const nics = w.virtualbox?.nics ?? [];
  add(t, 'nat', 480, 400, 330, 210, 'NAT · VirtualBox', [`NIC ${nics.find(i => i.mode === 'nat')?.slot ?? '?'} · modo ${nics.find(i => i.mode === 'nat')?.mode ?? 'sin observar'}`, `Gateway de ruta: ${defaultRoute?.gateway ?? 'sin observar'}`, 'Salida exterior no probada'], '/observed/windows/virtualbox/nics');
  add(t, 'hostonly', 480, 660, 330, 230, 'Host-Only · VirtualBox', [`NIC ${nics.find(i => i.mode === 'hostonly')?.slot ?? '?'}`, ...wrap(nics.find(i => i.mode === 'hostonly')?.hostOnlyAdapter ?? 'Sin observación', 28), 'Red local entre host y VM'], '/observed/windows/virtualbox/nics');
  add(t, 'nat-interface', 940, 400, 350, 210, status(nat?.name), [ipv4(nat), `Estado: ${status(nat?.state)}`, defaultRoute ? 'Ruta por defecto observada' : 'Sin ruta por defecto observada'], '/observed/ubuntu/interfaces');
  add(t, 'host-interface', 940, 660, 350, 185, status(host?.name), [ipv4(host), `Estado: ${status(host?.state)}`, 'Interfaz prevista Host-Only'], '/observed/ubuntu/interfaces');
  if (w.adapters?.length && host) edge(t, 'windows-adapter', 'hostonly', [[390, 750], [480, 750]], 'membership');
  if (nat && nics.some(i => i.mode === 'nat')) edge(t, 'nat', 'nat-interface', [[810, 485], [940, 485]], 'membership', 'inferida', true);
  if (host && nics.some(i => i.mode === 'hostonly')) edge(t, 'hostonly', 'host-interface', [[810, 750], [940, 750]], 'membership', 'inferida', true);
  add(t, 'bridge', 1330, 400, 420, 220, network?.name ?? 'Red Docker sin observar', [`Driver: ${status(network?.driver)}`, ...(network?.subnets ?? []).map(s => `${s.cidr} · GW ${s.gateway}`), status(bridge?.name), `Estado: ${status(bridge?.state)}`], '/observed/ubuntu/network');
  const docker0 = interfaces.find(i => i.name === 'docker0');
  add(t, 'docker0', 940, 915, 350, 155, 'docker0 · red separada', [ipv4(docker0), `Estado: ${status(docker0?.state)}`, 'No es la red RCD'], '/observed/ubuntu/interfaces');
  add(t, 'lo', 940, 1100, 350, 145, status(loopback?.name), [ipv4(loopback), 'Publicaciones: ver vista HTTP'], '/observed/ubuntu/interfaces');
  containers.forEach((c, i) => {
    const y = 720 + i * 170, id = `container-${i}`;
    add(t, id, 1330, y, 420, 150, c.service ?? c.name, [c.name, ipv4(c), `Estado: ${c.status}`], `/observed/ubuntu/containers/${i}`);
    if (network?.endpoints?.some(e => e.containerId === c.id)) edge(t, 'bridge', id, [[1350, 620], [1310, 620], [1310, y + 70], [1330, y + 70]], 'membership');
  });
  t.notes = ['Alcance IPv4. Veth e IPv6 se conservan en el JSON y no se detallan en esta vista.', 'NIC ↔ interfaz y VM ↔ Ubuntu: asociaciones inferidas; identidad conjunta no verificada.', 'Los enlaces de red representan pertenencia o configuración, sin demostrar tránsito de paquetes.'];

  const routes = declaredHttp.routes, rows = Math.ceil(routes.length / 3), backendBottom = 1700 + (rows - 1) * 490;
  const h = make('http', 'Arquitectura HTTP y administración', backendBottom + 340);
  group(h, 'ubuntu-http', 410, 225, 1460, backendBottom - 200, 'UBUNTU · servicios y publicaciones del host');
  add(h, 'client', 60, 330, 300, 620, 'Cliente Windows', [ipv4(w.adapters?.[0]), '', 'Tres caminos:', 'SSH · administración', 'HTTP · redirección', 'HTTPS · aplicación', '', 'Cliente lógico;', 'ejecución no observada'], '/observed/windows/adapters', 'declared');
  const rules = u.firewall?.rules ?? [];
  add(h, 'ufw', 450, 330, 360, 620, 'UFW · filtro de entrada', [`Estado: ${status(u.firewall?.status)}`, '', ...rules.flatMap(r => [...wrap(`${r.to} · ${r.action}`, 25), ...wrap(`Origen: ${r.from}`, 25), '']), 'Reglas observadas;', 'tránsito no comprobado'], '/observed/ubuntu/firewall');
  const listen = port => (u.listeners ?? []).filter(l => l.port === port).map(l => `${l.address}:${l.port}`).join(' · ') || 'Sin escucha observada';
  add(h, 'ssh', 940, 330, 400, 170, 'SSH · administración', [`Servicio: ${status(u.services?.ssh)}`, ...wrap(listen(22), 29), 'No pasa por Nginx'], '/observed/ubuntu/services/ssh');
  add(h, 'http80', 940, 550, 400, 195, 'Nginx · HTTP :80', [listen(80), `Servicio: ${status(u.services?.nginx)}`, `Configurado: respuesta ${declaredHttp.redirectCode}`, 'Sin proxy hacia Apache'], '/observed/ubuntu/listeners + configuración declarada');
  add(h, 'redirect', 1420, 550, 410, 195, 'Respuesta al cliente', [`${declaredHttp.redirectCode} · Location:`, ...wrap(declaredHttp.redirectTarget, 29), 'El cliente debe iniciar HTTPS'], 'configuración declarada de Nginx', 'declared');
  add(h, 'tls', 940, 780, 400, 190, 'Nginx · HTTPS :443', [listen(443), 'Terminación TLS configurada', declaredHttp.tls, 'Después: proxy HTTP interno'], 'configuración declarada de Nginx', 'declared');
  for (const [to, y, label] of [['ssh', 410, 'TCP 22'], ['http80', 635, 'TCP 80'], ['tls', 870, 'TCP 443']]) {
    edge(h, 'client', 'ufw', [[360, y], [450, y]], 'communication');
    edge(h, 'ufw', to, [[810, y], [940, y]], 'communication', label);
  }
  edge(h, 'http80', 'redirect', [[1340, 635], [1420, 635]], 'communication', declaredHttp.redirectCode);
  routes.forEach((r, i) => {
    const column = i % 3, row = Math.floor(i / 3), x = 470 + column * 460, y = 1130 + row * 490;
    const ci = containers.findIndex(c => c.publishedPorts?.some(p => p.listenAddress === r.address && p.hostPort === r.port));
    const c = containers[ci], p = c?.publishedPorts?.find(p => p.listenAddress === r.address && p.hostPort === r.port);
    const loopId = `publication-${i}`, apacheId = `apache-${i}`;
    add(h, loopId, x, y, 400, 200, 'Publicación loopback', [`Destino declarado: ${r.address}:${r.port}`, `Observado: ${p ? `${p.listenAddress}:${p.hostPort}` : 'sin coincidencia'}`, `Escucha: ${(u.listeners ?? []).some(l => l.address === r.address && l.port === r.port) ? 'observada' : 'sin observar'}`], p ? `/observed/ubuntu/containers/${ci}/publishedPorts` : 'configuración declarada de Nginx', p ? 'observed' : 'declared');
    add(h, apacheId, x, y + 280, 400, 220, c ? `Apache · ${c.service}` : 'Backend sin coincidencia', c ? [c.name, ipv4(c), `Puerto interno: ${p.containerPort} / ${p.protocol}`, `Imagen: ${c.image.split('@')[0]}`] : ['Sin publicación coincidente', 'No se inventa un contenedor'], c ? `/observed/ubuntu/containers/${ci}` : 'sin observación');
    edge(h, 'tls', loopId, [[1140, 970], [1140, 1040 + row * 490], [x + 200, 1040 + row * 490], [x + 200, y]], 'communication', r.path);
    if (p) edge(h, loopId, apacheId, [[x + 200, y + 200], [x + 200, y + 280]], 'communication', 'Docker');
  });
  const unmatched = containers.flatMap(c => (c.publishedPorts ?? []).filter(p => !routes.some(r => r.address === p.listenAddress && r.port === p.hostPort)).map(p => `${c.service}: ${p.listenAddress}:${p.hostPort} → ${p.containerPort}`));
  h.notes = ['Configuración declarada: redirección, TLS y proxy desde rcd-http.conf; no es una lectura de Nginx desplegado.', 'Sin pruebas de conectividad, validación de certificados ni atribución de procesos a las escuchas.', unmatched.length ? `Publicaciones observadas sin ruta declarada: ${unmatched.join('; ')}` : 'Docker publica en loopback del host y reenvía a Apache :80. TLS termina en Nginx, no en Apache.'];
  return { schemaVersion: 'rcd.presentation/v1', dataKind: model.dataKind, generatedAt: model.generatedAt,
    sources: model.sources ?? [], observations: { windows: w.observedAt, ubuntu: u.observedAt },
    queryStatuses: { windows: w.statuses ?? {}, ubuntu: u.statuses ?? {} }, warnings: model.warnings ?? [],
    declaredHttp, scenes: { topologia: t, http: h } };
}

function wrap(value, length) {
  const words = String(value).split(/\s+/), lines = [];
  let line = '';
  for (const word of words) {
    if (line && (line + ' ' + word).length > length) { lines.push(line); line = ''; }
    // Identificadores largos se dividen sin eliminarlos.
    if (word.length > length) { if (line) { lines.push(line); line = ''; } for (let i = 0; i < word.length; i += length) lines.push(word.slice(i, i + length)); }
    else line += (line ? ' ' : '') + word;
  }
  if (line) lines.push(line);
  return lines;
}

const text = (x, y, value, cls = '', extra = '') => `<text x="${x}" y="${y}" class="${cls}" ${extra}>${esc(value)}</text>`;
export function renderSvg(presentation, key) {
  const s = presentation.scenes[key];
  if (!s) throw new Error('Vista desconocida.');
  const marker = `arrow-${key}`, parts = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${s.width}" height="${s.height}" viewBox="0 0 ${s.width} ${s.height}" role="img" aria-labelledby="title-${key} desc-${key}">`,
    `<title id="title-${key}">${esc(s.title)} · RCD</title><desc id="desc-${key}">Instantánea IPv4. Alojamiento por contención; pertenencia por líneas; flujos configurados por flechas discontinuas. Ningún enlace demuestra conectividad.</desc>`,
    `<metadata>${esc(JSON.stringify({ sources: presentation.sources, observations: presentation.observations, queryStatuses: presentation.queryStatuses, warnings: presentation.warnings }))}</metadata>`,
    `<defs><marker id="${marker}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#93521d"/></marker></defs>`,
    '<style>text{font-family:Arial,sans-serif;font-size:22px;fill:#203449}.heading{font-size:38px;font-weight:700}.subtitle{font-size:24px}.group-title{font-size:22px;font-weight:700}.node-title{font-size:25px;font-weight:700}.badge{font-size:22px;fill:#53667b}.edge-label{font-size:22px;fill:#703e16;paint-order:stroke;stroke:#fff;stroke-width:9px;stroke-linejoin:round}.note{font-size:22px}.observed{fill:#fff;stroke:#27808b}.declared{fill:#fff8ed;stroke:#a66b2d}</style>',
    `<rect width="${s.width}" height="${s.height}" fill="#f6f8fb"/>`,
    text(50, 65, `RCD / ${s.title}`, 'heading'),
    text(50, 108, `${presentation.dataKind === 'collection' ? 'OBSERVACIÓN REAL' : 'PRUEBA / SIN COLECCIÓN REAL'} · instantánea estática · IPv4`, 'subtitle'),
    text(50, 152, '▣ Alojamiento por contención    ━ Pertenencia de red    ┄ Inferencia    ⇢ Comunicación configurada; no probada', 'badge'));
  for (const g of s.groups) parts.push(`<g data-group="${g.id}" data-kind="hosting"><rect x="${g.x}" y="${g.y}" width="${g.width}" height="${g.height}" rx="18" fill="${g.id.startsWith('ubuntu') ? '#edf5f8' : '#f0f3f8'}" stroke="#9eafbf" stroke-width="2" ${g.inferred ? 'stroke-dasharray="9 6"' : ''}/>${text(g.x + 20, g.y + 34, g.title, 'group-title')}</g>`);
  for (const e of s.edges) {
    const communication = e.kind === 'communication', pts = e.points.map(v => v.join(',')).join(' ');
    parts.push(`<g data-from="${e.from}" data-to="${e.to}" data-kind="${e.kind}" data-verified="false"><title>${esc(`${e.kind}: ${e.from} → ${e.to}; ${e.inferred ? 'inferido' : 'configurado u observado'}; conectividad no probada`)}</title><polyline points="${pts}" fill="none" stroke="${communication ? '#93521d' : '#27808b'}" stroke-width="3" ${communication || e.inferred ? 'stroke-dasharray="10 7"' : ''} ${communication ? `marker-end="url(#${marker})"` : ''}/>`);
    if (e.label) {
      const last = e.points.at(-1), prev = e.points.at(-2);
      parts.push(text((prev[0] + last[0]) / 2 + (prev[0] === last[0] ? 12 : 0), (prev[1] + last[1]) / 2 - 14, e.label, 'edge-label', prev[0] === last[0] ? '' : 'text-anchor="middle"'));
    }
    parts.push('</g>');
  }
  for (const node of s.nodes) {
    const titleLines = wrap(node.title, Math.floor((node.width - 36) / 14));
    const lines = node.lines.flatMap(l => l === '' ? [''] : wrap(l, Math.floor((node.width - 36) / 11.5)));
    // Expandir la disposición, no reducir la tipografía silenciosamente.
    if (85 + (titleLines.length - 1) * 29 + (lines.length - 1) * 29 > node.height) throw new Error(`Contenido excede tarjeta ${key}/${node.id}; ampliar la disposición.`);
    parts.push(`<g data-node="${node.id}" data-source="${esc(node.source)}"><title>${esc(node.source)}</title><rect class="${node.tone}" x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="12" stroke-width="2"/>`);
    titleLines.forEach((line, i) => parts.push(text(node.x + 18, node.y + 35 + i * 29, line, 'node-title')));
    lines.forEach((line, i) => parts.push(text(node.x + 18, node.y + 73 + (titleLines.length - 1) * 29 + i * 29, line)));
    parts.push('</g>');
  }
  const footerY = s.height - 270;
  parts.push(`<path d="M 50 ${footerY - 30} H 1870" stroke="#b5c4d2"/>`, text(50, footerY, 'Sin pruebas de conectividad · las flechas representan intención/configuración, nunca tráfico verificado.', 'node-title'));
  [...s.notes, `Windows: ${stamp(presentation.observations.windows)} · Ubuntu: ${stamp(presentation.observations.ubuntu)}`, `Modelo generado: ${stamp(presentation.generatedAt)} · SHA-256 y fechas por consulta en HTML y metadatos SVG.`, 'Fuentes: recolectar-windows.ps1 · recolectar-ubuntu.py · configuración versionada: nginx/rcd-http.conf.', 'Capturas manuales 60–61: fecha no disponible. Colecciones no atómicas; no hay sincronización ni simulación.'].forEach((note, i) => {
    wrap(note, 154).forEach((line, j) => parts.push(text(50, footerY + 40 + i * 34 + j * 27, line, 'note')));
  });
  if (presentation.warnings.length) parts.push(text(50, 185, `Advertencias del modelo: ${presentation.warnings.length}. Consultar procedencia en HTML.`, 'badge'));
  parts.push('</svg>');
  return parts.join('\n');
}

export function renderHtml(presentation, key) {
  const svg = renderSvg(presentation, key), title = presentation.scenes[key].title;
  const provenance = JSON.stringify({ dataKind: presentation.dataKind, generatedAt: presentation.generatedAt, observations: presentation.observations, sources: presentation.sources, queryStatuses: presentation.queryStatuses, warnings: presentation.warnings }, null, 2);
  return `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RCD · ${esc(title)}</title>
<style>body{margin:0;background:#f6f8fb;color:#203449;font:18px Arial,sans-serif}header,details{padding:20px 28px}header{display:flex;gap:16px;align-items:center;flex-wrap:wrap;background:#fff;border-bottom:1px solid #b5c4d2}a,button{color:#174f60}button{font:inherit;padding:10px 18px;background:#edf5f8;border:1px solid #7897a2;border-radius:6px;cursor:pointer}a:focus-visible,button:focus-visible,summary:focus-visible{outline:3px solid #93521d}main{overflow:auto;padding:12px}svg{display:block;width:100%;min-width:1100px;height:auto}body.full svg{width:1920px}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:16px}#message{min-height:24px;padding:0 28px} @media print{header,details,#message{display:none}main{padding:0}svg{min-width:0;width:100%}}</style>
<header><strong>${esc(title)}</strong><a href="${key === 'http' ? 'topologia' : 'http'}.html">Ver ${key === 'http' ? 'topología' : 'arquitectura HTTP'}</a><button data-format="svg">Exportar SVG</button><button data-format="png">Exportar PNG · 2×</button><button id="zoom" aria-pressed="false">Tamaño original</button></header>
<p id="message" role="status">Instantánea estática. Los archivos exportados incluyen leyenda, fechas y límites de evidencia.</p><main>${svg}</main><details><summary>Procedencia, fechas por consulta y advertencias</summary><p>El JSON original no se modifica. generatedAt corresponde a transformación; observedAt a adquisición. Las rutas HTTP proceden de configuración versionada cuyo SHA-256 se verifica al generar. Sin referencias visuales externas disponibles.</p><pre>${esc(provenance)}</pre></details>
<script>
const svg = document.querySelector('svg');
const message = document.getElementById('message');
window.rcdExport = async function(format) {
  const xml = new XMLSerializer().serializeToString(svg);
  const blob = new Blob([xml], {type:'image/svg+xml;charset=utf-8'});
  if (format === 'svg') return blob;
  if (format !== 'png') throw new Error('Formato no admitido');
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {image.onload=resolve;image.onerror=()=>reject(new Error('No se pudo convertir el SVG'));image.src=url;});
    const canvas = document.createElement('canvas');
    canvas.width = svg.viewBox.baseVal.width * 2; canvas.height = svg.viewBox.baseVal.height * 2;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas no disponible');
    context.drawImage(image,0,0,canvas.width,canvas.height);
    return await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('No se pudo exportar PNG')),'image/png'));
  } finally { URL.revokeObjectURL(url); }
};
document.querySelectorAll('[data-format]').forEach(button=>button.addEventListener('click',async()=>{
  button.disabled=true;
  try { const format=button.dataset.format, blob=await window.rcdExport(format), url=URL.createObjectURL(blob), a=document.createElement('a');
    a.href=url; a.download='rcd-${key}.'+format; document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);message.textContent='Exportación '+format.toUpperCase()+' preparada.';
  } catch(error) {message.textContent='Error: '+error.message;} finally {button.disabled=false;}
}));
document.getElementById('zoom').addEventListener('click',event=>{const full=document.body.classList.toggle('full');event.target.setAttribute('aria-pressed',full);event.target.textContent=full?'Ajustar al ancho':'Tamaño original';});
</script></html>`;
}
