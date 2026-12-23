// Cálculo de puentes y vacaciones de 2027. Sin pantalla: se prueba con node --test.
'use strict';
const N = 367;                                   // 2027 entero + sáb 1 y dom 2 de enero de 2028
const INICIO = Date.UTC(2027, 0, 1), DIA = 864e5;
const fecha = i => new Date(INICIO + i * DIA);
const indice = iso => Math.round((Date.parse(iso + 'T00:00:00Z') - INICIO) / DIA);
const diaSemana = i => (i + 4) % 7;              // 0 = lunes; el 1-1-2027 cae en viernes

// Fuente: Resolución de 8-10-2026 de la D. G. de Trabajo (BOE de 13-10-2026).
const NACIONALES = { '2027-01-01': 'Año Nuevo', '2027-01-06': 'Reyes', '2027-03-26': 'Viernes Santo', '2027-05-01': 'Día del Trabajo',
  '2027-10-12': 'Fiesta Nacional', '2027-11-01': 'Todos los Santos', '2027-12-06': 'Constitución', '2027-12-08': 'Inmaculada', '2027-12-25': 'Navidad', '2028-01-01': 'Año Nuevo' };
const JS = { '03-25': 'Jueves Santo' }, LP = { '03-29': 'Lunes de Pascua' }, AS = { '08-16': 'Lunes de la Asunción' }, SJ = { '03-19': 'San José' };
const CANARIAS = { ...JS, ...AS };
const REGIONES = {
  andalucia: ['Andalucía', { '03-01': 'Día de Andalucía', ...JS, ...AS }],
  aragon: ['Aragón', { ...JS, '04-23': 'San Jorge', ...AS }],
  asturias: ['Asturias', { ...JS, ...AS, '09-08': 'Día de Asturias' }],
  baleares: ['Baleares', { '03-01': 'Día de les Illes Balears', ...JS, ...LP }],
  'canarias-tenerife': ['Canarias: Tenerife', { '02-02': 'La Candelaria', ...CANARIAS }],
  'canarias-gran-canaria': ['Canarias: Gran Canaria', { ...CANARIAS, '09-08': 'Virgen del Pino' }],
  'canarias-la-palma': ['Canarias: La Palma', { ...CANARIAS, '08-05': 'Las Nieves' }],
  'canarias-lanzarote': ['Canarias: Lanzarote y La Graciosa', { ...CANARIAS, '09-15': 'Los Dolores' }],
  'canarias-fuerteventura': ['Canarias: Fuerteventura', { ...CANARIAS, '09-17': 'Virgen de la Peña' }],
  'canarias-el-hierro': ['Canarias: El Hierro', { ...CANARIAS, '09-24': 'Virgen de los Reyes' }],
  'canarias-la-gomera': ['Canarias: La Gomera', { ...CANARIAS, '10-04': 'Virgen de Guadalupe' }],
  cantabria: ['Cantabria', { ...JS, '07-28': 'Día de las Instituciones', '09-15': 'La Bien Aparecida' }],
  'castilla-la-mancha': ['Castilla-La Mancha', { ...JS, '05-27': 'Corpus Christi', '05-31': 'Día de Castilla-La Mancha' }],
  'castilla-y-leon': ['Castilla y León', { ...JS, '04-23': 'Fiesta de Castilla y León', ...AS }],
  cataluna: ['Cataluña', { ...LP, '06-24': 'Sant Joan', '09-11': 'Diada' }],
  aran: ['Cataluña: Val d’Aran', { '06-17': 'Fiesta de Arán', '06-24': 'Sant Joan', '09-11': 'Diada' }],
  ceuta: ['Ceuta', { ...JS, '05-17': 'Fiesta del Sacrificio', '08-05': 'Nuestra Señora de África' }],
  valencia: ['Comunitat Valenciana', { ...SJ, ...LP, '10-09': 'Día de la Comunitat' }],
  extremadura: ['Extremadura', { ...JS, '09-08': 'Día de Extremadura', '10-11': 'Festivo trasladado' }],
  galicia: ['Galicia', { ...SJ, ...JS, '05-17': 'Letras Gallegas' }],
  'la-rioja': ['La Rioja', { ...JS, ...LP, '06-09': 'Día de La Rioja' }],
  madrid: ['Madrid', { ...SJ, ...JS, ...AS }],
  melilla: ['Melilla', { '03-10': 'Fin del Ramadán', ...JS, '05-17': 'Fiesta del Sacrificio' }],
  murcia: ['Murcia', { ...SJ, ...JS, '06-09': 'Día de la Región' }],
  navarra: ['Navarra', { ...SJ, ...JS, ...LP }],
  'pais-vasco': ['País Vasco', { ...JS, ...LP, '10-07': 'Aniversario del Primer Gobierno Vasco' }],
};

