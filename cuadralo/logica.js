// Normas de descanso y reparto de turnos. Sin pantalla: se prueba con node --test.
'use strict';
const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const DIA = 1440, H = 60;
const aMin = h => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
const aHora = m => `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}`;
const horas = m => { const h = Math.floor(m / 60), r = Math.round(m % 60); return r ? `${h} h ${r} min` : `${h} h`; };

// Un turno en minutos desde las 0:00 de su día. Si acaba después de medianoche, fin pasa de 1440.
function medir(t) {
  const tramos = [[aMin(t.de), aMin(t.a)]]; if (t.de2 && t.a2) tramos.push([aMin(t.de2), aMin(t.a2)]);
  let suelo = 0;
  for (const s of tramos) { while (s[0] < suelo) s[0] += DIA; while (s[1] <= s[0]) s[1] += DIA; suelo = s[1]; }
  return { ini: tramos[0][0], fin: tramos.at(-1)[1], dura: tramos.reduce((t, [a, b]) => t + b - a, 0) - (t.pausa || 0), tramos, pausa: t.pausa || 0 };
}
const nocturnos = j => j.tramos.reduce((t, [a, b]) => { for (let d = -1; d < 3; d++) t += Math.max(0, Math.min(b, d * DIA + 30 * H) - Math.max(a, d * DIA + 22 * H)); return t; }, 0);

