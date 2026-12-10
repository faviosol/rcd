import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalize } from '../src/model.mjs';
import { toGraph, toYaml, validateGraph } from '../src/shumoku.mjs';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const expected = () => read('../expected.json');
const ubuntu = () => read('../fixtures/ubuntu-prueba.json');
const windows = () => read('../fixtures/windows-prueba.json');
const build = (u = ubuntu(), w = windows()) => normalize({ ubuntu: u, windows: w }, expected(), '2000-01-02T00:00:00Z');

test('separa esperado, observado y procedencia de prueba sin copiar campos sensibles', () => {
  const u = ubuntu();
  u.secret = 'NO_PERSISTIR';
  u.observations.containers.data[0].Env = ['PASSWORD=NO_PERSISTIR'];
  const model = build(u);
  assert.equal(model.schemaVersion, 'rcd.topology/v1');
  assert.equal(model.maturityLevel, 2);
  assert.equal(model.dataKind, 'fixture');
  assert.equal(model.observed.ubuntu.observedAt, u.observedAt);
  assert.equal(model.expected.ubuntu.hostOnlyAddress, '192.168.56.10');
  assert.equal(JSON.stringify(model).includes('NO_PERSISTIR'), false);
  assert.equal(model.sources.some(s => s.kind === 'fixture'), true);
});

test('las direcciones Docker proceden de la observación y cambian sin tocar el esperado', () => {
  const u = ubuntu();
  u.observations.containers.data[0].networks.rcd_http_unused = { IPAddress: '10.9.9.9' };
  u.observations.containers.data[0].networks['rcd-http_default'].IPAddress = '172.18.0.213';
  const model = build(u);
  const graph = toGraph(model);
  const node = graph.nodes.find(n => n.id === 'container-apache1');
  assert.match(node.label.join(' '), /172\.18\.0\.213/);
  assert.equal(JSON.stringify(graph).includes('10.9.9.9'), false);
  assert.equal(JSON.stringify(model.expected).includes('172.18.0.213'), false);
});

test('sin colección no convierte la configuración esperada en estado observado', () => {
  const model = build(null, null);
  assert.equal(model.dataKind, 'expected-only');
  assert.equal(model.observed.ubuntu, null);
  const graph = toGraph(model);
  assert.match(graph.name, /SIN RECOLECCIÓN/);
  assert.equal(graph.nodes.find(n => n.id === 'container-apache1').label.some(s => s.includes('sin observación')), true);
  assert.equal(JSON.stringify(graph).includes('172.18.0.'), false);
});

test('fallos parciales se preservan y no se representan como datos saludables', () => {
  const u = ubuntu();
  u.observations.listeners = { status: 'error', observedAt: u.observedAt, command: ['ss'], data: null, error: 'command_failed' };
  const model = build(u);
  assert.deepEqual(model.observed.ubuntu.listeners, []);
  assert.equal(model.observed.ubuntu.statuses.listeners.status, 'error');
  assert.equal(model.warnings.some(w => w.includes('listeners')), true);
});

test('conserva escuchas comodín obtenidas por el recolector', () => {
  const u = ubuntu();
  u.observations.listeners.data = [
    { address: '*', port: 443 },
    { address: '127.0.0.1', port: 8081 }
  ];
  const model = build(u);
  assert.deepEqual(model.observed.ubuntu.listeners, [
    { address: '*', port: 443 },
    { address: '127.0.0.1', port: 8081 }
  ]);
  assert.equal(model.observed.ubuntu.statuses.listeners.status, 'ok');
});

test('rechaza sobres fuera del proyecto, versiones y fechas inválidas', () => {
  for (const mutate of [u => { u.scope.project = 'otro'; }, u => { u.schemaVersion = 'otra'; }, u => { u.observedAt = 'ayer'; }]) {
    const u = ubuntu(); mutate(u);
    assert.throws(() => build(u));
  }
});

test('representa redes, interfaces, alojamiento y publicación loopback con enlaces válidos', () => {
  const graph = toGraph(build());
  validateGraph(graph);
  for (const id of ['network-host-only', 'network-nat', 'interface-lo', 'docker-bridge', 'interface-enp0s3', 'interface-enp0s8', 'nginx', 'virtualbox']) {
    assert.ok(graph.nodes.some(n => n.id === id), id);
  }
  assert.ok(graph.links.some(l => l.metadata === undefined && l.label.includes('alojamiento')));
  assert.ok(graph.links.some(l => l.label.includes('127.0.0.1:8081')));
  assert.equal(graph.nodes.find(n => n.id === 'container-apache1').parent, 'docker-services');
  assert.equal(graph.subgraphs.find(n => n.id === 'docker-services').parent, 'ubuntu-services');
  assert.equal(JSON.stringify(graph).toLowerCase().includes('pfsense'), false);
});

test('la salida usa el subconjunto YAML 0.2.28 y rotula las relaciones como configuradas', () => {
  const graph = toGraph(build());
  assert.match(graph.name, /DATOS DE PRUEBA/);
  assert.ok(graph.nodes.find(n => n.id === 'provenance').label.includes('DATOS DE PRUEBA'));
  assert.ok(graph.links.every(l => l.from.node && l.to.node));
  for (const invalid of ['groups', 'segments', 'endpoints']) assert.equal(Object.hasOwn(graph, invalid), false);
  const yaml = toYaml(graph);
  assert.match(yaml, /version: "2.0.0"/);
  assert.match(yaml, /from:/);
  assert.match(yaml, /subgraphs:/);
  assert.match(yaml, /configurada/);
});

test('el validador local rechaza referencias rotas, duplicados y jerarquías cíclicas', () => {
  const graph = toGraph(build());
  graph.links[0].to.node = 'inexistente';
  assert.throws(() => validateGraph(graph));
  const duplicate = toGraph(build()); duplicate.nodes.push(duplicate.nodes[0]);
  assert.throws(() => validateGraph(duplicate));
  const cycle = toGraph(build()); cycle.subgraphs[0].parent = cycle.subgraphs[0].id;
  assert.throws(() => validateGraph(cycle));
});
