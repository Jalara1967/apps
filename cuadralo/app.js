'use strict';
const L7 = ['L', 'M', 'X', 'J', 'V', 'S', 'D'], MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const pausa = ms => new Promise(r => setTimeout(r, ms));
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const deIso = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
const mas = (s, n) => { const d = deIso(s); d.setDate(d.getDate() + n); return iso(d); };
const lunesDe = s => mas(s, -((deIso(s).getDay() + 6) % 7));
const hora = h => h.replace(/^0(\d)/, '$1').replace(/:00$/, ''), sale = h => h === '00:00' ? '24' : hora(h);
const h1 = m => (m / 60).toLocaleString('es-ES', { maximumFractionDigits: 1 });
const nuevoId = () => 'n' + Math.random().toString(36).slice(2, 9);
const color = i => `var(--c${i % 6})`, COLORES = ['#fff06b', '#ffb0d6', '#a6f08f', '#9bdcff', '#ffc98a', '#d9c2ff'];

// ---- Datos ----
const persona = (nombre, horas = 40, jefe = false) => ({ id: nuevoId(), nombre, horas, jefe, no: [0, 0, 0, 0, 0, 0, 0], puede: {} });
function negocio(nombre, tipo, gente, ejemplo = false) { return { ...plantilla(tipo, gente), nombre, ejemplo, lunes: lunesDe(mas(iso(new Date()), 7)), filas: {}, fijo: {}, pasadas: [] }; }
const ejemplo = () => { const g = [persona('Lucía', 40, true), persona('Omar', 40, true), persona('Carmen'), persona('Iván', 30), persona('Noa', 20)]; g[4].no[0] = 1; return negocio('Bar La Esquina', 'bar', g, true); };
let e = leer('cuadralo', null); if (!e?.gente || !e?.turnos) e = ejemplo();
const salva = () => guardar('cuadralo', e);

function caso() {
  const c = { turnos: e.turnos, hace: e.hace, gente: e.gente, jefes: e.jefes, fijo: e.fijo, antes: {}, historia: {} }, u = e.pasadas.at(-1);
  for (const p of e.gente) {
    if (u && u.lunes === mas(e.lunes, -7) && u.gente[p.id]) c.antes[p.id] = u.gente[p.id].fin - 7 * DIA;
    const s = e.pasadas.slice(-8).map(x => x.gente[p.id]).filter(Boolean);
    c.historia[p.id] = { finde: s.reduce((a, x) => a + x.finde, 0), cierre: s.reduce((a, x) => a + x.cierre, 0), medio: s.slice(-3).filter(x => x.medio).length };
  }
  return c;
}
function cerrarSemana() {
  const t = Object.fromEntries(e.turnos.map(x => [x.id, medir(x)])), tope = Math.max(...Object.values(t).map(x => x.fin)), q = corregir(caso(), e.filas), g = {};
  for (const p of e.gente) {
    const f = e.filas[p.id] || [], d = f.findLastIndex(x => t[x]);
    g[p.id] = { fin: d < 0 ? 0 : d * DIA + t[f[d]].fin, finde: f.slice(5).filter(x => t[x]).length, cierre: f.filter(x => t[x]?.fin === tope).length, medio: q.personas[p.id].avisos.some(a => a.regla === 'semanal') };
  }
  e.pasadas = [...e.pasadas.filter(x => x.lunes < e.lunes), { lunes: e.lunes, gente: g }].slice(-12);
}

