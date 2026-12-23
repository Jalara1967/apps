// Las cuentas de Mi dinero. Todos los importes van en céntimos y las fechas en texto AAAA-MM-DD.
'use strict';
const CATS = { // caro: capricho, enseña el tiempo libre que cuesta; fijo: ya va en los gastos fijos y no resta del mes
  super: { n: 'Súper' }, bares: { n: 'Bares y comer fuera', b: 'Bares', caro: 1 }, copas: { n: 'Copas y fiesta', b: 'Copas', caro: 1 },
  transporte: { n: 'Transporte' }, compras: { n: 'Compras', caro: 1 }, ocio: { n: 'Ocio y suscripciones', b: 'Ocio', caro: 1 },
  casa: { n: 'Casa y recibos', b: 'Casa', fijo: 1 }, salud: { n: 'Salud y deporte', b: 'Salud' }, estanco: { n: 'Estanco', caro: 1 },
  apuestas: { n: 'Apuestas y lotería', b: 'Apuestas', caro: 1 }, viajes: { n: 'Viajes', caro: 1 }, otros: { n: 'Otros' },
};
// Código de comercio de la tarjeta (ISO 18245) a categoría.
const MCC = {
  super: '5411 5422 5441 5451 5462 5499', bares: '5812 5814', copas: '5813', estanco: '5993', apuestas: '7800 7801 7802 7995 9406',
  transporte: '4111 4112 4121 4131 4784 4789 5541 5542 5552 7523', casa: '4814 4900 5983 6300 6513',
  compras: '5200 5251 5261 5309 5310 5311 5331 5399 5611 5621 5631 5641 5651 5655 5661 5691 5699 5712 5719 5722 5732 5734 5735 5941 5942 5943 5944 5945 5947 5964 5969 5977 5999',
  ocio: '4899 5815 5816 5817 5818 5968 7829 7832 7841 7922 7929 7932 7933 7991 7994 7996 7998 7999',
  salud: '4119 5912 5975 5976 7230 7298 7941 7997 8011 8021 8031 8041 8042 8043 8049 8050 8062 8071 8099', viajes: '4411 4511 4582 4722 7011 7012 7033',
};
const DE_MCC = new Map(Object.entries(MCC).flatMap(([c, l]) => l.split(' ').map(m => [m, c])));
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIA_POR_MES = 365.25 / 12;

const nuevo = () => ({
  v: 1, yo: { nace: '', meta: 40, sueldo: 0, fijos: 0, invertir: 0, vivir: 0, extra: 50000, real: 5, retiro: 3.5 },
  gastos: [], extras: [], prestamos: [], cartera: [], pasivos: [], sueltos: [], vistos: [], reglas: {}, trFecha: '', copia: '',
});
const suma = (l, f) => l.reduce((s, x) => s + f(x), 0);

// ---- Importes y fechas ----
function aCentimos(t) {
  t = String(t).replace(/[€\s]/g, '');
  if (t.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); // 10.000 son diez mil
  return /^\d+(\.\d*)?$|^\.\d+$/.test(t) ? Math.round(t * 100) : null;
}
const f2 = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });
const f0 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0, useGrouping: 'always' });
const eur = (c, redondo) => (redondo ? f0 : f2).format(c / 100) + '\u00a0€';
const partes = c => { const [enteros, cent] = f2.format(Math.abs(c) / 100).split(','); return { signo: c < 0 ? '-' : '', enteros, cent }; };

