'use strict';
// El trofeo: un bocadillo que también es un bocadillo de cómic, con los tres puntos de «escribiendo…».
const ESTATUA = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 384" role="img" aria-label="Bocadillo de Oro">
<defs><linearGradient id="oro" x1="0" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="#ffe9a3"/><stop offset=".45" stop-color="#f9c22e"/><stop offset="1" stop-color="#cf860c"/></linearGradient></defs>
<path d="M92 338H232L250 380H74Z" fill="#6b2f63"/><path d="M92 338H232L236 348H88Z" fill="#93477f"/><rect x="118" y="354" width="88" height="15" rx="3" fill="url(#oro)"/>
<path d="M34 200H286C292 236 268 258 236 258H164C160 292 146 318 128 342C126 310 118 282 106 258H84C52 258 28 236 34 200Z" fill="url(#oro)"/><path d="M36 226C44 246 62 258 84 258H106C118 282 126 310 128 342C134 334 140 325 145 316C142 288 134 262 122 240H76C58 240 44 236 36 226Z" fill="#b87207" opacity=".55"/>
<path d="M26 182H294V198H214L186 224L158 198H26Z" fill="#ffdf73"/>
<path d="M22 172C42 158 60 184 82 172S122 160 142 172 182 184 202 172 242 160 262 172 288 178 298 170V188C286 198 268 182 248 190S208 200 186 190 146 180 124 190 84 200 62 190 34 186 22 190Z" fill="#ef7a63"/>
<path d="M14 156C30 172 46 146 66 160S102 174 122 158 158 146 178 160 214 174 236 158 272 146 306 158C302 178 286 180 270 172S232 186 212 176 172 170 152 180 112 184 94 174 54 184 38 176 18 172 14 156Z" fill="#a7c43c"/>
<path d="M30 160C22 88 78 32 160 32S298 88 290 160C289 167 284 169 278 169H42C36 169 31 167 30 160Z" fill="url(#oro)"/><path d="M30 160C29 148 30 137 32 127C60 146 108 154 160 154S260 146 288 127C290 137 291 148 290 160C289 167 284 169 278 169H42C36 169 31 167 30 160Z" fill="#b87207" opacity=".4"/>
<path d="M52 118C62 84 92 60 128 52" fill="none" stroke="#fff8dc" stroke-width="11" stroke-linecap="round" opacity=".9"/>
<g fill="#8f5304"><circle cx="112" cy="106" r="15"/><circle cx="160" cy="106" r="15"/><circle cx="208" cy="106" r="15"/></g></svg>`;
const SOBRE = `<svg viewBox="0 0 220 150" aria-hidden="true"><path d="M6 10H214V144H6Z" fill="#fff4e0"/><path d="M6 144L92 72H128L214 144Z" fill="#f3dcb4"/><path d="M6 10H214L110 96Z" fill="#fffaf0"/><path d="M6 10L110 96L214 10" fill="none" stroke="#e2c48f" stroke-width="3"/><path d="M84 62H136A8 8 0 0 1 144 70V92A8 8 0 0 1 136 100H112L100 114V100H84A8 8 0 0 1 76 92V70A8 8 0 0 1 84 62Z" fill="#c9321c"/><g fill="#fff4e0"><circle cx="96" cy="81" r="4"/><circle cx="110" cy="81" r="4"/><circle cx="124" cy="81" r="4"/></g></svg>`;
let copias = 0;
const estatua = () => ESTATUA.replaceAll('oro', 'oro' + ++copias);   // cada copia con su degradado: si la primera está oculta, las demás se quedarían sin color
document.querySelectorAll('.estatua').forEach(e => e.innerHTML = estatua());
$('#muestra').innerHTML = ['quedamos', 'matachats', 'saliendo', 'metralleta', 'cobrador', 'fantasma', 'podcast', 'testamento', 'arrepentido'].map(id => PREMIOS.find(p => p.id === id)).map(p => `<li><b>${p.nombre}</b>${p.guion}</li>`).join('');
$('#precio').textContent = `Los primeros ${APP.gratis} premios son gratis. La gala entera, con el Bocadillo de Oro y todos los diplomas, cuesta ${APP.oferta.precio} una sola vez.`;

// ---- Pantallas ----
let mensajes = [], escenas = [], paso = 0, gala = null;
const pantalla = id => { for (const p of ['inicio', 'casting', 'gala']) $('#' + p).hidden = p !== id; document.body.style.overflow = id === 'gala' ? 'hidden' : ''; if (id !== 'gala') scrollTo(0, 0); };

// ---- Subir el chat ----
$('#archivo').onchange = async ev => {
  const f = ev.target.files[0]; if (!f) return;
  $('#fallo').textContent = '';
  try { abrirChat(await textoDe(f), (/(?:Chat de WhatsApp con|WhatsApp Chat(?: with| -)?|Chat de WhatsApp -)\s+(.+?)(?:\s*\(\d+\))?\.(?:zip|txt)$/i.exec(f.name) || [])[1]); }
  catch { $('#fallo').textContent = 'No puedo leer ese archivo. Tiene que ser el .zip o el .txt que saca WhatsApp con «Exportar chat».'; }
  ev.target.value = '';
};
$('#demo').onclick = () => { abrirChat(chatDeEjemplo(), 'Los del Domingo (ejemplo)'); arrancar(); };

function abrirChat(texto, grupo) {
  mensajes = leerChat(texto);
  if (mensajes.length < 20) { $('#fallo').textContent = 'En ese archivo no veo mensajes suficientes. Comprueba que has exportado el grupo correcto.'; return; }
  const anios = {}; for (const m of mensajes) anios[m.f.getFullYear()] = (anios[m.f.getFullYear()] || 0) + 1;
  const l = Object.keys(anios).sort().reverse(), bueno = l.find(a => anios[a] >= 50);
  $('#periodo').innerHTML = l.map(a => `<option value="${a}">${a}</option>`).join('') + '<option value="">Todos los años</option>';
  $('#periodo').value = bueno || '';
  $('#grupo').value = grupo || 'Nuestro grupo';
  $('#pocos').textContent = '';
  listaGente(); pantalla('casting');
}
const rango = () => { const a = +$('#periodo').value; return a ? { desde: new Date(a, 0, 1), hasta: new Date(a + 1, 0, 1) } : {}; };
function listaGente() {
  const antes = new Map([...document.querySelectorAll('#gente li')].map(li => [li.dataset.de, [li.querySelector('[type=checkbox]').checked, li.querySelector('.n').value]]));
  const a = analizar(mensajes, rango());
  $('#recuento').textContent = `${num(a.total)} mensajes de ${a.gente.length} personas. Quita a quien no quieras y cambia los nombres que haga falta.`;
  $('#gente').innerHTML = a.gente.map((s, i) => { const [va, n] = antes.get(s.nombre) || [true, s.nombre];
    return `<li data-de="${esc(s.nombre)}"><input type="checkbox" id="va-${i}" ${va ? 'checked' : ''} aria-label="Va a la gala: ${esc(s.nombre)}"><input class="n" id="nombre-${i}" value="${esc(n)}" maxlength="30" aria-label="Nombre de ${esc(s.nombre)}"><span>${num(s.mensajes)}</span></li>`; }).join('');
}
$('#periodo').onchange = listaGente;
$('#volver').onclick = () => { mensajes = []; $('#gente').innerHTML = ''; pantalla('inicio'); };
$('#empezar').onclick = arrancar;

// ---- La gala ----
function arrancar() {
  const nombres = new Map([...document.querySelectorAll('#gente li')].map(li => [li.dataset.de, li.querySelector('[type=checkbox]').checked && li.querySelector('.n').value.trim()]));
  const a = analizar(mensajes, { ...rango(), nombres }), g = programa(a);
  if (a.gente.length < 2 || g.pases.length < 2) { $('#pocos').textContent = 'Hacen falta al menos dos personas y unos cuantos mensajes. Prueba con todos los años.'; pantalla('casting'); return; }
  gala = { ...g, ...a, grupo: $('#grupo').value.trim() || 'Nuestro grupo', anio: $('#periodo').value || a.hasta.getFullYear() };
  montar(); paso = 0; pantalla('gala'); navigator.wakeLock?.request('screen').catch(() => {}); ver();
}
function montar() {
  const todo = Pro.activo(), l = [{ t: 'apertura' }];
  gala.pases.slice(0, todo ? undefined : APP.gratis).forEach(p => {
    if (p.id === 'oro' && gala.chopped.length) l.push({ t: 'chopped' });
    l.push({ t: 'nominados', p }, { t: 'ganador', p });
  });
  l.push({ t: todo ? 'fin' : 'caja' });
  escenas = l;
}
const botonIr = t => `<button class="boton" data-ir>${t}</button>`;
const ESCENAS = {
  apertura: () => { const dias = Math.max(1, Math.round((gala.hasta - gala.desde) / 864e5));
    return `<div class="estatua">${estatua()}</div><p>${esc(gala.grupo)}</p><h2>Gala ${gala.anio}</h2><p>${num(gala.total)} mensajes en ${num(dias)} días. ${gala.gente.length} personas. Y nadie se ha salido del grupo, que ya es noticia.</p>${botonIr('Primer premio')}`; },
  nominados: ({ p }) => `<p>${esc(p.guion)}</p><h2>${esc(p.nombre)}</h2><ul class="nominados" aria-label="Nominados">${p.nominados.map((n, i) => `<li style="--i:${i}">${esc(n)}</li>`).join('')}</ul><button class="sobre" data-sobre>${SOBRE}<span>Abrir el sobre</span></button>`,
  ganador: ({ p }) => `<div class="estatua">${estatua()}</div><p>${esc(p.nombre)} es para</p><h2 class="nombre">${esc(p.gana)}</h2><p>${esc(p.cifra)}</p><div class="acciones">${botonIr(p.id === 'oro' ? 'Cerrar la gala' : 'Siguiente premio')}<button class="boton hueco" data-diploma="${p.id}">Diploma para compartir</button></div>`,
  chopped: () => `<p>Para quien no ha ganado nada, pero ahí está.</p><h2>El Bocadillo de Chopped</h2><p><b>${gala.chopped.map(esc).join(', ')}</b></p><p>Un aplauso, que cuesta poco.</p>${botonIr('Y ahora, el gran premio')}`,
  caja: () => { const faltan = gala.pases.slice(APP.gratis);
    return `<h2>Quedan ${faltan.length} sobres</h2><p>Y uno es el Bocadillo de Oro.</p><ul class="lista">${faltan.slice(0, 8).map(p => `<li>${esc(p.nombre)}</li>`).join('')}</ul><button class="boton" data-comprar>Seguir la gala por ${esc(APP.oferta.precio)}</button><button class="boton hueco" data-palmares>Compartir lo que llevamos</button>`; },
  fin: () => `<h2>Buenas noches</h2><p>Los premios se pueden recoger en la barra. Toca uno para sacar su diploma.</p><ul class="lista dip">${gala.pases.map(p => `<li><button data-diploma="${p.id}"><span>${esc(p.nombre)}</span><b>${esc(p.gana)}</b></button></li>`).join('')}</ul><button class="boton" data-palmares>Compartir todos los ganadores</button>`,
};
function ver() {
  const s = escenas[paso], c = $('#escena');
  document.querySelectorAll('.confeti').forEach(e => e.remove());
  c.className = 'arco ' + s.t; c.innerHTML = ESCENAS[s.t](s); $('#gala').scrollTop = 0;
  if (s.t === 'ganador') { ajustar(c.querySelector('.nombre')); confeti(); fanfarria(); }
  if (s.t === 'apertura' || s.t === 'fin') aplauso();
  c.querySelector('.boton,.sobre')?.focus({ preventScroll: true });
}
function ajustar(e) { let t = parseFloat(getComputedStyle(e).fontSize); while (t > 30 && (e.scrollWidth > e.clientWidth || e.offsetHeight > t * 2.2)) e.style.fontSize = `${t *= .93}px`; }
const ir = n => { paso = Math.max(0, Math.min(escenas.length - 1, paso + n)); ver(); };
async function abrirSobre() {
  const c = $('#escena'); if (c.classList.contains('suspense')) return;
  c.classList.add('suspense'); redoble(1.9); await new Promise(r => setTimeout(r, 1900));
  if (c.classList.contains('suspense')) ir(1);
}
$('#gala').onclick = ev => {
  const b = ev.target.closest('button'); if (!b) return;
  if ('ir' in b.dataset) ir(1);
  else if ('sobre' in b.dataset) abrirSobre();
  else if ('comprar' in b.dataset) pedirCodigo(() => { montar(); ver(); });
  else if ('palmares' in b.dataset) palmares();
  else if (b.dataset.diploma) diploma(gala.pases.find(p => p.id === b.dataset.diploma));
};
$('#salir').onclick = () => { pantalla('casting'); $('#escena').className = 'arco'; };
addEventListener('keydown', e => {
  if ($('#gala').hidden || $('dialog')) return;
  if (e.key === 'ArrowLeft') ir(-1);
  if (e.key === 'ArrowRight') $('#escena').querySelector('[data-ir],[data-sobre]')?.click();
});
function confeti() {
  const c = document.createElement('div'); c.className = 'confeti'; c.setAttribute('aria-hidden', 'true');
  c.innerHTML = Array.from({ length: 70 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${['#f9c22e', '#f58220', '#f59ab8', '#fff4e0', '#a7c43c'][i % 5]};--dx:${Math.random() * 160 - 80}px;--g:${Math.random() * 1400 - 700}deg;animation-duration:${2 + Math.random() * 1.8}s;animation-delay:${Math.random() * .5}s;border-radius:${i % 3 ? 2 : 50}%"></i>`).join('');
  $('#gala').append(c); setTimeout(() => c.remove(), 4500);
}

