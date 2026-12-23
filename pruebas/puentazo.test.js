const test = require('node:test'), ok = require('node:assert/strict');
const P = require('../puentazo/logica.js');
const LV = [1, 1, 1, 1, 1, 0, 0], LS = [1, 1, 1, 1, 1, 1, 0];
const yo = (x = {}) => P.preparar({ region: 'madrid', trabaja: LV, dias: 22, ...x });
const f = i => P.fecha(i).toISOString().slice(0, 10);

test('el calendario de 2027 cuadra', () => {
  ok.equal(P.diaSemana(P.indice('2027-01-01')), 4);          // viernes
  ok.equal(P.diaSemana(P.indice('2027-12-31')), 4);          // viernes
  for (let i = 0; i < P.N; i++) ok.equal(P.diaSemana(i), (P.fecha(i).getUTCDay() + 6) % 7);
});
test('cada territorio tiene 12 festivos (14 menos los 2 locales)', () => {
  for (const r of Object.keys(P.REGIONES)) ok.equal([...P.festivos(r).keys()].filter(i => i < 365).length, 12, r);
});
test('Madrid: 3 días pedidos en Semana Santa dan 10 seguidos', () => {
  const [m] = P.mejores(yo());
  ok.deepEqual([f(m.i), f(m.j), m.dias, m.coste[0]], ['2027-03-19', '2027-03-28', 10, 3]);
});
test('Cataluña: Semana Santa ya sale gratis, así que el mejor es diciembre', () => {
  const [m] = P.mejores(yo({ region: 'cataluna' }));
  ok.deepEqual([f(m.i), f(m.j), m.dias, m.base, m.coste[0]], ['2027-12-04', '2027-12-12', 9, 3, 3]);
});
test('quien trabaja sábados paga también los sábados', () => {
  const c = P.candidatos([yo({ trabaja: LS })], { min: 1, max: 16 }).find(c => f(c.i) === '2027-03-19' && f(c.j) === '2027-03-19');
  ok.equal(c, undefined);                                     // el festivo suelto no gasta días
  const s = P.candidatos([yo({ trabaja: LS })], { min: 10, max: 10 }).find(c => f(c.i) === '2027-03-19');
  ok.equal(s.coste[0], 5);                                    // sáb 20, lun 22, mar 23, mié 24, sáb 27
});
test('en días naturales cuentan los días de en medio', () => {
  const c = P.candidatos([yo({ naturales: true })], { min: 16, max: 16 }).find(c => f(c.i) === '2027-08-07');
  ok.equal(c.coste[0], f(c.j) === '2027-08-22' ? 12 : NaN);   // del lun 9 al vie 20
});
test('el plan no se pasa de días, no se solapa y respeta los meses vetados', () => {
  for (const region of Object.keys(P.REGIONES)) for (const semanas of [0, 1, 2, 3]) for (const trabaja of [LV, LS]) for (const naturales of [false, true]) {
    const p = yo({ region, trabaja, naturales, dias: 23 }), r = P.planificar([p], semanas, [6, 11]);
    ok.ok(r.gasta[0] <= 23 && r.plan.length > 0, region + semanas);
    ok.equal(!!r.verano, semanas > 0);
    r.plan.forEach((c, n) => {
      if (n) ok.ok(c.i > r.plan[n - 1].j + 7);
      let pedidos = 0;
      for (let i = c.i; i <= c.j; i++) if (p.curra[i]) { pedidos++; ok.ok(![6, 11].includes(P.fecha(i).getUTCMonth())); }
      ok.ok(naturales ? c.coste[0] >= pedidos : c.coste[0] === pedidos);
      if (c.i) ok.ok(p.curra[c.i - 1]);
    });
  }
});
test('el reparto de puentes es el óptimo: igual que probar todas las combinaciones', () => {
  const p = yo({ dias: 8 }), v = c => c.dias - c.base - 1.4 * c.coste[0];
  const c = P.candidatos([p], { min: 4, max: 11 }).filter(x => v(x) > 1e-9);
  let mejor = 0;
  const probar = (desde, quedan, suma) => { mejor = Math.max(mejor, suma); for (const x of c) if (x.i >= desde && x.coste[0] <= quedan) probar(x.j + 8, quedan - x.coste[0], suma + v(x)); };
  probar(0, 8, 0);
  ok.ok(Math.abs(P.planificar([p], 0).plan.reduce((t, x) => t + v(x), 0) - mejor) < 1e-9);
});
test('si no llegan los días para el verano pedido, lo acorta', () => {
  const r = P.planificar([yo({ dias: 6 })], 3);
  ok.ok(r.verano.dias >= 7 && r.gasta[0] <= 6);
});
test('en pareja libran los dos todos los días del plan', () => {
  const a = yo(), b = yo({ region: 'cataluna', trabaja: LS, dias: 12 }), r = P.planificar([a, b], 2);
  ok.ok(r.plan.length > 0 && r.gasta[0] <= 22 && r.gasta[1] <= 12);
  for (const c of r.plan) for (const [p, k] of [[a, 0], [b, 1]]) {
    let n = 0; for (let i = c.i; i <= c.j; i++) n += p.curra[i];
    ok.equal(n, c.coste[k]);
  }
});
test('el calendario exportado termina un día después (formato iCalendar)', () => {
  const p = yo(), [m] = P.mejores(p), t = P.calendario([m], p);
  ok.match(t, /DTSTART;VALUE=DATE:20270319\r\nDTEND;VALUE=DATE:20270329\r\nSUMMARY:Semana Santa \(pido 3\)/);
});
