import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { buildPresentation, renderSvg, renderHtml, parseHttpConfig } from './views-2d.mjs';

const base = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
if (args.includes('--help')) {
  console.log('Uso: node src/render-2d.mjs [modelo.json] [directorio-salida]\nPredeterminados: observaciones/modelo-real/modelo.json y ../../evidencias/topologia/visualizacion-2d\nGenera topologia.html/.svg y http.html/.svg. PNG: botón Exportar PNG de cada HTML.\nSolo archivos locales; no recolecta, sincroniza ni simula. Verifica el hash de la configuración Nginx declarada.');
} else {
  if (args.length > 2 || args.some(a => a.startsWith('--'))) throw new Error('Argumentos no admitidos. Usar --help.');
  const modelPath = args[0] ? resolve(args[0]) : resolve(base, 'observaciones/modelo-real/modelo.json');
  const output = args[1] ? resolve(args[1]) : resolve(base, '../../evidencias/topologia/visualizacion-2d');
  const model = JSON.parse(await readFile(modelPath, 'utf8'));
  const source = model.sources?.find(s => s.kind === 'versioned-config' && s.path.endsWith('/nginx/rcd-http.conf'));
  if (!source?.sha256) throw new Error('El modelo no identifica la fuente versionada Nginx con SHA-256.');
  // La ruta de fuente se interpreta desde el prototipo, conforme al contrato del modelo.
  const configPath = resolve(base, source.path);
  if (configPath !== resolve(base, '../../configuracion/servidor/nginx/rcd-http.conf')) throw new Error('Fuente Nginx fuera del archivo local previsto.');
  const config = await readFile(configPath);
  if (createHash('sha256').update(config).digest('hex') !== source.sha256) throw new Error('La configuración Nginx cambió respecto al modelo. No se atribuirá configuración distinta a esta instantánea.');
  const presentation = buildPresentation(model, parseHttpConfig(config.toString('utf8')));
  // Renderizar todo antes de escribir: errores de disposición no dejan salidas parciales.
  const files = Object.keys(presentation.scenes).flatMap(key => [[`${key}.svg`, renderSvg(presentation, key)], [`${key}.html`, renderHtml(presentation, key)]]);
  await mkdir(output, { recursive: true });
  for (const [name, contents] of files) await writeFile(resolve(output, name), contents, 'utf8');
  console.log(`Modelo: ${modelPath}\nSalidas: ${output}\n${files.map(([name]) => name).join('\n')}`);
}