// ---- Cuadrante ----
function dibujar(filas, q) {
  const dias = L7.map((l, d) => ({ l, n: deIso(mas(e.lunes, d)).getDate() })), t = Object.fromEntries(e.turnos.map((x, i) => [x.id, { ...x, i }]));
  $('#tabla thead').innerHTML = `<tr><th scope="col"></th>${dias.map((x, d) => `<th scope="col" aria-label="${DIAS[d]} ${x.n}">${x.l}<br><small>${x.n}</small></th>`).join('')}</tr>`;
  let n = 0;
  $('#tabla tbody').innerHTML = e.gente.map(p => {
    const f = filas[p.id] || [], suma = q ? q.personas[p.id].minutos : f.reduce((s, id) => s + (t[id] ? medir(t[id]).dura : 0), 0);
    const malos = new Set(q ? q.personas[p.id].avisos.filter(a => a.nivel === 'mal').flatMap(a => a.dias) : []);
    return `<tr><th scope="row">${esc(p.nombre)}<small>${h1(suma)} de ${p.horas} h</small></th>${L7.map((_, d) => {
      const x = t[f[d]], fija = e.fijo[p.id]?.[d] !== undefined;
      const txt = !x ? '·' : x.de2 && x.a2 ? `${hora(x.de)}–${sale(x.a)}<br>${hora(x.de2)}–${sale(x.a2)}` : `${hora(x.de)}<br>${sale(x.a)}`;
      return `<td class="${malos.has(d) ? 'mal' : ''}"><button class="ficha ${x ? '' : 'libra'} ${fija ? 'fija' : ''}" data-p="${p.id}" data-d="${d}" style="${x ? `--c:${color(x.i)};--g:${(d * 7 + e.gente.indexOf(p) * 5) % 5 * .5 - 1}deg;` : ''}--n:${n++}" aria-label="${esc(p.nombre)}, ${DIAS[d]}: ${x ? esc(x.nombre) : 'libra'}${fija ? ', fijo' : ''}">${txt}</button></td>`;
    }).join('')}</tr>`;
  }).join('');
  if (q) {
    let pie = $('#tabla tfoot'); if (!pie) { pie = document.createElement('tfoot'); $('#tabla').append(pie); }
    pie.innerHTML = `<tr><th scope="row">Cubierto</th>${L7.map((_, d) => { const f = q.faltan.filter(x => x.d === d).reduce((s, x) => s + x.n, 0), abre = e.turnos.some(x => e.hace[x.id][d]); return `<td class="${f ? '' : 'ok'}">${f ? '−' + f : abre ? 'bien' : ''}</td>`; }).join('')}</tr>`;
  }
}
const enTercera = t => [[/\bTu\b/g, 'Su'], [/\btu\b/g, 'su'], [/\bHaces\b/g, 'Hace'], [/\bhaces\b/g, 'hace'], [/No tienes/g, 'No tiene'], [/\blibras\b/g, 'libra'], [/no te las pueden/g, 'no se le pueden'], [/Si trabajas/g, 'Si trabaja'], [/que rotas/g, 'que rota'], [/te las tienen que devolver/g, 'hay que devolvérselas'], [/puedes negarte/g, 'puede negarse']].reduce((s, [a, b]) => s.replace(a, b), t);
function pintar() {
  salva();
  $('#ejemplo').hidden = !e.ejemplo; $('#negocio').textContent = e.nombre;
  const a = deIso(e.lunes), b = deIso(mas(e.lunes, 6)); $('#lunes').textContent = `Del ${a.getDate()} ${a.getMonth() === b.getMonth() ? '' : MES[a.getMonth()] + ' '}al ${b.getDate()} ${MES[b.getMonth()]}`;
  if (!e.gente.length || !e.turnos.length) { $('#tabla tbody').innerHTML = ''; $('#tabla tfoot')?.remove(); $('#notas').innerHTML = '<h2>Falta lo básico</h2><p>Añade al menos una persona y un turno aquí abajo.</p>'; return; }
  const c = caso(), q = corregir(c, e.filas), l = [];
  dibujar(e.filas, q);
  for (const f of q.faltan) l.push(['mal', `Falta${f.n > 1 ? 'n' : ''} ${f.n} ${f.n > 1 ? 'personas' : 'persona'} el ${DIAS[f.d]} en ${f.turno}`, 'Dejo el hueco antes que quitarle a alguien su descanso. Prueba con menos gente en ese turno o con más horas de contrato.']);
  for (const p of e.gente) for (const x of q.personas[p.id].avisos) l.push([x.nivel, `${p.nombre}: ${enTercera(x.texto[0].toLowerCase() + x.texto.slice(1))}`.replace(/: tu /, ': su '), enTercera(x.ley)]);
  if (q.sinJefe.length) l.push(['ojo', `Sin persona encargada: ${q.sinJefe.map(x => `${DIAS[x.d]} en ${x.turno}`).join(', ')}`, 'Marca a alguien más como encargado o quita esa condición.']);
  $('#notas').innerHTML = l.length ? `<h2>Correcciones</h2><ul class="correccion">${l.map(([n, t, s]) => `<li class="${n}"><b>${esc(t)}</b><small>${esc(s)}</small></li>`).join('')}</ul>`
    : `<ul class="correccion"><li class="bien"><b>Bien. Todo cuadra.</b><small>Turnos cubiertos, 12 horas entre turno y turno y el descanso semanal de cada persona.</small></li></ul>`;
  const h = balance(c); $('#balance').textContent = `Tus turnos piden ${horas(h.pide)} a la semana y tu equipo tiene ${horas(h.tiene)} de contrato.${h.pide > h.tiene ? ' No llega: quita gente de algún turno o suma horas.' : ''}`;
}
async function repartir() {
  const b = $('#cuadrar'); if (b.disabled || !e.gente.length || !e.turnos.length) return;
  b.disabled = true; b.textContent = 'Cuadrando…'; await pausa(40);
  const r = cuadrar(caso(), { semilla: Date.now() % 1e7 });
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches) for (const f of r.fotos) { dibujar(f); await pausa(85); }
  e.filas = r.filas; pintar();
  $('#tabla').classList.remove('encaja'); void $('#tabla').offsetWidth; $('#tabla').classList.add('encaja');
  b.disabled = false; b.textContent = 'Cuadrar otra vez';
}
$('#cuadrar').onclick = repartir;
$('#tabla').onclick = ev => {
  const b = ev.target.closest('.ficha'); if (!b) return;
  const p = e.gente.find(x => x.id === b.dataset.p), d = +b.dataset.d, fija = e.fijo[p.id]?.[d] !== undefined;
  const v = ventana(`<h2>${esc(p.nombre)}, ${DIAS[d]}</h2><p>Lo que elijas se queda fijo cuando vuelvas a cuadrar.</p><div class="elige">${e.turnos.map((x, i) => `<button data-t="${x.id}" style="--c:${color(i)}">${esc(x.nombre)}, ${hora(x.de)} a ${sale(x.a)}${x.de2 && x.a2 ? ` y ${hora(x.de2)} a ${sale(x.a2)}` : ''}</button>`).join('')}<button data-t="L" style="--ct:var(--tinta)">Libra</button>${fija ? '<button data-t="" style="--ct:var(--tinta)">Que decida Cuádralo</button>' : ''}</div>`);
  v.querySelector('.elige').onclick = x => {
    const t = x.target.closest('button')?.dataset.t; if (t === undefined) return;
    (e.fijo[p.id] ||= {})[d] = t; if (!t) delete e.fijo[p.id][d]; else (e.filas[p.id] ||= Array(7).fill(null))[d] = t === 'L' ? null : t;
    v.close(); pintar();
  };
};
$('#lunes').onclick = () => {
  const v = ventana(`<h2>¿Qué semana?</h2><form><label for="fecha">Elige cualquier día de esa semana</label><input type="date" id="fecha" value="${e.lunes}" required><button class="boton">Ir a esa semana</button></form>`);
  v.querySelector('form').onsubmit = x => { x.preventDefault(); e.lunes = lunesDe(v.querySelector('input').value); v.close(); pintar(); };
};
$('#siguiente').onclick = () => {
  if (!Pro.activo()) return pedirCodigo(pintar);
  cerrarSemana(); e.lunes = mas(e.lunes, 7); e.fijo = {}; repartir(); scrollTo({ top: 0, behavior: 'smooth' });
};

