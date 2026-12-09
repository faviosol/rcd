import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalize } from './model.mjs';
import { toGraph, toYaml } from './shumoku.mjs';

const home = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const options = {};
try {
  const args = process.argv.slice(2);
  if (!args.length || args.includes('--help')) {
    console.log('Uso: node src/cli.mjs [--ubuntu archivo.json] [--windows archivo.json] --output directorio\nSin observaciones genera solo el modelo esperado. Nunca ejecuta recolectores ni SSH.');
  } else {
    for (let i = 0; i < args.length; i += 2) {
      if (!['--ubuntu', '--windows', '--output'].includes(args[i]) || !args[i + 1] || args[i + 1].startsWith('--') || options[args[i].slice(2)]) throw new Error('Argumento inválido o repetido.');
      options[args[i].slice(2)] = args[i + 1];
    }
    if (!options.output) throw new Error('Se requiere --output.');
    const read = async path => JSON.parse((await readFile(path, 'utf8')).replace(/^\uFEFF/, ''));
    const expected = await read(resolve(home, 'expected.json'));
    const inputs = { ubuntu: options.ubuntu ? await read(resolve(options.ubuntu)) : null, windows: options.windows ? await read(resolve(options.windows)) : null };
    const model = normalize(inputs, expected);
    const graph = toGraph(model);
    const output = resolve(options.output);
    await mkdir(output, { recursive: true });
    await writeFile(resolve(output, 'modelo.json'), JSON.stringify(model, null, 2) + '\n', 'utf8');
    await writeFile(resolve(output, 'topologia.yaml'), toYaml(graph), 'utf8');
    console.log(`Modelo y topología generados: ${output} (${model.dataKind}).`);
    for (const warning of model.warnings) console.warn(warning);
  }
} catch (error) {
  console.error(`No se generó la topología: ${error.message}`);
  process.exitCode = 1;
}
