const lines = (...values) => values.filter(v => v !== undefined && v !== null && v !== '');
const state = value => value ? `observado: ${value}` : 'sin observación';

export function toGraph(model) {
  const u = model.observed.ubuntu, w = model.observed.windows, e = model.expected;
  const badge = model.dataKind === 'fixture' ? 'DATOS DE PRUEBA' : model.dataKind === 'expected-only' ? 'SIN RECOLECCIÓN' : 'OBSERVACIÓN PUNTUAL';
  const graph = {
    version: '2.0.0', name: `RCD | nivel 2 | ${badge}`,
    description: 'Descubrimiento y topología; sin sincronización operativa ni experimentación predictiva. Las comunicaciones configuradas no son pruebas de conectividad.',
    settings: { direction: 'LR' },
    subgraphs: [
      { id: 'windows-host', label: 'Anfitrión físico Windows' },
      { id: 'ubuntu-services', label: 'VM Ubuntu Server' },
      { id: 'docker-services', label: 'Contenedores del proyecto RCD', parent: 'ubuntu-services' }
    ], nodes: [], links: []
  };
  const node = (id, label, parent, kind = 'resource') => graph.nodes.push({ id, label, shape: 'rounded', ...(parent ? { parent } : {}), metadata: { kind } });
  const link = (from, to, label, type = 'solid') => graph.links.push({ id: `link-${graph.links.length + 1}`, from: { node: from }, to: { node: to }, label, type });
  node('provenance', ['RCD: prototipo de nivel 2', badge, 'Anotación de procedencia; no es un dispositivo', 'Las líneas no acreditan conectividad probada'], null, 'annotation');
  node('windows', ['Windows físico', w ? 'adaptadores: observación disponible' : 'sin observación complementaria'], 'windows-host', 'host');
  node('virtualbox', ['VirtualBox', w?.virtualbox?.vmName ?? 'VM no identificada por recolección'], 'windows-host', 'hypervisor');
  node('ubuntu', ['Ubuntu Server', u ? `toma: ${u.observedAt}` : 'sin recolección automatizada'], 'ubuntu-services', 'vm');
  node('network-host-only', ['Host-Only', `configurada: ${e.windows.hostOnlyAddress} ↔ ${e.ubuntu.hostOnlyAddress}`], null, 'network');
  const nat = u?.interfaces.find(n => n.name === e.ubuntu.natInterface);
  const defaultRoute = u?.routes.find(n => n.destination === 'default' && n.interface === e.ubuntu.natInterface);
  node('network-nat', lines('NAT de VirtualBox', defaultRoute?.gateway ? `gateway observado: ${defaultRoute.gateway}` : 'gateway sin observación'), null, 'network');
  for (const name of [e.ubuntu.natInterface, e.ubuntu.hostOnlyInterface, 'lo']) {
    const observed = u?.interfaces.find(n => n.name === name);
    const id = `interface-${name}`;
    node(id, lines(name === 'lo' ? 'Loopback de Ubuntu (lo)' : name, ...(observed?.addresses.map(a => `${a.address}/${a.prefixLength}`) ?? ['direcciones sin observación']), state(observed?.state)), 'ubuntu-services', 'interface');
    link('ubuntu', id, 'interfaz de Ubuntu', 'dashed');
  }
  link('windows', 'virtualbox', 'alojamiento configurado', 'dashed');
  link('virtualbox', 'ubuntu', w?.virtualbox ? 'alojamiento: configuración VBox observada' : 'alojamiento configurado; VBox sin verificar', 'dashed');
  link('windows', 'network-host-only', w?.adapters.length ? 'adaptador Host-Only observado' : 'adaptador Host-Only esperado');
  link('network-host-only', `interface-${e.ubuntu.hostOnlyInterface}`, 'red de laboratorio configurada');
  link('network-nat', `interface-${e.ubuntu.natInterface}`, nat ? 'interfaz NAT observada; modo VBox por contrastar' : 'interfaz NAT esperada');
  for (const service of ['nginx', 'docker', 'ssh', 'ufw']) {
    node(service, lines(service === 'nginx' ? 'Nginx: terminación TLS' : service.toUpperCase(), state(u?.services[service]), service === 'nginx' ? 'configurado: TCP 80 → HTTPS 443' : service === 'ssh' ? 'configurado: TCP 22' : null, service === 'ufw' && u?.firewall ? `${u.firewall.status}; ${u.firewall.rules.length} reglas de laboratorio` : null), 'ubuntu-services', 'service');
    link('ubuntu', service, 'alojamiento de servicio nativo', 'dashed');
  }
  link('network-host-only', 'nginx', 'comunicación configurada HTTP/HTTPS; no sondeo');
  link('network-host-only', 'ssh', 'administración SSH configurada; no sondeo');
  const network = u?.network;
  const bridgeInterface = u?.interfaces.find(n => n.addresses.some(a => network?.subnets.some(s => s.gateway === a.address)));
  node('docker-bridge', lines(`Bridge ${e.docker.network}`, bridgeInterface ? `interfaz observada: ${bridgeInterface.name} (${bridgeInterface.state})` : 'interfaz bridge sin observación', ...(network?.subnets.map(s => `observado: ${s.cidr}; gateway ${s.gateway}`) ?? ['subred y gateway sin observación'])), 'ubuntu-services', 'network');
  link('docker', 'docker-bridge', 'red bridge administrada', 'dashed');
  const defaultBridge = u?.interfaces.find(n => n.name === 'docker0');
  if (defaultBridge) node('docker0', lines('docker0: bridge predeterminado', state(defaultBridge.state), 'no es la red RCD'), 'ubuntu-services', 'interface');
  for (const item of e.docker.services) {
    const observed = u?.containers.find(n => n.service === item.service);
    const id = `container-${item.service}`;
    node(id, lines(item.service, observed?.image ?? `imagen esperada: ${item.image}`, state(observed?.status), ...(observed?.addresses.map(a => `IP observada: ${a.address}/${a.prefixLength}`) ?? []), observed && !observed.addresses.length ? 'IP sin observación' : null), 'docker-services', 'container');
    link('docker', id, 'alojamiento en Docker', 'dashed');
    link('docker-bridge', id, observed?.addresses.length ? 'interfaz del contenedor observada' : 'conexión bridge esperada');
    const bindingId = `binding-${item.service}`;
    const bindings = observed?.publishedPorts ?? [];
    node(bindingId, lines(`Publicación ${item.service}`, ...(bindings.length ? bindings.map(p => `observada: ${p.listenAddress}:${p.hostPort} → ${p.containerPort}/${p.protocol}`) : [`esperada: ${item.listenAddress}:${item.hostPort} → ${item.containerPort}/tcp`, 'sin observación de publicación'])), 'ubuntu-services', 'port-binding');
    link('nginx', bindingId, `proxy_pass ${item.listenAddress}:${item.hostPort}; comunicación configurada`, 'dashed');
    link('interface-lo', bindingId, 'publicación configurada sobre loopback', 'dashed');
    link(bindingId, id, bindings.length ? 'mapeo de puerto observado; sin prueba HTTP' : 'mapeo de puerto esperado');
  }
  validateGraph(graph);
  return graph;
}

