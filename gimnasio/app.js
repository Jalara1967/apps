'use strict';
const CLAVE = 'gimnasio', vista = $('#vista'), hoy = () => new Date().toLocaleDateString('sv'), minuto = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, iphone = /iP(hone|ad|od)/.test(navigator.userAgent);
let D = cargar(), actual = null, pon = null, recien = null, enNavegador = false, mesVisto = hoy().slice(0, 7), diaVisto = null;
let fin = 0, total = 0, crono = 0; // descanso: cuándo acaba y cuánto dura; crono: cuándo empezó a contar

// ---- Guardar ----
function cargar() {
  let crudo; try { crudo = localStorage.getItem(CLAVE); } catch { /* sin almacén */ }
  if (!crudo) return nuevo();
  const d = abrirCopia(crudo); if (d) return d;
  try { localStorage.setItem(CLAVE + '.apartado', crudo); } catch { /* sin sitio */ }
  setTimeout(() => aviso('No he podido leer tus datos y los he apartado. Recupera tu última copia en «Días».'), 300);
  return nuevo();
}
function salvar() {
  try { localStorage.setItem(CLAVE, hacerCopia(D)); if (instalada) navigator.storage?.persist?.(); } catch { setTimeout(aviso, 0, 'El móvil no me deja guardar. Haz una copia antes de cerrar.'); }
  pintar();
}
function deshacer(texto, volver) {
  $('#deshacer')?.remove();
  const a = Object.assign(document.createElement('div'), { id: 'deshacer' }); a.setAttribute('role', 'status');
  a.innerHTML = `${esc(texto)}<button>Deshacer</button>`; document.body.append(a); requestAnimationFrame(() => a.classList.add('ver'));
  const t = setTimeout(() => a.remove(), 6000); a.querySelector('button').onclick = () => { clearTimeout(t); a.remove(); volver(); salvar(); };
}

// ---- Piezas ----
const ej = id => ejercicio(D, id), mayus = t => t[0].toUpperCase() + t.slice(1), dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const cuando = f => { const n = dias(f, hoy()), d = new Date(f + 'T12:00'); return n === 0 ? 'hoy' : n === 1 ? 'ayer' : n < 7 ? `el ${d.toLocaleDateString('es-ES', { weekday: 'long' })}` : `el ${d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', ...(n > 300 && { year: 'numeric' }) })}`; };
const reloj = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const cuantas = n => `${n} ${n === 1 ? 'serie' : 'series'}`;
const una = (s, t) => t === 'corporal' && !s.kg ? `${s.n} reps` : escribe([s], t);
const UNIDAD = { peso: 'reps', corporal: 'reps', tiempo: 'segundos', minutos: 'minutos' };