// ---- Revisar lo que dice la ley ----
// jornadas: [{ dia, ini, fin, dura, tramos }] con dia 0 = lunes. Devuelve avisos: mal (incumple), ojo (depende) y dato.
// periodo: 7 o 14 días que se repiten (un trabajador que mira su horario).
// antes/despues: fin del turno anterior e inicio del siguiente (un cuadrante). Si antes es una suposición, solo cuenta para el descanso semanal.
function revisar(jornadas, { contrato = 40, periodo = 7, antes = null, despues = null, antesCierto = false } = {}) {
  const l = [...jornadas].sort((a, b) => a.dia - b.dia || a.ini - b.ini), av = [], pon = (nivel, regla, texto, ley, dias = []) => av.push({ nivel, regla, texto, ley, dias });
  if (!l.length) return av;
  const abs = l.map(j => ({ ...j, i: j.dia * DIA + j.ini, f: j.dia * DIA + j.fin }));
  const huecos = abs.slice(1).map((j, k) => ({ h: j.i - abs[k].f, a: abs[k].dia, b: j.dia }));
  const repite = antes === null && despues === null;
  if (repite) huecos.push({ h: abs[0].i + periodo * DIA - abs.at(-1).f, a: abs.at(-1).dia, b: abs[0].dia, vuelta: true });
  else { huecos.push({ h: abs[0].i - antes, a: -1, b: abs[0].dia, supuesto: !antesCierto }); huecos.push({ h: despues - abs.at(-1).f, a: abs.at(-1).dia, b: 7, supuesto: true }); }

  const dia = (d, conQue) => `${conQue} ${DIAS[(d + 7) % 7]}`;
  for (const g of huecos) if (g.h < 12 * H && !g.supuesto) pon('mal', 'entre', `Entre ${dia(g.a, 'el')} y ${dia(g.b, 'el')} hay ${horas(Math.max(0, g.h))} de descanso. El mínimo son 12.`,
    'Artículo 34.3 del Estatuto de los Trabajadores. Si trabajas a turnos, el día que rotas puede bajar hasta 7 horas, pero te las tienen que devolver los días siguientes.', [g.a, g.b]);

  // Descanso semanal: día y medio (36 h) sin solaparse con las 12 h entre jornadas, o sea 48 h seguidas.
  const semanas = periodo / 7, mejor = Array.from({ length: semanas }, (_, s) => Math.max(0, ...huecos.filter(g => Math.floor((g.a < 0 ? 0 : g.a) / 7) === s).map(g => g.h)));
  const junto = Math.max(...huecos.map(g => g.h)), peor = Math.min(...mejor);
  if (peor < 48 * H && !(semanas > 1 && junto >= 84 * H)) {
    if (peor >= 36 * H) pon('ojo', 'semanal', `Tu descanso más largo de la semana es de ${horas(peor)}. Con el día y medio y las 12 horas entre turnos deberían ser 48.`,
      'Artículo 37.1. En el trabajo a turnos, y en comercio y hostelería si está pactado, el medio día que falta se puede juntar en 4 semanas. En el resto, en 14 días.');
    else pon('mal', 'semanal', `No tienes el descanso semanal: lo más largo que libras seguido son ${horas(peor)} y deberían ser 48.`,
      'Artículo 37.1: día y medio seguido a la semana, sin solaparse con las 12 horas entre turnos (Tribunal Supremo, 12 de marzo de 2026). Solo vale menos si lo juntan con el de la semana de al lado: 3 días en 14.');
  }
  for (const j of abs) if (j.dura > 9 * H) pon('ojo', 'diaria', `${dia(j.dia, 'El')} haces ${horas(j.dura)}. Lo normal es un máximo de 9.`, 'Artículo 34.3. Más de 9 horas ordinarias solo si lo permite tu convenio o un acuerdo con los representantes.', [j.dia]);

  for (let s = 0; s < semanas; s++) {
    const total = abs.filter(j => Math.floor(j.dia / 7) === s).reduce((t, j) => t + j.dura, 0), mas = total - contrato * H, cual = semanas > 1 ? ` en la semana ${s + 1}` : '';
    if (mas < 1) continue;
    if (contrato >= 40) pon('ojo', 'horas', `Haces ${horas(total)}${cual}. Las 40 son la media del año.`, 'Artículo 34.1. Una semana puede pasarse si otra lo compensa. Si no se compensa, son horas extra: voluntarias salvo pacto y con un tope de 80 al año.');
    else if (contrato < 10) pon('mal', 'horas', `Haces ${horas(mas)} más que tu contrato${cual}. Con menos de 10 horas a la semana no te las pueden exigir.`, 'Artículo 12.5: el pacto de horas complementarias pide un contrato de 10 horas semanales o más.');
    else {
      const p = Math.round(mas / (contrato * H) * 100);
      pon(p > 60 ? 'mal' : 'ojo', 'horas', `Haces ${horas(mas)} más que tu contrato${cual}: un ${p} % de más.`,
        p > 60 ? 'Artículo 12.5: las horas complementarias pactadas nunca pueden pasar del 60 % del contrato. A tiempo parcial tampoco se pueden hacer horas extra.'
          : `Artículo 12.5. Son horas complementarias: hace falta un pacto firmado, avisar con 3 días (o lo que diga tu convenio) y pagarlas como las normales. Desde el 19 de noviembre de 2026, si no avisan a tiempo puedes negarte, y si las cancelan se cobran igual. ${p > 30 ? 'Pasar del 30 % solo vale si lo dice tu convenio.' : 'El tope general es el 30 % del contrato.'}`);
    }
  }
  const largas = abs.filter(j => !j.pausa && j.tramos.some(([a, b]) => b - a > 6 * H));
  if (largas.length) pon('dato', 'pausa', `${largas.length === 1 ? 'Un día haces' : `${largas.length} días haces`} más de 6 horas seguidas: te toca parar 15 minutos como mínimo.`, 'Artículo 34.4. Esa pausa cuenta como trabajo si lo dice tu convenio o tu contrato.');
  const noche = abs.reduce((t, j) => t + nocturnos(j), 0);
  if (noche) pon('dato', 'noche', `Tienes ${horas(noche)} entre las 22:00 y las 6:00. Suelen pagarse más.`, 'Artículo 36. Tu convenio dice cuánto se cobra de más, o si se compensa con descanso.');
  return av.sort((a, b) => 'mal ojo dato'.indexOf(a.nivel) - 'mal ojo dato'.indexOf(b.nivel));
}

