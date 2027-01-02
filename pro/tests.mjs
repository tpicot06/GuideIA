// node pro/tests.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeLine, lineLen, placePoints, crowded, advance, takeNext, upcoming, readPlan, readStory, readSources, cleanTrip, toCode, fromCode, words, samples } from './trajet.js';
// Route droite vers l'est, 1 km tous les 0,0125° environ, puis retour par la même route
const go = Array.from({ length: 101 }, (_, i) => [43.7, 5 + i * 0.01]), line = makeLine(go), L = lineLen(line), at = m => ({ lat: 43.7, lon: 5 + m / L });
assert.equal(line.length, 2, 'une droite se résume à deux points'); assert(Math.abs(L - 80400) < 500);
assert(samples(line).length <= 26 && samples(line).length > 5);
const P = (id, m, o) => ({ id, title: id, hint: '', m, min: 2, text: 'un deux trois', sources: [], doubts: '', ok: true, ...o });
{ // déclenchement, file d'attente, récit manqué
  const t = { line, points: placePoints([P('a', 5000), P('b', 5500), P('c', 30000), P('vide', 31000, { text: '' })], line) }, st = { m: 0, t: null, done: new Set(), queue: [] };
  advance(st, t, at(0), 0); assert.equal(takeNext(st, t), null); assert.equal(upcoming(st, t).id, 'a');
  advance(st, t, at(5100), 300e3); assert.equal(takeNext(st, t).id, 'a');
  advance(st, t, at(5600), 330e3); assert.deepEqual(st.queue, ['b']);
  advance(st, t, at(29000), 331e3); assert(st.m < 6000, 'un saut impossible est ignoré');
  advance(st, t, at(22000), 1500e3); assert.equal(takeNext(st, t), null, 'un récit trop ancien est abandonné'); assert.equal(upcoming(st, t).id, 'c');
  advance(st, t, at(34000), 2200e3); assert.equal(takeNext(st, t), null); assert(st.done.has('c'), 'récit dépassé pendant un tunnel');
  const off = { m: 0, t: null, done: new Set(), queue: [] }; advance(off, t, { lat: 43.8, lon: 5.2 }, 0); assert.deepEqual(off.queue, [], 'loin de la route, rien ne part');
}
{ // aller-retour : le récit du retour ne part pas à l'aller
  const r = makeLine([...go, ...go.slice(0, -1).reverse()]), t = { line: r, points: placePoints([P('aller', 20000), P('retour', 2 * L - 20000)], r) }, st = { m: 0, t: null, done: new Set(), queue: [] }, said = [];
  for (let m = 0, i = 0; m <= 2 * L; m += 1000, i++) { advance(st, t, at(m <= L ? m : 2 * L - m), i * 50e3); const p = takeNext(st, t); if (p) said.push(p.id); if (m < L) assert(!said.includes('retour')); }
  assert.deepEqual(said, ['aller', 'retour']);
}
assert.deepEqual([...crowded([P('a', 0, { text: 'mot '.repeat(1450) }), P('b', 5000), P('c', 40000)])], ['b']);
assert.equal(readPlan('pas du json', L), null); assert.equal(readPlan('{"points":[{"km":900,"title":"x"}]}', L), null);
assert.deepEqual(readPlan('{"points":[{"km":9,"title":"B","minutes":50,"angle":""},{"km":2,"title":"A","minutes":3,"angle":"z"}]}', L).map(p => [p.title, p.m, p.min]), [['A', 2000, 3], ['B', 9000, 10]]);
assert.deepEqual(readStory('Voici.\n<recit>**Bonjour**  à tous.</recit><doutes>Aucun</doutes>'), { text: 'Bonjour à tous.', doubts: '' }); assert.equal(readStory('rien'), null);
assert.equal(readSources([{ citations: [{ url: 'https://a.fr/x', title: 'A' }, { url: 'https://a.fr/x' }, { url: 'javascript:1' }] }]).length, 1);
{ // exemple livré, et aller-retour par lien
  const t = cleanTrip(JSON.parse(readFileSync(new URL('trajets/alpilles.json', import.meta.url)))); assert.equal(t.points.length, 5); assert(t.points.every(p => words(p.text) > 200 && p.sources.length && !/[()*#]/.test(p.text)));
  t.line = makeLine([[43.7, 7.26], [43.49, 5.62], [43.7, 5.09], [43.8, 4.93], [43.74, 4.79]]); placePoints(t.points, t.line); assert.deepEqual(t.points.map(p => p.id), ['victoire', 'alpilles', 'saint-remy', 'baux', 'fontvieille']);
  const code = await toCode(t), back = await fromCode(code); assert.deepEqual(back.points.map(p => [p.id, p.text, p.m]), t.points.map(p => [p.id, p.text, p.m])); assert(code.length < 30000, 'taille du lien');
  await assert.rejects(fromCode(code.slice(0, 500))); assert.throws(() => cleanTrip({ app: 'autre' }));
  console.log('lien :', code.length, 'caractères');
}
console.log('ok');
