const test = require('node:test');
const { deepStrictEqual: igual, ok } = require('node:assert');
const G = require('../gimnasio/logica.js');
const con = (...s) => { const d = G.nuevo(); for (const [f, e, kg, n] of s) G.apuntar(d, e, kg, n, f, 1000 + d.series.length); return d; };

test('el catálogo no repite nombres y todo tiene grupo y medida', () => {
  igual(new Set(G.CATALOGO.map(e => e.id)).size, G.CATALOGO.length);
  for (const e of G.CATALOGO) ok(G.GRUPOS[e.g] && G.MEDIDAS[e.t] && (e.t !== 'peso' || e.p > 0), e.n);
});

test('propone lo de la última vez, serie a serie', () => {
  const d = con(['2026-12-01', 'prensa', 100, 12], ['2026-12-08', 'prensa', 120, 10], ['2026-12-08', 'prensa', 130, 8]);
  igual(G.toca(d, 'prensa', '2026-12-23'), { i: 0, kg: 120, n: 10 });
  G.apuntar(d, 'prensa', 120, 10, '2026-12-23', 1); igual(G.toca(d, 'prensa', '2026-12-23'), { i: 1, kg: 130, n: 8 });
  G.apuntar(d, 'prensa', 130, 9, '2026-12-23', 2); igual(G.toca(d, 'prensa', '2026-12-23'), { i: 2, kg: 130, n: 9 }); // ya no hay más de la otra vez: repite la última
});

test('si hoy vas con más peso, la siguiente también sube', () => {
  const d = con(['2026-12-08', 'press-banca', 60, 8], ['2026-12-08', 'press-banca', 60, 7], ['2026-12-23', 'press-banca', 62.5, 8]);
  igual(G.toca(d, 'press-banca', '2026-12-23'), { i: 1, kg: 62.5, n: 7 });
  const m = con(['2026-12-08', 'dominadas', 5, 6], ['2026-12-08', 'dominadas', 0, 8], ['2026-12-23', 'dominadas', 0, 6]);
  igual(G.toca(m, 'dominadas', '2026-12-23').kg, 0); // nunca baja de cero
});

test('la primera vez pone algo razonable según se mida', () => {
  const d = G.nuevo();
  igual(['prensa', 'dominadas', 'plancha', 'baloncesto'].map(e => G.toca(d, e, '2026-12-23')), [{ i: 0, kg: 20, n: 10 }, { i: 0, kg: 0, n: 8 }, { i: 0, kg: 0, n: 30 }, { i: 0, kg: 0, n: 60 }]);
});

test('escribe las series como las diría una persona', () => {
  const t = (s, m) => G.escribe(s.map(([kg, n]) => ({ kg, n })), m);
  igual(t([[80, 8], [80, 8], [80, 7]], 'peso'), '80 kg × 8, 8 y 7');
  igual(t([[80, 8], [82.5, 6]], 'peso'), '80 kg × 8, 82,5 kg × 6');
  igual(t([[0, 8]], 'corporal'), '8');
  igual(t([[0, 8], [0, 7], [5, 5]], 'corporal'), '8 y 7, 5 con 5 kg');
  igual(t([[0, 40], [0, 35]], 'tiempo'), '40 y 35 s');
  igual(t([[0, 90]], 'minutos'), '90 min');
  igual(t([], 'peso'), '');
});

test('récord es lo que nunca habías hecho', () => {
  const d = con(['2026-12-01', 'prensa', 100, 10], ['2026-12-01', 'prensa', 120, 6]);
  const r = (kg, n) => G.esRecord(d, G.apuntar(d, 'prensa', kg, n, '2026-12-23', 1));
  igual(r(100, 10), false); igual(r(100, 11), true); igual(r(100, 11), false); // la segunda vez ya no
  igual(r(110, 6), false); igual(r(110, 7), true); igual(r(125, 1), true);
  const n = G.nuevo(); igual(G.esRecord(n, G.apuntar(n, 'prensa', 100, 10, '2026-12-23', 1)), false); // el primer día no cuenta
});

test('la última vez no es hoy', () => {
  const d = con(['2026-12-08', 'fondos', 0, 10], ['2026-12-23', 'fondos', 0, 11]);
  igual(G.anterior(d, 'fondos', '2026-12-23').f, '2026-12-08'); igual(G.anterior(d, 'fondos', '2026-12-08'), null);
});

