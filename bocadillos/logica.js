// Lee un chat exportado de WhatsApp y decide los premios. Sin pantalla: se prueba con node --test.
'use strict';

// ---- Leer el archivo (.txt o .zip) ----
async function textoDe(archivo) {
  const b = new Uint8Array(await archivo.arrayBuffer()), texto = x => new TextDecoder().decode(x);
  if (b[0] !== 0x50 || b[1] !== 0x4b) return texto(b);
  const v = new DataView(b.buffer);
  let fin = b.length - 22; while (fin >= 0 && v.getUint32(fin, true) !== 0x06054b50) fin--;
  if (fin < 0) throw Error('zip');
  let p = v.getUint32(fin + 16, true), chat = null;
  for (let n = v.getUint16(fin + 10, true); n--;) {
    const u16 = o => v.getUint16(p + o, true), u32 = o => v.getUint32(p + o, true), largo = u16(28);
    const f = { metodo: u16(10), tam: u32(20), real: u32(24), ini: u32(42) };
    if (/\.txt$/i.test(texto(b.subarray(p + 46, p + 46 + largo))) && (!chat || f.real > chat.real)) chat = f;
    p += 46 + largo + u16(30) + u16(32);
  }
  if (!chat) throw Error('zip');
  const ini = chat.ini + 30 + v.getUint16(chat.ini + 26, true) + v.getUint16(chat.ini + 28, true), datos = b.subarray(ini, ini + chat.tam);
  return chat.metodo ? new Response(new Blob([datos]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : texto(datos);
}

// ---- Entender el chat ----
const RAROS = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
const CABECERA = /^[\u200e\u200f\u202a-\u202e]*\[?(\d{1,4})[/.-](\d{1,2})[/.-](\d{1,4}),?\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?(?:\s*([ap])\.?\s?m\.?)?(?:\]\s*|\s+-\s+)([\s\S]*)$/i;
const TIPOS = [
  ['foto', /^(imagen|image|foto|photo) (omitid[ao]|omitted)|<(adjunto|attached): .*photo|^IMG-.*\((archivo adjunto|file attached)\)/i],
  ['video', /^v[ií]deo (omitid[ao]|omitted)|<(adjunto|attached): .*video|^VID-.*\((archivo adjunto|file attached)\)/i],
  ['audio', /^audio (omitid[ao]|omitted)|<(adjunto|attached): .*audio|^(PTT|AUD)-.*\((archivo adjunto|file attached)\)/i],
  ['sticker', /^sticker (omitid[ao]|omitted)|<(adjunto|attached): .*sticker|^STK-.*\((archivo adjunto|file attached)\)/i],
  ['otro', /^(GIF|documento|document|tarjeta de contacto|contact card) (omitid[ao]|omitted)|<(adjunto|attached): |\((archivo adjunto|file attached)\)$/i],
  ['medio', /^<?(multimedia omitido|media omitted)>?$/i],
  ['borrado', /^(eliminaste este mensaje|se eliminó este mensaje|este mensaje fue eliminado|this message was deleted|you deleted this message)/i],
];
const DE_SISTEMA = /\s(añadió|creó|cambió|eliminó|salió|se unió|added|created|changed|removed|left|joined)(?=\s|$)/;

function leerChat(texto) {
  const crudos = []; let ultimo = null;
  for (const linea of texto.split(/\r?\n/)) {
    const m = CABECERA.exec(linea);
    if (!m) { if (ultimo) ultimo.t += '\n' + linea; continue; }
    const resto = m[8], corte = resto.indexOf(': ') < 0 && /:$/.test(resto) ? resto.length - 1 : resto.indexOf(': ');
    ultimo = null;
    if (corte < 1) continue;                                  // aviso del sistema: no lleva autor
    const de = resto.slice(0, corte).replace(RAROS, '').replace(/^~\s*/, '').trim(), t = resto.slice(corte + 2);
    if (!de || DE_SISTEMA.test(de)) continue;
    crudos.push(ultimo = { m, de, t });
  }
  // Día y mes van en distinto orden según el país: lo dice cualquier fecha con un número mayor que 12.
  const mesPrimero = !crudos.some(c => +c.m[1] > 12 && c.m[1].length < 4) && crudos.some(c => +c.m[2] > 12);
  const mensajes = [];
  for (const { m, de, t } of crudos) {
    let [, a, b, c, h, min, seg, ap] = m;
    let [dia, mes, anio] = a.length === 4 ? [c, b, a] : mesPrimero ? [b, a, c] : [a, b, c];
    h = +h; if (ap) h = h % 12 + (ap.toLowerCase() === 'p' ? 12 : 0);
    const limpio = t.replace(RAROS, '').replace(/\s*<(se editó este mensaje|este mensaje fue editado|this message was edited)\.?>\s*$/i, '').trim();
    const tipo = (limpio.length < 160 && TIPOS.find(([, r]) => r.test(limpio)) || ['texto'])[0];
    if (tipo === 'texto' && (/^\u200e/.test(t) || !limpio)) continue;   // aviso del sistema en iPhone
    mensajes.push({ f: new Date(+anio < 100 ? 2000 + +anio : +anio, mes - 1, dia, h, min, seg || 0), de, t: tipo === 'texto' ? limpio : '', tipo });
  }
  return mensajes;
}

// ---- Contar ----
const H = 36e5;
const RISA = /(?:j+[aeiou]+h?){2,}|(?:h+a+){2,}|\bxd+\b|jsjs|😂|🤣|😹/i;
const EMOJI = /\p{Extended_Pictographic}/gu;
const FRASES = {
  quedamos: /a ver si (quedamos|nos vemos|hacemos algo)|(hay|habrá|tenemos|tendríamos) que quedar|a ver cu[aá]ndo quedamos/i,
  saliendo: /\bya (salgo|voy|llego|casi)\b|estoy (saliendo|llegando|de camino|yendo)|en camino|llego tarde|(5|cinco) min/i,
  bizum: /bizum/i,
  seco: /^(ok|oka|okey|okay|vale|va|s[ií]|no|ya|bueno|bien|👍|👌)[.! ]*$/iu,
  gimnasio: /\b(gimnasio|gym|entren(o|ar)|salir a correr)\b/i,
  tarta: /felicidades|feliz cumple/i,
  gracias: /\bgracias\b/i,
  carino: /\b(te|os) (quiero|adoro|echo de menos)\b|❤|😘|🥰|😍|💕/iu,
};
const VACIAS = new Set(`para pero como este esta esto estos estas esos esas porque cuando donde aunque desde hasta entre sobre todo todos toda todas otro otra otros otras mismo misma cada algo alguien nada nadie tengo tiene tienes tienen tenemos estoy estas estamos estan está están eres somos sois sería seria fuera puede puedes puedo podemos pueden podría hace hacer hacen haces hacemos hago hecho dice dices decir dicho dijo creo cree sabe sabes voy vamos vais van iba quiero quiere quieres bien mejor peor mucho mucha muchos muchas poco poca menos siempre nunca ahora luego antes después despues entonces pues bueno buena buenos buenas vale claro venga igual solo sólo también tambien tampoco sino aqui aquí alli allí ahí esa ese eso unos unas ella ellos ellas nosotros vosotros usted mira oye dale osea sea haya habia había hemos habeis habéis tenia tenía parece gente cosa cosas verdad gracias jaja jajaja jajaj jajajaja jajajajaja https http www com ayer mañana hoy días dias vez veces casi nos les los las del que con por una uno más mas muy sin yo tu él ya si sí no ni al se te me le lo la el un de en es ser son era eran fue así asi tan qué cuál cual quien quién cómo cuanto cuánto`.split(/\s+/));

function analizar(mensajes, { desde = 0, hasta = Infinity, nombres = null } = {}) {
  const gente = new Map(), palabras = new Map();
  let ant = null, racha = 0, primero = null, total = 0;
  for (const m of mensajes) {
    if (m.f < desde || m.f >= hasta) continue;
    const nombre = nombres ? nombres.get(m.de) : m.de;
    if (!nombre) continue;
    let s = gente.get(nombre);
    if (!s) gente.set(nombre, s = { nombre, mensajes: 0, racha: 0, largo: 0, buho: 0, gallo: 0, silencio: 0, cierra: 0, abre: 0, audio: 0, foto: 0, risa: 0, comico: 0, emojis: 0, favoritos: new Map(), preguntas: 0, borrado: 0, gritos: 0, enlaces: 0, tiempos: [], ...Object.fromEntries(Object.keys(FRASES).map(k => [k, 0])) });
    total++; primero ||= m.f; s.mensajes++;
    const h = m.f.getHours(), pausa = ant ? m.f - ant.f : 0;
    if (h >= 2 && h < 6) s.buho++; else if (h >= 6 && h < 9) s.gallo++;
    if (s.ultimo) s.silencio = Math.max(s.silencio, m.f - s.ultimo);
    s.ultimo = m.f;
    if (ant) {
      if (pausa >= 10 * H) gente.get(ant.nombre).cierra++;
      if (pausa >= 6 * H) s.abre++;
      else if (ant.nombre !== nombre) s.tiempos.push(pausa);
    }
    racha = ant && ant.nombre === nombre && pausa < H ? racha + 1 : 1; s.racha = Math.max(s.racha, racha);
    if (m.tipo === 'audio') s.audio++;
    else if (m.tipo === 'foto' || m.tipo === 'video' || m.tipo === 'medio') s.foto++;
    else if (m.tipo === 'borrado') s.borrado++;
    if (m.t) {
      const t = m.t, trozos = t.split(/\s+/);
      s.largo = Math.max(s.largo, trozos.length);
      if (RISA.test(t)) { s.risa++; if (ant && ant.nombre !== nombre && !ant.contado && pausa < H) { gente.get(ant.nombre).comico++; ant.contado = true; } }
      for (const e of t.match(EMOJI) || []) { s.emojis++; s.favoritos.set(e, (s.favoritos.get(e) || 0) + 1); }
      if (/\?/.test(t)) s.preguntas++;
      if (/https?:\/\//i.test(t)) s.enlaces++;
      const letras = t.replace(/[^\p{L}]/gu, ''); if (letras.length >= 8 && letras === letras.toUpperCase()) s.gritos++;
      for (const [k, r] of Object.entries(FRASES)) if (r.test(t)) s[k]++;
      for (const p of new Set(t.toLowerCase().match(/\p{L}{4,}/gu) || [])) if (!VACIAS.has(p) && !RISA.test(p)) palabras.set(p, (palabras.get(p) || 0) + 1);
    }
    ant = { nombre, f: m.f };
  }
  for (const s of gente.values()) {
    if (ant) s.silencio = Math.max(s.silencio, ant.f - s.ultimo);
    s.tiempos.sort((a, b) => a - b); s.responde = s.tiempos.length >= 15 ? s.tiempos[s.tiempos.length >> 1] : null;
    s.favorito = [...s.favoritos].sort((a, b) => b[1] - a[1])[0]?.[0] || '';
  }
  return { gente: [...gente.values()].sort((a, b) => b.mensajes - a.mensajes), total, desde: primero, hasta: ant?.f,
    palabras: [...palabras].sort((a, b) => b[1] - a[1]).slice(0, 4) };
}

// ---- Premios ----
const num = n => Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' });
const v1 = (n, uno, varios) => `${num(n)} ${n === 1 ? uno : varios}`;
const rato = ms => { const m = Math.round(ms / 6e4); return m < 1 ? 'menos de un minuto' : m < 60 ? v1(m, 'minuto', 'minutos') : `${Math.floor(m / 60)} h y ${m % 60} min`; };
// El orden manda: los de arriba salen antes.
const PREMIOS = [
  ['quedamos', 'El «A ver si quedamos»', 'Y aquí seguimos, sin quedar.', s => s.quedamos, 2, s => `Lo propuso ${v1(s.quedamos, 'vez', 'veces')}`],
  ['matachats', 'El Matachats', 'Habla, y ya no habla nadie más.', s => s.cierra, 3, s => `Dejó el grupo en silencio más de 10 horas ${v1(s.cierra, 'vez', 'veces')}`],
  ['saliendo', 'El «Ya estoy saliendo»', 'Estaba en la ducha.', s => s.saliendo, 2, s => `Dijo que salía o llegaba ${v1(s.saliendo, 'vez', 'veces')}`],
  ['metralleta', 'La Metralleta', 'Para quien escribe. Una palabra. En cada. Mensaje.', s => s.racha, 6, s => `${num(s.racha)} mensajes seguidos sin que contestara nadie`],
  ['cobrador', 'El Cobrador', 'Nunca olvida una cena. Ni quién la pagó.', s => s.bizum, 2, s => `Nombró el bizum ${v1(s.bizum, 'vez', 'veces')}`],
  ['fantasma', 'El Fantasma', 'Está en el grupo. O eso pone.', s => Math.floor(s.silencio / (24 * H)), 5, s => `${num(Math.floor(s.silencio / (24 * H)))} días seguidos sin decir nada`],
  ['podcast', 'El Podcast', 'Podía escribirlo. Prefirió contarlo.', s => s.audio, 5, s => `${num(s.audio)} audios`],
  ['testamento', 'El Testamento', 'Para el mensaje que todos vimos y nadie leyó entero.', s => s.largo, 40, s => `Un solo mensaje de ${num(s.largo)} palabras`],
  ['buho', 'El Búho', 'Escribe cuando el resto ya está durmiendo.', s => s.buho, 5, s => `${num(s.buho)} mensajes entre las 2 y las 6 de la mañana`],
  ['luego', 'El «Luego te digo»', 'Luego no dijo nada.', s => s.responde, 6e5, s => `Suele tardar ${rato(s.responde)} en contestar`],
  ['arrepentido', 'El Arrepentido', 'Lo borró. Pero todos vimos que lo borró.', s => s.borrado, 3, s => `${num(s.borrado)} mensajes borrados`],
  ['comico', 'El Cómico', 'El grupo se ríe con esta persona. Con, no de.', s => s.comico, 5, s => `Hizo reír al grupo ${num(s.comico)} veces`],
  ['rayo', 'El Rayo', 'Contesta antes de que acabes de escribir.', s => s.responde === null ? null : -s.responde, -3e5, s => `Suele tardar ${rato(s.responde)} en contestar`],
  ['seco', 'El Seco', 'Vale.', s => s.seco, 5, s => `${num(s.seco)} respuestas de una sola palabra`],
  ['gimnasio', 'El «El lunes empiezo»', 'No dijo qué lunes.', s => s.gimnasio, 3, s => `Nombró el gimnasio ${num(s.gimnasio)} veces`],
  ['jeroglifico', 'El Jeroglífico', '¿Palabras? ¿Para qué?', s => s.emojis, 20, s => `${num(s.emojis)} emojis. El que más, ${s.favorito}`],
  ['risa', 'La Risa Floja', 'Se ríe de todo. También de lo que no tenía gracia.', s => s.risa, 10, s => `${num(s.risa)} mensajes con carcajada`],
  ['interrogatorio', 'El Interrogatorio', 'Más preguntas que la declaración de la renta.', s => s.preguntas, 10, s => `${num(s.preguntas)} mensajes preguntando algo`],
  ['paparazzi', 'El Paparazzi', 'Si no hay foto, no ha pasado.', s => s.foto, 10, s => `${num(s.foto)} fotos y vídeos`],
  ['telediario', 'El Telediario', 'Enlaces que nadie pidió y casi nadie abrió.', s => s.enlaces, 5, s => `${num(s.enlaces)} enlaces`],
  ['megafono', 'El Megáfono', 'NO HACE FALTA GRITAR.', s => s.gritos, 3, s => `${num(s.gritos)} mensajes en mayúsculas`],
  ['rompehielos', 'El Rompehielos', 'Resucita el grupo cuando ya olía.', s => s.abre, 5, s => `Abrió conversación ${num(s.abre)} veces tras horas de silencio`],
  ['gallo', 'El Gallo', 'Da los buenos días cuando aún son malas noches.', s => s.gallo, 5, s => `${num(s.gallo)} mensajes antes de las 9`],
  ['tarta', 'La Tarta', 'No se le pasa un cumpleaños.', s => s.tarta, 3, s => `${num(s.tarta)} felicitaciones`],
  ['achuchon', 'El Achuchón', 'Reparte cariño sin que nadie se lo pida.', s => s.carino, 5, s => `${num(s.carino)} mensajes con cariño`],
  ['educado', 'El Bien Educado', 'En su casa estarán orgullosos.', s => s.gracias, 5, s => `Dio las gracias ${num(s.gracias)} veces`],
].map(([id, nombre, guion, valor, minimo, dato], orden) => ({ id, nombre, guion, valor, minimo, dato, orden }));

// Decide el programa. Los ganadores salen de los datos; lo que se elige es qué premios se dan, para que gane cuanta más gente mejor.
function programa(a, maximo = 13) {
  const opciones = [];
  for (const p of PREMIOS) {
    const r = a.gente.filter(s => { const v = p.valor(s); return v !== null && (v > 0 || p.id === 'rayo'); }).sort((x, y) => p.valor(y) - p.valor(x) || y.mensajes - x.mensajes);
    if (!r.length || p.valor(r[0]) < p.minimo) continue;
    // Si solo hay una persona posible, sale nominada tres veces.
    const nominados = r.length > 1 ? r.slice(0, 4).map(s => s.nombre).sort((x, y) => x.localeCompare(y, 'es')) : [r[0].nombre, r[0].nombre, r[0].nombre];
    opciones.push({ ...p, gana: r[0].nombre, nominados, cifra: p.dato(r[0]) });
  }
  const lleva = {}, pases = [];
  while (pases.length < maximo) {
    const p = opciones.filter(o => (lleva[o.gana] || 0) < 3).sort((x, y) => (lleva[x.gana] || 0) - (lleva[y.gana] || 0) || x.orden - y.orden)[0];
    if (!p) break;
    opciones.splice(opciones.indexOf(p), 1); lleva[p.gana] = (lleva[p.gana] || 0) + 1; pases.push(p);
  }
  if (a.palabras.length > 1 && a.palabras[0][1] >= 10) pases.push({ id: 'palabra', nombre: 'La Palabra del Año', guion: 'Este grupo la ha gastado de tanto usarla.', gana: `«${a.palabras[0][0]}»`,
    nominados: a.palabras.map(p => `«${p[0]}»`).sort((x, y) => x.localeCompare(y, 'es')), cifra: `Sale en ${num(a.palabras[0][1])} mensajes` });
  if (a.gente.length > 1) {
    const tope = k => Math.max(1, ...a.gente.map(s => s[k])), nota = s => s.mensajes / tope('mensajes') + s.abre / tope('abre') + s.comico / tope('comico');
    const r = [...a.gente].sort((x, y) => nota(y) - nota(x));
    pases.push({ id: 'oro', nombre: 'El Bocadillo de Oro', guion: 'El gran premio. Para el alma del grupo.', gana: r[0].nombre, nominados: r.slice(0, 4).map(s => s.nombre).sort((x, y) => x.localeCompare(y, 'es')),
      cifra: `${num(r[0].mensajes)} mensajes, ${v1(r[0].abre, 'conversación abierta', 'conversaciones abiertas')} y ${v1(r[0].comico, 'carcajada provocada', 'carcajadas provocadas')}` });
  }
  const conPremio = new Set(pases.map(p => p.gana));
  return { pases, chopped: a.gente.filter(s => !conPremio.has(s.nombre)).map(s => s.nombre) };
}

if (typeof module !== 'undefined') module.exports = { textoDe, leerChat, analizar, programa, PREMIOS, num };