// La barra cargada: cada disco es una serie. Alto = peso, ancho = repeticiones. En hueco, la última vez.
function barra(series, hueco, x, { alto = 128, tocar = false, entre = [] } = {}) {
  const W = 350, S = Math.max(series.length, hueco.length), junto = [...series, ...hueco, ...entre], maxN = Math.max(1, ...junto.map(s => s.n)), maxKg = Math.max(0, ...junto.map(s => s.kg)), cabe = W - 34;
  const an = s => s ? 13 + 47 * s.n / maxN : 0, al = s => (alto - 38) * (x.t === 'peso' ? .4 + .6 * (maxKg ? s.kg / maxKg : 1) : x.t === 'corporal' && maxKg ? .74 + .26 * s.kg / maxKg : .84);
  const huecos = Array.from({ length: S }, (_, i) => Math.max(an(series[i]), an(hueco[i])) + 8), k = Math.min(1, cabe / (huecos.reduce((a, b) => a + b, 0) || 1)), cy = 18 + (alto - 38) / 2;
  let px = 24, kgAntes = null, m = '';
  for (let i = 0; i < S; i++) {
    const w = huecos[i] * k, c = px + w / 2, s = series[i], h = hueco[i], v = s || h, rect = (q, extra) => `<rect x="${(c - an(q) * k / 2).toFixed(1)}" y="${(cy - al(q) / 2).toFixed(1)}" width="${(an(q) * k).toFixed(1)}" height="${al(q).toFixed(1)}" rx="5" ${extra}/>`;
    if (h) m += rect(h, 'fill="#1b1d1f" stroke="#8b9299" stroke-width="2" stroke-dasharray="5 4"');
    if (s) m += `<g class="${s.i === recien ? 'cae' : ''}">${rect(s, `fill="var(--c)" stroke="var(--o)" stroke-width="2.5"`)}</g>`;
    m += `<text x="${c.toFixed(1)}" y="${alto - 3}" text-anchor="middle" fill="${s ? '#fff' : '#a2a9af'}">${v.n}</text>`;
    if (x.t !== 'tiempo' && x.t !== 'minutos' && v.kg !== kgAntes && (v.kg || kgAntes) && (w > 33 || kgAntes === null)) m += `<text x="${c.toFixed(1)}" y="12" text-anchor="middle" fill="${s ? '#fff' : '#a2a9af'}">${num(v.kg)}</text>`;
    kgAntes = v.kg;
    if (s && tocar) m += `<rect x="${(px - 1).toFixed(1)}" y="0" width="${(w + 2).toFixed(1)}" height="${alto}" fill="transparent" role="button" tabindex="0" data-serie="${s.i}" aria-label="Cambiar la serie ${i + 1}: ${escribe([s], x.t)}" style="cursor:pointer"/>`;
    px += w;
  }
  return `<svg class="barra ${x.g}" viewBox="0 0 ${W} ${alto}" role="group" aria-label="${series.length ? cuantas(series.length) : 'Ninguna serie todavía'}"><rect x="0" y="${cy - 5}" width="${W}" height="10" rx="5" fill="var(--acero)"/><rect x="8" y="${cy - 17}" width="11" height="34" rx="3" fill="var(--acero)"/>${m}</svg>`;
}
const puntos = g => `<span class="puntos">${g.map(x => `<i class="${x}"></i>`).join('')}</span>`;
const sola = x => x.t === 'tiempo' || x.t === 'minutos';
const cifra = (x, p) => sola(x) ? `<span class="cifra sola">${num(p.n)}<small>${x.t === 'tiempo' ? 's' : 'min'}</small></span>`
  : x.t === 'corporal' && !p.kg ? `<span class="cifra sola">${num(p.n)}</span>` : `<span class="cifra ${num(p.kg).length > 4 ? 'larga' : ''}">${num(p.kg)}<small>kg</small></span><span class="cifra">× ${num(p.n)}</span>`;
function mando(x, p, dentro, clase = '') { // columnas de − y + alrededor de un disco
  const col = (k, t, v) => `<div class="columna"><button data-paso="${k}" data-v="1" aria-label="Más ${t}">+</button><button class="valor" data-teclea="${k}">${v}</button><button data-paso="${k}" data-v="-1" aria-label="Menos ${t}">−</button></div>`;
  const n = col('n', UNIDAD[x.t], x.t === 'tiempo' ? 'seg' : x.t === 'minutos' ? 'min' : 'reps');
  return `<div class="mando ${x.g} ${clase}">${sola(x) ? '<div></div>' : col('kg', 'peso', x.t === 'corporal' ? 'lastre' : 'peso')}${dentro}${n}</div>`;
}

// ---- Entrenar ----
const bienvenida = () => `<section style="margin-top:10px"><h1>Primero, ponla en tu pantalla de inicio</h1><ol class="pasos"><li>Toca Compartir, el cuadrado con la flecha. Si no lo ves, está en los tres puntos.</li><li>Elige «Añadir a pantalla de inicio» y toca «Añadir».</li><li>Ábrela desde el icono del disco azul.</li></ol><p>Hazlo antes de apuntar nada: Safari guarda sus datos aparte. Luego funciona sin internet.</p><button class="enlace" data-hacer="seguir">Seguir aquí de momento</button></section>`;