test('repetir un día deja sus ejercicios en el mismo orden', () => {
  const d = con(['2026-12-08', 'prensa', 100, 10], ['2026-12-08', 'fondos', 0, 10], ['2026-12-08', 'prensa', 100, 10], ['2026-12-08', 'plancha', 0, 40]);
  G.repetir(d, '2026-12-08', '2026-12-23'); igual(G.deHoy(d, '2026-12-23'), ['prensa', 'fondos', 'plancha']);
  igual(G.deHoy(d, '2026-12-24'), []); // al día siguiente ya no
  G.apuntar(d, 'dominadas', 0, 8, '2026-12-23', 1); igual(G.deHoy(d, '2026-12-23'), ['prensa', 'fondos', 'plancha', 'dominadas']);
});

test('el calendario empieza en lunes y dice qué grupos tocaste', () => {
  const c = G.calendario(con(['2026-12-08', 'prensa', 100, 10], ['2026-12-08', 'dominadas', 0, 8], ['2026-12-08', 'fondos', 0, 8]), '2026-12');
  igual(c[0], null); igual(c.findIndex(x => x?.f === '2026-12-01'), 1); // el 1 de diciembre de 2026 es martes
  igual(c.find(x => x?.f === '2026-12-08').g, ['pierna', 'torso']); igual(c.filter(Boolean).length, 31);
});

test('busca sin tildes ni mayúsculas y primero lo que usas', () => {
  const d = con(['2026-12-08', 'gemelo-maquina', 40, 15]);
  ok(G.buscar(d, 'BICEPS').some(e => e.id === 'curl-biceps'));
  igual(G.buscar(d, 'gemelo')[0].id, 'gemelo-maquina'); igual(G.buscar(d, 'zzz'), []); igual(G.usados(d), ['gemelo-maquina']);
});

test('se puede crear un ejercicio, y no pisa a otro que se llame igual', () => {
  const d = G.nuevo(), a = G.crear(d, '  Remo  Pendlay ', 'torso', 'peso'), b = G.crear(d, 'Remo Pendlay', 'torso', 'peso');
  igual([a, b], ['remo-pendlay', 'remo-pendlay-2']); igual(G.ejercicio(d, a), { id: a, n: 'Remo Pendlay', g: 'torso', t: 'peso', p: 2.5 });
  igual(G.crear(d, '¡¡!!', 'torso', 'peso').startsWith('ejercicio'), true); igual(G.crear(d, 'Prensa', 'pierna', 'peso'), 'prensa-2');
});

test('lo mejor de cada ejercicio', () => {
  const d = con(['2026-12-01', 'prensa', 100, 12], ['2026-12-08', 'prensa', 120, 8], ['2026-12-08', 'prensa', 120, 6]);
  const m = G.mejores(d, 'prensa'); igual([m.kg.kg, m.kg.n, m.n.kg, m.n.n], [120, 8, 100, 12]);
  igual(G.mejores(con(['2026-12-01', 'plancha', 0, 40], ['2026-12-02', 'plancha', 0, 55]), 'plancha').n.n, 55); igual(G.mejores(d, 'fondos'), null);
});

test('cambiar y borrar una serie', () => {
  const d = con(['2026-12-01', 'prensa', 100, 12]), i = d.series[0].i;
  G.cambiar(d, i, 105, 11); igual([d.series[0].kg, d.series[0].n], [105, 11]); G.quitar(d, i); igual(d.series, []);
});

test('la copia vuelve igual y no acepta cualquier cosa', () => {
  const d = con(['2026-12-01', 'prensa', 100, 12], ['2026-12-01', 'dominadas', 0, 8]); G.crear(d, 'Mío', 'saltos', 'corporal');
  igual(G.abrirCopia(G.hacerCopia(d)), d);
  for (const malo of ['', '{', '{}', '[]', 'null', '{"app":"mi-dinero"}', '{"app":"gimnasio","v":1,"series":{}}']) igual(G.abrirCopia(malo), null);
  const sucio = JSON.parse(G.hacerCopia(d)); sucio.series.push({ f: 'ayer', e: 'prensa', kg: 1, n: 1 }, { f: '2026-12-02', e: 'no-existe', kg: 1, n: 1 }, { f: '2026-12-02', e: 'prensa', kg: '<b>', n: 1 }, null); igual(G.abrirCopia(JSON.stringify(sucio)).series.length, 2);
});