// ---- Cuadrar ----
// c: { turnos:[{id,...}], hace:{id:[7]}, gente:[{id,nombre,horas,no:[7],puede:{id:false},jefe}], jefes, fijo:{pid:{dia:id|'L'}}, antes:{pid:min}, historia:{pid:{finde,cierre,medio}} }
function preparar(c) {
  const t = c.turnos.map(medir), finMax = Math.max(...t.map(x => x.fin)), iniMin = Math.min(...t.map(x => x.ini));
  return { t, finMax, cierra: t.map(x => x.fin === finMax && c.turnos.length > 1), iniMin,
    cierto: c.gente.map(p => c.antes?.[p.id] !== undefined),
    antes: c.gente.map(p => c.antes?.[p.id] ?? finMax - DIA),     // si no se sabe, para el descanso semanal se supone que cerró el domingo
    despues: 7 * DIA + iniMin };                                  // y que el lunes siguiente abre
}
const FALTA = 1000, ILEGAL = 4000;

function cuadrar(c, { semilla = 1, vueltas = 0, limite = 1200 } = {}) {
  const P = c.gente.length, T = c.turnos.length, { t, cierra, antes, cierto, despues } = preparar(c);
  let s = semilla >>> 0 || 1; const az = () => { s = s + 0x6d2b79f5 | 0; let x = Math.imul(s ^ s >>> 15, 1 | s); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
  const idx = Object.fromEntries(c.turnos.map((x, i) => [x.id, i]));
  const hace = c.turnos.map(x => c.hace[x.id]), fijo = c.gente.map(p => DIAS.map((_, d) => { const f = c.fijo?.[p.id]?.[d]; return f === undefined ? null : f === 'L' ? -1 : idx[f] ?? null; }));
  const vetado = c.gente.map(p => c.turnos.map(x => p.puede?.[x.id] === false)), hist = c.gente.map(p => c.historia?.[p.id] || { finde: 0, cierre: 0 });

  const costePersona = (p, fila) => {
    const g = c.gente[p]; let k = 0, suma = 0, ult = antes[p], sabe = cierto[p], hueco = 0, dias = 0, finde = 0, cierre = 0;
    for (let d = 0; d < 7; d++) {
      const x = fila[d];
      if (x < 0) { if ((d === 0 || fila[d - 1] >= 0) && (d === 6 || fila[d + 1] >= 0)) k += 6; continue; }   // libre suelto
      const i = d * DIA + t[x].ini, h = i - ult;
      if (h < 720 && sabe) k += ILEGAL + 720 - h;
      sabe = true;
      if (h > hueco) hueco = h;
      ult = d * DIA + t[x].fin; suma += t[x].dura; dias++;
      if (fijo[p][d] === null && (g.no?.[d] || vetado[p][x] || !hace[x][d])) k += ILEGAL;
      if (d > 4) finde++; if (cierra[x]) cierre++;
      if (d && fila[d - 1] >= 0 && fila[d - 1] !== x) k += 5;
    }
    if (despues - ult > hueco) hueco = despues - ult;
    // Entre 36 y 48 h falta el medio día: vale en comercio, hostelería y turnos si se devuelve en 4 semanas, así que se evita y se turna.
    if (dias && hueco < 2880) k += hueco < 2160 || hist[p].medio > 2 ? ILEGAL + (2880 - hueco) / 4 : 130 * (1 + (hist[p].medio || 0));
    const pacto = g.horas * 60, dif = suma - pacto;
    k += dif <= 0 ? -dif * .3 : g.horas >= 40 ? dif * 3 : g.horas < 10 || dif > pacto * .3 ? ILEGAL + dif : dif * 1.3;
    return k + 5 * (hist[p].finde + finde) ** 2 + 2 * (hist[p].cierre + cierre) ** 2;
  };

  let mejor = null; const t0 = Date.now();
  for (let intento = 0; intento < 6; intento++) {
    const filas = Array.from({ length: P }, (_, p) => Int8Array.from(fijo[p], f => f ?? -1)), coste = filas.map((f, p) => costePersona(p, f));
    const hay = hace.map(() => new Int16Array(7)), jefes = hace.map(() => new Int16Array(7));
    filas.forEach((f, p) => f.forEach((x, d) => { if (x >= 0) { hay[x][d]++; if (c.gente[p].jefe) jefes[x][d]++; } }));
    const cob = (x, d, dn = 0, dj = 0) => { if (x < 0) return 0; const n = hay[x][d] + dn - hace[x][d]; return (n < 0 ? -n * FALTA : n * 55) + (c.jefes && hace[x][d] && jefes[x][d] + dj < 1 ? 160 : 0); };
    let total = coste.reduce((a, b) => a + b, 0) + hace.reduce((a, l, x) => a + l.reduce((b, _, d) => b + cob(x, d), 0), 0);
    let top = { total, filas: filas.map(f => f.slice()) }; const fotos = [];
    const N = vueltas || Math.min(900000, 40000 * P + 40000), cada = Math.floor(N / 14);
    for (let it = 0; it < N; it++) {
      if (it % cada === 0) fotos.push(filas.map(f => [...f]));
      const temp = 420 * (1.5 / 420) ** (it / N), p = Math.floor(az() * P), d = Math.floor(az() * 7);
      if (fijo[p][d] !== null) continue;
      const a = filas[p][d], jp = c.gente[p].jefe ? 1 : 0; let q = -1, b;
      if (az() < .55) { b = Math.floor(az() * (T + 1)) - 1; if (b === a) continue; }
      else { q = Math.floor(az() * P); if (q === p || fijo[q][d] !== null || (b = filas[q][d]) === a) continue; }
      const jq = q >= 0 && c.gente[q].jefe ? 1 : 0;
      filas[p][d] = b; const np = costePersona(p, filas[p]); let nq = 0, delta = np - coste[p];
      if (q >= 0) { filas[q][d] = a; nq = costePersona(q, filas[q]); delta += nq - coste[q] + cob(a, d, 0, jq - jp) - cob(a, d) + cob(b, d, 0, jp - jq) - cob(b, d); }
      else delta += cob(a, d, -1, -jp) - cob(a, d) + cob(b, d, 1, jp) - cob(b, d);
      if (delta <= 0 || az() < Math.exp(-delta / temp)) {
        coste[p] = np; total += delta;
        if (q >= 0) { coste[q] = nq; if (a >= 0) jefes[a][d] += jq - jp; if (b >= 0) jefes[b][d] += jp - jq; }
        else { if (a >= 0) { hay[a][d]--; jefes[a][d] -= jp; } if (b >= 0) { hay[b][d]++; jefes[b][d] += jp; } }
        if (total < top.total - 1e-6) top = { total, filas: filas.map(f => f.slice()) };
      } else { filas[p][d] = a; if (q >= 0) filas[q][d] = b; }
    }
    if (!mejor || top.total < mejor.total) mejor = { ...top, fotos: [...fotos, top.filas.map(f => [...f])] };
    if (mejor.total < FALTA || Date.now() - t0 > limite) break;     // sin huecos ni faltas: no hace falta insistir
  }
  const quien = filas => Object.fromEntries(c.gente.map((p, i) => [p.id, [...filas[i]].map(x => x < 0 ? null : c.turnos[x].id)]));
  return { filas: quien(mejor.filas), fotos: mejor.fotos.map(quien) };
}

// Qué falla en un cuadrante, venga de la máquina o tocado a mano.
function corregir(c, filas) {
  const { t, antes, cierto, despues } = preparar(c), por = Object.fromEntries(c.turnos.map((x, i) => [x.id, t[i]])), personas = {}, faltan = [], sinJefe = [];
  c.gente.forEach((p, i) => {
    const f = filas[p.id] || [], jornadas = f.flatMap((id, dia) => por[id] ? [{ dia, ...por[id] }] : []);
    const avisos = revisar(jornadas, { contrato: p.horas, antes: antes[i], despues, antesCierto: cierto[i] }).filter(a => a.nivel !== 'dato' && !(a.regla === 'horas' && a.nivel === 'ojo' && jornadas.reduce((s, j) => s + j.dura, 0) <= p.horas * 60 + 30));
    f.forEach((id, d) => { if (id && p.no?.[d]) avisos.push({ nivel: 'mal', regla: 'nopuede', texto: `Trabaja el ${DIAS[d]} y has marcado que no puede.`, ley: '', dias: [d] }); });
    personas[p.id] = { minutos: jornadas.reduce((s, j) => s + j.dura, 0), avisos };
  });
  for (const x of c.turnos) for (let d = 0; d < 7; d++) {
    const dentro = c.gente.filter(p => filas[p.id]?.[d] === x.id), n = (c.hace[x.id][d] || 0) - dentro.length;
    if (n > 0) faltan.push({ d, turno: x.nombre, n }); else if (c.jefes && c.hace[x.id][d] && !dentro.some(p => p.jefe)) sinJefe.push({ d, turno: x.nombre });
  }
  return { personas, faltan, sinJefe };
}

// Horas que pide el negocio y horas que tiene contratadas.
function balance(c) {
  const pide = c.turnos.reduce((s, x) => s + medir(x).dura * c.hace[x.id].reduce((a, b) => a + b, 0), 0);
  return { pide, tiene: c.gente.reduce((s, p) => s + p.horas * 60, 0) };
}

// ---- Plantillas para empezar ----
const PLANTILLAS = {
  bar: ['Bar o restaurante', ['Mañana', '09:00', '17:00', [1, 1, 1, 1, 1.4, 1.6, 1.5]], ['Noche', '16:00', '00:00', [1, 1, 1, 1.1, 1.8, 2.2, 1.3]], ['Refuerzo', '20:00', '00:00', [0, 0, 0, 0, 1, 1.2, 0]]],
  comidas: ['Restaurante con turno partido', ['Partido', '12:00', '16:00', [0, 1, 1, 1.1, 1.8, 2.2, 1.4], '20:00', '00:00'], ['Comidas', '11:30', '17:30', [0, 1, 1, 1, 1, 1.3, 1.6]], ['Cenas', '19:30', '00:30', [0, 0, 0, 0, 1, 1.2, 0]]],
  tienda: ['Tienda', ['Mañana', '09:30', '17:30', [1, 1, 1, 1, 1.2, 1.5, 0]], ['Tarde', '13:30', '21:30', [1, 1, 1, 1, 1.3, 1.6, 0]], ['Refuerzo', '17:30', '21:30', [0, 0, 0, 0, 1, 1, 0]]],
  super: ['Supermercado', ['Mañana', '07:00', '15:00', [1, 1, 1, 1, 1.2, 1.5, .8]], ['Tarde', '13:30', '21:30', [1, 1, 1, 1, 1.4, 1.6, .8]], ['Refuerzo', '17:30', '21:30', [0, 0, 0, 0, 1, 1.1, 0]]],
  panaderia: ['Panadería', ['Mañana', '06:30', '14:30', [1, 1, 1, 1, 1.2, 1.6, 1.5]], ['Tarde', '12:30', '20:30', [1, 1, 1, 1, 1, 1, .8]], ['Refuerzo', '09:00', '13:00', [0, 0, 0, 0, 0, 1.1, 1]]],
};
// Reparte las horas contratadas: primero una persona en cada turno abierto y el resto donde más aprieta.
function plantilla(tipo, personas) {
  const p = PLANTILLAS[tipo].slice(1), turnos = p.map(([nombre, de, a, , de2 = '', a2 = ''], i) => ({ id: 't' + i, nombre, de, a, de2, a2, pausa: 0 }));
  const dura = turnos.map(x => medir(x).dura), hace = Object.fromEntries(p.map((x, i) => ['t' + i, x[3].map(w => w ? 1 : 0)]));
  let libre = personas.reduce((s, g) => s + g.horas * 60, 0) * .9 - turnos.reduce((s, x, i) => s + dura[i] * hace[x.id].reduce((a, b) => a + b, 0), 0);
  for (;;) {
    let mejor = null; const lleno = DIAS.map((_, d) => turnos.reduce((s, x) => s + hace[x.id][d], 0) >= Math.ceil(personas.length * .8));   // siempre libra alguien
    p.forEach((x, i) => x[3].forEach((w, d) => { const v = w / (hace['t' + i][d] + .55); if (w && !lleno[d] && dura[i] <= libre && (!mejor || v > mejor.v)) mejor = { v, i, d }; }));
    if (!mejor) return { turnos, hace, gente: personas, jefes: false };
    hace['t' + mejor.i][mejor.d]++; libre -= dura[mejor.i];
  }
}

if (typeof module !== 'undefined') module.exports = { DIAS, medir, nocturnos, revisar, cuadrar, corregir, balance, plantilla, PLANTILLAS, horas, aHora, aMin };