function entrenar() {
  if (iphone && !instalada && !enNavegador && !D.series.length) return bienvenida();
  const f = hoy(), lista = deHoy(D, f);
  if (!lista.includes(actual)) actual = lista.at(-1) || null;
  if (!actual) {
    const u = ultimosDias(D, f).slice(0, 5);
    return `<h1>¿Qué toca hoy?</h1><div class="zonas">${Object.entries(GRUPOS).map(([g, n]) => `<button class="disco ${g}" data-zona="${g}">${n}</button>`).join('')}</div>
      ${u.length ? `<section><h2>Repetir un día</h2>${u.map(q => { const l = [...new Set(dia(D, q).map(s => s.e))]; return `<button class="fila" data-repetir="${q}"><span><b>${mayus(cuando(q).replace(/^el /, ''))}</b><small>${esc(l.map(id => ej(id).n).join(', '))}</small></span>${puntos([...new Set(l.map(id => ej(id).g))])}</button>`; }).join('')}</section>` : ''}`;
  }
  const x = ej(actual), series = dia(D, f, actual), antes = anterior(D, actual, f), record = series.at(-1)?.i === recien && esRecord(D, series.at(-1));
  pon ||= toca(D, actual, f);
  const chips = lista.map(id => `<button class="${ej(id).g}" data-ir="${id}" aria-pressed="${id === actual}"><i></i>${esc(ej(id).n)}${dia(D, f, id).length ? ` ${dia(D, f, id).length}` : ''}</button>`).join('');
  return `<div class="arriba"><button class="otro" data-hacer="elegir" aria-label="Añadir otro ejercicio">+</button><div class="tira" role="group" aria-label="Ejercicios de hoy">${chips}</div></div>
    <div class="titulo"><h1>${esc(x.n)}</h1><button class="enlace" data-progreso="${actual}">Progreso</button></div>
    <p class="antes ${record ? 'record' : ''}" id="antes" role="status">${record ? `¡Récord! Nunca habías hecho ${una(series.at(-1), x.t)}.` : antes ? `${mayus(cuando(antes.f))} hiciste ${escribe(antes.series, x.t)}.` : series.length ? 'Primer día con este ejercicio.' : 'La primera vez: pon con qué empiezas y toca el disco al acabar cada serie.'}</p>
    ${barra(series, antes?.series || [], x, { tocar: true })}
    ${mando(x, pon, `<button class="disco" id="disco" data-hacer="hecha"><svg viewBox="0 0 100 100" aria-hidden="true"><circle id="anillo" cx="50" cy="50" r="48.4" fill="none" stroke="#fff" stroke-width="3" pathLength="100" stroke-dasharray="0 100" stroke-linecap="round"/></svg><span id="cifra">${cifra(x, pon)}</span><span class="que" id="que"></span></button>`)}
    <div class="descanso" id="descanso"></div>
    ${lista.length > 1 || series.length ? `<section><h2>Hoy llevas ${cuantas(dia(D, f).length)}</h2>${lista.map(id => { const s = dia(D, f, id); return `<button class="fila ${ej(id).g}" data-ir="${id}"><i></i><span><b>${esc(ej(id).n)}</b><small>${s.length ? escribe(s, ej(id).t) : 'Sin empezar'}</small></span></button>`; }).join('')}</section>` : ''}`;
}

function hecha() {
  const x = ej(actual), ahora = Date.now();
  sonido(0); despierta();
  if (x.t === 'tiempo' && !hecha.directo) {
    if (!crono) { crono = ahora + 3000; fin = 0; return latido(); }
    if (ahora < crono) { crono = 0; return latido(); } // se ha arrepentido antes de empezar
    pon.n = Math.max(1, Math.round((ahora - crono) / 1000)); crono = 0;
  }
  recien = apuntar(D, actual, pon.kg, pon.n, hoy(), minuto()).i; pon = null;
  if (x.t !== 'minutos') { total = D.descanso; fin = ahora + total * 1000; }
  salvar(); navigator.vibrate?.(30); latido();
}