function festivos(region, locales = []) {
  const f = new Map(Object.entries(NACIONALES).map(([d, n]) => [indice(d), n]));
  for (const [d, n] of Object.entries(REGIONES[region][1])) f.set(indice('2027-' + d), n);
  for (const d of locales) if (/^2027-\d\d-\d\d$/.test(d)) f.set(indice(d), 'Festivo local');
  return f;
}

// persona: { region, locales, trabaja:[L..D 0/1], naturales, dias }  →  añade curra[i] (1 si ese día trabaja)
function preparar(p) {
  const f = festivos(p.region, p.locales);
  return { ...p, festivos: f, curra: Uint8Array.from({ length: N }, (_, i) => +(p.trabaja[diaSemana(i)] && !f.has(i))) };
}

// Todos los descansos «cerrados»: el día de antes y el de después alguien trabaja, así que alargarlos ya costaría días.
function candidatos(personas, { min, max, vetados = [] }) {
  const alguno = i => personas.some(p => p.curra[i]);
  const vetado = i => vetados.includes(fecha(i).getUTCMonth());
  const lista = [];
  for (let i = 0; i < N; i++) {
    if (i && !alguno(i - 1)) continue;
    const lab = personas.map(() => 0), pri = personas.map(() => -1), ult = personas.map(() => -1);
    let racha = 0, base = 0;                              // base: lo más largo que ya librabas ahí dentro sin pedir nada
    for (let j = i; j < Math.min(N, i + max); j++) {
      if (alguno(j) && vetado(j)) break;
      base = Math.max(base, racha = alguno(j) ? 0 : racha + 1);
      personas.forEach((p, k) => { if (p.curra[j]) { lab[k]++; ult[k] = j; if (pri[k] < 0) pri[k] = j; } });
      if (j + 1 < N && !alguno(j + 1)) continue;
      // En días naturales te cuentan del primer al último día pedido, con sus fines de semana y festivos.
      const coste = personas.map((p, k) => p.naturales && lab[k] ? ult[k] - pri[k] + 1 : lab[k]);
      if (j - i + 1 >= min && coste.some(c => c)) lista.push({ i, j, dias: j - i + 1, base, coste });
    }
  }
  return lista;
}

// Lo que ganas de verdad (días seguidos nuevos) menos lo que ganarías gastando esos días en una semana cualquiera.
const valor = (c, personas) => c.dias - c.base - 7 / Math.max(1, ...personas.map(p => p.trabaja.reduce((a, b) => a + b, 0))) * c.coste.reduce((a, b) => a + b, 0) / c.coste.length;

// Plan del año: un bloque seguido en verano y el resto de días solo donde rinden más que una semana normal.
function planificar(personas, semanas = 2, vetados = []) {
  const cabe = c => c.coste.every((x, k) => x <= personas[k].dias);

  let verano = null;
  for (let s = semanas; s && !verano; s--) {
    const centro = indice('2027-08-08');
    verano = candidatos(personas, { min: 7 * s, max: 7 * s + 3, vetados })
      .filter(c => c.i >= indice('2027-06-20') && c.j <= indice('2027-09-19') && cabe(c))
      .sort((a, b) => valor(b, personas) - valor(a, personas) || Math.abs((a.i + a.j) / 2 - centro) - Math.abs((b.i + b.j) / 2 - centro))[0] || null;
  }

  const HUECO = 7, F = N + HUECO + 2;                 // al menos una semana entre un descanso y otro
  const ini = [];
  for (const c of candidatos(personas, { min: 4, max: 11, vetados }))
    if (valor(c, personas) > 1e-9 && !(verano && c.j + HUECO >= verano.i && c.i - HUECO <= verano.j)) (ini[c.i] ||= []).push(c);

  // Reparto óptimo por día y días que quedan de cada persona (programación dinámica).
  const [A, B = 0] = personas.map((p, k) => p.dias - (verano ? verano.coste[k] : 0)), S = (A + 1) * (B + 1);
  const mejor = new Float64Array((F + 1) * S), toma = new Array(N * S);
  for (let i = N - 1; i >= 0; i--) for (let a = 0; a <= A; a++) for (let b = 0; b <= B; b++) {
    const s = a * (B + 1) + b, aqui = i * S + s;
    mejor[aqui] = mejor[(i + 1) * S + s];
    for (const c of ini[i] || []) {
      const [ca, cb = 0] = c.coste;
      if (ca > a || cb > b) continue;
      const v = valor(c, personas) + mejor[Math.min(F, c.j + 1 + HUECO) * S + (a - ca) * (B + 1) + b - cb];
      if (v > mejor[aqui] + 1e-9) { mejor[aqui] = v; toma[aqui] = c; }
    }
  }
  const plan = verano ? [verano] : [];
  for (let i = 0, a = A, b = B; i < N;) {
    const c = toma[i * S + a * (B + 1) + b];
    if (!c) { i++; continue; }
    plan.push(c); a -= c.coste[0]; b -= c.coste[1] || 0; i = c.j + 1 + HUECO;
  }
  plan.sort((a, b) => a.i - b.i);
  const gasta = personas.map((_, k) => plan.reduce((t, c) => t + c.coste[k], 0));
  return { plan, gasta, sobra: personas.map((p, k) => p.dias - gasta[k]), libres: plan.reduce((t, c) => t + c.dias, 0), verano };
}