export function validateGraph(graph) {
  if (graph.version !== '2.0.0' || !Array.isArray(graph.nodes) || !Array.isArray(graph.links) || !Array.isArray(graph.subgraphs)) throw new Error('Grafo incompatible con el subconjunto Shumoku 0.2.28.');
  const nodes = new Set(), groups = new Map();
  for (const g of graph.subgraphs) {
    if (groups.has(g.id) || typeof g.label !== 'string') throw new Error('Subgrafo inválido o duplicado.');
    groups.set(g.id, g);
  }
  for (const g of groups.values()) {
    const seen = new Set([g.id]); let parent = g.parent;
    while (parent) {
      if (!groups.has(parent) || seen.has(parent)) throw new Error('Jerarquía de subgrafos inválida.');
      seen.add(parent); parent = groups.get(parent).parent;
    }
  }
  for (const n of graph.nodes) {
    if (!n.id || nodes.has(n.id) || (n.parent && !groups.has(n.parent))) throw new Error('Nodo duplicado o padre inexistente.');
    nodes.add(n.id);
  }
  for (const l of graph.links) if (!nodes.has(l.from?.node) || !nodes.has(l.to?.node) || l.from.node === l.to.node) throw new Error('Enlace inválido.');
  return true;
}

// Subconjunto YAML deliberadamente pequeño: cadenas JSON, mapas y listas.
export function toYaml(value, depth = 0) {
  const indent = '  '.repeat(depth);
  const scalar = v => v === null ? 'null' : JSON.stringify(v);
  if (Array.isArray(value)) {
    if (!value.length) return `${indent}[]\n`;
    return value.map(v => v !== null && typeof v === 'object' ? `${indent}-\n${toYaml(v, depth + 1)}` : `${indent}- ${scalar(v)}\n`).join('');
  }
  if (value !== null && typeof value === 'object') return Object.entries(value).map(([key, v]) => {
    if (v === undefined) return '';
    return v !== null && typeof v === 'object' ? `${indent}${key}:\n${toYaml(v, depth + 1)}` : `${indent}${key}: ${scalar(v)}\n`;
  }).join('');
  return `${indent}${scalar(value)}\n`;
}