// El reloj del disco: descanso o cronómetro. Se guía por la hora, así que sigue bien aunque cambies de app.
function latido() {
  const d = $('#disco'); if (!d) return;
  const a = $('#anillo'), q = $('#que'), z = $('#descanso'), x = ej(actual), ahora = Date.now(), quedan = Math.ceil((fin - ahora) / 1000), n = dia(D, hoy(), actual).length + 1;
  const pinta = (texto, pc, botones) => { if (q.textContent !== texto) q.textContent = texto; a.setAttribute('stroke-dasharray', `${Math.max(0, Math.min(100, pc)).toFixed(1)} 100`); a.style.opacity = pc > 0 ? 1 : 0; if (z.dataset.b !== botones) { z.dataset.b = botones; z.innerHTML = { d: '<button data-hacer="menos">−15 s</button><button data-hacer="mas">+15 s</button><button data-hacer="saltar">Saltar</button>', c: '<button data-hacer="cancelar">Cancelar</button>', t: `<button data-hacer="directo">Apuntar ${pon?.n ?? ''} s sin reloj</button>`, '': '' }[botones[0] || '']; } };
  if (crono) {
    const s = (ahora - crono) / 1000, meta = pon?.n || 30;
    if (s < 0) { $('#cifra').innerHTML = `<span class="cifra sola">${Math.ceil(-s)}</span>`; pinta('Colócate', 0, 'c'); }
    else { $('#cifra').innerHTML = `<span class="cifra sola">${reloj(s)}</span>`; pinta('Toca al acabar', 100 * s / meta, 'c'); if (s >= meta && !latido.meta) { latido.meta = true; sonido(2); } if (s < meta) latido.meta = false; }
  } else if (quedan > 0) { pinta(`Descansa ${reloj(quedan)}`, 100 * (fin - ahora) / (total * 1000), 'd'); }
  else {
    if (fin) { fin = 0; if (quedan > -4) { sonido(3); navigator.vibrate?.([200, 100, 200]); d.classList.add('ya'); setTimeout(() => d.classList.remove('ya'), 1100); } }
    pinta(x.t === 'tiempo' ? 'Empezar' : x.t === 'minutos' ? 'Apuntar' : `Serie ${n} hecha`, 0, x.t === 'tiempo' ? `t${pon?.n}` : '');
  }
  d.setAttribute('aria-label', x.t === 'tiempo' ? (crono ? 'Parar y apuntar' : 'Empezar a contar') : `Apuntar serie ${n}: ${pon ? escribe([pon], x.t) : ''}`);
  clearTimeout(latido.t); if (crono || fin) latido.t = setTimeout(latido, 200);
}
let audio = null;
function sonido(n) { // con 0 solo prepara el altavoz: el iPhone exige que sea al tocar
  try { audio ||= new (self.AudioContext || self.webkitAudioContext)(); audio.resume?.(); for (let i = 0; i < n; i++) { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .28; o.frequency.value = i === n - 1 ? 1180 : 880; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.5, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .22); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .24); } } catch { /* sin sonido */ }
}
let pantalla = null;
async function despierta() { try { if (!pantalla || pantalla.released) pantalla = await navigator.wakeLock?.request('screen'); } catch { /* el móvil no deja */ } }

