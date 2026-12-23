'use strict';
const CLAVE = 'mi-dinero', vista = $('#vista'), hoy = () => new Date().toLocaleDateString('sv');
const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, iphone = /iP(hone|ad|od)/.test(navigator.userAgent);
let D = cargar(), mesVisto = hoy().slice(0, 7), verTodo = false, enNavegador = false, edadVista = null, previo = {};

// ---- Guardar ----
function cargar() {
  let crudo; try { crudo = localStorage.getItem(CLAVE); } catch { /* sin almacén */ }
  if (!crudo) return nuevo();
  const d = abrirCopia(crudo); if (d) return d;
  try { localStorage.setItem(CLAVE + '.apartado', crudo); } catch { /* sin sitio */ }
  setTimeout(() => aviso('No he podido leer tus datos y los he apartado. Recupera tu última copia en «Tus números».'), 300);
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
  const fin = setTimeout(() => a.remove(), 6000); a.querySelector('button').onclick = () => { clearTimeout(fin); a.remove(); volver(); salvar(); };
}

// ---- Piezas ----
const precio = c => { const p = partes(c); return `<span class="precio"><span>${p.signo}${p.enteros}</span><span class="oculto">,</span><span class="resto"><span>${p.cent}</span><span class="euro">€</span></span></span>`; };
const palabra = (t, x = '') => `<span class="precio palabra">${t}${x && `<small>${x}</small>`}</span>`;
const etiqueta = ({ nombre, valor, unidad, rayas = '', clase = '', lado = '' }) => `<div class="riel"><div class="etiqueta grande ${clase}"><p class="nombre">${nombre}</p>${valor}<div class="pie"><p class="unidad">${unidad}</p>${rayas}</div></div>${lado}</div>`;
const libre = c => { const p = diaLibre(D), t = p && tiempo(c / p); return !t || t.startsWith('menos') ? '' : `${t} ${t === '1 día' ? 'libre' : 'libres'}`; };
const mayus = t => t[0].toUpperCase() + t.slice(1);
const nombreDia = f => { const n = dias(f, hoy()); return n === 0 ? 'Hoy' : n === 1 ? 'Ayer' : mayus(new Date(f + 'T12:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric' })); };
const fechaLarga = f => new Date(f + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', ...(Math.abs(dias(f, hoy())) > 300 && { year: 'numeric' }) });

// El código de barras lleva datos: una raya por día (más gorda, más gasto) o una por año que falta.
function rayas(anchos, paso, pies, texto, roja = -1) {
  const W = anchos.length * paso;
  return `<svg class="rayas" style="max-width:100%" role="img" aria-label="${esc(texto)}" width="${W}" height="50" viewBox="0 0 ${W} 50" fill="currentColor">${anchos.map((a, i) => a ? `<rect x="${(i * paso + (paso - a) / 2).toFixed(1)}" width="${a.toFixed(1)}" height="${i === roja ? 38 : 34}"${i === roja ? ' fill="var(--rojo)"' : ''}/>` : '').join('')}${pies.map(([i, t]) => `<text x="${Math.min(W - 6, Math.max(6, (i + .5) * paso))}" y="49" text-anchor="middle"${i === roja ? ' fill="var(--rojo)" font-weight="800"' : ''}>${t}</text>`).join('')}</svg>`;
}

// ---- Mes ----
function filaGasto(g) {
  const c = CATS[g.c], t = c.caro && g.e > 0 && libre(g.e);
  return `<button class="fila${g.e < 0 ? ' gana' : ''}" data-gasto="${esc(g.id)}"><span><b>${esc(g.n || c.n)}</b><span class="sub">${g.e < 0 ? 'Devolución' : g.n ? c.b || c.n : ''}${t ? `${g.n ? ', cuesta' : 'Cuesta'} ${t}` : ''}</span></span>${precio(Math.abs(g.e))}</button>`;
}
function vistaMes() {
  const h = hoy(), v = mes(D, mesVisto, h), actual = mesVisto === h.slice(0, 7), P = presupuesto(D.yo), fin = largoMes(mesVisto), mal = v.queda < 0, max = Math.max(...v.diario), siempre = actual ? deSiempre(D, h) : [];
  const nombre = actual ? (mal ? 'Te has pasado este mes' : 'Te queda este mes') : `${mal ? 'Te pasaste' : 'Te sobró'} en ${nombreMes(mesVisto)}`;
  const unidad = !actual ? `Gastaste ${eur(v.gastado)} de ${eur(P, 1)}` : mal ? 'Lo que gastes ahora sale de lo que inviertes' : v.diasQuedan === 1 ? 'para hoy, último día' : `${eur(v.alDia)} al día hasta el ${fin}`;
  const cod = max > 0 ? rayas(v.diario.map(e => e > 0 ? 1 + 3 * Math.sqrt(e / max) : 0), 5, actual && h.slice(8) > 3 && h.slice(8) < 28 ? [[0, 1], [h.slice(8) - 1, +h.slice(8)], [fin - 1, fin]] : [[0, 1], [fin - 1, fin]], `Gasto de cada día. El que más, el ${v.diario.indexOf(max) + 1} con ${eur(max)}`) : '';
  let t = etiqueta({ nombre, valor: precio(Math.abs(v.queda)), unidad, rayas: cod, clase: mal ? 'mal' : '' });
  if (siempre.length) t += `<div class="riel siempre" aria-label="Lo de siempre: toca para apuntarlo otra vez">${siempre.map((s, i) => `<button class="etiqueta blanca" data-siempre="${i}"><span class="nombre">${esc(s.n || CATS[s.c].b || CATS[s.c].n)}</span>${precio(s.e)}</button>`).join('')}</div>`;
  const cerca = actual ? prestamos(D, h).filter(p => p.quedan !== null && p.quedan <= 7) : [];
  t += cerca.map(p => `<a class="fila" href="#invertido"><span><b>${esc(p.n)}</b><span class="sub${p.quedan <= 0 ? ' tarde' : ''}">${cuando(p)}</span></span>${precio(p.e + p.gana)}</a>`).join('');
  if (!v.gastos.length) return t + `<section><h2>${actual ? 'Aún no hay nada este mes' : 'Este mes no tiene gastos'}</h2><p>Apunta un gasto, o sube el archivo de Trade Republic y salen todos los de la tarjeta.</p>${subir()}</section>`;
  const tope = Math.max(...v.cats.map(x => Math.max(x.e, x.antes)));
  t += `<section><h2>En qué se va</h2><ul class="barras">${v.cats.map(x => `<li><div class="fila"><b>${CATS[x.c].n}</b>${precio(x.e)}</div><div class="pista"><i style="width:${(x.e / tope * 100).toFixed(1)}%"></i>${x.antes > 0 ? `<u style="left:calc(${(x.antes / tope * 100).toFixed(1)}% - 1px)" title="${eur(x.antes)}"></u>` : ''}</div>${x.antes > 0 ? `<span class="oculto">El mes anterior, ${eur(x.antes)}</span>` : ''}</li>`).join('')}</ul>${v.cats.some(x => x.antes > 0) ? `<p class="nota">La raya roja es ${actual ? 'lo que llevabas el mes pasado a estas alturas' : 'lo del mes anterior'}.</p>` : ''}${v.cats.some(x => CATS[x.c].fijo) ? '<p class="nota">Casa y recibos no resta del mes: ya va en tus gastos fijos.</p>' : ''}</section>`;
  const lista = verTodo ? v.gastos : v.gastos.slice(0, 25); let dia = '';
  t += `<section><h2>Apuntado</h2>${lista.map(g => (g.f !== dia ? `<h3>${nombreDia(dia = g.f)}</h3>` : '') + filaGasto(g)).join('')}${lista.length < v.gastos.length ? `<button class="enlace" data-hacer="todo">Ver los otros ${v.gastos.length - lista.length}</button>` : ''}</section>`;
  const cosas = D.gastos.length + D.extras.length + D.prestamos.length;
  if (actual && cosas >= 20 && (!D.copia || dias(D.copia, h) > 30)) t += `<div class="aviso-copia"><p>Todo esto solo está en este móvil. Si lo pierdes, se pierde.</p><button class="enlace" data-hacer="copiar">Guardar una copia</button></div>`;
  return t;
}
const subir = () => `<button class="boton claro" data-hacer="subir" style="margin-top:12px">Subir archivo de Trade Republic</button><details><summary>Cómo saco ese archivo</summary><p>En Trade Republic entra en tu perfil, luego en Extractos y en Exportación de transacciones. Elige desde que abriste la cuenta y guárdalo en Archivos. Se lee aquí, en el móvil: no se envía a ningún sitio.</p></details>`;

// ---- Extra ----
function vistaExtra() {
  const v = extra(D, mesVisto), actual = mesVisto === hoy().slice(0, 7), pc = v.meta ? Math.min(100, v.lleva / v.meta * 100) : 0, tope = Math.max(v.meta, ...v.seis.map(x => x.e)) * 1.14 || 1;
  const horas = v.horas && Math.ceil(v.horas), falta = !v.falta ? `Objetivo cumplido${libre(v.lleva) ? `: invertido, son ${libre(v.lleva)}` : ''}` : actual ? `Te faltan ${eur(v.falta)} para los ${eur(v.meta, 1)}${horas ? `: ${horas === 1 ? 'una hora' : horas + ' horas'} de ${esc(v.mejor.n)}` : ''}` : `Faltaron ${eur(v.falta)} para los ${eur(v.meta, 1)}`;
  let t = etiqueta({ nombre: `Aparte del sueldo, en ${nombreMes(mesVisto)}`, valor: precio(v.lleva), unidad: `<span class="pista" style="display:block"><i style="width:${pc.toFixed(1)}%"></i></span>${falta}`, clase: 'meta' });
  if (v.fuentes.length) t += `<section><h2>De dónde sale</h2>${v.fuentes.map(f => `<div class="fila"><span><b>${esc(f.n)}</b><span class="sub">${f.porHora ? `A ${eur(f.porHora)} la hora, ${String(+f.h.toFixed(2)).replace('.', ',')} h` : 'Sin horas apuntadas'}</span></span>${precio(f.e)}</div>`).join('')}</section>`;
  else t += `<section><h2>${actual ? 'Este mes aún no hay nada aparte' : 'Ese mes no hubo nada aparte'}</h2><p>Apunta cada cosa que cobres fuera del sueldo. Si pones las horas, verás qué te sale mejor.</p></section>`;
  if (v.seis.some(x => x.e)) t += `<section><h2>Los últimos seis meses</h2><div class="columnas">${v.meta ? `<em style="bottom:calc(${v.meta / tope} * (100% - 21px) + 21px)"><span>${eur(v.meta, 1)}</span></em>` : ''}${v.seis.map(x => `<div>${x.e ? `<span>${eur(x.e, 1).replace(/\s?€/, '')}</span><i style="height:calc(${(x.e / tope).toFixed(4)} * (100% - 21px))"></i>` : ''}<span>${nombreMes(x.m).slice(0, 3)}</span></div>`).join('')}</div></section>`;
  if (v.lista.length) t += `<section><h2>Apuntado</h2>${v.lista.map(x => `<button class="fila gana" data-extra="${esc(x.id)}"><span><b>${esc(x.n)}</b><span class="sub">${fechaLarga(x.f)}${libre(x.e) ? `, invertido son ${libre(x.e)}` : ''}</span></span>${precio(x.e)}</button>`).join('')}</section>`;
  return t;
}

// ---- Invertido ----
function cuando({ quedan: q, hasta }) {
  return q === null ? 'Lo sacas cuando quieras' : q < 0 ? `Tenía que volver hace ${q === -1 ? 'un día' : -q + ' días'}` : q === 0 ? 'Vence hoy' : `Vence en ${q === 1 ? 'un día' : q + ' días'}, el ${fechaLarga(hasta)}`;
}
function vistaInvertido() {
  const h = hoy(), C = capital(D), renta = C * D.yo.retiro / 1200, v = prestamos(D, h), ano = h.slice(0, 4), pas = D.pasivos.filter(p => p.f.startsWith(ano)).reduce((s, p) => s + p.e, 0);
  let t = etiqueta({ nombre: 'Tu dinero trabajando', valor: precio(C), unidad: C ? `Te daría ${eur(renta)} al mes sin gastarlo, el ${(renta / D.yo.vivir * 100).toLocaleString('es-ES', { maximumFractionDigits: 1 })} % de lo que necesitas para vivir` : 'Sube tu archivo o añade lo que tengas' });
  if (D.sueltos.length) t += `<section><h2>Has mandado dinero a préstamos</h2><p class="nota">Apunta cuándo vence y te cuento los días.</p>${D.sueltos.map(s => `<div class="fila sola"><span><b>${esc(s.n)}</b><span class="sub">${fechaLarga(s.f)}</span></span>${precio(s.e)}</div><div class="acciones"><button class="boton" data-suelto="${esc(s.id)}">Apuntarlo</button><button class="boton claro" data-descartar="${esc(s.id)}">No hace falta</button></div>`).join('')}</section>`;
  t += `<section><h2>Préstamos</h2>${v.length ? v.map(p => {
    const q = p.quedan;
    return `<button class="fila sola" data-prestamo="${esc(p.id)}"><span><b>${esc(p.n)}</b><span class="sub${q !== null && q <= 0 ? ' tarde' : ''}">${cuando(p)}</span></span><span class="derecha">${precio(p.e)}<span class="sub gana">${p.gana ? `${q === null ? 'lleva' : 'gana'} ${eur(p.gana)}` : ''}</span></span></button><div class="acciones"><button class="boton claro" data-vuelto="${esc(p.id)}">Ya ha vuelto</button>${q === null || q < 0 ? '' : `<button class="boton claro" data-avisar="${esc(p.id)}">Avísame</button>`}</div>`;
  }).join('') : '<p class="nota">Lo que prestes a una plataforma o a un amigo: cuánto, a qué interés y cuándo vuelve.</p>'}</section>`;
  t += `<section><h2>Bolsa y ahorro</h2>${D.cartera.map(x => `<button class="fila" data-inversion="${esc(x.id)}"><span><b>${esc(x.n)}</b></span>${precio(x.e)}</button>`).join('')}<button class="enlace" data-hacer="inversion">Añadir otra cosa</button>${subir()}${D.trFecha ? `<p class="nota">Último archivo: hasta el ${fechaLarga(D.trFecha)}. Cada cosa va al precio de tu última compra.</p>` : ''}</section>`;
  if (pas) t += `<section><h2>Lo que ya te ha pagado</h2><div class="fila gana"><span><b>Intereses y dividendos de ${ano}</b></span>${precio(pas)}</div></section>`;
  return t;
}

// ---- La fecha ----
const filaPlan = (nombre, sub, p) => `<div class="fila"><span><b>${nombre}</b><span class="sub">${sub}</span></span>${p.fecha ? palabra(p.n ? p.edad : 'ya', p.n ? 'años' : '') : palabra('nunca')}</div>`;
function vistaFecha() {
  const h = hoy(), yo = D.yo, a = yo.invertir, p = plan(D, a, h), ahora = edad(yo.nace, h), x = yo.extra, px = plan(D, a + x, h), nec = necesario(D, h), dl = diaLibre(D), ex = extra(D, h.slice(0, 7)).lleva, faltan = p.fecha ? p.edad - ahora : 0;
  const cod = faltan > 1 ? rayas(Array(faltan).fill(2), Math.max(2.5, Math.min(9, 150 / faltan)), [[0, ahora], ...(yo.meta - ahora > 2 && p.edad - yo.meta > 2 ? [[yo.meta - ahora, yo.meta]] : []), [faltan - 1, p.edad]], `Una raya por cada año que falta: ${faltan}`, yo.meta - ahora) : '';
  let t = etiqueta({
    nombre: p.n === 0 ? 'Podrías dejar de trabajar' : p.fecha ? 'Podrías dejar de trabajar a los' : 'Con estos números no se llega',
    valor: p.n === 0 ? palabra('hoy') : p.fecha ? palabra(p.edad, 'años') : palabra('aún no'),
    unidad: p.n === 0 ? 'Ya tienes lo que necesitas' : p.fecha ? `En ${nombreMes(p.fecha)} de ${p.fecha.slice(0, 4)}` : 'Pon cuánto inviertes al mes', rayas: cod, clase: 'alta',
    lado: dl && p.n ? `<div class="etiqueta blanca chica"><p class="nombre">Un día libre cuesta</p>${precio(dl)}<p class="unidad">Si los inviertes, acabas un día antes</p></div>` : '',
  });
  if (pocoParaVivir(yo)) t += `<p style="margin-top:14px">${pocoParaVivir(yo)}</p><button class="enlace" data-hacer="numeros">Corregirlo</button>`;
  if (p.n) t += `<section><h2>Qué la mueve</h2>${filaPlan('Como vas ahora', `Inviertes ${eur(a, 1)} al mes`, p)}${ex > 0 && ex < x ? filaPlan('Si todos los meses fueran como este', `Con ${eur(ex)} de extra`, plan(D, a + ex, h)) : ''}${x ? filaPlan(`Con ${eur(x, 1)} de extra`, `Inviertes ${eur(a + x, 1)} al mes`, px) + filaPlan(`Con ${eur(x * 2, 1)} de extra`, `Inviertes ${eur(a + x * 2, 1)} al mes`, plan(D, a + x * 2, h)) : ''}${nec === null ? '' : nec <= a ? `<p class="nota">Vas bien para los ${yo.meta}.</p>` : `<div class="fila"><span><b>Para dejarlo a los ${yo.meta}</b><span class="sub">Habría que invertir al mes, en total</span></span>${precio(Math.ceil(nec / 100) * 100)}</div>`}</section>`;
  const hasta = Math.min(90, Math.max(yo.meta + 2, p.fecha ? p.edad + 1 : ahora + 35));
  if (p.n && hasta > ahora + 1) {
    edadVista = Math.min(hasta, Math.max(ahora + 1, edadVista ?? yo.meta));
    t += `<section><h2>Cómo crece</h2><div class="leyenda"><span style="--c:var(--negro)">Como vas</span>${x ? `<span style="--c:var(--verde)">Con ${eur(x, 1)} de extra</span>` : ''}</div><div id="dibujo"></div><label class="oculto" for="edad">Edad</label><input type="range" id="edad" min="${ahora + 1}" max="${hasta}" value="${edadVista}"><p id="lectura" aria-live="polite"></p></section>`;
  }
  t += `<details><summary>Cómo sale la cuenta</summary><p>Para sacar ${eur(yo.vivir, 1)} al mes necesitas ${eur(p.G, 1)}, quitando cada año un ${String(yo.retiro).replace('.', ',')} %. La regla más conocida es el 4 %, pero está pensada para 30 años. Si lo dejas joven, conviene sacar algo menos.</p><p>Cuento con que lo invertido crece un ${String(yo.real).replace('.', ',')} % al año, ya quitada la inflación. La bolsa de Estados Unidos ha dado un 6,6 % desde 1900, con años muy malos por medio. Nadie lo garantiza.</p><p>Todo va en euros de hoy. No resta impuestos ni suma pensión. Es una estimación para comparar caminos, no un consejo de inversión.</p><button class="enlace" data-hacer="numeros">Cambiar estos supuestos</button></details>`;
  return t;
}
function pintarDibujo() {
  const s = $('#edad'); if (!s) return;
  const yo = D.yo, h = hoy(), hasta = +s.max, G = objetivo(yo), sel = edadVista = +s.value, ini = (h.slice(0, 4) * 12 + +h.slice(5, 7) - yo.nace.slice(0, 4) * 12 - yo.nace.slice(5, 7)) / 12;
  const X = e => 4 + (e - ini) / (hasta - ini) * 342, Y = v => 160 - Math.min(1, v / G) * 132, series = [[yo.invertir, 'var(--negro)'], ...(yo.extra ? [[yo.invertir + yo.extra, 'var(--verde)']] : [])].reverse();
  let t = `<text x="4" y="18">Lo que necesitas: ${eur(G, 1)}</text><path d="M4 28H346" stroke="#566065" stroke-width="1.5" stroke-dasharray="5 4"/><path d="M4 160H346" stroke="#aeb9bd"/>`, texto = '';
  if (yo.meta > ini && yo.meta < hasta) t += `<path d="M${X(yo.meta)} 28V160" stroke="var(--rojo)" stroke-width="1.5"/>`;
  t += `<path d="M${X(sel)} 28V160" stroke="#566065"/>`;
  for (const [a, color] of series) {
    const c = camino(D, a, h, hasta), pts = [[4, Y(c[0].e)]]; let fin = null;
    for (let k = 1; k < c.length; k++) { if (c[k].e >= G) { const e0 = k > 1 ? c[k - 1].edad : ini; fin = X(e0 + (G - c[k - 1].e) / (c[k].e - c[k - 1].e) * (c[k].edad - e0)); pts.push([fin, 28]); break; } pts.push([X(c[k].edad), Y(c[k].e)]); }
    t += `<path d="M${pts.map(q => q.map(z => z.toFixed(1)).join(' ')).join('L')}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>`;
    const q = c.find(z => z.edad === sel); if (q.e < G) t += `<circle cx="${X(sel)}" cy="${Y(q.e)}" r="5" fill="${color}" stroke="#fff" stroke-width="2"/>`;
    texto = `${a === yo.invertir ? `A los ${sel} tendrías <b>${eur(q.e, 1)}</b>, que dan ${eur(q.e * yo.retiro / 1200, 1)} al mes: ${q.e >= G ? 'con eso ya vives.' : `el ${Math.round(q.e / G * 100)} % de lo que necesitas.`}` : ` Con el extra, <b>${eur(q.e, 1)}</b>${q.e >= G ? ', y ya vives de ello.' : `, el ${Math.round(q.e / G * 100)} %.`}`}`.replace(/^( Con.*)$/, '$1') + (a === yo.invertir ? texto : '');
  }
  const marcas = new Map([[Math.ceil(ini), 'start'], [hasta, 'end'], [yo.meta, 'middle'], [sel, 'middle']]);
  for (const [e, al] of marcas) if (e === sel || (e === yo.meta ? Math.abs(X(e) - X(sel)) > 18 : Math.abs(X(e) - X(sel)) > 18 && Math.abs(X(e) - X(yo.meta)) > 18)) t += `<text x="${Math.max(4, Math.min(346, X(e)))}" y="178" text-anchor="${e === sel && X(e) > 334 ? 'end' : e === sel && X(e) < 16 ? 'start' : al}"${e === yo.meta ? ' fill="var(--rojo)" font-weight="800"' : e === sel ? ' font-weight="800"' : ' fill="#566065"'}>${e}</text>`;
  $('#dibujo').innerHTML = `<svg class="dibujo" viewBox="0 0 350 184" role="img" aria-label="Lo que tendrías a cada edad. Mueve la barra de abajo para leerlo.">${t}</svg>`; $('#lectura').innerHTML = texto;
}

// ---- Primera vez y tus números ----
const camposNumeros = (yo, primera) => {
  const euros = c => c ? String(c / 100).replace('.', ',') : '', l = (n, t, s, v, x = 'inputmode="decimal"') => `<div class="linea"><label for="${n}">${t}${s && `<small>${s}</small>`}</label><input id="${n}" name="${n}" value="${esc(v)}" autocomplete="off" ${x}></div>`;
  return `<div class="numeros">${l('sueldo', 'Cobras al mes', 'limpio, en euros', euros(yo.sueldo))}${l('fijos', 'Gastos fijos al mes', 'alquiler, móvil, gimnasio', euros(yo.fijos))}${l('invertir', 'Inviertes al mes', '', euros(yo.invertir))}${primera ? l('tengo', 'Ya tienes invertido', 'si no lo sabes, luego lo saca del archivo de Trade Republic', '') : ''}${l('extra', 'Quieres ganar además del sueldo', 'al mes: ventas, trabajos por internet', euros(yo.extra))}${l('nace', 'Naciste en', '', yo.nace, 'type="month" placeholder="AAAA-MM"')}${l('meta', 'Quieres dejarlo a los', 'años', yo.meta, 'inputmode="numeric"')}${l('vivir', 'Necesitas para vivir', 'todo lo que gastas al mes, alquiler incluido. En blanco lo calculo yo', euros(yo.vivir))}</div>
    <details><summary>Supuestos de la cuenta</summary><div class="numeros">${l('real', 'Crece al año, en %', 'ya quitada la inflación', String(yo.real).replace('.', ','))}${l('retiro', 'Sacas cada año, en %', 'cuando vivas de ello', String(yo.retiro).replace('.', ','))}</div></details><p class="queda"></p><p class="error" role="alert"></p>`;
};
function leerNumeros(f) {
  const v = n => f.elements[n]?.value.trim() || '', c = n => v(n) ? aCentimos(v(n)) : 0, dec = n => Number(v(n).replace(',', '.'));
  const yo = { sueldo: c('sueldo'), fijos: c('fijos'), invertir: c('invertir'), extra: c('extra'), vivir: c('vivir'), nace: v('nace'), meta: parseInt(v('meta')), real: dec('real'), retiro: dec('retiro') }, tengo = c('tengo');
  if ([yo.sueldo, yo.fijos, yo.invertir, yo.extra, yo.vivir, tengo].includes(null)) return { error: 'Hay un importe que no entiendo. Usa solo números y coma.' };
  yo.vivir ||= yo.sueldo - yo.invertir;
  const e = /^\d{4}-(0\d|1[0-2])$/.test(yo.nace) ? edad(yo.nace, hoy()) : -1;
  const error = !yo.sueldo ? 'Falta lo que cobras al mes.' : presupuesto(yo) < 0 ? 'Entre gastos fijos e inversión suman más de lo que cobras.' : e < 10 || e > 100 ? 'Falta el mes en que naciste.' : !(yo.meta > 10 && yo.meta < 100) ? 'Pon a qué edad quieres dejarlo.' : !(yo.real >= 0 && yo.real <= 15) ? 'Lo que crece al año tiene que estar entre 0 y 15 %.' : !(yo.retiro >= 1 && yo.retiro <= 10) ? 'Lo que sacas cada año tiene que estar entre 1 y 10 %.' : '';
  return { yo, tengo, error };
}
const pocoParaVivir = yo => yo.vivir < yo.fijos ? ` <span class="tarde">Para vivir has puesto ${eur(yo.vivir, 1)}, menos que tus gastos fijos: la fecha saldría demasiado pronto.</span>` : '';
function prepararNumeros(f, listo) {
  const cuenta = () => { const { yo, error } = leerNumeros(f); f.querySelector('.queda').innerHTML = yo?.sueldo && presupuesto(yo) >= 0 ? `Te quedan <b>${eur(presupuesto(yo))}</b> al mes para gastar.${pocoParaVivir(yo)}` : ''; f.querySelector('.error').textContent = ''; return error; };
  f.oninput = cuenta; cuenta();
  f.onsubmit = e => {
    e.preventDefault(); const { yo, tengo, error } = leerNumeros(f); if (error) { f.querySelector('.error').textContent = error; return; }
    D.yo = { ...D.yo, ...yo }; if (tengo) D.cartera.push({ id: 'inicio', n: 'Inversiones', e: tengo }); listo?.(); salvar();
  };
}
function hojaNumeros() {
  const v = ventana(`<h2>Tus números</h2><form>${camposNumeros(D.yo)}<button class="boton">Guardar</button></form><section><h2>Copia de seguridad</h2><p class="nota">${D.copia ? `La última, el ${fechaLarga(D.copia)}.` : 'Todavía no has hecho ninguna.'} Guárdala en Archivos o en Drive.</p><button class="enlace" data-hacer="copiar">Guardar una copia</button><button class="enlace" data-hacer="recuperar">Recuperar una copia</button></section>`);
  prepararNumeros(v.querySelector('form'), () => v.close());
  v.querySelector('section').onclick = e => { const h = e.target.dataset.hacer; if (h) { v.close(); HACER[h](); } };
}
const bienvenida = () => iphone && !instalada && !enNavegador
  ? `<section><h2>Primero, ponla en tu pantalla de inicio</h2><p>Así se abre sin internet y lo que apuntes no se pierde. Hazlo antes de empezar, porque Safari guarda sus datos aparte.</p><ol class="pasos"><li>Toca Compartir, el cuadrado con la flecha. Si no lo ves, está en los tres puntos.</li><li>Elige «Añadir a pantalla de inicio» y toca «Añadir».</li><li>Ábrela desde el icono amarillo.</li></ol><button class="enlace" data-hacer="seguir">Seguir en el navegador</button></section>`
  : `<section><h2>¿Cuándo podrías dejar de trabajar?</h2><p>Pon tus números y te digo la edad. No salen de este móvil.</p><form>${camposNumeros(D.yo, true)}<button class="boton">Ver mi fecha</button></form><button class="enlace" data-hacer="recuperar">Ya tengo una copia guardada</button></section>`;

// ---- Hojas para apuntar ----
function hojaImporte(titulo, centimos, abajo) {
  let t = centimos ? String(Math.abs(centimos) / 100).replace('.', ',') : '';
  const v = ventana(`<h2>${titulo}</h2><div class="riel"><div class="etiqueta grande"><div class="tecleado"></div><p class="unidad"></p></div></div>
    <div class="teclado">${[1, 2, 3, 4, 5, 6, 7, 8, 9, ',', 0, '⌫'].map(k => `<button type="button" data-k="${k}"${k === ',' ? ' aria-label="Coma"' : k === '⌫' ? ' aria-label="Borrar"' : ''}>${k}</button>`).join('')}</div><p class="error" role="alert"></p>${abajo}`);
  const q = s => v.querySelector(s), valor = () => aCentimos(t || '0');
  const pinta = () => {
    const [a, b = ''] = t.split(','), x = libre(valor()); q('.error').textContent = '';
    q('.tecleado').innerHTML = `<span class="precio"><span>${a ? partes(a * 100).enteros : '<i>0</i>'}</span><span class="oculto">,</span><span class="resto"><span>${b}<i>${'00'.slice(b.length)}</i></span><span class="euro">€</span></span></span>`;
    q('.unidad').textContent = x ? `Invertido, son ${x}` : 'Escribe el importe';
  };
  const tecla = k => { if (k === '⌫') t = t.slice(0, -1); else if (k === ',') { if (!t.includes(',')) t = (t || '0') + ','; } else if (!/,\d\d$/.test(t) && t.replace(',', '').length < 8) t = t === '0' ? k : t + k; pinta(); };
  q('.teclado').onclick = e => { const k = e.target.dataset.k; if (k) tecla(k); };
  v.onkeydown = e => { if (e.target.matches('input')) return; if (/^\d$/.test(e.key)) tecla(e.key); else if (/^[.,]$/.test(e.key)) tecla(','); else if (e.key === 'Backspace') tecla('⌫'); };
  pinta(); return { v, q, valor, error: x => q('.error').textContent = x };
}
const casillaDia = f => `<label>Día<input type="date" name="f" value="${f}" max="${hoy()}" required></label>`;
function hojaGasto(g) {
  const h = hojaImporte(g ? 'Cambiar gasto' : 'Apuntar gasto', g?.e, `<div class="campos">${casillaDia(g?.f || hoy())}<label>Nota<input name="n" maxlength="60" value="${esc(g?.n || '')}" placeholder="si quieres" autocomplete="off"></label></div>
    <h3>Toca dónde ha sido y queda ${g ? 'cambiado' : 'apuntado'}</h3><div class="sitios">${Object.entries(CATS).map(([k, c]) => `<button type="button" data-c="${k}"${g?.c === k ? ' aria-pressed="true"' : ''}>${c.b || c.n}</button>`).join('')}</div>${g ? '<button class="enlace rojo" id="borrar">Borrar este gasto</button>' : ''}`);
  h.q('.sitios').onclick = ev => {
    const c = ev.target.dataset.c, e = h.valor(), f = h.q('[name=f]').value || hoy(), n = h.q('[name=n]').value.trim(); if (!c) return; if (!e) return h.error('Escribe primero el importe.');
    h.v.close();
    if (g) { Object.assign(g, { e: g.e < 0 ? -e : e, f, n }); const otros = cambiarCat(D, g.id, c); salvar(); return aviso(otros ? `Cambiado, y ${otros === 1 ? 'otro igual' : `otros ${otros} iguales`}` : 'Cambiado'); }
    apuntar({ c, e, f, n });
  };
  if (g) h.q('#borrar').onclick = () => { const vistos = [...D.vistos]; borrarGasto(D, g.id); h.v.close(); salvar(); deshacer('Gasto borrado', () => { D.gastos.push(g); D.vistos = vistos; }); };
}
function apuntar({ c, e, f, n }) {
  const x = { id: idNuevo(), f, e, c, n }; D.gastos.push(x); mesVisto = f.slice(0, 7); salvar();
  deshacer(`${eur(e)} en ${CATS[c].b || CATS[c].n}`, () => { D.gastos = D.gastos.filter(y => y !== x); });
}
function hojaExtra(x) {
  const sitios = [...new Set([...D.extras.map(y => y.n).reverse(), 'Evaluar IA', 'Horas extra', 'Venta'])].slice(0, 6);
  const h = hojaImporte(x ? 'Cambiar dinero extra' : 'Apuntar dinero extra', x?.e, `<div class="campos"><label>Horas<input name="h" inputmode="decimal" value="${x?.h ? String(x.h).replace('.', ',') : ''}" placeholder="si quieres" autocomplete="off"></label>${casillaDia(x?.f || hoy())}</div>
    <h3>Toca de dónde viene y queda ${x ? 'cambiado' : 'apuntado'}</h3><div class="sitios">${sitios.map((s, i) => `<button type="button" data-s="${i}"${x?.n === s ? ' aria-pressed="true"' : ''}>${esc(s)}</button>`).join('')}</div>
    <form class="campos uno"><label>O escribe otro sitio<input name="n" maxlength="40" autocomplete="off"></label><button class="boton claro">Guardar con ese sitio</button></form>${x ? '<button class="enlace rojo" id="borrar">Borrarlo</button>' : ''}`);
  const guarda = n => {
    const e = h.valor(), f = h.q('[name=f]').value || hoy(), ht = h.q('[name=h]').value.trim(), horas = ht ? aCentimos(ht) / 100 : 0;
    if (!e) return h.error('Escribe primero el importe.'); if (ht && !horas) return h.error('No entiendo las horas. Pon por ejemplo 2,5.'); if (!n) return h.error('Escribe de dónde viene.');
    h.v.close(); mesVisto = f.slice(0, 7);
    if (x) { Object.assign(x, { e, f, n, h: horas }); salvar(); return aviso('Cambiado'); }
    const y = { id: idNuevo(), f, e, n, h: horas }; D.extras.push(y); salvar(); deshacer(`${eur(e)} de ${n}`, () => { D.extras = D.extras.filter(z => z !== y); });
  };
  h.q('.sitios').onclick = e => { const i = e.target.dataset.s; if (i) guarda(sitios[i]); };
  h.q('form').onsubmit = e => { e.preventDefault(); guarda(h.q('[name=n]').value.trim()); };
  if (x) h.q('#borrar').onclick = () => { D.extras = D.extras.filter(z => z !== x); h.v.close(); salvar(); deshacer('Borrado', () => D.extras.push(x)); };
}
const decimal = t => { t = t.trim().replace(',', '.'); return /^\d+(\.\d+)?$/.test(t) ? +t : null; };
function hojaPrestamo(p, suelto) {
  const o = p || { n: '', e: 0, i: '', desde: hoy(), hasta: '', ...suelto && { n: suelto.n, e: suelto.e, desde: suelto.f } };
  const v = ventana(`<h2>${p ? 'Cambiar préstamo' : 'Apuntar préstamo'}</h2><form><div class="campos uno"><label>A quién<input name="n" maxlength="40" value="${esc(o.n)}" placeholder="Una plataforma, un amigo" autocomplete="off"></label></div>
    <div class="campos"><label>Cuánto<input name="e" inputmode="decimal" value="${o.e ? String(o.e / 100).replace('.', ',') : ''}" autocomplete="off"></label><label>Interés al año, en %<input name="i" inputmode="decimal" value="${String(o.i).replace('.', ',')}" placeholder="0" autocomplete="off"></label><label>Desde<input type="date" name="desde" value="${o.desde}"></label><label>Vuelve el<input type="date" name="hasta" value="${o.hasta || ''}"></label></div>
    <label class="casilla"><input type="checkbox" name="libre"${p && !p.hasta ? ' checked' : ''}>No tiene fecha: lo saco cuando quiera</label><p class="error" role="alert"></p><button class="boton">Guardar</button></form>${p ? '<button class="enlace rojo" id="borrar">Borrarlo</button>' : ''}`), f = v.querySelector('form'), c = f.elements;
  f.onsubmit = ev => {
    ev.preventDefault(); const n = c.n.value.trim(), e = aCentimos(c.e.value), i = c.i.value.trim() ? decimal(c.i.value) : 0, desde = c.desde.value, hasta = c.libre.checked ? null : c.hasta.value;
    const error = !n ? 'Falta a quién se lo has prestado.' : !e ? 'Falta cuánto.' : i === null || i > 100 ? 'No entiendo el interés. Pon por ejemplo 9,5.' : !desde ? 'Falta desde cuándo.' : hasta === '' ? 'Pon cuándo vuelve o marca que no tiene fecha.' : hasta && hasta < desde ? 'La vuelta no puede ser antes que el préstamo.' : '';
    if (error) { f.querySelector('.error').textContent = error; return; }
    const x = { n, e, i, desde, hasta }; if (p) Object.assign(D.prestamos.find(y => y.id === p.id), x); else D.prestamos.push({ id: idNuevo(), ...x });
    if (suelto) descartar(suelto.id); v.close(); salvar(); aviso(p ? 'Cambiado' : 'Préstamo apuntado');
  };
  if (p) v.querySelector('#borrar').onclick = () => { const x = D.prestamos.find(y => y.id === p.id); D.prestamos = D.prestamos.filter(y => y !== x); v.close(); salvar(); deshacer('Préstamo borrado', () => D.prestamos.push(x)); };
}
const descartar = id => { D.sueltos = D.sueltos.filter(s => s.id !== id); D.vistos.push(id); };
function hojaVuelto(p) {
  const v = ventana(`<h2>¿Cuánto ha vuelto de ${esc(p.n)}?</h2><form><div class="campos uno"><label>En total, con los intereses<input name="e" inputmode="decimal" value="${String((p.e + p.gana) / 100).replace('.', ',')}" autocomplete="off"></label></div><p class="nota">Prestaste ${eur(p.e)}. Deja de contar como invertido hasta que lo vuelvas a prestar o subas otro archivo.</p><p class="error" role="alert"></p><button class="boton">Guardar</button></form>`), f = v.querySelector('form');
  f.onsubmit = ev => {
    ev.preventDefault(); const e = aCentimos(f.elements.e.value); if (e === null) { f.querySelector('.error').textContent = 'No entiendo ese importe.'; return; }
    const x = D.prestamos.find(y => y.id === p.id), pago = { id: 'p' + p.id, f: hoy(), e: e - x.e, n: x.n }; x.vuelto = hoy(); if (pago.e) D.pasivos.push(pago); v.close(); salvar();
    deshacer(pago.e >= 0 ? `Has ganado ${eur(pago.e)}` : `Has perdido ${eur(-pago.e)}`, () => { delete x.vuelto; D.pasivos = D.pasivos.filter(y => y !== pago); });
  };
}
function hojaInversion(x) {
  const v = ventana(`<h2>${x ? 'Cambiar' : 'Añadir'}</h2><form><div class="campos uno"><label>Qué es<input name="n" maxlength="60" value="${esc(x?.n || '')}" placeholder="Un fondo, una cuenta, una hucha" autocomplete="off"></label><label>Cuánto vale hoy<input name="e" inputmode="decimal" value="${x ? String(x.e / 100).replace('.', ',') : ''}" autocomplete="off"></label></div>${x?.tr ? '<p class="nota">Cuando subas otro archivo, volverá a salir lo que diga Trade Republic.</p>' : ''}<p class="error" role="alert"></p><button class="boton">Guardar</button></form>${x ? '<button class="enlace rojo" id="borrar">Quitarlo</button>' : ''}`), f = v.querySelector('form');
  f.onsubmit = ev => { ev.preventDefault(); const n = f.elements.n.value.trim(), e = aCentimos(f.elements.e.value); if (!n || e === null) { f.querySelector('.error').textContent = n ? 'No entiendo ese importe.' : 'Falta decir qué es.'; return; } if (x) Object.assign(x, { n, e }); else D.cartera.push({ id: idNuevo(), n, e }); v.close(); salvar(); };
  if (x) v.querySelector('#borrar').onclick = () => { D.cartera = D.cartera.filter(y => y !== x); v.close(); salvar(); deshacer('Quitado', () => D.cartera.push(x)); };
}
function hojaAvisar(p) {
  const v = ventana(`<h2>Aviso para el ${fechaLarga(p.hasta)}</h2><p>Se pone a las 10 de la mañana, con lo que tiene que volver: ${eur(p.e + p.gana)}.</p><a class="boton" href="${esc(google(p))}" target="_blank" rel="noopener">Google Calendar</a><button class="boton claro">Calendario del móvil</button>`);
  v.querySelector('button.claro').onclick = () => compartir(new File([ics(p)], 'vencimiento.ics', { type: 'text/calendar' }), '');
}

// ---- Archivos ----
$('#archivo').onchange = async e => {
  const a = e.target.files[0]; e.target.value = ''; if (!a) return;
  const r = leerTR(await a.text().catch(() => ''));
  if (!r) return void ventana('<h2>Ese archivo no me vale</h2><p>Tiene que ser el de Trade Republic: perfil, Extractos, Exportación de transacciones. Acaba en .csv.</p>');
  const antes = hacerCopia(D), res = importar(D, r); salvar();
  const total = r.cartera.reduce((s, x) => s + x.e, 0), otros = r.gastos.filter(g => g.c === 'otros').length;
  const v = ventana(`<h2>Archivo leído</h2><p>Del ${fechaLarga(r.desde)} al ${fechaLarga(r.hasta)}.</p><div class="fila"><b>Gastos nuevos</b>${palabra(res.nuevos)}</div>${res.yaApuntados ? `<div class="fila"><span><b>Ya los tenías a mano</b><span class="sub">No los he repetido</span></span>${palabra(res.yaApuntados)}</div>` : ''}<div class="fila"><b>Tienes en Trade Republic</b>${precio(total)}</div>
    ${res.quitado ? `<p>He quitado los ${eur(res.quitado)} que pusiste al empezar, para no contarlos dos veces.</p>` : ''}${D.sueltos.length ? '<p>Has mandado dinero a préstamos: en Invertido puedes apuntar cuándo vuelve.</p>' : ''}${otros > 3 ? '<p>Hay gastos en «Otros». Toca uno y dile dónde va: cambiará los del mismo sitio y se acordará.</p>' : ''}
    ${r.incompleto ? '<p class="error">El archivo no empieza desde que abriste la cuenta, y por eso no cuadra lo que tienes. Expórtalo entero, o corrige cada línea en Invertido.</p>' : ''}<button class="boton">Vale</button><button class="enlace">No, déjalo como estaba</button>`);
  v.querySelector('.boton').onclick = () => v.close(); v.querySelector('.enlace').onclick = () => { D = abrirCopia(antes); v.close(); salvar(); };
};
$('#copia').onchange = async e => {
  const a = e.target.files[0]; e.target.value = ''; if (!a) return;
  const o = abrirCopia(await a.text().catch(() => '')); if (!o) return void ventana('<h2>Eso no es una copia de Mi dinero</h2><p>Busca un archivo que se llame mi-dinero y la fecha.</p>');
  const antes = D, tenia = D.yo.sueldo > 0; D = o; salvar(); if (tenia) deshacer('Copia recuperada', () => { D = antes; }); else aviso('Copia recuperada');
};
async function guardarCopia() {
  const a = new File([hacerCopia(D)], `mi-dinero-${hoy()}.txt`, { type: 'text/plain' });
  try { if (navigator.canShare?.({ files: [a] })) await navigator.share({ files: [a] }); else await bajar(a); } catch (e) { if (e.name === 'AbortError') return; await bajar(a); }
  D.copia = hoy(); salvar(); aviso('Copia hecha');
}

// ---- Pintar y mandar ----
const HACER = { subir: () => $('#archivo').click(), copiar: guardarCopia, recuperar: () => $('#copia').click(), numeros: hojaNumeros, inversion: () => hojaInversion(), todo: () => { verTodo = true; pintar(); }, seguir: () => { enNavegador = true; pintar(); } };
const VISTAS = { mes: [vistaMes, 'Apuntar gasto', () => hojaGasto()], extra: [vistaExtra, 'Apuntar dinero extra', () => hojaExtra()], invertido: [vistaInvertido, 'Apuntar préstamo', () => hojaPrestamo()], fecha: [vistaFecha, 'Cambiar mis números', hojaNumeros] };
const donde = () => VISTAS[location.hash.slice(1)] ? location.hash.slice(1) : 'mes';
const primerMes = () => [...D.gastos, ...D.extras].reduce((m, x) => x.f < m ? x.f : m, hoy()).slice(0, 7);
function pintar() {
  const listo = D.yo.sueldo > 0 && D.yo.nace, s = donde(), [v, boton] = VISTAS[s], conMes = listo && (s === 'mes' || s === 'extra');
  $('#barra').hidden = $('#numeros').hidden = !listo; $('#antes').hidden = $('#despues').hidden = !conMes;
  $('#titulo').textContent = !listo ? 'Mi dinero' : conMes ? mayus(nombreMes(mesVisto)) + (mesVisto.slice(0, 4) === hoy().slice(0, 4) ? '' : ' ' + mesVisto.slice(0, 4)) : s === 'invertido' ? 'Invertido' : `Los ${D.yo.meta}`;
  $('#antes').disabled = mesVisto <= primerMes(); $('#despues').disabled = mesVisto >= hoy().slice(0, 7);
  $('#irFecha').textContent = `Los ${D.yo.meta}`; $('#apuntar').textContent = boton;
  for (const a of document.querySelectorAll('nav a')) a.hash === '#' + s ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  vista.innerHTML = listo ? v() : bienvenida();
  if (!listo) { const f = $('#vista form'); if (f) prepararNumeros(f); return; }
  pintarDibujo(); if (s === 'mes' || s === 'extra') contar(s);
}
// El número de la etiqueta corre hasta el nuevo cuando algo lo cambia.
function contar(s) {
  const e = $('.grande .precio'), k = s + mesVisto, a = s === 'mes' ? Math.abs(mes(D, mesVisto, hoy()).queda) : extra(D, mesVisto).lleva, de = previo[k]; previo[k] = a;
  if (de === undefined || de === a || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const t0 = performance.now(), paso = t => { const x = Math.min(1, (t - t0) / 380); if (!e.isConnected) return; const n = document.createElement('div'); n.innerHTML = precio(Math.round(de + (a - de) * (1 - (1 - x) ** 3))); e.innerHTML = n.firstChild.innerHTML; if (x < 1) requestAnimationFrame(paso); };
  requestAnimationFrame(paso);
}
vista.onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const q = b.dataset, p = id => prestamos(D, hoy()).find(x => x.id === id);
  if (q.hacer) HACER[q.hacer]();
  else if (q.gasto) hojaGasto(D.gastos.find(x => x.id === q.gasto)); else if (q.extra) hojaExtra(D.extras.find(x => x.id === q.extra));
  else if (q.siempre) apuntar({ ...deSiempre(D, hoy())[q.siempre], f: hoy() });
  else if (q.prestamo) hojaPrestamo(p(q.prestamo)); else if (q.avisar) hojaAvisar(p(q.avisar)); else if (q.vuelto) hojaVuelto(p(q.vuelto));
  else if (q.inversion) hojaInversion(D.cartera.find(x => x.id === q.inversion));
  else if (q.suelto) hojaPrestamo(null, D.sueltos.find(x => x.id === q.suelto)); else if (q.descartar) { descartar(q.descartar); salvar(); }
};
vista.oninput = e => { if (e.target.id === 'edad') pintarDibujo(); };
$('#antes').onclick = () => { mesVisto = sumarMes(mesVisto, -1); verTodo = false; pintar(); };
$('#despues').onclick = () => { mesVisto = sumarMes(mesVisto, 1); verTodo = false; pintar(); };
$('#numeros').onclick = hojaNumeros; $('#apuntar').onclick = () => VISTAS[donde()][2]();
addEventListener('hashchange', () => { scrollTo(0, 0); verTodo = false; pintar(); });
let diaPintado = hoy(); addEventListener('visibilitychange', () => { if (!document.hidden && diaPintado !== hoy()) { diaPintado = hoy(); mesVisto = diaPintado.slice(0, 7); pintar(); } });
addEventListener('storage', e => { if (e.key === CLAVE && e.newValue) { D = abrirCopia(e.newValue) || D; pintar(); } });
pintar();