// Los puentes que más rinden, sin que se pisen entre sí.
function mejores(persona, n = 5) {
  const nota = c => valor(c, [persona]);
  const sale = [];
  for (const c of candidatos([persona], { min: 4, max: 11 }).filter(c => nota(c) > 1e-9).sort((a, b) => nota(b) - nota(a) || a.coste[0] / a.dias - b.coste[0] / b.dias)) {
    if (sale.every(x => c.j < x.i || c.i > x.j)) sale.push(c);
    if (sale.length === n) break;
  }
  return sale;
}

// Puentes de 3 días o más que ya te salen sin pedir nada.
function gratis(persona) {
  const g = [];
  for (let i = 0; i < N; i++) if (!persona.curra[i]) { let j = i; while (j + 1 < N && !persona.curra[j + 1]) j++; if (j - i > 1) g.push({ i, j, dias: j - i + 1, coste: [0] }); i = j; }
  return g;
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const SEMANA = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const corta = i => `${SEMANA[diaSemana(i)]} ${fecha(i).getUTCDate()}`;
const tramo = ({ i, j }) => {
  const a = fecha(i), b = fecha(j), m = d => MESES[d.getUTCMonth()] + (d.getUTCFullYear() > 2027 ? ' de 2028' : '');
  return a.getUTCMonth() === b.getUTCMonth() && a.getUTCFullYear() === b.getUTCFullYear()
    ? `${corta(i)} al ${corta(j)} de ${m(a)}` : `${corta(i)} de ${m(a)} al ${corta(j)} de ${m(b)}`;
};

function nombre({ i, j }, fest) {
  const tiene = d => { const x = indice(d); return x >= i && x <= j; };
  if (tiene('2027-03-26')) return 'Semana Santa';
  if (tiene('2027-12-06') || tiene('2027-12-08')) return 'Puente de diciembre';
  if (tiene('2027-12-25') || tiene('2028-01-01')) return 'Navidad';
  if (tiene('2027-01-06') || tiene('2027-01-01')) return 'Reyes';
  if (tiene('2027-10-12')) return 'Puente del Pilar';
  if (j - i < 11) for (let d = i; d <= j; d++) if (fest.has(d)) return fest.get(d);
  const m = new Array(12).fill(0); for (let d = i; d <= j; d++) m[fecha(d).getUTCMonth()]++;
  return `${j - i > 8 ? 'Vacaciones' : 'Escapada'} de ${MESES[m.indexOf(Math.max(...m))]}`;
}

function calendario(plan, persona, k = 0) {
  const f = i => fecha(i).toISOString().slice(0, 10).replaceAll('-', '');
  const ev = plan.map(c => ['BEGIN:VEVENT', `UID:puentazo-${f(c.i)}-${k}@puentazo`, 'DTSTAMP:20261223T000000Z',
    `DTSTART;VALUE=DATE:${f(c.i)}`, `DTEND;VALUE=DATE:${f(c.j + 1)}`, `SUMMARY:${nombre(c, persona.festivos)} (pido ${c.coste[k]})`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Pide ya estos días', 'TRIGGER:-P45D', 'END:VALARM', 'END:VEVENT'].join('\r\n'));
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Puentazo//ES', ...ev, 'END:VCALENDAR', ''].join('\r\n');
}

if (typeof module !== 'undefined') module.exports = { N, fecha, indice, diaSemana, REGIONES, festivos, preparar, candidatos, valor, planificar, mejores, gratis, tramo, nombre, calendario, corta, MESES, SEMANA };