const nMes = m => m.slice(0, 4) * 12 + +m.slice(5, 7) - 1;
const sumarMes = (m, n) => { const t = nMes(m) + n; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; };
const enDias = f => Date.UTC(f.slice(0, 4), f.slice(5, 7) - 1, f.slice(8, 10)) / 864e5;
const dias = (a, b) => enDias(b) - enDias(a);
const largoMes = m => dias(m + '-01', sumarMes(m, 1) + '-01');
const nombreMes = m => MESES[m.slice(5, 7) - 1];
const edad = (nace, m) => Math.floor((nMes(m) - nMes(nace)) / 12);
function tiempo(d) {
  if (d >= 60) return `${Math.round(d / DIA_POR_MES)} meses`;
  if (d >= 10) return `${Math.round(d)} días`;
  const h = Math.round(d * 24), n = Math.floor(h / 24), r = h % 24, dia = n && `${n} ${n === 1 ? 'día' : 'días'}`;
  return h < 1 ? 'menos de 1 h' : dia && r ? `${dia} y ${r} h` : dia || `${r} h`;
}

// ---- El mes ----
const presupuesto = yo => yo.sueldo - yo.fijos - yo.invertir;
function mes(d, m, hoy) {
  const actual = m === hoy.slice(0, 7), pasado = sumarMes(m, -1), corte = `${pasado}-${actual ? hoy.slice(8) : '31'}`;
  const de = d.gastos.filter(g => g.f.startsWith(m)), antes = d.gastos.filter(g => g.f.startsWith(pasado) && g.f <= corte);
  const cuentan = de.filter(g => !CATS[g.c].fijo), gastado = suma(cuentan, g => g.e), queda = presupuesto(d.yo) - gastado;
  const diario = Array(largoMes(m)).fill(0); for (const g of cuentan) diario[g.f.slice(8) - 1] += g.e;
  const diasQuedan = actual ? largoMes(m) - hoy.slice(8) + 1 : 0;
  const cats = Object.keys(CATS).map(c => ({ c, e: suma(de.filter(g => g.c === c), g => g.e), antes: suma(antes.filter(g => g.c === c), g => g.e) })).filter(x => x.e > 0).sort((a, b) => b.e - a.e);
  return { gastado, queda, diasQuedan, alDia: diasQuedan ? Math.max(0, queda / diasQuedan) : 0, cats, diario, gastos: de.sort((a, b) => b.f.localeCompare(a.f)) };
}
function deSiempre(d, hoy) {
  const v = new Map();
  for (const g of d.gastos) if (!g.imp && g.e > 0 && dias(g.f, hoy) < 90) { const k = [g.c, g.n, g.e].join('|'), x = v.get(k) || { c: g.c, n: g.n, e: g.e, veces: 0 }; x.veces++; v.set(k, x); }
  return [...v.values()].filter(x => x.veces > 1).sort((a, b) => b.veces - a.veces).slice(0, 6);
}

// ---- Dinero extra ----
function porSitio(l) {
  const v = {};
  for (const x of l) { const s = v[x.n] ||= { n: x.n, e: 0, h: 0, eh: 0 }; s.e += x.e; if (x.h) { s.h += x.h; s.eh += x.e; } }
  return Object.values(v).map(({ n, e, h, eh }) => ({ n, e, h, porHora: h ? eh / h : null })).sort((a, b) => b.e - a.e);
}
function extra(d, m) {
  const de = d.extras.filter(x => x.f.startsWith(m)), lleva = suma(de, x => x.e), meta = d.yo.extra, falta = Math.max(0, meta - lleva);
  const seis = [5, 4, 3, 2, 1, 0].map(k => sumarMes(m, -k)).map(k => ({ m: k, e: suma(d.extras.filter(x => x.f.startsWith(k)), x => x.e) }));
  const mejor = porSitio(d.extras.filter(x => x.f >= seis[0].m)).filter(x => x.porHora).sort((a, b) => b.porHora - a.porHora)[0] || null;
  return { lleva, meta, falta, fuentes: porSitio(de), mejor, horas: mejor ? falta / mejor.porHora : null, seis, lista: de.sort((a, b) => b.f.localeCompare(a.f)) };
}

