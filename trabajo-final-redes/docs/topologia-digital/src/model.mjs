import { isIP } from 'node:net';

const services = ['nginx', 'docker', 'ssh', 'ufw'];
const list = value => Array.isArray(value) ? value : [];
const pick = (value, keys) => Object.fromEntries(keys.filter(k => value?.[k] !== undefined).map(k => [k, value[k]]));
const stamp = value => typeof value === 'string' && /^\d{4}-\d\d-\d\dT/.test(value) && Number.isFinite(Date.parse(value));
const address = value => typeof value === 'string' && isIP(value) !== 0;

function checkEnvelope(input, platform) {
  if (input === null || input === undefined) return;
  if (input.schemaVersion !== 'rcd.discovery/v1' || input.platform !== platform || input.scope?.project !== 'rcd-http') throw new Error('Sobre de adquisición incompatible o ajeno a RCD.');
  if (!stamp(input.observedAt) || !['fixture', 'collection'].includes(input.provenance?.kind)) throw new Error('Fecha o procedencia de adquisición inválida.');
  if (!input.observations || typeof input.observations !== 'object') throw new Error('Faltan observaciones.');
  for (const source of Object.values(input.observations)) {
    if (!source || !['ok', 'error', 'unavailable'].includes(source.status) || !stamp(source.observedAt) || !Array.isArray(source.command)) throw new Error('Estado o procedencia de una observación inválidos.');
  }
}

function statuses(input) {
  return Object.fromEntries(Object.entries(input.observations).map(([name, source]) => [name, pick(source, ['status', 'observedAt', 'command', 'commands', 'error'])]));
}

function normalizeUbuntu(input, expected) {
  if (!input) return null;
  const data = key => input.observations[key]?.data;
  const network = data('dockerNetwork');
  const scopedNetwork = network?.name === expected.docker.network ? network : null;
  const interfaces = list(data('interfaces')).map(n => ({
    name: n.ifname, index: n.ifindex, state: n.operstate ?? 'UNKNOWN',
    addresses: list(n.addr_info).filter(a => address(a.local)).map(a => ({ family: a.family, address: a.local, prefixLength: a.prefixlen }))
  }));
  const containers = list(data('containers')).filter(c => c.project === expected.project && expected.docker.services.some(s => s.service === c.service)).map(c => {
    const nic = c.networks?.[expected.docker.network];
    return {
      ...pick(c, ['id', 'name', 'image', 'status', 'project', 'service']),
      addresses: [
        ...(address(nic?.IPAddress) ? [{ address: nic.IPAddress, prefixLength: nic.IPPrefixLen, family: 'inet' }] : []),
        ...(address(nic?.GlobalIPv6Address) ? [{ address: nic.GlobalIPv6Address, prefixLength: nic.GlobalIPv6PrefixLen, family: 'inet6' }] : [])
      ],
      publishedPorts: Object.entries(c.ports ?? {}).flatMap(([port, bindings]) => list(bindings).filter(b => address(b.HostIp) && /^\d+$/.test(b.HostPort)).map(b => ({
        listenAddress: b.HostIp, hostPort: Number(b.HostPort), containerPort: Number(port.split('/')[0]), protocol: port.split('/')[1]
      })))
    };
  });
  return {
    observedAt: input.observedAt, statuses: statuses(input), interfaces,
    routes: list(data('routes')).map(n => ({ destination: n.dst ?? 'default', gateway: n.gateway ?? null, interface: n.dev, source: n.prefsrc ?? null, metric: n.metric ?? null, flags: list(n.flags) })),
    network: scopedNetwork ? {
      id: scopedNetwork.id, name: scopedNetwork.name, driver: scopedNetwork.driver,
      subnets: list(scopedNetwork.ipam).map(n => ({ cidr: n.Subnet, gateway: n.Gateway })),
      endpoints: Object.entries(scopedNetwork.containers ?? {}).map(([id, n]) => ({ containerId: id, name: n.Name, ipv4: n.IPv4Address ?? null, ipv6: n.IPv6Address ?? null }))
    } : null,
    containers,
    listeners: list(data('listeners')).filter(n => (address(n.address) || n.address === '*') && [22, 80, 443, 8081, 8082, 8083].includes(Number(n.port))).map(n => ({ address: n.address, port: Number(n.port) })),
    services: Object.fromEntries(services.filter(n => typeof data('services')?.[n] === 'string').map(n => [n, data('services')[n]])),
    firewall: data('ufw') ? { status: data('ufw').status, rules: list(data('ufw').rules).map(n => pick(n, ['number', 'to', 'action', 'from'])) } : null
  };
}

function normalizeWindows(input, expected) {
  if (!input) return null;
  const data = key => input.observations[key]?.data;
  return {
    observedAt: input.observedAt, statuses: statuses(input),
    adapters: list(data('adapters')).filter(n => list(n.addresses).some(a => a.address === expected.windows.hostOnlyAddress)).map(n => ({
      ...pick(n, ['name', 'interfaceIndex', 'status']),
      addresses: list(n.addresses).filter(a => address(a.address)).map(a => pick(a, ['address', 'prefixLength']))
    })),
    virtualbox: data('virtualbox') ? { vmName: data('virtualbox').vmName, nics: list(data('virtualbox').nics).map(n => pick(n, ['slot', 'mode', 'hostOnlyAdapter', 'natNetwork'])) } : null
  };
}

export function normalize(inputs, expected, generatedAt = new Date().toISOString()) {
  if (expected.schemaVersion !== 'rcd.expected/v1' || expected.project !== 'rcd-http' || !stamp(generatedAt)) throw new Error('Configuración esperada o fecha de generación inválidas.');
  checkEnvelope(inputs.ubuntu, 'ubuntu');
  checkEnvelope(inputs.windows, 'windows');
  const envelopes = [inputs.ubuntu, inputs.windows].filter(Boolean);
  const dataKind = envelopes.some(n => n.provenance.kind === 'fixture') ? 'fixture' : envelopes.length ? 'collection' : 'expected-only';
  const sources = [
    ...structuredClone(expected.sources),
    ...envelopes.map(n => ({ kind: n.provenance.kind, platform: n.platform, collector: n.provenance.collector, observedAt: n.observedAt }))
  ];
  const observed = { ubuntu: normalizeUbuntu(inputs.ubuntu, expected), windows: normalizeWindows(inputs.windows, expected) };
  const warnings = [];
  for (const platform of ['ubuntu', 'windows']) {
    if (!observed[platform]) warnings.push(`${platform}: sin recolección; la configuración no acredita estado activo.`);
    for (const [key, status] of Object.entries(observed[platform]?.statuses ?? {})) if (status.status !== 'ok') warnings.push(`${platform}.${key}: ${status.status}`);
  }
  if (dataKind === 'fixture') warnings.push('DATOS DE PRUEBA: ninguna observación de este modelo acredita el servidor real.');
  for (const item of expected.docker.services) {
    const container = observed.ubuntu?.containers.find(n => n.service === item.service);
    if (container && !container.publishedPorts.some(p => p.listenAddress === item.listenAddress && p.hostPort === item.hostPort && p.containerPort === item.containerPort)) warnings.push(`${item.service}: publicación observada diferente de la configuración esperada.`);
  }
  return { schemaVersion: 'rcd.topology/v1', maturityLevel: 2, generatedAt, dataKind, sources, expected: structuredClone(expected), observed, warnings, extensions: {} };
}
