'use strict';
// Cuentas de «Gimnasio», sin pantalla. Una serie = { i, f: 'AAAA-MM-DD', h: minuto del día, e: ejercicio, kg, n }.
// «n» son repeticiones, segundos o minutos, según cómo se mida el ejercicio. En los de tu peso, «kg» es el lastre.
const GRUPOS = { torso: 'Torso', pierna: 'Pierna', core: 'Core y lumbar', saltos: 'Saltos y cancha' };
const MEDIDAS = { peso: 'Peso y repeticiones', corporal: 'Con tu peso', tiempo: 'Segundos', minutos: 'Minutos' };
const EMPIEZA = { peso: [20, 10], corporal: [0, 8], tiempo: [0, 30], minutos: [0, 60] };
const e = (g, t, p, ...n) => n.map(x => ({ id: slug(x), n: x, g, t, p }));
const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\b(de|en|al|con|a|la)\b/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const CATALOGO = [
  ...e('torso', 'corporal', 2.5, 'Dominadas', 'Dominadas supinas', 'Flexiones', 'Fondos', 'Remo invertido', 'Muscle up'),
  ...e('torso', 'peso', 2.5, 'Press banca', 'Press inclinado', 'Press militar', 'Remo con mancuerna', 'Remo con barra', 'Curl de bíceps', 'Tríceps en polea', 'Elevaciones laterales', 'Aperturas'),
  ...e('torso', 'peso', 5, 'Jalón al pecho', 'Remo en máquina', 'Press de pecho en máquina'),
  ...e('pierna', 'peso', 5, 'Prensa', 'Extensión de cuádriceps', 'Curl femoral', 'Gemelo en máquina', 'Hip thrust', 'Abductores', 'Aductores'),
  ...e('pierna', 'peso', 2.5, 'Sentadilla', 'Sentadilla búlgara', 'Peso muerto', 'Peso muerto rumano', 'Zancadas'),
  ...e('pierna', 'tiempo', 0, 'Sentadilla en pared'),
  ...e('core', 'tiempo', 0, 'Plancha', 'Plancha lateral', 'Hollow'),
  ...e('core', 'corporal', 2.5, 'Extensión lumbar', 'Elevación de piernas', 'Rueda abdominal', 'Puente de glúteo', 'Bird dog', 'Abdominales'),
  ...e('core', 'peso', 2.5, 'Press Pallof'),
  ...e('saltos', 'corporal', 2.5, 'Salto al cajón', 'Salto vertical', 'Salto a una pierna', 'Pogos'),
  ...e('saltos', 'tiempo', 0, 'Comba'),
  ...e('saltos', 'minutos', 0, 'Baloncesto', 'Tiro a canasta', 'Correr', 'Bici', 'Remo', 'Caminar', 'Estirar'),
];
const nuevo = () => ({ v: 1, descanso: 90, ej: {}, series: [], plan: null });
const ejercicio = (d, id) => d.ej[id] || CATALOGO.find(x => x.id === id);
const idSerie = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function apuntar(d, id, kg, n, f, h) { const s = { i: idSerie(), f, h, e: id, kg, n }; d.series.push(s); return s; }
function cambiar(d, i, kg, n) { const s = d.series.find(x => x.i === i); if (s) Object.assign(s, { kg, n }); }
function quitar(d, i) { d.series = d.series.filter(x => x.i !== i); }

const dia = (d, f, id) => d.series.filter(s => s.f === f && (!id || s.e === id));
function sesiones(d, id) {
  const m = new Map(); for (const s of d.series) if (s.e === id) m.set(s.f, [...m.get(s.f) || [], s]);
  return [...m].map(([f, series]) => ({ f, series })).sort((a, b) => b.f.localeCompare(a.f));
}
const anterior = (d, id, f) => sesiones(d, id).find(s => s.f < f) || null;

// Lo que toca ahora: lo mismo que la última vez en esa serie, con lo que hoy hayas subido o bajado de peso.
function toca(d, id, f) {
  const hoy = dia(d, f, id), antes = anterior(d, id, f)?.series || [], i = hoy.length, u = hoy.at(-1);
  if (antes[i]) return { i, kg: Math.max(0, antes[i].kg + (u && u.kg !== antes[i - 1].kg ? u.kg - antes[i - 1].kg : 0)), n: antes[i].n };
  const s = u || antes.at(-1), [kg, n] = EMPIEZA[ejercicio(d, id).t];
  return { i, kg: s ? s.kg : kg, n: s ? s.n : n };
}

const num = x => String(x).replace('.', ',');
const y = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l.join('');
function escribe(series, t) {
  if (t === 'tiempo' || t === 'minutos') return series.length ? `${y(series.map(s => s.n))} ${t === 'tiempo' ? 's' : 'min'}` : '';
  const g = []; for (const s of series) g.at(-1)?.kg === s.kg ? g.at(-1).l.push(s.n) : g.push({ kg: s.kg, l: [s.n] });
  return g.map(({ kg, l }) => t === 'peso' ? `${num(kg)} kg × ${y(l)}` : kg ? `${y(l)} con ${num(kg)} kg` : y(l)).join(', ');
}