// ---- Dejar de trabajar ----
const capital = d => suma(d.cartera, x => x.e) + suma(d.prestamos.filter(p => !p.vuelto), p => p.e);
const alMes = yo => (1 + yo.real / 100) ** (1 / 12) - 1;
const objetivo = yo => yo.vivir * 12 / (yo.retiro / 100);
function plan(d, aporte, hoy) {
  const C = capital(d), G = objetivo(d.yo), i = alMes(d.yo);
  let n = C >= G ? 0 : !i ? (aporte > 0 ? (G - C) / aporte : Infinity) : C * i + aporte > 0 ? Math.log((G * i + aporte) / (C * i + aporte)) / Math.log(1 + i) : Infinity;
  if (n > 1200) n = Infinity;
  const fecha = n === Infinity ? null : sumarMes(hoy.slice(0, 7), Math.ceil(n - 1e-9));
  return { C, G, i, n, fecha, edad: fecha && edad(d.yo.nace, fecha) };
}
// Lo que hay que invertir hoy, además de lo de siempre, para que la fecha se adelante un día.
function diaLibre(d) {
  const i = alMes(d.yo), C = capital(d), a = d.yo.invertir, x = i ? (C + a / i) * ((1 + i) ** (1 / DIA_POR_MES) - 1) : a / DIA_POR_MES;
  return x > 0 ? x : null;
}
function necesario(d, hoy) {
  const n = nMes(d.yo.nace) + d.yo.meta * 12 - nMes(hoy); if (n <= 0) return null;
  const i = alMes(d.yo), k = (1 + i) ** n, falta = objetivo(d.yo) - capital(d) * k;
  return Math.max(0, Math.ceil(i ? falta * i / (k - 1) : falta / n));
}
function camino(d, aporte, hoy, hasta) {
  const i = alMes(d.yo), ahora = nMes(hoy), v = [{ edad: edad(d.yo.nace, hoy), e: capital(d) }];
  for (let a = v[0].edad + 1; a <= hasta; a++) { const n = nMes(d.yo.nace) + a * 12 - ahora, k = (1 + i) ** n; v.push({ edad: a, e: v[0].e * k + aporte * (i ? (k - 1) / i : n) }); }
  return v;
}

// ---- Préstamos ----
function prestamos(d, hoy) {
  return d.prestamos.filter(p => !p.vuelto).map(p => ({ ...p, quedan: p.hasta ? dias(hoy, p.hasta) : null, gana: Math.round(p.e * p.i / 100 * Math.max(0, dias(p.desde, p.hasta || hoy)) / 365) }))
    .sort((a, b) => (a.quedan ?? 1e9) - (b.quedan ?? 1e9));
}
const titulo = p => `Vence ${p.n}: ${eur(p.e + p.gana)}`;
const compacta = f => f.replace(/-/g, '');
const ics = p => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mi dinero//ES', 'BEGIN:VEVENT', `UID:${p.id}@mi-dinero`, `DTSTAMP:${compacta(p.desde)}T000000Z`,
  `DTSTART:${compacta(p.hasta)}T100000`, `DTEND:${compacta(p.hasta)}T101500`, `SUMMARY:${titulo(p).replace(/[\\;,]/g, '\\$&')}`,
  'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Vence un préstamo', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
const google = p => 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: titulo(p), dates: `${compacta(p.hasta)}T100000/${compacta(p.hasta)}T101500`, ctz: 'Europe/Madrid' });

