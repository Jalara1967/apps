const test = require('node:test'), ok = require('node:assert/strict');
const M = require('../mi-dinero/logica.js');

const HOY = '2026-12-23', N = s => s.replace(/ €/g, '\u00a0€');  // el € nunca se queda solo en otra línea
const base = (x = {}) => Object.assign(M.nuevo(), { yo: { ...M.nuevo().yo, nace: '1995-03', sueldo: 150000, fijos: 40000, invertir: 40000, vivir: 100000, extra: 50000 }, cartera: [{ id: 'inicio', n: 'Inversiones', e: 1000000 }] }, x);
const g = (f, e, c = 'bares', n = '', x = {}) => ({ id: f + e + c + n, f, e, c, n, ...x });

test('importes: se escriben con coma o punto y se guardan en céntimos', () => {
  for (const [t, c] of [['12,40', 1240], ['12.4', 1240], ['1.234,50', 123450], ['10.000', 1000000], ['1.234.567', 123456700], ['12.40', 1240], ['1234', 123400], ['0,05', 5], [' 20 € ', 2000]]) ok.equal(M.aCentimos(t), c, t);
  for (const t of ['', 'hola', ',', '-5']) ok.equal(M.aCentimos(t), null, t);
  ok.equal(M.eur(123450), N('1.234,50 €')); ok.equal(M.eur(-500), N('-5,00 €')); ok.equal(M.eur(123450, true), N('1.235 €'));
  ok.deepEqual(M.partes(-123405), { signo: '-', enteros: '1.234', cent: '05' });
});

test('fechas y tiempo libre en palabras', () => {
  ok.equal(M.sumarMes('2026-12', 1), '2027-01'); ok.equal(M.sumarMes('2027-01', -1), '2026-12'); ok.equal(M.sumarMes('2026-12', 300), '2051-12');
  ok.equal(M.dias('2026-12-23', '2027-01-04'), 12); ok.equal(M.dias('2026-03-28', '2026-03-30'), 2);
  ok.equal(M.edad('1995-03', '2026-12'), 31); ok.equal(M.edad('1995-03', '2027-02'), 31); ok.equal(M.edad('1995-03', '2027-03'), 32);
  for (const [d, t] of [[0.01, 'menos de 1 h'], [0.5, '12 h'], [1, '1 día'], [1.17, '1 día y 4 h'], [2.99, '3 días'], [28.7, '29 días'], [90, '3 meses']]) ok.equal(M.tiempo(d), t);
});

test('el mes: lo que queda, al día, sin contar lo de casa, y el mes pasado a estas alturas', () => {
  const d = base({ gastos: [g('2026-12-01', 5000, 'super'), g('2026-12-20', 3000, 'copas'), g('2026-12-05', 9000, 'casa'), g('2026-11-10', 7000, 'copas'), g('2026-11-29', 2000, 'copas')] });
  const m = M.mes(d, '2026-12', HOY);
  ok.equal(M.presupuesto(d.yo), 70000);
  ok.deepEqual([m.gastado, m.queda, m.diasQuedan, Math.round(m.alDia)], [8000, 62000, 9, 6889]);
  ok.deepEqual(m.cats.map(x => [x.c, x.e, x.antes]), [['casa', 9000, 0], ['super', 5000, 0], ['copas', 3000, 7000]]);
  ok.equal(m.diario.length, 31); ok.equal(m.diario[0], 5000); ok.equal(m.diario[4], 0, 'lo de casa no sale en las rayas');
  const n = M.mes(d, '2026-11', HOY);
  ok.deepEqual([n.gastado, n.queda, n.diasQuedan], [9000, 61000, 0]);
  ok.equal(M.mes(base({ gastos: [g('2026-12-02', 80000)] }), '2026-12', HOY).queda, -10000);
});

