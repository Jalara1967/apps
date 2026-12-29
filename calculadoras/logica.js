// Cálculos de las calculadoras de dinero. Impuestos: escala del ahorro del IRPF de 2025 y 2026 (sin País Vasco ni Navarra).
// Al cambiar de año, revisar TRAMOS, MINIMO y JUBILACION, y las fechas y casillas que citan las páginas.
'use strict';
const TRAMOS = [[6000, .19], [50000, .21], [200000, .23], [300000, .27], [Infinity, .30]], MINIMO = 5550, JUBILACION = 67, HASTA = 95;

// Lo que se paga por una base del ahorro. `minimo`: parte del mínimo personal que no han gastado otros ingresos.
function cuota(base, minimo = 0) {
  let t = 0, desde = 0;
  for (const [hasta, p] of TRAMOS) { if (base > desde) t += (Math.min(base, hasta) - desde) * p; desde = hasta; }
  return minimo ? t - cuota(Math.min(base, minimo)) : t;
}

// Formato español: 1.234,56; 1.234 son miles; 12.5 es doce y medio. Lo que no se entiende da NaN.
function num(s) {
  s = s.replace(/[€%\s]/g, ''); if (!s) return 0;
  if (s.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  return /^(\d+\.?\d*|\.\d+)$/.test(s) ? +s : NaN;
}

function impuestos(x) {
  const rend = x.p2p + x.cuentas + x.div, saldo = x.gan - x.per, tope = rend * .25;
  const antiguasVentas = Math.min(x.antes, Math.max(saldo, 0));          // primero, contra ganancias de ventas
  const deEsteAno = saldo < 0 ? Math.min(-saldo, tope) : 0;              // luego, contra intereses y dividendos...
  const antiguasRend = Math.min(x.antes - antiguasVentas, tope - deEsteAno); // ...con un 25 % de tope para todo
  const base = Math.max(saldo, 0) - antiguasVentas + rend - deEsteAno - antiguasRend;
  const imp = cuota(base, x.soloEsto ? MINIMO : 0);
  const fuera = base ? Math.min(x.retEX, imp / base * Math.min(x.baseEX, base)) : 0;
  return { rend, saldo, base, imp, fuera, compensado: deEsteAno + antiguasRend + antiguasVentas,
    pendiente: Math.max(-saldo, 0) - deEsteAno + x.antes - antiguasVentas - antiguasRend, final: imp - fuera - x.retES };
}

// Porcentajes en tanto por uno. Lo perdido por impagos no se descuenta de impuestos: Hacienda no lo admite sin más.
function p2p(x) {
  let c = x.capital, intereses = 0, perdido = 0, tributos = 0;
  for (let a = 0; a < x.anos; a++) {
    const puesto = c * (1 - x.parado), i = puesto * (1 - x.impago) * x.interes, p = puesto * x.impago * (1 - x.recupera), t = cuota(i);
    c += i - p - t; intereses += i; perdido += p; tributos += t;
  }
  const anual = x.capital && x.anos ? (c / x.capital) ** (1 / x.anos) - 1 : 0;
  return { final: c, intereses, perdido, tributos, ganancia: c - x.capital, anual, real: (1 + anual) / (1 + x.inflacion) - 1 };
}

function cuenta(x) {
  let s = x.saldo, intereses = 0, tributos = 0, delAno = 0, puesto = x.saldo;
  for (let m = 1; m <= x.meses; m++) {
    const i = Math.min(s, x.limite || Infinity) * ((1 + (m <= x.mesesPromo ? x.promo : x.tae)) ** (1 / 12) - 1);
    const antes = cuota(delAno); delAno += i;
    const t = cuota(delAno) - antes;
    s += i - t; intereses += i; tributos += t;
    if (m < x.meses) { s += x.mensual; puesto += x.mensual; }
    if (m % 12 === 0) delAno = 0;
  }
  return { final: s, puesto, intereses, tributos, neto: intereses - tributos, hoy: s / (1 + x.inflacion) ** (x.meses / 12) };
}

// Año a año: ahorra hasta `para` y luego vende lo justo para vivir, pagando impuestos por la parte de ganancia.
// shortcut: rentabilidad igual todos los años; si se quiere medir el riesgo de una caída, simular con datos históricos.
function vida(x, para) {
  let p = x.patrimonio, coste = x.patrimonio; const anos = [];
  for (let e = x.edad; e < HASTA; e++) {
    const precios = (1 + x.inflacion) ** (e - x.edad);
    anos.push([e, p / precios]);
    if (e < para) {
      const a = 12 * x.ahorro * precios;
      p = p * (1 + x.rentabilidad) + a * (1 + x.rentabilidad / 2); coste += a;
    } else {
      const pension = e >= JUBILACION ? x.pension : 0, neto = 12 * Math.max(0, x.gasto - pension) * precios;
      const parte = p > 0 ? Math.max(0, 1 - coste / p) : 0;
      let venta = neto; for (let k = 0; k < 40; k++) venta = neto + cuota(venta * parte, pension ? 0 : MINIMO);
      if (venta > p + .01) return { llega: false, hasta: e, anos };
      if (p > 0) coste -= coste * venta / p;
      p = (p - venta) * (1 + x.rentabilidad);
    }
  }
  return { llega: true, anos };
}
function edadLibre(x) { for (let a = x.edad; a <= 80; a++) if (vida(x, a).llega) return a; return null; }
function ahorroPara(x, objetivo) {
  const vale = ahorro => vida({ ...x, ahorro }, objetivo).llega;
  if (vale(0)) return 0;
  if (objetivo <= x.edad || !vale(1e6)) return null;
  let a = 0, b = 1e6; while (b - a > .5) { const m = (a + b) / 2; vale(m) ? b = m : a = m; }
  return Math.ceil(b);
}
if (typeof module !== 'undefined') module.exports = { cuota, num, impuestos, p2p, cuenta, vida, edadLibre, ahorroPara };
