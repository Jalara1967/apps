'use strict';
const LETRAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const DEFECTO = { region: 'madrid', dias: 22, naturales: false, trabaja: [1, 1, 1, 1, 1, 0, 0], semanas: 2, vetados: [], locales: ['', ''],
  pareja: { region: 'madrid', dias: 22, naturales: false, trabaja: [1, 1, 1, 1, 1, 1, 0] } };
const e = Object.assign(structuredClone(DEFECTO), leer('puentazo', {}));
const pagina = document.documentElement.dataset.region;      // páginas por comunidad: /madrid/, /galicia/…
if (REGIONES[pagina]) e.region = pagina;
if (!REGIONES[e.region]) e.region = 'madrid';

// ---- Controles ----
const opciones = Object.entries(REGIONES).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join('');
const tira = (id, tipo, textos, marcado, alCambiar) => {
  const c = $('#' + id);
  c.innerHTML = textos.map((t, i) => `<label><input type="${tipo}" name="${id}" id="${id}-${i}" ${marcado(i) ? 'checked' : ''} aria-label="${t[1] || t[0]}"><span aria-hidden="true">${t[0]}</span></label>`).join('');
  c.onchange = ev => { alCambiar(+ev.target.id.split('-')[1], ev.target.checked); pintar(); };
};
function controles(p, s) {
  const sel = $('#region' + s); sel.innerHTML = opciones; sel.value = p.region; sel.onchange = () => { p.region = sel.value; pintar(); };
  const num = $('#dias' + s); num.value = p.dias;
  const poner = v => { p.dias = Math.min(40, Math.max(1, Math.round(v) || 1)); num.value = p.dias; pintar(); };
  num.onchange = () => poner(+num.value);
  num.parentElement.querySelectorAll('button').forEach(b => b.onclick = () => poner(p.dias + +b.dataset.suma));
  tira('cuenta' + s, 'radio', [['Laborables'], ['Naturales']], i => !!i === !!p.naturales, i => p.naturales = !!i);
  tira('trabaja' + s, 'checkbox', LETRAS.map((l, i) => [l, ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'][i]]), i => p.trabaja[i], (i, v) => p.trabaja[i] = +v);
}
controles(e, '');
controles(e.pareja, '2');
tira('semanas', 'radio', [['Nada'], ['1 sem.', '1 semana'], ['2 sem.', '2 semanas'], ['3 sem.', '3 semanas']], i => i === e.semanas, i => e.semanas = i);
tira('vetados', 'checkbox', MESES.map(m => [m[0].toUpperCase() + m.slice(1, 3), m]), i => e.vetados.includes(i), (i, v) => e.vetados = v ? [...e.vetados, i] : e.vetados.filter(x => x !== i));
['#local1', '#local2'].forEach((id, i) => { $(id).value = e.locales[i]; $(id).onchange = () => { e.locales[i] = $(id).value; pintar(); }; });

// ---- Dibujo ----
const s1 = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
function puente(c, personas) {
  let dias = '', obra = '';
  const pide = i => personas.some(p => p.curra[i]);
  for (let i = c.i; i <= c.j; i++) {
    const ver = i === c.i || i === c.j || diaSemana(i) === 0;
    dias += `<span class="${pide(i) ? 'p' : ''} ${ver ? 'v' : ''}"><small>${LETRAS[diaSemana(i)]}</small>${fecha(i).getUTCDate()}</span>`;
  }
  for (let i = c.i; i <= c.j;) {
    let f = i; while (f < c.j && pide(f + 1) === pide(i)) f++;
    obra += `<i class="${pide(i) ? 'arco' : ''}" style="grid-column:span ${f - i + 1}"></i>`; i = f + 1;
  }
  return `<div class="puente ${c.dias > 16 ? 'largo' : ''}" style="--n:${c.dias}" aria-hidden="true">${dias}${obra}</div>`;
}
function pides(c, p) {
  const l = []; for (let i = c.i; i <= c.j; i++) if (p.curra[i]) l.push(i);
  if (!l.length) return 'nada, ya libras';
  if (l.length > 6) return `del ${tramo({ i: l[0], j: l.at(-1) })}`;
  const meses = [...new Set(l.map(i => fecha(i).getUTCMonth()))];
  return meses.map(m => { const d = l.filter(i => fecha(i).getUTCMonth() === m).map(corta); return `${d.length > 1 ? d.slice(0, -1).join(', ') + ' y ' + d.at(-1) : d[0]} de ${MESES[m]}`; }).join(' y ');
}
const senal = (c, personas) => `<article class="salida"><h3>${nombre(c, personas[0].festivos)}</h3>
  <b>${c.dias} días libres</b><p>Del ${tramo(c)}</p>
  <p>${personas.length > 1 ? `Tú pides ${c.coste[0]}: ${pides(c, personas[0])}.<br>Tu pareja pide ${c.coste[1]}: ${pides(c, personas[1])}.` : `Pides ${s1(c.coste[0], 'día', 'días')}: ${pides(c, personas[0])}`}</p>${puente(c, personas)}</article>`;

let yo, plan;
function pintar() {
  guardar('puentazo', e);
  yo = preparar(e);
  const [top] = mejores(yo, 1);
  $('#titular').textContent = top ? `Pides ${s1(top.coste[0], 'día', 'días')} y descansas ${top.dias}` : 'Marca qué días trabajas';
  $('#puentePortada').innerHTML = top ? puente(top, [yo]) : '';
  $('#detallePortada').textContent = top ? `${nombre(top, yo.festivos)}: del ${tramo(top)}` : '';

  plan = planificar([yo], e.semanas, e.vetados);
  $('#resumen').textContent = plan.plan.length ? `Pides ${s1(plan.gasta[0], 'día', 'días')} y descansas ${plan.libres}` : 'Con estos ajustes no sale ningún puente que compense';
  $('#sobran').textContent = [e.semanas && !plan.verano ? 'No te llega para vacaciones seguidas en verano.' : e.semanas && plan.verano.dias < 7 * e.semanas ? `No te llega para ${e.semanas} semanas seguidas en verano, así que lo he acortado.` : '',
    plan.sobra[0] ? `Te ${plan.sobra[0] === 1 ? 'sobra 1 día' : `sobran ${plan.sobra[0]} días`} para lo que surja.` : ''].join(' ').trim();
  $('#salidas').innerHTML = plan.plan.map(c => senal(c, [yo])).join('');

  const en = new Map(); for (const c of plan.plan) for (let i = c.i; i <= c.j; i++) en.set(i, yo.curra[i] ? 'pido' : 'libre');
  $('#meses').innerHTML = MESES.map((m, k) => {
    const a = indice(`2027-${String(k + 1).padStart(2, '0')}-01`), n = new Date(Date.UTC(2027, k + 1, 0)).getUTCDate();
    return `<div><h3>${m[0].toUpperCase() + m.slice(1)}</h3><div class="mes">${Array.from({ length: n }, (_, d) => {
      const i = a + d, clase = en.get(i) || (yo.festivos.has(i) ? 'fiesta' : yo.curra[i] ? '' : 'no');
      return `<span class="d ${clase}" ${d ? '' : `style="grid-column:${diaSemana(i) + 1}"`} ${yo.festivos.has(i) ? `title="${esc(yo.festivos.get(i))}"` : ''}>${d + 1}</span>`;
    }).join('')}</div></div>`;
  }).join('');
  $('#tituloFestivos').textContent = `Festivos de 2027 en ${REGIONES[e.region][0]}`;
  $('#listaFestivos').innerHTML = [...yo.festivos].filter(([i]) => i < 365).sort((a, b) => a[0] - b[0]).map(([i, f]) => `<li><b>${corta(i)} de ${MESES[fecha(i).getUTCMonth()]}</b> ${f}</li>`).join('');
  pintarPareja();
}

function pintarPareja() {
  const ella = preparar({ ...e.pareja, locales: [] }), r = planificar([yo, ella], e.semanas, e.vetados), n = r.plan.length;
  $('#resumen2').textContent = !n ? 'Con estos horarios no sale ningún descanso que compense a los dos.'
    : `Podéis coincidir en ${s1(n, 'descanso', 'descansos')}: ${r.libres} días libres a la vez.`;
  $('#salidas2').innerHTML = Pro.activo() ? r.plan.map(c => senal(c, [yo, ella])).join('') : '';
  $('#abrir').hidden = Pro.activo() || !n;
  $('#abrir').textContent = `Ver las fechas por ${APP.oferta.precio}`;
}

$('#comunidades table').onclick = ev => {
  const a = ev.target.closest('a'); if (!a) return;
  ev.preventDefault(); $('#region').value = e.region = a.getAttribute('href').slice(0, -1); pintar(); scrollTo({ top: 0, behavior: 'smooth' });
};

// ---- Compartir y exportar ----
$('#abrir').onclick = () => pedirCodigo(pintar);
$('#exportar').onclick = () => {
  if (!Pro.activo()) return pedirCodigo(pintar);
  compartir(new File([calendario(plan.plan, yo)], 'puentazo-2027.ics', { type: 'text/calendar' }), 'Mis puentes de 2027');
};
$('#compartir').onclick = async () => {
  await Promise.all(['900 100px Overpass', '700 40px Overpass'].map(f => document.fonts.load(f)));
  const W = 1080, H = 1920, l = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = l.getContext('2d');
  const caja = (m, r, c) => { x.fillStyle = c; x.beginPath(); x.roundRect(m, m, W - 2 * m, H - 2 * m, r); x.fill(); };
  const txt = (t, px, y, peso, tam, color = '#fff') => { do x.font = `${peso} ${tam}px Overpass`; while (x.measureText(t).width > W - px - 90 && --tam > 20); x.fillStyle = color; x.fillText(t, px, y); };
  x.fillStyle = '#0b57b0'; x.fillRect(0, 0, W, H); caja(34, 70, '#fff'); caja(50, 56, '#0b57b0');
  txt(REGIONES[e.region][0], 100, 160, 700, 52); txt(`Pido ${plan.gasta[0]} días`, 100, 310, 900, 124); txt(`y descanso ${plan.libres}`, 100, 440, 900, 124, '#ffcf00');
  const filas = plan.plan.slice(0, 6), alto = Math.min(230, 1290 / filas.length);
  filas.forEach((c, k) => {
    const y = 560 + k * alto, an = (W - 200) / 16;
    txt(`${nombre(c, yo.festivos)}: ${c.dias} días`, 100, y, 800, 46); txt('Del ' + tramo(c), 100, y + 46, 500, 34, '#d6e6fa');
    for (let i = c.i; i <= c.j;) {
      const pide = yo.curra[i]; let f = i; while (f < c.j && yo.curra[f + 1] === pide) f++;
      const px = 100 + (i - c.i) * an, w = (f - i + 1) * an, t = y + 66, h = 56;
      x.fillStyle = pide ? '#ffcf00' : '#fff'; x.fillRect(px, t, w + 1, h);
      if (pide) { x.fillStyle = '#0b57b0'; x.beginPath(); x.ellipse(px + w / 2, t + h + 1, w / 2 - 9, h - 14, 0, Math.PI, 0); x.fill(); }
      i = f + 1;
    }
  });
  txt('Haz el tuyo gratis:', 100, 1812 - 46, 500, 36, '#d6e6fa'); txt(APP.web, 100, 1812, 800, 42);
  mostrarImagen(l, 'puentazo-2027.png', `En 2027 pido ${plan.gasta[0]} días y descanso ${plan.libres}. Haz el tuyo: https://${APP.web}`);
};

pintar();