// ---- Equipo y turnos ----
function formularios() {
  $('#nombre').value = e.nombre; $('#jefes').checked = !!e.jefes;
  $('#equipo').innerHTML = e.gente.map(p => `<details class="persona" data-p="${p.id}"><summary>${esc(p.nombre)}<span>${p.horas} h${p.no.some(Boolean) ? `, no puede ${L7.filter((_, d) => p.no[d]).join(' ')}` : ''}${p.jefe ? ', puede quedarse a cargo' : ''}</span></summary><div>
    <div class="par"><div><label for="n-${p.id}">Nombre</label><input id="n-${p.id}" data-k="nombre" value="${esc(p.nombre)}" maxlength="20"></div><div><label for="h-${p.id}">Horas</label><input id="h-${p.id}" data-k="horas" type="number" inputmode="decimal" min="1" max="40" step="0.5" value="${p.horas}"></div></div>
    <fieldset><legend>Días que no puede</legend><div class="dias">${L7.map((l, d) => `<label><input type="checkbox" id="no-${p.id}-${d}" data-no="${d}" ${p.no[d] ? 'checked' : ''} aria-label="No puede el ${DIAS[d]}"><span aria-hidden="true">${l}</span></label>`).join('')}</div></fieldset>
    <fieldset><legend>Turnos que hace</legend><div class="opciones">${e.turnos.map(x => `<label><input type="checkbox" id="pu-${p.id}-${x.id}" data-puede="${x.id}" ${p.puede?.[x.id] === false ? '' : 'checked'}><span>${esc(x.nombre)}</span></label>`).join('')}</div></fieldset>
    <label class="caja"><input type="checkbox" id="j-${p.id}" data-k="jefe" ${p.jefe ? 'checked' : ''}> Puede quedarse a cargo</label><button class="quitar" data-quitar>Quitar a ${esc(p.nombre)}</button></div></details>`).join('');
  $('#turnos').innerHTML = e.turnos.map((x, i) => `<div class="turno" data-t="${x.id}"><div><label for="tn-${x.id}"><i class="muestra" style="--c:${color(i)}"></i>Turno</label><input id="tn-${x.id}" data-k="nombre" value="${esc(x.nombre)}" maxlength="16"></div>
    <div class="horas"><div><label for="de-${x.id}">Entra</label><input type="time" id="de-${x.id}" data-k="de" value="${x.de}"></div><div><label for="a-${x.id}">Sale</label><input type="time" id="a-${x.id}" data-k="a" value="${x.a}"></div>
    ${x.de2 ? `<div><label for="de2-${x.id}">Vuelve</label><input type="time" id="de2-${x.id}" data-k="de2" value="${x.de2}"></div><div><label for="a2-${x.id}">Sale</label><input type="time" id="a2-${x.id}" data-k="a2" value="${x.a2}"></div>` : ''}</div>
    <label class="caja"><input type="checkbox" id="pa-${x.id}" data-partido ${x.de2 ? 'checked' : ''}> Es turno partido</label>
    <div><label for="ps-${x.id}">Minutos de pausa que no se pagan</label><input type="number" inputmode="numeric" id="ps-${x.id}" data-k="pausa" min="0" max="120" step="5" value="${x.pausa || 0}"></div>
    <fieldset><legend>Personas que hacen falta</legend><div class="dias">${L7.map((l, d) => `<label>${l}<input type="number" inputmode="numeric" id="ha-${x.id}-${d}" data-hace="${d}" min="0" max="30" value="${e.hace[x.id][d]}" aria-label="${esc(x.nombre)}, ${DIAS[d]}"></label>`).join('')}</div></fieldset>
    <button class="quitar" data-quitar>Quitar este turno</button></div>`).join('');
}
const todo = () => { formularios(); pintar(); };
const numero = (v, min, max, def) => { v = parseFloat(String(v).replace(',', '.')); return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def; };
$('#equipo').onchange = ev => {
  const i = ev.target, caja = i.closest('.persona'), p = e.gente.find(x => x.id === caja.dataset.p);
  if (i.dataset.no) p.no[+i.dataset.no] = +i.checked;
  else if (i.dataset.puede) p.puede = { ...p.puede, [i.dataset.puede]: i.checked };
  else if (i.dataset.k === 'horas') i.value = p.horas = numero(i.value, 1, 40, p.horas);
  else if (i.dataset.k === 'jefe') p.jefe = i.checked;
  else if (i.dataset.k === 'nombre') i.value = p.nombre = i.value.trim() || p.nombre;
  e.ejemplo = false; caja.querySelector('summary').firstChild.textContent = p.nombre;
  caja.querySelector('summary span').textContent = `${p.horas} h${p.no.some(Boolean) ? `, no puede ${L7.filter((_, d) => p.no[d]).join(' ')}` : ''}${p.jefe ? ', puede quedarse a cargo' : ''}`;
  pintar();
};
$('#equipo').onclick = ev => { if (!('quitar' in ev.target.dataset)) return; const id = ev.target.closest('.persona').dataset.p; e.gente = e.gente.filter(p => p.id !== id); delete e.filas[id]; delete e.fijo[id]; e.ejemplo = false; todo(); };
$('#turnos').onchange = ev => {
  const i = ev.target, x = e.turnos.find(t => t.id === i.closest('.turno').dataset.t);
  e.ejemplo = false;
  if (i.dataset.hace) i.value = e.hace[x.id][+i.dataset.hace] = numero(i.value, 0, 30, 0) | 0;
  else if ('partido' in i.dataset) { [x.de2, x.a2] = i.checked ? ['20:00', '00:00'] : ['', '']; return todo(); }
  else if (i.dataset.k === 'pausa') i.value = x.pausa = numero(i.value, 0, 120, 0);
  else if (i.dataset.k === 'nombre') { x.nombre = i.value.trim() || x.nombre; return todo(); }
  else if (i.value) x[i.dataset.k] = i.value; else i.value = x[i.dataset.k];
  pintar();
};
$('#turnos').onclick = ev => { if (!('quitar' in ev.target.dataset)) return; const id = ev.target.closest('.turno').dataset.t; e.turnos = e.turnos.filter(t => t.id !== id); delete e.hace[id]; for (const f of Object.values(e.filas)) f.forEach((x, d) => { if (x === id) f[d] = null; }); for (const f of Object.values(e.fijo)) for (const d in f) if (f[d] === id) delete f[d]; e.ejemplo = false; todo(); };
$('#mas').onclick = () => {
  if (e.gente.length >= APP.gratis && !Pro.activo()) return pedirCodigo(() => $('#mas').click());
  const p = persona(`Persona ${e.gente.length + 1}`); e.gente.push(p); e.ejemplo = false; todo();
  const c = $(`[data-p="${p.id}"].persona`); c.open = true; c.querySelector('input').select();
};
$('#otro').onclick = () => { const x = { id: nuevoId(), nombre: `Turno ${e.turnos.length + 1}`, de: '10:00', a: '18:00', de2: '', a2: '', pausa: 0 }; e.turnos.push(x); e.hace[x.id] = [0, 0, 0, 0, 0, 0, 0]; e.ejemplo = false; todo(); $(`#tn-${x.id}`).select(); };
$('#jefes').onchange = ev => { e.jefes = ev.target.checked; pintar(); };
$('#nombre').onchange = ev => { e.nombre = ev.target.value.trim() || 'Mi negocio'; e.ejemplo = false; pintar(); };
function empezar() {
  const v = ventana(`<h2>Tu negocio</h2><form><label for="tipo">¿Qué es?</label><select id="tipo">${Object.entries(PLANTILLAS).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join('')}</select>
    <label for="como">¿Cómo se llama?</label><input id="como" maxlength="40" placeholder="Bar Paco"><label for="cuantos">¿Cuántas personas sois?</label><input id="cuantos" type="number" inputmode="numeric" min="1" max="40" value="5" required>
    <p class="nota">${Pro.activo() ? '' : `Gratis hasta ${APP.gratis} personas. `}Te monto unos turnos de partida y tú los cambias.</p><button class="boton">Empezar</button></form>`);
  v.querySelector('form').onsubmit = x => {
    x.preventDefault(); const n = numero(v.querySelector('#cuantos').value, 1, 40, 5) | 0;
    const crear = () => { e = negocio(v.querySelector('#como').value.trim() || 'Mi negocio', v.querySelector('#tipo').value, Array.from({ length: n }, (_, i) => persona(`Persona ${i + 1}`))); v.close(); todo(); repartir(); $('#ajustes').scrollIntoView({ behavior: 'smooth' }); };
    if (n > APP.gratis && !Pro.activo()) pedirCodigo(crear); else crear();
  };
}
$('#mio').onclick = $('#nuevo').onclick = empezar;