// ---- Días ----
function verDias() {
  const c = calendario(D, mesVisto), [a, m] = mesVisto.split('-').map(Number), nombre = mayus(new Date(a, m - 1, 15).toLocaleDateString('es-ES', { month: 'long', ...(a !== new Date().getFullYear() && { year: 'numeric' }) })), con = c.filter(x => x?.g.length).length;
  if (!diaVisto) diaVisto = [...c].reverse().find(x => x?.g.length)?.f || null;
  const l = diaVisto ? [...new Set(dia(D, diaVisto).map(s => s.e))] : [], u = usados(D);
  return `<div class="mes"><button data-mes="-1" aria-label="Mes anterior">‹</button><h1>${nombre}</h1><button data-mes="1" aria-label="Mes siguiente" ${mesVisto >= hoy().slice(0, 7) ? 'disabled' : ''}>›</button></div>
    <div class="calendario">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(x => `<span>${x}</span>`).join('')}${c.map(x => x ? `<button data-dia="${x.f}" ${x.g.length ? '' : 'disabled'} aria-pressed="${x.f === diaVisto}" aria-label="${x.d}${x.g.length ? `: ${x.g.map(g => GRUPOS[g]).join(', ')}` : ''}">${x.d}${x.g.length ? puntos(x.g) : ''}</button>` : '<span></span>').join('')}</div>
    <p style="margin-top:12px">${con ? `Has entrenado ${con} ${con === 1 ? 'día' : 'días'} este mes.`.replace('este mes', mesVisto === hoy().slice(0, 7) ? 'este mes' : `en ${nombre.toLowerCase()}`) : 'Ningún día apuntado este mes.'}</p>
    ${l.length ? `<section><h2>${mayus(cuando(diaVisto).replace(/^el /, ''))}, ${cuantas(dia(D, diaVisto).length)}</h2>${l.map(id => `<button class="fila ${ej(id).g}" data-progreso="${id}"><i></i><span><b>${esc(ej(id).n)}</b><small>${escribe(dia(D, diaVisto, id), ej(id).t)}</small></span></button>`).join('')}${diaVisto < hoy() ? `<br><button class="boton claro" data-repetir="${diaVisto}">Repetir este día hoy</button>` : ''}</section>` : ''}
    ${u.length ? `<section><h2>Tus ejercicios</h2>${u.map(id => { const x = ej(id), b = mejores(D, id); return `<button class="fila ${x.g}" data-progreso="${id}"><i></i><span><b>${esc(x.n)}</b><small>Lo mejor: ${una(x.t === 'peso' || (x.t === 'corporal' && b.kg.kg) ? b.kg : b.n, x.t)}</small></span></button>`; }).join('')}</section>` : ''}
    <section><h2>Ajustes</h2><fieldset class="opciones cuatro"><legend class="nota">Descanso entre series</legend>${[60, 90, 120, 180].map(s => `<label><input type="radio" name="descanso" value="${s}" ${D.descanso === s ? 'checked' : ''}><span>${reloj(s)}</span></label>`).join('')}</fieldset>
      <button class="enlace" data-hacer="copiar">Guardar una copia</button><br><button class="enlace" data-hacer="recuperar">Recuperar una copia</button>
      <p class="nota">Todo se queda en este móvil. ${D.copia ? `Última copia: ${cuando(D.copia)}.` : 'Guarda una copia de vez en cuando, por si lo pierdes o lo cambias.'}</p></section>`;
}

function pintar() {
  const s = location.hash === '#dias' ? 'dias' : 'entrenar';
  vista.innerHTML = s === 'dias' ? verDias() : entrenar();
  for (const a of document.querySelectorAll('#secciones a')) a.toggleAttribute('aria-current', a.hash === '#' + s);
  const e = $('.tira [aria-pressed=true]'); if (e) e.parentElement.scrollLeft = e.offsetLeft - e.parentElement.offsetLeft - 40;
  latido();
}

