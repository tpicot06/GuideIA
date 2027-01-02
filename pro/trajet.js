// GuideIA Pro, fonctions pures : trajet, points de parole, déclenchement, partage. Testées par tests.mjs.
import { dist } from '../lib.js';
import { locate, pointAt } from '../rando.js';

export const WPM = 145; // mots lus par minute
export const REACH = 3000; // au-delà, un récit dont on a manqué le départ n'est plus lancé
const LATE = 15000; // un récit en attente derrière un autre est abandonné plus loin que cela
export const words = t => (t.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || []).length;
export const minutes = t => words(t) / WPM;
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------- Tracé : [lat, lon, null, mètres depuis le départ] ---------- */
export function makeLine(coords, tol = 20) { // coords : [[lat, lon]], allégé à tol mètres près
  const k = Math.cos(coords[0][0] * Math.PI / 180) * 111320, x = coords.map(p => p[1] * k), y = coords.map(p => p[0] * 111320);
  const keep = new Uint8Array(coords.length), todo = [[0, coords.length - 1]]; keep[0] = keep[coords.length - 1] = 1;
  while (todo.length) {
    const [a, b] = todo.pop(), dx = x[b] - x[a], dy = y[b] - y[a], l2 = dx * dx + dy * dy; let far = 0, at = 0;
    for (let i = a + 1; i < b; i++) {
      const t = l2 ? Math.max(0, Math.min(1, ((x[i] - x[a]) * dx + (y[i] - y[a]) * dy) / l2)) : 0, d = Math.hypot(x[i] - x[a] - t * dx, y[i] - y[a] - t * dy);
      if (d > far) { far = d; at = i; }
    }
    if (far > tol) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  let m = 0, last = null;
  return coords.filter((_, i) => keep[i]).map(([lat, lon]) => { if (last) m += dist(last, { lat, lon }); last = { lat, lon }; return [+lat.toFixed(5), +lon.toFixed(5), null, Math.round(m)]; });
}
export const lineLen = line => line?.length ? line.at(-1)[3] : 0;
// Points réguliers le long du tracé, pour chercher les lieux autour
export function samples(line, step = 12000, max = 25) {
  const L = lineLen(line), n = Math.min(max, Math.max(1, Math.ceil(L / step)));
  return Array.from({ length: n + 1 }, (_, i) => { const p = pointAt(line, L * i / n); return { lat: p[0], lon: p[1] }; });
}
// Place les points de parole sur le tracé. Un aller-retour repasse au même endroit : chaque point suit le précédent
export function placePoints(points, line) {
  let prev = 0;
  for (const p of points) {
    if (p.m == null) p.m = Math.round(locate(line, p, prev).m);
    p.m = Math.max(0, Math.min(lineLen(line), p.m)); const q = pointAt(line, p.m); p.lat = +q[0].toFixed(5); p.lon = +q[1].toFixed(5); prev = p.m;
  }
  return points.sort((a, b) => a.m - b.m);
}
// Récits qui commenceraient avant la fin du précédent, à la vitesse moyenne du trajet
export function crowded(points, speed = 20) {
  const bad = new Set(); let end = -1;
  for (const p of points) { if (p.m < end) bad.add(p.id); end = Math.max(end, p.m) + (p.text ? minutes(p.text) : p.min) * 60 * speed; }
  return bad;
}

/* ---------- En route ---------- */
// Le chauffeur peut prendre une autre route que le tracé : les récits suivent alors les lieux, dans l'ordre du trajet.
// Jusqu'où un récit garde son sens autour de son point : un site 4 km, une région 12 km
export const radius = p => Math.max(4000, Math.min(12000, (p.text ? minutes(p.text) : p.min) * 2000));
// État : { m, t, done: Set, queue: [] } + hors tracé : off, odo (mètres roulés), hi (dernier récit lancé), near (distance la plus courte à chaque point)
export function advance(st, trip, pos, now) {
  const first = st.t == null, dt = first ? 0 : (now - st.t) / 1000, q = locate(trip.line, pos, st.m || 0, dt), on = q.d < 400;
  const jump = q.m - (st.m || 0), was = st.off;
  if (on && (first || jump <= 3000 + dt * 50)) { st.m = q.m; st.t = now; st.hi = 0; st.off = false; } // un saut impossible attend d'être confirmé
  const fresh = on && st.t === now;
  if (!on) { if (!st.off) { st.off = true; st.odo = 0; st.near = {}; } else if (st.pos) st.odo += dist(st.pos, pos); }
  st.pos = pos;
  for (const p of trip.points) {
    if (st.done.has(p.id) || st.queue.includes(p.id) || !p.text) continue;
    if (fresh) {
      if (st.m < p.m) continue;
      if (st.m <= p.m + REACH || was && dist(pos, p) < radius(p)) st.queue.push(p.id); else st.done.add(p.id); // dépassé
    } else if (!on) {
      const at = Math.max(st.m || 0, st.hi || 0); if (!first && (p.m < at || p.m > at + 5000 + st.odo * 1.6)) continue; // pas le retour pendant l'aller
      const d = dist(pos, p), min = st.near[p.id] = Math.min(st.near[p.id] ?? Infinity, d);
      if (d < 600 || min < radius(p) && d > min + 300 && d < radius(p) + REACH) { st.queue.push(p.id); st.hi = Math.max(at, p.m); st.odo = 0; } // on vient de passer au plus près
    }
  }
  return q.d;
}
export function takeNext(st, trip) {
  while (st.queue.length) {
    const p = trip.points.find(x => x.id === st.queue[0]); st.queue.shift(); if (!p) continue;
    st.done.add(p.id); if (st.off && st.pos ? dist(st.pos, p) <= LATE : (st.m || 0) <= p.m + LATE) return p;
  }
  return null;
}
export const upcoming = (st, trip) => trip.points.find(p => p.text && !st.done.has(p.id) && p.m >= Math.max(st.m || 0, st.off && st.hi || 0) - 50) || null;
// Étapes et récits dans l'ordre de la route
export function steps(trip) {
  let prev = 0; const L = lineLen(trip.line), n = trip.stops.length - 1;
  const stops = trip.stops.map((s, i) => ({ stop: s, m: prev = i === n ? L : i ? Math.max(prev, locate(trip.line, s, prev).m) : 0 }));
  return [...stops.slice(0, 1), ...[...stops.slice(1, -1), ...trip.points.filter(p => p.text).map(p => ({ point: p, m: p.m }))].sort((a, b) => a.m - b.m), ...stops.slice(1).slice(-1)];
}

/* ---------- Réponses de Claude ---------- */
export function readPlan(raw, len) {
  let d; try { d = JSON.parse(raw); } catch { return null; }
  if (!Array.isArray(d?.points)) return null;
  const pts = d.points.filter(p => p && Number.isFinite(p.km) && p.km >= 0 && p.km * 1000 <= len + 500 && typeof p.title === 'string' && p.title.trim())
    .map(p => ({ id: uid(), title: p.title.trim().slice(0, 90), hint: String(p.angle || '').slice(0, 400), m: Math.round(Math.min(len, p.km * 1000)), min: Math.max(1, Math.min(10, Math.round(p.minutes) || 4)), text: '', sources: [], doubts: '', ok: false }));
  return pts.length ? pts.sort((a, b) => a.m - b.m) : null;
}
const tag = (t, k) => t.match(new RegExp(`<${k}>([\\s\\S]*?)</${k}>`, 'i'))?.[1].trim();
export function readStory(raw) {
  const text = tag(raw, 'recit'); if (!text) return null;
  const doubts = tag(raw, 'doutes') || '';
  return { text: text.replace(/<[^>]+>/g, '').replace(/^#+\s*/gm, '').replace(/\*\*?|__/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim(), doubts: /^(aucune?|rien|néant)\b/i.test(doubts) ? '' : doubts.replace(/<[^>]+>/g, '') };
}
export function readSources(content) {
  const seen = new Map();
  for (const b of content || []) for (const c of b.citations || []) if (/^https:\/\//.test(c.url || '') && !seen.has(c.url)) seen.set(c.url, { title: (c.title || new URL(c.url).hostname).slice(0, 120), url: c.url });
  return [...seen.values()].slice(0, 10);
}

/* ---------- Partage ---------- */
const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
const place = p => p && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180 && typeof p.lat === 'number' && typeof p.lon === 'number';
// Un trajet reçu par lien ou fichier : on ne garde que ce qu'on connaît
export function cleanTrip(d) {
  if (!d || d.app !== 'guideia-pro' || !Array.isArray(d.stops) || !Array.isArray(d.points)) throw new Error('Ce n’est pas un trajet GuideIA Pro, ou il est incomplet.');
  const stops = d.stops.filter(place).slice(0, 20).map(p => ({ title: str(p.title, 90), lat: p.lat, lon: p.lon }));
  const raw = Array.isArray(d.line) ? d.line.filter(p => Array.isArray(p) && place({ lat: p[0], lon: p[1] })) : [], line = raw.length > 1 ? makeLine(raw, 0) : null;
  const points = d.points.filter(p => place(p) || (line && Number.isFinite(p?.m))).slice(0, 40).map((p, i) => ({ id: str(p.id, 40) || 'p' + i, title: str(p.title, 90) || 'Récit', hint: str(p.hint, 400), lat: p.lat, lon: p.lon, m: line && Number.isFinite(p.m) ? p.m : null, min: Math.max(1, Math.min(10, +p.min || 4)), text: str(p.text, 20000), doubts: str(p.doubts, 3000), ok: p.ok === true,
    sources: (Array.isArray(p.sources) ? p.sources : []).filter(s => /^https:\/\//.test(s?.url || '')).slice(0, 10).map(s => ({ title: str(s.title, 120) || s.url, url: s.url })) }));
  if (stops.length < 2) throw new Error('Ce trajet n’a pas de départ et d’arrivée.');
  if (new Set(points.map(p => p.id)).size !== points.length) points.forEach((p, i) => p.id = 'p' + i);
  if (line) placePoints(points, line);
  return { app: 'guideia-pro', id: str(d.id, 40) || uid(), name: str(d.name, 90) || 'Trajet', date: +d.date || Date.now(), dur: +d.dur || 0, stops, line, points };
}
export const pureTrip = t => ({ ...t, line: t.line?.map(p => [p[0], p[1]]) || null });
const pipe = async (bytes, s) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(s)).arrayBuffer());
export async function toCode(trip) {
  const z = await pipe(new TextEncoder().encode(JSON.stringify(pureTrip(trip))), new CompressionStream('gzip')); let s = '';
  for (let i = 0; i < z.length; i += 8192) s += String.fromCharCode(...z.subarray(i, i + 8192));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export async function fromCode(code) {
  let d; try { d = JSON.parse(new TextDecoder().decode(await pipe(Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), new DecompressionStream('gzip')))); } catch { throw new Error('Ce lien est incomplet. Demandez qu’on vous le renvoie, ou utilisez le fichier.'); }
  return cleanTrip(d);
}