// ---- Archivo de Trade Republic ----
const clave = n => n.toLowerCase().replace(/[^a-zñáéíóúü ]/g, '').replace(/\s+/g, ' ').trim();
const PLATAFORMAS = /peerberry|monefit|mintos|esketit|bondora|robo\.?cash|swaper|lande\b|debitum|viainvest|twino|estateguru|housers|urbanitae|wecity|civislend|mytriplea|sego ?f/i;
const num = s => { s = String(s ?? '').trim(); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); return Number(s) || 0; };
function leerCSV(t) {
  t = t.replace(/^\uFEFF/, '');
  const sep = (t.split('\n', 1)[0].match(/;/g) || []).length > 2 ? ';' : ',', filas = [];
  let fila = [], campo = '', dentro = false;
  const cierra = () => { fila.push(campo); campo = ''; };
  for (let k = 0; k < t.length; k++) {
    const c = t[k];
    if (dentro) { if (c !== '"') campo += c; else if (t[k + 1] === '"') { campo += '"'; k++; } else dentro = false; }
    else if (c === '"') dentro = true;
    else if (c === sep) cierra();
    else if (c === '\n') { cierra(); filas.push(fila); fila = []; }
    else if (c !== '\r') campo += c;
  }
  if (campo || fila.length) { cierra(); filas.push(fila); }
  const cab = (filas.shift() || []).map(x => x.trim().toLowerCase());
  return filas.filter(f => f.length > 1).map(f => Object.fromEntries(cab.map((c, k) => [c, (f[k] ?? '').trim()])));
}
function categoria(mcc, n) {
  if (/fourvenues/i.test(n)) return 'copas';
  return DE_MCC.get(mcc) || (mcc >= '3000' && mcc < '4000' ? 'viajes' : 'otros');
}
function leerTR(t) {
  const filas = leerCSV(t); if (!filas.length || !['date', 'type', 'amount', 'mcc_code'].every(c => c in filas[0])) return null;
  const r = { desde: '9999', hasta: '', gastos: [], p2p: [], pasivos: [], cartera: [], incompleto: false }, titulos = new Map(), vistoEn = {};
  let caja = 0;
  for (const x of filas.sort((a, b) => (a.datetime || a.date).localeCompare(b.datetime || b.date))) {
    const f = x.date.slice(0, 10); if (!/^\d{4}-\d\d-\d\d$/.test(f)) continue;
    const id = x.transaction_id || [x.datetime, x.type, x.amount, x.name].join('|'), n = x.name || x.counterparty_name || x.description || '';
    const total = num(x.amount) + num(x.fee) + num(x.tax), e = -Math.round(total * 100);
    caja += total; if (f < r.desde) r.desde = f; if (f > r.hasta) r.hasta = f;
    if (x.type.startsWith('CARD_TRANSACTION')) {
      const mcc = x.mcc_code && x.mcc_code.padStart(4, '0');
      if (mcc === '6012') { if (e > 0) r.p2p.push({ id, f, n, e }); }
      else if (e) { const c = mcc ? vistoEn[clave(n)] = categoria(mcc, n) : vistoEn[clave(n)] || 'otros'; r.gastos.push({ id, f, n, e, c }); }
    } else if (x.type.includes('DIRECT_DEBIT')) { if (e) r.gastos.push({ id, f, n, e, c: 'casa' }); }
    else if (/TRANSFER.*OUTBOUND/.test(x.type) && e > 0 && PLATAFORMAS.test(n + x.description)) r.p2p.push({ id, f, n, e });
    else if (/^(INTEREST_PAYMENT|DIVIDEND)$/.test(x.type) && e) r.pasivos.push({ id, f, n, e: -e });
    if (x.category !== 'CASH' && x.symbol) {
      const s = titulos.get(x.symbol) || { n: x.name, s: 0, p: 0 }; s.s += num(x.shares); s.p = num(x.price) || s.p; titulos.set(x.symbol, s);
    }
  }
  if (!r.hasta) return null;
  for (const [id, s] of titulos) if (s.s < -1e-6) r.incompleto = true; else if (s.s > 1e-6 && s.p) r.cartera.push({ id, tr: 1, n: s.n, e: Math.round(s.s * s.p * 100) });
  r.cartera.sort((a, b) => b.e - a.e);
  if (caja < -0.01) r.incompleto = true; else if (caja >= 0.01) r.cartera.push({ id: 'efectivo-tr', tr: 1, n: 'Efectivo en Trade Republic', e: Math.round(caja * 100) });
  return r;
}
let ultimo = 0;
const idNuevo = () => (ultimo = Math.max(ultimo + 1, Date.now() * 1000)).toString(36);
function importar(d, r) {
  const res = { nuevos: 0, yaApuntados: 0, quitado: 0 }, tengo = new Set([...d.vistos, ...d.gastos.map(g => g.tr), ...d.pasivos.map(p => p.id), ...d.sueltos.map(s => s.id)]);
  for (const x of r.gastos) if (!tengo.has(x.id)) {
    const mio = d.gastos.find(g => !g.tr && g.e === x.e && Math.abs(dias(g.f, x.f)) <= 3);
    if (mio) { mio.tr = x.id; mio.n ||= x.n; res.yaApuntados++; continue; }
    d.gastos.push({ id: idNuevo(), f: x.f, e: x.e, c: d.reglas[clave(x.n)] || x.c, n: x.n, tr: x.id, imp: 1 }); res.nuevos++;
  }
  d.pasivos.push(...r.pasivos.filter(p => !tengo.has(p.id)));
  d.sueltos.push(...r.p2p.filter(p => !tengo.has(p.id) && dias(p.f, r.hasta) <= 60));
  if (r.hasta >= d.trFecha) {
    res.quitado = suma(d.cartera.filter(x => x.id === 'inicio'), x => x.e);
    d.cartera = [...d.cartera.filter(x => !x.tr && x.id !== 'inicio'), ...r.cartera]; d.trFecha = r.hasta;
  }
  return res;
}
function borrarGasto(d, id) { const g = d.gastos.find(x => x.id === id); if (g?.tr) d.vistos.push(g.tr); d.gastos = d.gastos.filter(x => x.id !== id); return g; }
// Al mover un gasto del banco, mueve los demás del mismo comercio y lo recuerda para el próximo archivo.
function cambiarCat(d, id, c) {
  const g = d.gastos.find(x => x.id === id), k = g.imp && clave(g.n); g.c = c; if (!k) return 0;
  d.reglas[k] = c; const otros = d.gastos.filter(x => x.imp && x.c !== c && clave(x.n) === k); for (const x of otros) x.c = c; return otros.length;
}