// ---- Sacar el cuadrante ----
const papel = (W, Hh) => {
  const l = Object.assign(document.createElement('canvas'), { width: W, height: Hh }), x = l.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, Hh); x.strokeStyle = '#d9e8f8'; x.lineWidth = 2; x.beginPath();
  for (let i = 40; i < W; i += 40) { x.moveTo(i, 0); x.lineTo(i, Hh); } for (let i = 40; i < Hh; i += 40) { x.moveTo(0, i); x.lineTo(W, i); } x.stroke();
  const txt = (t, px, y, f, tam, c, ancho = 9999, al = 'left') => { do x.font = f.replace('$', tam); while (x.measureText(t).width > ancho && --tam > 14); x.textAlign = al; x.fillStyle = c; x.fillText(t, px, y); };
  return { l, x, txt };
};
const letras = () => Promise.all(['600 40px Rotulador', '700 30px Onest', '500 30px Onest'].map(f => document.fonts.load(f)));
$('#mandar').onclick = async () => {
  await letras();
  const alto = 100, { l, x, txt } = papel(1080, 280 + e.gente.length * alto + 100), t = Object.fromEntries(e.turnos.map((s, i) => [s.id, { ...s, i }]));
  txt(e.nombre, 40, 92, '600 $px Rotulador', 62, '#1d3fa6', 1000); txt($('#lunes').textContent, 40, 146, '500 $px Onest', 34, '#55607a');
  L7.forEach((d, i) => { txt(`${d} ${deIso(mas(e.lunes, i)).getDate()}`, 295 + i * 110, 226, '700 $px Onest', 32, '#1d3fa6', 104, 'center'); });
  x.fillStyle = '#1d3fa6'; x.fillRect(40, 244, 1000, 4);
  e.gente.forEach((p, k) => {
    const y = 256 + k * alto; txt(p.nombre, 40, y + 60, '700 $px Onest', 34, '#131c33', 190); x.fillStyle = '#c4d6ec'; x.fillRect(40, y + alto - 4, 1000, 2);
    (e.filas[p.id] || []).forEach((id, d) => {
      const s = t[id], cx = 295 + d * 110; if (!s) return txt('libra', cx, y + 58, '500 $px Onest', 25, '#7b88a3', 100, 'center');
      x.fillStyle = COLORES[s.i % 6]; x.beginPath(); x.roundRect(cx - 51, y + 6, 102, alto - 18, [8, 20, 10, 22]); x.fill();
      const [a, b] = s.de2 && s.a2 ? [`${hora(s.de)}–${sale(s.a)}`, `${hora(s.de2)}–${sale(s.a2)}`] : [hora(s.de), sale(s.a)];
      txt(a, cx, y + 42, '700 $px Onest', 30, '#131c33', 98, 'center'); txt(b, cx, y + 76, '700 $px Onest', 30, '#131c33', 98, 'center');
    });
  });
  if (!Pro.activo()) txt(`Hecho gratis con Cuádralo: ${APP.web}`, 40, 280 + e.gente.length * alto + 54, '500 $px Onest', 30, '#55607a', 1000);
  mostrarImagen(l, `cuadrante-${e.lunes}.png`, `Cuadrante de ${e.nombre}. ${$('#lunes').textContent}`);
};
$('#excel').onclick = () => {
  if (!Pro.activo()) return pedirCodigo(pintar);
  const t = Object.fromEntries(e.turnos.map(x => [x.id, x])), c = v => `"${String(v).replace(/^([=+\-@])/, "'$1").replaceAll('"', '""')}"`, q = corregir(caso(), e.filas);
  const l = [['Persona', ...DIAS.map((d, i) => `${d} ${deIso(mas(e.lunes, i)).toLocaleDateString('es-ES')}`), 'Horas', 'Contrato'], ...e.gente.map(p => [p.nombre, ...L7.map((_, d) => { const x = t[e.filas[p.id]?.[d]]; return x ? `${x.de}-${x.a}${x.de2 && x.a2 ? ` y ${x.de2}-${x.a2}` : ''}` : 'Libra'; }), h1(q.personas[p.id].minutos), h1(p.horas * 60)])];
  bajar(new File(['\ufeff' + l.map(f => f.map(c).join(';')).join('\r\n')], `cuadrante-${e.lunes}.csv`, { type: 'text/csv' }));
};
$('#imprimir').hidden = !!self.claude; $('#imprimir').onclick = () => print();
$('#copia').onclick = () => bajar(new File([JSON.stringify(e)], `cuadralo-copia-${iso(new Date())}.json`, { type: 'application/json' }));
$('#cargar').onchange = async ev => {
  try {
    const x = JSON.parse(await ev.target.files[0].text());
    if (!Array.isArray(x.gente) || !Array.isArray(x.turnos) || !x.turnos.every(t => /^\d\d:\d\d$/.test(t.de) && /^\d\d:\d\d$/.test(t.a) && Array.isArray(x.hace?.[t.id])) || !/^\d{4}-\d\d-\d\d$/.test(x.lunes)
      || ![...x.gente, ...x.turnos].every(y => /^[\w-]+$/.test(y.id)) || !x.gente.every(p => p.horas > 0 && p.no?.length === 7) || !Object.values(x.hace).flat().every(Number.isFinite)) throw 0;
    if (x.gente.length > APP.gratis && !Pro.activo()) { aviso(`Esa copia tiene más de ${APP.gratis} personas: abre primero la versión completa.`); return; }
    e = { filas: {}, fijo: {}, pasadas: [], ...x }; todo(); aviso('Copia cargada');
  } catch { aviso('Ese archivo no es una copia de Cuádralo'); }
  ev.target.value = '';
};