// ---- Hojas ----
function hojaElegir(zona) {
  const v = ventana(`<h2>${zona ? GRUPOS[zona] : '¿Qué vas a hacer?'}</h2><input type="search" placeholder="Buscar o escribir uno nuevo" aria-label="Buscar ejercicio" autocomplete="off" autocapitalize="sentences" enterkeyhint="done"><div id="lista"></div>`), i = v.querySelector('input');
  const fila = x => { const s = sesiones(D, x.id)[0]; return `<button class="fila ${x.g}" data-elige="${esc(x.id)}"><i></i><span><b>${esc(x.n)}</b>${s ? `<small>${mayus(cuando(s.f))}: ${escribe(s.series, x.t)}</small>` : ''}</span></button>`; };
  const pinta = () => {
    const q = i.value.trim(), l = buscar(D, q).filter(x => q || !zona || x.g === zona), u = usados(D).map(ej).filter(x => !zona || x.g === zona).slice(0, 6), igualito = l.some(x => slug(x.n) === slug(q));
    v.querySelector('#lista').innerHTML = q ? `${l.map(fila).join('')}${igualito ? '' : `<button class="boton claro" data-crea>Crear «${esc(q)}»</button>`}`
      : `${u.length ? `<h3>Los que haces</h3>${u.map(fila).join('')}` : ''}${Object.entries(GRUPOS).filter(([g]) => !zona || g === zona).map(([g, n]) => `<h3>${zona ? (u.length ? 'Todos' : '') : n}</h3>${todos(D).filter(x => x.g === g && !(zona && u.includes(x))).map(fila).join('')}`).join('')}<p class="nota" style="margin-top:14px">Si no está, escribe su nombre arriba y créalo.</p>`;
  };
  i.oninput = pinta; pinta();
  v.addEventListener('click', e => {
    const b = e.target.closest('[data-elige],[data-crea]'); if (!b) return;
    v.close(); if (b.dataset.elige) empezar(b.dataset.elige); else hojaEjercicio(null, i.value.trim(), zona);
  });
}
function empezar(id) { actual = id; pon = null; recien = null; crono = 0; poner(D, id, hoy()); salvar(); scrollTo(0, 0); }

function hojaEjercicio(id, nombre = '', zona = 'torso') {
  const x = id ? ej(id) : { n: nombre, g: zona || 'torso', t: 'peso', p: 2.5 }, usa = id && sesiones(D, id).length;
  const v = ventana(`<h2>${id ? 'Cambiar ejercicio' : 'Ejercicio nuevo'}</h2><form><label>Nombre<input name="n" value="${esc(x.n)}" maxlength="40" autocomplete="off"></label>
    <h3>Zona</h3><fieldset class="opciones"><legend class="oculto">Zona</legend>${Object.entries(GRUPOS).map(([g, n]) => `<label class="${g}"><input type="radio" name="g" value="${g}" ${x.g === g ? 'checked' : ''}><span>${n}</span></label>`).join('')}</fieldset>
    ${usa ? '' : `<h3>Cómo se mide</h3><fieldset class="opciones"><legend class="oculto">Cómo se mide</legend>${Object.entries(MEDIDAS).map(([t, n]) => `<label><input type="radio" name="t" value="${t}" ${x.t === t ? 'checked' : ''}><span>${n}</span></label>`).join('')}</fieldset>`}
    <div id="saltos"><h3>El peso sube de</h3><fieldset class="opciones cuatro"><legend class="oculto">El peso sube de</legend>${[1, 1.25, 2.5, 5].map(p => `<label><input type="radio" name="p" value="${p}" ${(x.p || 2.5) === p ? 'checked' : ''}><span>${num(p)} kg</span></label>`).join('')}</fieldset></div>
    <p class="error" role="alert"></p><button class="boton">${id ? 'Guardar' : 'Crear y empezar'}</button></form>`), f = v.querySelector('form');
  const ve = () => v.querySelector('#saltos').hidden = !['peso', 'corporal'].includes(f.t?.value || x.t); f.onchange = ve; ve();
  f.onsubmit = e => {
    e.preventDefault(); const n = f.n.value.trim(); if (!n) return void (v.querySelector('.error').textContent = 'Ponle un nombre.');
    v.close();
    if (id) { D.ej[id] = { id, n: n.slice(0, 40), g: f.g.value, t: f.t?.value || x.t, p: +f.p.value }; pon = null; salvar(); } else { const nuevoId = crear(D, n, f.g.value, f.t.value); D.ej[nuevoId].p = +f.p.value; empezar(nuevoId); }
  };
}

