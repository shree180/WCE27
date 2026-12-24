import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import map from '../public/kitchen-map.js';
import { trades } from '../public/catalogue.js';
import { repairIcon } from '../public/icons.js';

const root = new URL('../public/', import.meta.url);
const code = readdirSync(root).filter(name => /\.(js|css|html)$/.test(name)).map(name => readFileSync(new URL(name, root), 'utf8')).join('\n');

// The page builds these names from parts, so check.mjs cannot see them as literal paths.
test('every frame of the kitchen exists', () => {
  const names = [];
  for (const [view, sizes] of [['desk', [1500, 2400]], ['phone', [720, 1080]]]) {
    names.push(`${view}-shade`);
    for (const lamp of [0, 1]) {
      for (const size of sizes) names.push(`${view}-${lamp}-${size}`);
      for (const part of Object.keys(map[view].regions)) names.push(`${view}-${part}-${lamp}`);
    }
  }
  for (let hour = 0; hour < 7; hour++) names.push(`hour-${hour}`, `hour-${hour}-s`);
  for (const [, name] of code.matchAll(/\bpic: '(\w+)'/g)) names.push(name);
  for (const trade of ['tap', 'electrical', 'carpentry']) names.push(trade, `${trade}-800`);
  assert.deepEqual(names.filter(name => !existsSync(new URL(`img/${name}.webp`, root))), []);

  const used = new Set([...names.map(name => `${name}.webp`), ...[...code.matchAll(/\/img\/([\w-]+\.(?:webp|svg))/g)].map(m => m[1])]);
  assert.deepEqual(readdirSync(new URL('img/', root)).filter(name => !used.has(name)), [], 'Unused pictures');
});

test('every repair has its own icon and a described repair gets its trade’s', () => {
  const drawn = Object.entries(trades).flatMap(([trade, { tasks }]) => tasks.map(task => repairIcon([task].flat()[0], trade)));
  assert.equal(drawn.length, 15);
  assert.equal(new Set(drawn).size, 15);
  assert.equal(repairIcon('Kitchen exhaust fan', 'Electrical'), repairIcon('Switch or socket repair', 'Electrical'));
  // Workers and customers type job names, so a name such as this one must not reach into Object.prototype.
  assert.equal(repairIcon('constructor', 'Carpentry'), repairIcon('Door repair', 'Carpentry'));
});