// ---- Copia de seguridad ----
const hacerCopia = d => JSON.stringify({ app: 'mi-dinero', ...d });
function abrirCopia(t) {
  let o; try { o = JSON.parse(t); } catch { return null; }
  if (o?.app !== 'mi-dinero' || o.v !== 1) return null;
  const { app, ...x } = o, d = { ...nuevo(), ...x, yo: { ...nuevo().yo, ...x.yo } };
  const f = v => /^\d{4}-\d\d-\d\d$/.test(v), n = v => Number.isFinite(v), s = v => typeof v === 'string', lista = (l, bien) => Array.isArray(l) && l.every(v => v && typeof v === 'object' && bien(v));
  const bien = lista(d.gastos, g => f(g.f) && n(g.e) && s(g.n) && Object.hasOwn(CATS, g.c)) && lista(d.extras, g => f(g.f) && n(g.e) && s(g.n)) && lista(d.prestamos, p => n(p.e) && n(p.i) && s(p.n) && f(p.desde) && (!p.hasta || f(p.hasta)))
    && lista(d.cartera, c => n(c.e) && s(c.n)) && lista(d.pasivos, p => f(p.f) && n(p.e)) && lista(d.sueltos, p => f(p.f) && n(p.e) && s(p.n)) && Array.isArray(d.vistos) && d.reglas && typeof d.reglas === 'object'
    && Object.entries(d.yo).every(([k, v]) => k === 'nace' ? v === '' || /^\d{4}-\d\d$/.test(v) : n(v));
  return bien ? d : null;
}

if (typeof module !== 'undefined') module.exports = { CATS, MESES, nuevo, aCentimos, eur, partes, sumarMes, dias, largoMes, nombreMes, edad, tiempo, presupuesto, mes, deSiempre, extra, capital, objetivo, plan, diaLibre, necesario, camino, prestamos, ics, google, leerTR, importar, borrarGasto, cambiarCat, idNuevo, hacerCopia, abrirCopia };