// Récord: ninguna serie de antes llega a la vez a ese peso y a esas repeticiones. El primer día no cuenta.
const esRecord = (d, s) => { const otras = d.series.filter(x => x.e === s.e && x !== s); return otras.some(x => x.f < s.f) && !otras.some(x => x.kg >= s.kg && x.n >= s.n); };
function mejores(d, id) {
  const l = d.series.filter(s => s.e === id); if (!l.length) return null;
  const max = (a, b) => l.reduce((m, s) => s[a] > m[a] || (s[a] === m[a] && s[b] > m[b]) ? s : m);
  return { kg: max('kg', 'n'), n: max('n', 'kg') };
}

const unicos = l => [...new Set(l)];
const usados = d => { const c = {}; d.series.forEach((s, i) => (c[s.e] = i)); return Object.keys(c).sort((a, b) => c[b] - c[a]); };
const deHoy = (d, f) => unicos([...(d.plan?.f === f ? d.plan.l : []), ...dia(d, f).map(s => s.e)]);
const repetir = (d, f, hoy) => { d.plan = { f: hoy, l: unicos([...deHoy(d, hoy), ...dia(d, f).map(s => s.e)]) }; };
const poner = (d, id, hoy) => { d.plan = { f: hoy, l: unicos([...deHoy(d, hoy), id]) }; };
const sacar = (d, id, hoy) => { d.plan = { f: hoy, l: deHoy(d, hoy).filter(x => x !== id) }; };
const ultimosDias = (d, hoy) => unicos(d.series.map(s => s.f)).filter(f => f < hoy).sort().reverse();

function calendario(d, mes) {
  const [a, m] = mes.split('-').map(Number), hueco = (new Date(Date.UTC(a, m - 1, 1)).getUTCDay() + 6) % 7, n = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return [...Array(hueco).fill(null), ...Array.from({ length: n }, (_, i) => { const f = `${mes}-${String(i + 1).padStart(2, '0')}`; return { f, d: i + 1, g: unicos(dia(d, f).map(s => ejercicio(d, s.e).g)) }; })];
}

const todos = d => [...Object.values(d.ej), ...CATALOGO.filter(x => !d.ej[x.id])];
function buscar(d, q) {
  const b = slug(q), u = usados(d), sitio = x => { const i = u.indexOf(x.id); return i < 0 ? 1e6 : i; };
  return todos(d).filter(x => slug(x.n).includes(b)).sort((a, z) => sitio(a) - sitio(z));
}
function crear(d, nombre, g, t) {
  const n = nombre.replace(/\s+/g, ' ').trim().slice(0, 40) || 'Ejercicio', base = slug(n) || 'ejercicio'; let id = base;
  for (let i = 2; ejercicio(d, id); i++) id = `${base}-${i}`;
  d.ej[id] = { id, n, g, t, p: t === 'peso' || t === 'corporal' ? 2.5 : 0 };
  return id;
}

const hacerCopia = d => JSON.stringify({ app: 'gimnasio', ...d });
function abrirCopia(texto) {
  let o; try { o = JSON.parse(texto); } catch { return null; }
  if (o?.app !== 'gimnasio' || o.v !== 1 || !Array.isArray(o.series)) return null;
  const d = nuevo(), bien = x => typeof x === 'number' && x >= 0 && x < 1e5;
  for (const [id, x] of Object.entries(o.ej || {})) if (GRUPOS[x?.g] && MEDIDAS[x.t] && x.n) d.ej[id] = { id, n: String(x.n).slice(0, 40), g: x.g, t: x.t, p: bien(x.p) ? x.p : 2.5 };
  d.series = o.series.filter(s => s && /^\d{4}-\d{2}-\d{2}$/.test(s.f) && ejercicio(d, s.e) && bien(s.kg) && bien(s.n)).map(s => ({ i: String(s.i || idSerie()), f: s.f, h: bien(s.h) ? s.h : 0, e: s.e, kg: s.kg, n: s.n }));
  if (bien(o.descanso)) d.descanso = o.descanso;
  if (o.plan?.f && Array.isArray(o.plan.l)) d.plan = { f: String(o.plan.f), l: o.plan.l.filter(id => ejercicio(d, id)) };
  if (o.copia) d.copia = String(o.copia);
  return d;
}

if (typeof module !== 'undefined') module.exports = { GRUPOS, MEDIDAS, CATALOGO, nuevo, ejercicio, apuntar, cambiar, quitar, dia, sesiones, anterior, toca, escribe, esRecord, mejores, usados, deHoy, repetir, poner, sacar, ultimosDias, calendario, todos, buscar, crear, hacerCopia, abrirCopia, num, slug };