test('dinero extra: cuánto falta y cuántas horas son en lo que mejor paga', () => {
  const d = base({ extras: [{ id: 1, f: '2026-12-02', e: 6000, n: 'Evaluar IA', h: 4 }, { id: 2, f: '2026-12-09', e: 3000, n: 'Venta' }, { id: 3, f: '2026-11-09', e: 10000, n: 'Evaluar IA', h: 6 }] });
  const x = M.extra(d, '2026-12');
  ok.deepEqual([x.lleva, x.falta, x.meta], [9000, 41000, 50000]);
  ok.deepEqual(x.fuentes, [{ n: 'Evaluar IA', e: 6000, h: 4, porHora: 1500 }, { n: 'Venta', e: 3000, h: 0, porHora: null }]);
  ok.equal(x.mejor.n, 'Evaluar IA'); ok.equal(x.mejor.porHora, 1600); ok.equal(Math.round(x.horas), 26);
  ok.deepEqual(x.seis.map(y => y.e), [0, 0, 0, 0, 10000, 9000]);
  ok.equal(M.extra(base(), '2026-12').horas, null);
});

test('la fecha: coincide con ir sumando mes a mes', () => {
  const d = base(), p = M.plan(d, d.yo.invertir, HOY);
  let c = 1000000, n = 0; while (c < p.G) { c = c * (1 + p.i) + 40000; n++; }
  ok.equal(Math.ceil(p.n), n); ok.equal(p.fecha, M.sumarMes('2026-12', n)); ok.equal(p.edad, M.edad('1995-03', p.fecha));
  ok.equal(Math.round(p.G), Math.round(100000 * 12 / 0.035));
  ok.ok(Math.abs((1 + p.i) ** 12 - 1.05) < 1e-12);
  ok.ok(M.plan(d, 90000, HOY).n < p.n);
  ok.equal(M.plan(base({ cartera: [{ id: 'a', n: 'x', e: 9e9 }] }), 0, HOY).n, 0);
  const nada = M.plan(base({ cartera: [] }), 0, HOY); ok.deepEqual([nada.n, nada.fecha, nada.edad], [Infinity, null, null]);
  const sinInteres = base(); sinInteres.yo.real = 0; ok.equal(M.plan(sinInteres, 40000, HOY).n, (100000 * 12 / 0.035 - 1000000) / 40000);
});

test('un día libre cuesta lo que hay que invertir hoy para adelantar la fecha un día', () => {
  const d = base(), uno = M.diaLibre(d), n = M.plan(d, 40000, HOY).n;
  d.cartera[0].e += uno;
  ok.ok(Math.abs((n - M.plan(d, 40000, HOY).n) * 365.25 / 12 - 1) < 1e-6);
  ok.equal(M.diaLibre(base({ cartera: [], yo: { ...base().yo, invertir: 0 } })), null);
});

test('lo que habría que invertir al mes para llegar justo a la edad que quieres', () => {
  const d = base(), a = M.necesario(d, HOY), p = M.plan(d, a, HOY);
  ok.equal(p.edad, 40); ok.equal(p.fecha, '2035-03'); ok.equal(M.plan(d, a - 100, HOY).fecha > '2035-03', true);
  const viejo = base(); viejo.yo.meta = 30; ok.equal(M.necesario(viejo, HOY), null);
});

test('camino del dinero para el dibujo', () => {
  const d = base(), c = M.camino(d, 40000, HOY, 45);
  ok.equal(c[0].edad, 31); ok.equal(Math.round(c[0].e), 1000000); ok.equal(c.at(-1).edad, 45);
  const i = M.plan(d, 40000, HOY).i; let x = 1000000; for (let k = 0; k < 3; k++) x = x * (1 + i) + 40000;
  ok.ok(Math.abs(c[1].e - x) < 1, 'cumple 32 en marzo, a tres meses');
});