function hojaProgreso(id) {
  const x = ej(id), s = sesiones(D, id), b = mejores(D, id), dos = b && (x.t === 'peso' || x.t === 'corporal') && b.kg.kg && b.kg !== b.n;
  const v = ventana(`<h2>${esc(x.n)}</h2>${b ? `<p>${dos ? `Con más peso: <b>${una(b.kg, x.t)}</b>, ${cuando(b.kg.f)}.<br>Con más repeticiones: <b>${una(b.n, x.t)}</b>, ${cuando(b.n.f)}.` : `Lo mejor: <b>${una(b.n, x.t)}</b>, ${cuando(b.n.f)}.`}</p>` : '<p>Todavía no has apuntado ninguna serie.</p>'}
    ${s.slice(0, 12).map(q => `<div class="sesion"><b>${mayus(cuando(q.f).replace(/^el /, ''))}</b> <span class="nota">${escribe(q.series, x.t)}</span>${barra(q.series, [], x, { alto: 92, entre: s.slice(0, 12).flatMap(o => o.series) })}</div>`).join('')}${s.length > 12 ? `<p class="nota" style="margin-top:12px">Y ${s.length - 12} días más.</p>` : ''}
    <button class="enlace" data-edita>Cambiar nombre, zona o saltos de peso</button>${deHoy(D, hoy()).includes(id) && !dia(D, hoy(), id).length ? '<button class="enlace" data-saca>Quitarlo de hoy</button>' : ''}`);
  v.addEventListener('click', e => { if (e.target.closest('[data-edita]')) { v.close(); hojaEjercicio(id); } if (e.target.closest('[data-saca]')) { v.close(); sacar(D, id, hoy()); actual = null; pon = null; salvar(); } });
}

function hojaSerie(i) {
  const s = D.series.find(x => x.i === i); if (!s) return; const x = ej(s.e), p = { kg: s.kg, n: s.n };
  const v = ventana(`<h2>Cambiar serie</h2>${mando(x, p, `<div class="disco"><span id="cifraSerie">${cifra(x, p)}</span></div>`)}<button class="boton" data-ok>Guardar</button><button class="enlace" data-borra>Borrar esta serie</button>`);
  v.pon = p; v.pinta = () => v.querySelector('#cifraSerie').innerHTML = cifra(x, p); v.x = x;
  v.addEventListener('click', e => {
    if (e.target.closest('[data-ok]')) { v.close(); cambiar(D, i, p.kg, p.n); pon = null; salvar(); }
    if (e.target.closest('[data-borra]')) { v.close(); const antes = [...D.series]; quitar(D, i); pon = null; salvar(); deshacer('Serie borrada', () => { D.series = antes; pon = null; }); }
  });
}
function hojaTeclea(k, p, x, luego) {
  const v = ventana(`<h2>${k === 'kg' ? (x.t === 'corporal' ? 'Lastre' : 'Peso') : mayus({ peso: 'repeticiones', corporal: 'repeticiones' }[x.t] || UNIDAD[x.t])}</h2><form><input name="v" inputmode="${k === 'kg' ? 'decimal' : 'numeric'}" value="${num(p[k])}" autocomplete="off" aria-label="Cantidad"><button class="boton">Listo</button></form>`), f = v.querySelector('form');
  f.v.focus(); f.v.select();
  f.onsubmit = e => { e.preventDefault(); const n = parseFloat(f.v.value.replace(',', '.')); if (n >= 0 && n < 2000) p[k] = k === 'kg' ? Math.round(n * 100) / 100 : Math.max(1, Math.round(n)); v.close(); luego(); };
}

async function guardarCopia() {
  const a = new File([hacerCopia(D)], `gimnasio-${hoy()}.txt`, { type: 'text/plain' });
  if (await compartir(a, '')) { D.copia = hoy(); salvar(); }
}
$('#copia').onchange = async e => {
  const [a] = e.target.files; e.target.value = ''; if (!a) return;
  const o = abrirCopia(await a.text().catch(() => '')); if (!o) return void ventana('<h2>Eso no es una copia de Gimnasio</h2><p>Busca un archivo que se llame gimnasio y la fecha.</p>');
  const antes = D, v = D.series.length ? ventana(`<h2>¿Cambiar lo que hay por la copia?</h2><p>Aquí tienes ${cuantas(D.series.length)} y en la copia hay ${cuantas(o.series.length)}.</p><button class="boton">Usar la copia</button>`) : null;
  const usar = () => { v?.close(); D = o; actual = pon = diaVisto = null; salvar(); deshacer('Copia recuperada', () => { D = antes; actual = pon = diaVisto = null; }); };
  if (v) v.querySelector('.boton').onclick = usar; else usar();
};

