// Compartido por las tres apps. Se edita aquí y se copia con: node herramientas/copiar.mjs
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const leer = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacén: se pierde al cerrar */ } };

function aviso(texto) {
  let a = $('#aviso');
  if (!a) { a = document.createElement('div'); a.id = 'aviso'; a.setAttribute('role', 'status'); document.body.append(a); }
  a.textContent = texto; a.classList.add('ver');
  clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove('ver'), 3500);
}

// ---- Versión de pago ----
// CODIGOS (codigos.js) guarda solo la huella de cada código, no el código.
// shortcut: quien sepa programar puede saltárselo; pasar a claves con servidor cuando haya ventas que proteger.
const Pro = {
  clave: APP.id + '.pro',
  dato: null,
  activo() {
    const d = this.dato ||= leer(this.clave, null);
    return !!d && (!d.hasta || Date.now() < d.hasta);
  },
  async activar(codigo) {
    const limpio = codigo.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(APP.id + limpio));
    const huella = [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 24);
    if (!CODIGOS.includes(huella)) return false;
    this.dato = { hasta: APP.dias ? Date.now() + APP.dias * 864e5 : 0 };
    guardar(this.clave, this.dato);
    return true;
  },
};

// ---- Ventanas ----
function ventana(html) {
  const d = document.createElement('dialog');
  d.className = 'ventana';
  d.innerHTML = `<button class="cerrar" aria-label="Cerrar">×</button>${html}`;
  d.querySelector('.cerrar').onclick = () => d.close();
  d.onclick = e => { if (e.target === d) d.close(); };
  d.onclose = () => d.remove();
  document.body.append(d); d.tabIndex = -1; d.style.outline = 'none'; d.showModal(); d.focus(); // si no, el iPhone marca la X al abrir
  return d;
}

function pedirCodigo(alAbrir) {
  const d = ventana(`<h2>${esc(APP.oferta.titulo)}</h2>
    <ul>${APP.oferta.incluye.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    ${APP.oferta.enlace
      ? `<a class="boton" href="${esc(APP.oferta.enlace)}" target="_blank" rel="noopener">Comprar por ${esc(APP.oferta.precio)}</a>`
      : `<p class="nota">Precio previsto: ${esc(APP.oferta.precio)}. Todavía no está a la venta.</p>`}
    <form><label for="codigo">¿Ya tienes código?</label>
      <div class="fila"><input id="codigo" autocomplete="off" autocapitalize="characters" placeholder="${esc(APP.oferta.ejemplo)}"><button class="boton">Abrir</button></div>
      <p class="error" role="alert"></p></form>`);
  d.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    if (await Pro.activar(d.querySelector('input').value)) { d.close(); aviso('Versión completa abierta'); alAbrir(); }
    else d.querySelector('.error').textContent = 'Ese código no vale. Míralo bien: son letras y números.';
  };
}

// ---- Sacar archivos: hoja de compartir del móvil, descarga de Claude o descarga normal ----
const descargasClaude = Promise.resolve(self.claude?.use?.('downloads')).catch(() => null);
async function compartir(archivo, texto) {
  try {
    if (navigator.canShare?.({ files: [archivo] })) { await navigator.share({ files: [archivo], text: texto }); return true; }
  } catch (e) { if (e.name === 'AbortError') return true; }
  return bajar(archivo);
}
async function bajar(archivo) {
  const d = self.claude?.use ? await Promise.race([descargasClaude, new Promise(r => setTimeout(r, 1500, null))]) : null;
  if (self.claude?.use) {
    try { if (d) { await d.save({ filename: archivo.name, data: archivo }); return true; } } catch { /* lo ha cancelado */ }
    return false;
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(archivo), download: archivo.name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
  return true;
}
const aBlob = lienzo => new Promise(r => lienzo.toBlob(r, 'image/png'));

// Enseña la imagen ya hecha: así «Compartir» responde al toque y, si el navegador no deja, se guarda manteniendo pulsado.
async function mostrarImagen(lienzo, nombre, texto) {
  const archivo = new File([await aBlob(lienzo)], nombre, { type: 'image/png' });
  const url = URL.createObjectURL(archivo);
  const d = ventana(`<img src="${url}" alt="${esc(texto)}"><button class="boton">Compartir imagen</button>
    <p class="nota">Si no se abre nada, mantén pulsada la imagen y elige guardar o compartir.</p>`);
  d.addEventListener('close', () => URL.revokeObjectURL(url));
  d.querySelector('.boton').onclick = async () => { if (!await compartir(archivo, texto)) aviso('Mantén pulsada la imagen para guardarla'); };
}

// Sin internet: solo en la web propia (dentro de Claude no hay service worker).
if ('serviceWorker' in navigator && !self.claude && location.protocol.startsWith('http')) navigator.serviceWorker.register(APP.sw || 'sw.js').catch(() => {});