test('préstamos: días que faltan, lo que ganan y en qué orden', () => {
  const d = base({ prestamos: [
    { id: 'a', n: 'Lejos', e: 20000, i: 10, desde: '2026-12-01', hasta: '2027-01-30' },
    { id: 'b', n: 'Libre', e: 10000, i: 7.3, desde: '2026-12-13', hasta: null },
    { id: 'c', n: 'Cerca', e: 10000, i: 12, desde: '2026-11-23', hasta: '2026-12-23' },
    { id: 'e', n: 'Pasado', e: 10000, i: 12, desde: '2026-11-01', hasta: '2026-12-20' },
    { id: 'f', n: 'Cobrado', e: 10000, i: 12, desde: '2026-10-01', hasta: '2026-11-01', vuelto: '2026-11-02' }] });
  const v = M.prestamos(d, HOY);
  ok.deepEqual(v.map(p => [p.n, p.quedan]), [['Pasado', -3], ['Cerca', 0], ['Lejos', 38], ['Libre', null]]);
  ok.equal(v[2].gana, Math.round(20000 * 0.10 * 60 / 365)); ok.equal(v[3].gana, 20);
  ok.equal(M.capital(d), 1000000 + 50000);
});

// Archivo inventado con la forma del de Trade Republic (23 columnas, comillas y punto decimal).
const COLS = 'datetime,date,account_type,category,type,asset_class,name,symbol,shares,price,amount,fee,tax,currency,original_amount,original_currency,fx_rate,description,transaction_id,counterparty_name,counterparty_iban,payment_reference,mcc_code'.split(',');
const csv = filas => [COLS, ...filas.map(f => COLS.map(c => f[c] ?? ''))].map(f => f.map(x => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n') + '\n';
let k = 0;
const mov = (date, type, amount, x = {}) => ({ datetime: date + 'T10:00:00.000Z', date, account_type: 'DEFAULT', category: 'CASH', type, amount, currency: 'EUR', transaction_id: 'id' + ++k, ...x });
const FILAS = [
  mov('2026-09-01', 'TRANSFER_INBOUND', '1000.000000', { counterparty_name: 'Empresa inventada' }),
  mov('2026-09-05', 'BUY', '-150.00', { category: 'TRADING', asset_class: 'FUND', name: 'ETF Mundo', symbol: 'IE0000000002', shares: '1.5000000000', price: '100.0000000000', fee: '-1.00' }),
  mov('2026-10-05', 'BUY', '-110.00', { category: 'TRADING', asset_class: 'FUND', name: 'ETF Mundo', symbol: 'IE0000000002', shares: '1.0000000000', price: '110.0000000000' }),
  mov('2026-10-06', 'BUY', '-50.00', { category: 'TRADING', asset_class: 'STOCK', name: 'Vendida, S.A.', symbol: 'US0000000001', shares: '2.0000000000', price: '25.0000000000' }),
  mov('2026-10-20', 'SELL', '60.00', { category: 'TRADING', asset_class: 'STOCK', name: 'Vendida, S.A.', symbol: 'US0000000001', shares: '-2.0000000000', price: '30.0000000000' }),
  mov('2026-11-02', 'DIVIDEND', '10.00', { asset_class: 'STOCK', name: 'Vendida, S.A.', symbol: 'US0000000001', shares: '2.0000000000', tax: '-1.90' }),
  mov('2026-12-01', 'INTEREST_PAYMENT', '1.000000', { tax: '-0.19', description: 'Interest payment Booking' }),
  mov('2026-12-03', 'CARD_TRANSACTION', '-12.400000', { name: 'SUPER DE PRUEBA 123', mcc_code: '5411' }),
  mov('2026-12-05', 'CARD_TRANSACTION', '-20.000000', { name: 'BAR "EL SOL"', mcc_code: '5813' }),
  mov('2026-12-06', 'CARD_TRANSACTION_INTERNATIONAL', '-9.000000', { name: 'TIENDA LEJOS', mcc_code: '5999', fee: '-1.00' }),
  mov('2026-12-07', 'CARD_TRANSACTION', '-100.000000', { name: 'PLATAFORMA P2P', mcc_code: '6012' }),
  mov('2026-12-08', 'CARD_TRANSACTION_REFUND', '9.000000', { description: 'TIENDA LEJOS' }),
  mov('2026-12-09', 'TRANSFER_DIRECT_DEBIT_INBOUND', '-25.000000', { counterparty_name: 'Telefónica inventada' }),
  mov('2026-12-10', 'TRANSFER_INSTANT_OUTBOUND', '-30.000000', { counterparty_name: 'Alguien' }),
];

test('lee el archivo de Trade Republic', () => {
  const r = M.leerTR('\uFEFF' + csv(FILAS));
  ok.deepEqual([r.desde, r.hasta], ['2026-09-01', '2026-12-10']);
  ok.deepEqual(r.gastos.map(x => [x.n, x.e, x.c]), [['SUPER DE PRUEBA 123', 1240, 'super'], ['BAR "EL SOL"', 2000, 'copas'], ['TIENDA LEJOS', 1000, 'compras'], ['TIENDA LEJOS', -900, 'compras'], ['Telefónica inventada', 2500, 'casa']]);
  ok.deepEqual(r.p2p.map(x => [x.n, x.e]), [['PLATAFORMA P2P', 10000]]);
  ok.deepEqual(r.pasivos.map(x => x.e), [810, 81]);
  ok.deepEqual(r.cartera.map(x => [x.n, x.e]), [['ETF Mundo', 27500], ['Efectivo en Trade Republic', 56951]]);
  ok.equal(r.incompleto, false);
  ok.equal(M.leerTR('fecha;importe\n1;2'), null); ok.equal(M.leerTR(''), null);
});

test('lee el mismo archivo si una hoja de cálculo lo ha cambiado a punto y coma y coma decimal', () => {
  const t = [COLS, ...FILAS.map(f => COLS.map(c => ['amount', 'fee', 'tax', 'shares', 'price'].includes(c) ? String(f[c] ?? '').replace('.', ',') : f[c] ?? ''))].map(f => f.join(';')).join('\r\n');
  ok.deepEqual(M.leerTR(t).gastos.map(x => x.e), M.leerTR(csv(FILAS)).gastos.map(x => x.e));
});

test('una transferencia a una plataforma de préstamos cuenta como préstamo, y a una persona no', () => {
  const r = M.leerTR(csv([mov('2026-12-01', 'TRANSFER_INBOUND', '500.00'), mov('2026-12-02', 'TRANSFER_OUTBOUND', '-50.00', { counterparty_name: 'PeerBerry d.o.o.' }), mov('2026-12-03', 'TRANSFER_INSTANT_OUTBOUND', '-60.00', { counterparty_name: 'Ana' }), mov('2026-12-04', 'TRANSFER_INBOUND', '51.00', { counterparty_name: 'PeerBerry d.o.o.' })]));
  ok.deepEqual(r.p2p.map(x => [x.n, x.e]), [['PeerBerry d.o.o.', 5000]]); ok.deepEqual(r.gastos, []);
});

test('avisa si el archivo no empieza desde el principio', () => ok.equal(M.leerTR(csv(FILAS.slice(1))).incompleto, true));

test('al subirlo no repite nada, respeta lo apuntado a mano y aprende', () => {
  const d = base({ gastos: [g('2026-12-04', 2000, 'bares', 'cena con Ana'), g('2026-12-04', 555, 'super')], reglas: { 'tienda lejos': 'viajes' } });
  const r = M.importar(d, M.leerTR(csv(FILAS)));
  ok.deepEqual([r.nuevos, r.yaApuntados, r.quitado], [4, 1, 1000000]);
  ok.equal(d.gastos.length, 6);
  const cena = d.gastos.find(x => x.n === 'cena con Ana'); ok.equal(cena.c, 'bares'); ok.ok(cena.tr);
  ok.equal(d.gastos.find(x => x.n === 'TIENDA LEJOS').c, 'viajes');
  ok.deepEqual(d.cartera.map(x => x.e), [27500, 56951]); ok.equal(d.trFecha, '2026-12-10');
  ok.deepEqual(d.sueltos.map(x => x.e), [10000]); ok.equal(d.pasivos.length, 2);
  // otra vez el mismo archivo, tras borrar uno y descartar el envío a P2P: no vuelve nada
  M.borrarGasto(d, d.gastos.find(x => x.n.startsWith('BAR') || x.n.startsWith('SUPER')).id);
  d.vistos.push(d.sueltos.pop().id);
  const otra = M.importar(d, M.leerTR(csv(FILAS)));
  ok.deepEqual([otra.nuevos, otra.yaApuntados, d.gastos.length, d.sueltos.length, d.pasivos.length], [0, 0, 5, 0, 2]);
});

test('un archivo más viejo no pisa la cartera más nueva y lo puesto a mano se queda', () => {
  const d = base({ cartera: [{ id: 'm', n: 'Cuenta del banco', e: 5000 }] });
  M.importar(d, M.leerTR(csv(FILAS)));
  M.importar(d, M.leerTR(csv(FILAS.slice(0, 2))));
  ok.deepEqual(d.cartera.map(x => x.n), ['Cuenta del banco', 'ETF Mundo', 'Efectivo en Trade Republic']); ok.equal(d.trFecha, '2026-12-10');
});

test('cambiar de sitio un comercio cambia los demás del mismo y se recuerda', () => {
  const d = base({ gastos: [g('2026-12-01', 100, 'otros', 'KIOSCO 12', { tr: 'a', imp: 1 }), g('2026-12-02', 200, 'otros', 'Kiosco 7', { tr: 'b', imp: 1 }), g('2026-12-03', 300, 'otros', '')] });
  ok.equal(M.cambiarCat(d, d.gastos[0].id, 'estanco'), 1);
  ok.deepEqual(d.gastos.map(x => x.c), ['estanco', 'estanco', 'otros']); ok.deepEqual(d.reglas, { kiosco: 'estanco' });
  ok.equal(M.cambiarCat(d, d.gastos[2].id, 'super'), 0); ok.deepEqual(d.reglas, { kiosco: 'estanco' });
});

test('lo de siempre: lo que repites a mano, para apuntarlo de un toque', () => {
  const d = base({ gastos: [g('2026-12-01', 150, 'bares', 'Café'), g('2026-12-02', 150, 'bares', 'Café', { id: 'z' }), g('2026-12-02', 999, 'super'), g('2026-12-03', 200, 'transporte', 'X', { tr: 't1', imp: 1 }), g('2026-12-04', 200, 'transporte', 'X', { tr: 't2', imp: 1 })] });
  ok.deepEqual(M.deSiempre(d, HOY), [{ c: 'bares', n: 'Café', e: 150, veces: 2 }]);
});

test('aviso del vencimiento para el calendario', () => {
  const p = { id: 'p1', n: 'Banco, S.L.', e: 20000, i: 10, desde: '2026-12-01', hasta: '2027-01-30', gana: 329 };
  const t = M.ics(p);
  for (const x of ['BEGIN:VCALENDAR\r\n', 'DTSTART:20270130T100000\r\n', 'BEGIN:VALARM\r\n', 'END:VCALENDAR\r\n', 'SUMMARY:Vence Banco\\, S.L.: 203\\,29 €\r\n']) ok.ok(t.includes(N(x)), x);
  const u = new URL(M.google(p)); ok.equal(u.host, 'calendar.google.com'); ok.equal(u.searchParams.get('dates'), '20270130T100000/20270130T101500'); ok.equal(u.searchParams.get('text'), N('Vence Banco, S.L.: 203,29 €'));
});

test('copia: ida y vuelta, y no acepta cualquier cosa', () => {
  const d = base({ gastos: [g('2026-12-01', 100)], extras: [{ id: 'e', f: '2026-12-01', e: 100, n: 'x', h: 1 }] });
  ok.deepEqual(M.abrirCopia(M.hacerCopia(d)), d);
  for (const t of ['', '{}', '[]', '{"app":"otra"}', JSON.stringify({ app: 'mi-dinero', v: 1, gastos: [{ f: 'ayer', e: 1 }] }), JSON.stringify({ app: 'mi-dinero', v: 1, gastos: [{ id: 'a', f: '2026-12-01', e: '<img>', c: 'bares', n: '' }] })]) ok.equal(M.abrirCopia(t), null, t);
  ok.equal(M.abrirCopia(JSON.stringify({ app: 'mi-dinero', v: 1 })).yo.meta, 40, 'lo que falte se rellena');
});
