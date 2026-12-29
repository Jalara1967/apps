// Deja las tres carpetas listas para publicar: copia lo común, crea los sw.js, las páginas por comunidad y el mapa del sitio.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const WEB = 'https://jalara1967.github.io/apps/';
const personales = ['mi-dinero', 'gimnasio']; // sin portada ni mapa del sitio
const apps = ['puentazo', 'bocadillos', 'cuadralo', ...personales].filter(a => existsSync(`${a}/index.html`));
const urls = [WEB];

// ---- Puentazo: tabla y una página por comunidad ----
if (apps.includes('puentazo')) {
  const P = createRequire(import.meta.url)('../puentazo/logica.js');
  const persona = r => P.preparar({ region: r, trabaja: [1, 1, 1, 1, 1, 0, 0], dias: 22 });
  const filas = Object.entries(P.REGIONES).map(([k, [n]]) => { const [m] = P.mejores(persona(k), 1); return `<tr><td><a href="${k}/">${n}</a></td><td>${m.coste[0]}</td><td>${m.dias}</td><td>${P.tramo(m)}</td></tr>`; });
  const base = readFileSync('puentazo/index.html', 'utf8').replace(/<!--TABLA-->[\s\S]*<!--\/TABLA-->/, `<!--TABLA-->${filas.join('')}<!--/TABLA-->`);
  writeFileSync('puentazo/index.html', base);
  for (const [k, [n]] of Object.entries(P.REGIONES)) {
    const p = persona(k), [m] = P.mejores(p, 1), que = `pide ${m.coste[0]} días y descansa ${m.dias}`;
    const lista = [...p.festivos].filter(([i]) => i < 365).sort((a, b) => a[0] - b[0]).map(([i, f]) => `<li><b>${P.corta(i)} de ${P.MESES[P.fecha(i).getUTCMonth()]}</b> ${f}</li>`).join('');
    const cambios = [
      ['<html lang="es">', `<html lang="es" data-region="${k}">`],
      ['<title>Puentazo 2027</title>', `<title>Puentes 2027 en ${n}: ${que}</title>`],
      [/<meta name="description" content="[^"]*">/, `<meta name="description" content="Festivos y puentes de 2027 en ${n}. El mejor: ${que}, del ${P.tramo(m)}. Calcula el tuyo gratis, también si trabajas sábados.">\n<link rel="canonical" href="${WEB}puentazo/${k}/">\n<base href="../">`],
      [/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${n} 2027: ${que}">`],
      [/<h1 id="titular">[^<]*/, `<h1 id="titular">Pides ${m.coste[0]} días y descansas ${m.dias}`],
      ['<p id="detallePortada"></p>', `<p id="detallePortada">${P.nombre(m, p.festivos)}: del ${P.tramo(m)}</p>`],
      [/<h2 id="tituloFestivos">[^<]*/, `<h2 id="tituloFestivos">Festivos de 2027 en ${n}`],
      ['<ul id="listaFestivos"></ul>', `<ul id="listaFestivos">${lista}</ul>`],
    ];
    let html = base;
    for (const [a, b] of cambios) { if (html.search(a) < 0) throw Error(`No encuentro ${a} en puentazo/index.html`); html = html.replace(a, () => b); }
    mkdirSync(`puentazo/${k}`, { recursive: true }); writeFileSync(`puentazo/${k}/index.html`, html);
    urls.push(`${WEB}puentazo/${k}/`);
  }
}

for (const a of apps) {
  copyFileSync('comun.js', `${a}/comun.js`);
  const archivos = readdirSync(a).filter(f => /\.(html|css|js|png|webmanifest)$/.test(f) && f !== 'sw.js' && f !== 'og.png').sort();
  const v = createHash('sha256'); for (const f of archivos) v.update(readFileSync(`${a}/${f}`));
  writeFileSync(`${a}/sw.js`, `// Lo crea herramientas/preparar.mjs. Guarda la app para que abra sin internet y la renueva por detrás.
const V = '${a}-${v.digest('hex').slice(0, 10)}', ARCHIVOS = ${JSON.stringify(['./', ...archivos])};
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('${a}-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then(async c => {
    const guardado = await c.match(e.request, { ignoreSearch: true });
    const red = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (guardado) { e.waitUntil(red.catch(() => {})); return guardado; }
    return red.catch(() => c.match('./'));
  }));
});
`);
  if (!personales.includes(a)) urls.splice(1, 0, `${WEB}${a}/`);
}
// Las calculadoras son páginas sueltas: ni se instalan ni guardan nada.
urls.push(`${WEB}calculadoras/`, ...readdirSync('calculadoras', { withFileTypes: true }).filter(d => d.isDirectory()).map(d => `${WEB}calculadoras/${d.name}/`));
writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
console.log(`Listo: ${apps.join(', ')} y ${urls.length} páginas en el mapa del sitio.`);