// ---- Toques ----
const HACER = {
  hecha, elegir: () => hojaElegir(), seguir: () => { enNavegador = true; pintar(); }, copiar: guardarCopia, recuperar: () => $('#copia').click(),
  mas: () => { fin += 15000; total += 15; latido(); }, menos: () => { fin = Math.max(Date.now() + 200, fin - 15000); latido(); }, saltar: () => { fin = 0; latido(); },
  cancelar: () => { crono = 0; pintar(); }, directo: () => { hecha.directo = true; hecha(); hecha.directo = false; },
};
document.addEventListener('click', e => {
  const b = e.target.closest('button,[data-serie]'); if (!b || b.dataset.paso) return;
  const x = b.dataset, hojaAbierta = b.closest('dialog');
  if (x.hacer) HACER[x.hacer]();
  else if (x.zona) hojaElegir(x.zona);
  else if (x.repetir) { repetir(D, x.repetir, hoy()); actual = deHoy(D, hoy()).find(id => !dia(D, hoy(), id).length) || null; pon = null; salvar(); if (location.hash === '#dias') location.hash = '#entrenar'; scrollTo(0, 0); }
  else if (x.ir) { if (x.ir !== actual) { actual = x.ir; pon = recien = null; crono = 0; pintar(); } scrollTo(0, 0); }
  else if (x.progreso) hojaProgreso(x.progreso);
  else if (x.serie) hojaSerie(x.serie);
  else if (x.mes) { const [a, m] = mesVisto.split('-').map(Number); mesVisto = new Date(Date.UTC(a, m - 1 + +x.mes, 1)).toISOString().slice(0, 7); diaVisto = null; pintar(); }
  else if (x.dia) { diaVisto = x.dia; pintar(); }
  else if (x.teclea) hojaAbierta?.pon ? hojaTeclea(x.teclea, hojaAbierta.pon, hojaAbierta.x, hojaAbierta.pinta) : crono || hojaTeclea(x.teclea, pon, ej(actual), pintar);
});
document.addEventListener('keydown', e => { if (e.target.dataset?.serie && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); hojaSerie(e.target.dataset.serie); } });
document.addEventListener('change', e => { if (e.target.name === 'descanso') { D.descanso = +e.target.value; salvar(); } });
// − y +: un toque suma un paso; si lo mantienes, sigue solo.
let repite = 0;
const para = () => { clearTimeout(repite); repite = 0; };
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('[data-paso]'); if (!b || e.button) return;
  const h = b.closest('dialog'), p = h?.pon || pon, x = h?.x || ej(actual), k = b.dataset.paso, paso = k === 'kg' ? x.p || 2.5 : sola(x) ? 5 : 1;
  if (!p || (!h && crono)) return;
  const uno = () => { p[k] = Math.max(k === 'kg' ? 0 : k === 'n' && sola(x) ? 5 : 1, Math.round((p[k] + b.dataset.v * paso) * 100) / 100); if (h) h.pinta(); else { $('#cifra').innerHTML = cifra(x, p); latido(); } };
  para(); uno(); const sigue = () => { uno(); repite = setTimeout(sigue, 90); }; repite = setTimeout(sigue, 420);
});
for (const t of ['pointerup', 'pointercancel', 'pointerleave', 'blur', 'scroll']) addEventListener(t, para, true);
document.addEventListener('keydown', e => { const b = e.target.closest?.('[data-paso]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); para(); } });
addEventListener('hashchange', () => { pintar(); scrollTo(0, 0); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (pantalla) despierta(); if (!document.querySelector('dialog[open]') && !crono) pintar(); else latido(); } });
addEventListener('storage', e => { if (e.key === CLAVE && e.newValue) { D = abrirCopia(e.newValue) || D; pintar(); } });
pintar();