// ---- Mi turno ----
const D = (de, a) => ({ libre: !de, de: de || '09:00', a: a || '17:00', de2: '18:00', a2: '20:00' });
let m = leer('cuadralo.turno', null) || { completo: true, h: 20, partido: false, dos: false, ejemplo: true, dias: [D('16:00', '00:00'), D('09:00', '17:00'), D('09:00', '17:00'), D('16:00', '00:00'), D('16:00', '00:00'), D(), D(), D('09:00', '17:00'), D('09:00', '17:00'), D('09:00', '17:00'), D('09:00', '17:00'), D('09:00', '17:00'), D(), D()] };
const nombreDia = d => DIAS[d % 7][0].toUpperCase() + DIAS[d % 7].slice(1);
function horario() {
  $('#completo').checked = m.completo; $('#parcial').checked = !m.completo; $('#cuantas').hidden = m.completo; $('#hcontrato').value = m.h;
  $('#partido').setAttribute('aria-pressed', m.partido); $('#dos').setAttribute('aria-pressed', m.dos); $('#dos').textContent = m.dos ? 'Quitar la segunda semana' : 'Añadir otra semana';
  const t = (d, k, v) => `<input type="time" id="${k}-${d}" data-d="${d}" data-k="${k}" value="${v}" aria-label="${nombreDia(d)}: ${{ de: 'entro', a: 'salgo', de2: 'vuelvo a entrar', a2: 'vuelvo a salir' }[k]}">`;
  $('#horario').innerHTML = m.dias.slice(0, m.dos ? 14 : 7).map((x, d) => `${m.dos && d % 7 === 0 ? `<h2>Semana ${d / 7 + 1}</h2>` : ''}<div class="fdia ${x.libre ? 'libre' : ''}"><b>${nombreDia(d)}</b>${t(d, 'de', x.de)}${t(d, 'a', x.a)}<label class="l"><input type="checkbox" id="libre-${d}" data-d="${d}" data-k="libre" ${x.libre ? 'checked' : ''} aria-label="${nombreDia(d)}: libro"><span>Libro</span></label>${m.partido ? `<b></b>${t(d, 'de2', x.de2)}${t(d, 'a2', x.a2)}` : ''}</div>`).join('');
  corrige();
}
function corrige() {
  guardar('cuadralo.turno', m); $('#ejemplo2').hidden = !m.ejemplo;
  const j = m.dias.slice(0, m.dos ? 14 : 7).flatMap((x, dia) => x.libre ? [] : [{ dia, ...medir(m.partido ? x : { de: x.de, a: x.a }) }]);
  const av = revisar(j, { contrato: m.completo ? 40 : m.h, periodo: m.dos ? 14 : 7 }), n = av.some(a => a.nivel === 'mal') ? 'mal' : av.some(a => a.nivel === 'ojo') ? 'ojo' : 'bien';
  corrige.dato = { av, n, texto: j.length ? { mal: 'No cumple la norma general', ojo: 'Depende de tu convenio', bien: 'Cumple la norma general' }[n] : 'Pon tus horas' };
  $('#veredicto').innerHTML = `<p class="mano sello ${n}2">${corrige.dato.texto}</p><ul class="correccion">${av.map(a => `<li class="${a.nivel}"><b>${esc(a.texto)}</b><small>${esc(a.ley)}</small></li>`).join('') || `<li class="bien"><small>${j.length ? 'Tienes las 12 horas entre turnos y el descanso semanal. Si algo te sigue sonando raro, mira tu convenio.' : 'No has puesto ningún día de trabajo.'}</small></li>`}</ul>`;
  const f = av.filter(a => a.nivel === 'mal' || (n === 'ojo' && a.nivel === 'ojo'));
  $('#carta').hidden = !f.length;
  $('#mensaje').textContent = `Hola. Te escribo por mi horario de esta semana, que creo que tiene ${f.length === 1 ? 'un fallo' : 'algún fallo'}:\n\n${f.map(a => '- ' + a.texto.replace(/^Tu /, 'Mi ').replace(/\btu contrato/g, 'mi contrato').replace(/^Haces/, 'Hago').replace(/ haces /g, ' hago ').replace('No tienes', 'No tengo').replace('libras', 'libro').replace('no te las', 'no me las')).join('\n')}\n\n¿Lo podemos ajustar? Si hay algo del convenio que se me escapa, dímelo. Gracias.`;
}
$('#horario').onchange = ev => { const i = ev.target, x = m.dias[+i.dataset.d]; m.ejemplo = false; if (i.dataset.k === 'libre') { x.libre = i.checked; i.closest('.fdia').classList.toggle('libre', x.libre); } else if (i.value) x[i.dataset.k] = i.value; else i.value = x[i.dataset.k]; corrige(); };
$('#completo').onchange = $('#parcial').onchange = () => { m.completo = $('#completo').checked; $('#cuantas').hidden = m.completo; corrige(); };
$('#hcontrato').onchange = ev => { ev.target.value = m.h = numero(ev.target.value, 1, 39.5, 20); corrige(); };
$('#partido').onclick = () => { m.partido = !m.partido; horario(); };
$('#dos').onclick = () => { m.dos = !m.dos; horario(); };
$('#igual').onclick = () => { m.dias.forEach((x, d) => { if (d && !x.libre) Object.assign(x, { ...m.dias[0], libre: false }); }); m.ejemplo = false; horario(); };
$('#copiar').onclick = async () => { try { await navigator.clipboard.writeText($('#mensaje').textContent); aviso('Mensaje copiado'); } catch { aviso('No me deja copiar: mantén pulsado el texto'); } };
$('#compartir').onclick = async () => {
  await letras(); const { av, n, texto } = corrige.dato, { l, x, txt } = papel(1080, 1350), c = { mal: '#cf1d2e', ojo: '#8a4b00', bien: '#12702f', dato: '#1d3fa6' };
  txt('¿Es legal mi turno?', 80, 170, '600 $px Rotulador', 84, '#1d3fa6', 920); x.save(); x.translate(80, 330); x.rotate(-.04); txt(texto, 0, 0, '600 $px Rotulador', 118, c[n], 920); x.restore();
  let y = 470;
  for (const a of av.slice(0, 4)) {
    x.font = '700 42px Onest'; const lin = ['']; for (const p of a.texto.split(' ')) { const s = lin.at(-1) ? `${lin.at(-1)} ${p}` : p; if (x.measureText(s).width < 900) lin[lin.length - 1] = s; else lin.push(p); }
    if (y + lin.length * 54 > 1190) break;
    for (const s of lin) { txt(s, 80, y, '700 $px Onest', 42, c[a.nivel]); y += 54; } y += 34;
  }
  txt('Comprueba el tuyo gratis:', 80, 1236, '500 $px Onest', 36, '#55607a'); txt(`${APP.web}/#mi-turno`, 80, 1288, '700 $px Onest', 42, '#131c33', 920);
  mostrarImagen(l, 'mi-turno.png', `${texto}. Comprueba tu turno: https://${APP.web}/#mi-turno`);
};

// ---- Pestañas ----
function pestana() {
  const t = location.hash === '#mi-turno'; $('#cuadrante').hidden = t; $('#mi-turno').hidden = !t;
  document.querySelectorAll('.tira a').forEach(a => a.toggleAttribute('aria-current', (a.hash === '#mi-turno') === t)); scrollTo(0, 0);
}
addEventListener('hashchange', pestana);
$('#precio').textContent = `Gratis hasta ${APP.gratis} personas, sin registrarte. Para equipos más grandes, y para encadenar semanas repartiendo fines de semana y cierres, cuesta ${APP.oferta.precio}. Comprobar tu turno es gratis siempre.`;
pestana(); formularios(); horario();
if (!Object.keys(e.filas).length && e.gente.length && e.turnos.length) e.filas = cuadrar(caso(), { vueltas: 60000 }).filas;
pintar();