// ---- Sonido hecho en el momento, sin archivos ----
let audio = null, mudo = leer('bocadillos.mudo', false);
const boton = $('#sonido'); boton.setAttribute('aria-pressed', !mudo);
boton.onclick = () => { mudo = !mudo; guardar('bocadillos.mudo', mudo); boton.setAttribute('aria-pressed', !mudo); if (mudo) audio?.suspend(); else audio?.resume(); };
function suena(hacer) {
  if (mudo) return;
  try { audio ||= new (self.AudioContext || self.webkitAudioContext)(); audio.resume(); hacer(audio, audio.currentTime + .03); } catch { /* sin sonido también vale */ }
}
let ruidoBase;
function golpe(a, t, vol, tono, dura) {
  ruidoBase ||= (() => { const b = a.createBuffer(1, a.sampleRate, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  s.buffer = ruidoBase; f.type = 'bandpass'; f.frequency.value = tono; f.Q.value = .8;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dura);
  s.connect(f).connect(g).connect(a.destination); s.start(t, Math.random() * .8, dura + .02);
}
const redoble = seg => suena((a, t) => { for (let x = 0; x < seg; x += .042) golpe(a, t + x, .12 + .5 * (x / seg) ** 2, 260 + Math.random() * 60, .07); golpe(a, t + seg, .9, 5200, .9); });
const aplauso = () => suena((a, t) => { for (let i = 0; i < 260; i++) { const x = Math.random() ** .8 * 2.6; golpe(a, t + x, .16 * (1 - x / 2.9), 900 + Math.random() * 1700, .03); } });
const fanfarria = () => { suena((a, t) => [[523, 0, .16], [523, .17, .1], [659, .28, .16], [784, .45, .7], [1047, .45, .9], [659, .45, .9]].forEach(([n, x, d]) => {
  const o = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = n; f.type = 'lowpass'; f.frequency.value = 2600;
  g.gain.setValueAtTime(.0001, t + x); g.gain.exponentialRampToValueAtTime(.13, t + x + .02); g.gain.exponentialRampToValueAtTime(.0005, t + x + d);
  o.connect(f).connect(g).connect(a.destination); o.start(t + x); o.stop(t + x + d + .05); })); aplauso(); };

// ---- Imágenes para compartir ----
let trofeo;
async function lienzo(alto) {
  trofeo ||= (async () => { const i = new Image(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ESTATUA.replace('<svg ', '<svg width="640" height="768" ')); await i.decode().catch(() => i.complete || new Promise(r => { i.onload = r; })); return i; })();
  const [img] = await Promise.all([trofeo, document.fonts.load('80px Shrikhand'), document.fonts.load('600 40px Outfit'), document.fonts.load('400 40px Outfit')]);
  const l = Object.assign(document.createElement('canvas'), { width: 1080, height: alto }), x = l.getContext('2d');
  x.fillStyle = '#c9321c'; x.fillRect(0, 0, 1080, alto);
  [['#f58220', 500], ['#f9c22e', 460], ['#f59ab8', 420], ['#2b0f2e', 380]].forEach(([c, r]) => { x.fillStyle = c; x.beginPath(); x.arc(540, 560, r + 60, Math.PI, 0); x.lineTo(540 + r + 60, alto); x.lineTo(480 - r, alto); x.fill(); });
  x.textAlign = 'center';
  const escribe = (t, y, fuente, tam, color, ancho = 780, lineas = 1) => {
    for (;; tam -= 2) {
      x.font = fuente.replace('$', tam);
      const l = ['']; for (const p of t.split(' ')) { const j = l.at(-1) ? `${l.at(-1)} ${p}` : p; if (x.measureText(j).width <= ancho || !l.at(-1)) l[l.length - 1] = j; else l.push(p); }
      if ((l.length <= lineas && l.every(r => x.measureText(r).width <= ancho)) || tam < 22) { x.fillStyle = color; l.forEach((r, i) => x.fillText(r, 540, y + i * tam * 1.16)); return y + (l.length - 1) * tam * 1.16; }
    }
  };
  return { l, x, img, escribe };
}
async function diploma(p) {
  const { l, x, img, escribe } = await lienzo(1240);
  x.drawImage(img, 415, 150, 250, 300);
  escribe(`${gala.grupo} · Gala ${gala.anio}`, 520, '600 $px Outfit', 36, '#f59ab8');
  let y = escribe(p.nombre, 610, '$px Shrikhand', 78, '#f9c22e', 780, 2);
  y = escribe(p.gana, y + 190, '$px Shrikhand', 170, '#fff4e0', 800, 1);
  escribe(p.cifra, y + 90, '400 $px Outfit', 46, '#fff4e0', 760, 3);
  escribe('Los Bocadillos de Oro', 1136, '$px Shrikhand', 40, '#f9c22e');
  if (!Pro.activo()) escribe(`Haz la gala de tu grupo: ${APP.web}`, 1190, '400 $px Outfit', 32, '#fff4e0', 860);
  mostrarImagen(l, `diploma-${p.id}.png`, `${p.gana} gana ${p.nombre}. ${p.cifra}. Haz la gala de tu grupo: https://${APP.web}`);
}
async function palmares() {
  const { l, x, img, escribe } = await lienzo(1920), lista = Pro.activo() ? gala.pases : gala.pases.slice(0, APP.gratis);
  x.drawImage(img, 440, 130, 200, 240);
  escribe(gala.grupo, 440, '600 $px Outfit', 38, '#f59ab8'); escribe(`Gala ${gala.anio}`, 540, '$px Shrikhand', 96, '#f9c22e');
  const alto = Math.min(270, 1190 / lista.length);
  lista.forEach((p, i) => { const y = 640 + i * alto; escribe(p.nombre, y, '400 $px Outfit', Math.min(46, alto * .34), '#fff4e0'); escribe(p.gana, y + alto * .42, '$px Shrikhand', Math.min(104, alto * .46), i === lista.length - 1 && Pro.activo() ? '#f9c22e' : '#fff4e0'); });
  escribe(`Haz la gala de tu grupo: ${APP.web}`, 1880, '400 $px Outfit', 30, '#f9c22e', 860);
  mostrarImagen(l, 'bocadillos-de-oro.png', `La gala de ${gala.grupo}. Haz la de tu grupo: https://${APP.web}`);
}
