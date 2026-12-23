const test = require('node:test'), ok = require('node:assert/strict');
const C = require('../cuadralo/logica.js');
const j = (dia, de, a, x = {}) => ({ dia, ...C.medir({ de, a, ...x }) });
const reglas = (l, o) => C.revisar(l, o).filter(a => a.nivel !== 'dato').map(a => `${a.nivel}:${a.regla}`);
const gente = (...h) => h.map((horas, i) => ({ id: 'p' + i, nombre: 'P' + i, horas }));

test('mide turnos: de noche, partidos y con pausa', () => {
  ok.deepEqual([C.medir({ de: '16:00', a: '00:00' })].map(x => [x.ini, x.fin, x.dura]), [[960, 1440, 480]]);
  ok.deepEqual([C.medir({ de: '22:00', a: '06:00', pausa: 30 })].map(x => [x.fin, x.dura]), [[1800, 450]]);
  const p = C.medir({ de: '12:00', a: '16:00', de2: '20:00', a2: '00:30' }); ok.deepEqual([p.ini, p.fin, p.dura], [720, 1470, 510]);
  ok.equal(C.nocturnos(C.medir({ de: '16:00', a: '00:00' })), 120); ok.equal(C.nocturnos(C.medir({ de: '22:00', a: '07:00' })), 480); ok.equal(C.nocturnos(C.medir({ de: '05:00', a: '13:00' })), 60);
});
test('12 horas entre turnos: 11 h 59 incumple y 12 h justas no', () => {
  ok.ok(reglas([j(0, '14:00', '22:00'), j(1, '09:59', '15:00')]).includes('mal:entre'));
  ok.ok(!reglas([j(0, '14:00', '22:00'), j(1, '10:00', '15:00')]).includes('mal:entre'));
});
test('descanso semanal: 48 h bien, 36 a 48 depende, menos de 36 mal', () => {
  const s = (n, de, a) => Array.from({ length: n }, (_, d) => j(d, de, a));
  ok.deepEqual(reglas(s(5, '09:00', '17:00')), []);                                  // sábado y domingo libres
  ok.deepEqual(reglas(s(6, '14:30', '21:20')), ['ojo:semanal', 'ojo:horas']);        // solo domingo: 41 h 10 min y 41 h de trabajo
  ok.deepEqual(reglas(s(7, '10:00', '15:00')), ['mal:semanal']);                     // ningún día
  const dos = [...s(6, '09:00', '13:00'), ...[0, 1, 2, 3].map(d => j(7 + d, '09:00', '13:00'))];
  ok.deepEqual(reglas(dos, { periodo: 14 }), []);                                    // la segunda semana compensa: 3 días seguidos y más
  ok.ok(reglas([...s(6, '09:00', '13:00'), j(6, '09:00', '13:00'), ...[0, 1, 2, 3, 4].map(d => j(7 + d, '09:00', '13:00'))], { periodo: 14 }).includes('mal:semanal'));
});
test('horas: jornada completa, parcial y contratos pequeños', () => {
  const s = (n, a) => Array.from({ length: n }, (_, d) => j(d, '09:00', a));
  ok.deepEqual(reglas(s(5, '18:00')), ['ojo:horas']);                                // 45 h
  ok.deepEqual(reglas(s(5, '19:00')).sort(), ['ojo:diaria', 'ojo:diaria', 'ojo:diaria', 'ojo:diaria', 'ojo:diaria', 'ojo:horas']);
  ok.deepEqual(reglas(s(5, '14:00'), { contrato: 20 }), ['ojo:horas']);              // +25 %
  ok.match(C.revisar(s(5, '15:00'), { contrato: 20 })[0].ley, /solo vale si lo dice tu convenio/); // +50 %
  ok.deepEqual(reglas(s(5, '16:00'), { contrato: 20 }), ['mal:horas']);              // +75 %
  ok.deepEqual(reglas(s(2, '14:00'), { contrato: 8 }), ['mal:horas']);
  ok.deepEqual(reglas(s(5, '13:00'), { contrato: 20 }), []);
});
test('las plantillas salen cuadradas, legales y con todos los turnos cubiertos', () => {
  for (const tipo of Object.keys(C.PLANTILLAS)) for (const n of [4, 5, 7, 10, 16]) {
    const c = C.plantilla(tipo, gente(...Array.from({ length: n }, (_, i) => [40, 40, 40, 30, 20][i % 5]))), t0 = Date.now(), r = C.cuadrar(c, { semilla: n }), q = C.corregir(c, r.filas);
    ok.deepEqual(Object.values(q.personas).flatMap(p => p.avisos.filter(a => a.nivel === 'mal')), [], `${tipo} ${n}`);
    const huecos = q.faltan.reduce((a, f) => a + f.n, 0), total = Object.values(c.hace).flat().reduce((a, b) => a + b, 0);
    if (huecos) console.log(tipo, n, 'sin cubrir', huecos, 'de', total, C.balance(c));
    for (const x of c.turnos) c.hace[x.id].forEach((h, d) => { if (!h) ok.ok(!c.gente.some(p => r.filas[p.id][d] === x.id), 'nadie trabaja con el negocio cerrado'); });
    ok.ok(n < 5 || huecos === 0, `${tipo} ${n}: faltan ${huecos}`); ok.ok(Date.now() - t0 < 4000);
  }
});
test('equipos al azar: nunca incumple un descanso, aunque tenga que dejar huecos', () => {
  let s = 7; const az = n => (s = s * 16807 % 2147483647) % n;
  for (let k = 0; k < 40; k++) {
    const g = gente(...Array.from({ length: 2 + az(8) }, () => [40, 40, 35, 30, 20, 16][az(6)]));
    g.forEach(p => { p.no = Array.from({ length: 7 }, () => az(8) === 0); p.jefe = az(3) === 0; if (az(4) === 0) p.puede = { t0: false }; });
    const c = { ...C.plantilla(Object.keys(C.PLANTILLAS)[az(5)], g), jefes: az(2) === 0 }; for (const l of Object.values(c.hace)) l[az(7)] += az(3);
    const r = C.cuadrar(c, { semilla: k + 1, limite: 300 }), q = C.corregir(c, r.filas);
    ok.deepEqual(Object.values(q.personas).flatMap(p => p.avisos.filter(a => a.nivel === 'mal')), [], `caso ${k}`);
    for (const p of g) r.filas[p.id].forEach(id => ok.ok(!id || p.puede?.[id] !== false));
  }
});
test('respeta lo que dejas fijo y el turno del domingo anterior', () => {
  const g = gente(40, 40, 40, 40, 30), c = C.plantilla('bar', g);
  c.fijo = { p0: { 0: 'L', 5: 't1' }, p1: { 3: 't0' } }; c.antes = { p2: 0 };       // p2 cerró el domingo a medianoche
  const { filas } = C.cuadrar(c);
  ok.deepEqual([filas.p0[0], filas.p0[5], filas.p1[3]], [null, 't1', 't0']); ok.notEqual(filas.p2[0], 't0');
});
test('reparte los fines de semana: quien trabajó más el pasado, libra más este', () => {
  const g = gente(40, 40, 40, 40, 40, 40), c = C.plantilla('super', g);
  c.historia = Object.fromEntries(g.map((p, i) => [p.id, { finde: i < 3 ? 6 : 0, cierre: 0 }]));
  const { filas } = C.cuadrar(c), finde = i => filas['p' + i].slice(5).filter(Boolean).length;
  ok.ok(finde(0) + finde(1) + finde(2) < finde(3) + finde(4) + finde(5));
});
test('avisa si un cambio a mano rompe algo', () => {
  const g = gente(40), c = { turnos: [{ id: 'a', nombre: 'Mañana', de: '09:00', a: '17:00' }, { id: 'b', nombre: 'Noche', de: '16:00', a: '00:00' }], hace: { a: [1, 1, 1, 0, 0, 0, 0], b: [0, 0, 0, 0, 0, 0, 0] }, gente: g };
  g[0].no = [0, 0, 1, 0, 0, 0, 0];
  const q = C.corregir(c, { p0: ['b', 'a', 'a', null, null, null, null] });
  ok.deepEqual(q.faltan, [{ d: 0, turno: 'Mañana', n: 1 }]); ok.deepEqual(q.personas.p0.avisos.map(a => a.regla), ['entre', 'nopuede']);
});
