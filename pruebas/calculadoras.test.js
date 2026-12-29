const test = require('node:test'), ok = require('node:assert/strict');
const C = require('../calculadoras/logica.js');
const cerca = (a, b, m = .005) => ok.ok(Math.abs(a - b) < m, `${a} no es ${b}`);
const nada = { p2p: 0, cuentas: 0, div: 0, gan: 0, per: 0, antes: 0, retES: 0, retEX: 0, baseEX: 0, soloEsto: false };

test('escala del ahorro: cuotas de la tabla oficial', () => {
  for (const [b, c] of [[0, 0], [6000, 1140], [50000, 10380], [200000, 44880], [300000, 71880], [300100, 71910]]) cerca(C.cuota(b), c);
  cerca(C.cuota(5000, 5550), 0); cerca(C.cuota(7000, 5550), 1350 - 1054.5);
});
test('números escritos a la española', () => {
  for (const [t, n] of [['1.234,56', 1234.56], ['1.234', 1234], ['12.5', 12.5], ['450 €', 450], ['', 0], ['2,5 %', 2.5]]) cerca(C.num(t), n);
  for (const t of ['-5', 'abc', '1,2,3', '.']) ok.ok(isNaN(C.num(t)), t);
});
test('impuestos: pérdidas de este año y de los anteriores con un 25 % común', () => {
  let r = C.impuestos({ ...nada, p2p: 1000, per: 600 }); cerca(r.base, 750); cerca(r.pendiente, 350); cerca(r.imp, 142.5);
  r = C.impuestos({ ...nada, p2p: 1000, per: 100, antes: 400 }); cerca(r.base, 750); cerca(r.pendiente, 250);
  r = C.impuestos({ ...nada, p2p: 1000, gan: 500, antes: 900 }); cerca(r.base, 750); cerca(r.pendiente, 150);
  r = C.impuestos({ ...nada, gan: 5600, per: 1600, antes: 2100 }); cerca(r.base, 1900); cerca(r.pendiente, 0);
  r = C.impuestos({ ...nada, p2p: 100, retEX: 30, baseEX: 100 }); cerca(r.fuera, 19); cerca(r.final, 0);
  cerca(C.impuestos({ ...nada, cuentas: 100, retES: 19 }).final, 0); cerca(C.impuestos({ ...nada, div: 5000, soloEsto: true }).imp, 0); cerca(C.impuestos(nada).final, 0);
});
test('P2P: cuentas a mano de un año y sin impagos', () => {
  const x = { capital: 1000, interes: .1, anos: 1, impago: .02, recupera: 0, parado: .05, inflacion: .025 };
  const r = C.p2p(x); cerca(r.intereses, 93.1); cerca(r.perdido, 19); cerca(r.tributos, 17.689); cerca(r.final, 1056.411);
  cerca(C.p2p({ ...x, impago: 0, parado: 0, anos: 2 }).final, 1000 * 1.081 ** 2);
  cerca(C.p2p({ ...x, impago: 1 }).final, 50); ok.equal(C.p2p({ ...x, capital: 0 }).anual, 0);
});
test('cuenta: promoción, límite y tramos por año', () => {
  const x = { saldo: 10000, mensual: 0, meses: 12, tae: .02, promo: 0, mesesPromo: 0, limite: 0, inflacion: 0 };
  let r = C.cuenta(x); const mes = 1.02 ** (1 / 12) - 1; cerca(r.final, 10000 * (1 + mes * .81) ** 12); cerca(r.final, r.puesto + r.neto);
  cerca(C.cuenta({ ...x, meses: 1, promo: .05, mesesPromo: 3 }).intereses, 10000 * (1.05 ** (1 / 12) - 1));
  cerca(C.cuenta({ ...x, meses: 1, limite: 5000 }).intereses, 5000 * mes);
  r = C.cuenta({ ...x, saldo: 1e6 }); cerca(r.tributos, C.cuota(r.intereses));
  cerca(C.cuenta({ ...x, mensual: 100 }).puesto, 11100);
});
test('dejar de trabajar: sin rentabilidad ni inflación es una resta', () => {
  const x = { edad: 60, patrimonio: 420000, ahorro: 0, gasto: 1000, pension: 0, rentabilidad: 0, inflacion: 0 };
  ok.equal(C.edadLibre(x), 60); ok.equal(C.edadLibre({ ...x, patrimonio: 419000 }), 61);
  ok.equal(C.edadLibre({ ...x, patrimonio: 84000, pension: 1000 }), 60, 'con pensión solo hacen falta 7 años');
  ok.equal(C.edadLibre({ ...x, patrimonio: 0 }), null);
});
test('dejar de trabajar: el ahorro que pide para una edad da esa edad, y nada mejora con peores datos', () => {
  const x = { edad: 30, patrimonio: 10000, ahorro: 300, gasto: 1200, pension: 600, rentabilidad: .06, inflacion: .025 };
  for (const o of [40, 50, 60]) { const a = C.ahorroPara(x, o); ok.equal(C.edadLibre({ ...x, ahorro: a }), o); ok.ok(C.edadLibre({ ...x, ahorro: a - 2 }) > o); }
  const e = C.edadLibre(x); ok.ok(C.edadLibre({ ...x, rentabilidad: .04 }) > e); ok.ok(C.edadLibre({ ...x, ahorro: 600 }) < e); ok.ok(C.edadLibre({ ...x, gasto: 1500 }) > e);
  ok.equal(C.ahorroPara(x, 30), null); ok.equal(C.ahorroPara({ ...x, patrimonio: 5e6 }, 30), 0);
});
