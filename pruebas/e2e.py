"""Prueba las apps como un iPhone: sin errores, bloqueo y desbloqueo de lo de pago, imagen para compartir y sin internet.
Uso: python3 pruebas/e2e.py [puentazo bocadillos cuadralo]   (necesita Playwright y Chrome)"""
import asyncio, base64, functools, http.server, pathlib, re, sys, threading, traceback
from playwright.async_api import async_playwright, expect

RAIZ = pathlib.Path(__file__).resolve().parent.parent
FOTOS = pathlib.Path('/tmp/fotos'); FOTOS.mkdir(exist_ok=True)
CODIGOS = {}
for bloque in (RAIZ.parent / 'codigos-PRIVADO.txt').read_text().split('\n\n')[1:]:
    app, *cs = bloque.split(); CODIGOS[app] = cs

class Mudo(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
servidor = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Mudo, directory=str(RAIZ)))
threading.Thread(target=servidor.serve_forever, daemon=True).start()
WEB = f'http://localhost:{servidor.server_port}/'

async def abrir(b, app, **op):
    c = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='es-ES', accept_downloads=True, **op)
    g = await c.new_page(); g.errores = []
    g.on('pageerror', lambda e: g.errores.append(str(e)))
    g.on('console', lambda m: g.errores.append(m.text) if m.type == 'error' and 'ERR_INTERNET_DISCONNECTED' not in m.text else None)
    await g.goto(WEB + app + '/'); return c, g

async def sin_desbordes(g, donde):
    for ancho in (360, 390, 768, 1280):
        await g.set_viewport_size({'width': ancho, 'height': 844}); await g.wait_for_timeout(60)
        real = await g.evaluate('document.documentElement.scrollWidth')
        assert real <= ancho, f'{donde}: a {ancho}px se sale ({real}px)'
    await g.set_viewport_size({'width': 390, 'height': 844})

async def guardar_imagen(g, nombre):
    img = g.locator('dialog img'); await expect(img).to_be_visible()
    d = await img.evaluate("async i => { const b = await (await fetch(i.src)).blob(); return await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); }")
    (FOTOS / nombre).write_bytes(base64.b64decode(d.split(',')[1])); assert (FOTOS / nombre).stat().st_size > 20000
    await g.locator('dialog .cerrar').click()

async def desbloquear(g, app, boton):
    await boton.click()
    await g.fill('#codigo', 'NO-VALE-1234'); await g.locator('dialog form button').click()
    await expect(g.locator('dialog .error')).to_contain_text('no vale')
    await g.fill('#codigo', CODIGOS[app][0].lower()); await g.locator('dialog form button').click()
    await expect(g.locator('dialog')).to_have_count(0)

async def sin_internet(c, g, prueba):
    await g.evaluate('navigator.serviceWorker.ready.then(() => 1)')
    await g.wait_for_function("caches.keys().then(async k => k.length && (await (await caches.open(k[0])).keys()).length > 5)")
    await c.set_offline(True); await g.reload(); await prueba(g); await c.set_offline(False)

async def puentazo(b):
    c, g = await abrir(b, 'puentazo')
    await expect(g.locator('#titular')).to_have_text('Pides 3 días y descansas 10')
    await expect(g.locator('#salidas .salida')).to_have_count(5)
    await sin_desbordes(g, 'puentazo')
    # cambiar ajustes cambia el resultado y se recuerda
    await g.select_option('#region', 'cataluna'); await expect(g.locator('#titular')).to_have_text('Pides 3 días y descansas 9')
    await g.locator('#trabaja label').nth(5).click(); await g.locator('#vetados label').nth(0).click()
    assert 'Reyes' not in (await g.locator('#salidas').inner_text())
    antes = await g.locator('#resumen').inner_text(); await g.reload(); await expect(g.locator('#resumen')).to_have_text(antes)
    # compartir gratis; pareja y calendario, de pago
    await g.locator('#compartir').click(); await guardar_imagen(g, 'puentazo.png')
    await expect(g.locator('#salidas2 .salida')).to_have_count(0); await expect(g.locator('#resumen2')).to_contain_text('Podéis coincidir')
    await desbloquear(g, 'puentazo', g.locator('#abrir'))
    n = await g.locator('#salidas2 .salida').count(); assert n > 0
    await g.reload(); await expect(g.locator('#salidas2 .salida')).to_have_count(n)
    async with g.expect_download() as d: await g.locator('#exportar').click()
    ics = pathlib.Path(await (await d.value).path()).read_bytes().decode(); assert ics.count('BEGIN:VEVENT') == await g.locator('#salidas .salida').count()
    # página propia de una comunidad
    await g.goto(WEB + 'puentazo/galicia/'); await expect(g.locator('#region')).to_have_value('galicia'); assert 'Galicia' in await g.title()
    await g.goto(WEB + 'puentazo/')
    await sin_internet(c, g, lambda g: expect(g.locator('#salidas .salida').first).to_be_visible())
    assert not g.errores, g.errores; await c.close()

async def bocadillos(b):
    c, g = await abrir(b, 'bocadillos')
    await sin_desbordes(g, 'bocadillos')
    async def premio(n=1):
        for _ in range(n):
            await g.locator('[data-ir]').click(); await g.locator('[data-sobre]').click(); await expect(g.locator('.ganador')).to_be_visible(timeout=4000)
    # archivo que no es un chat
    await g.set_input_files('#archivo', files=[{'name': 'foto.zip', 'mimeType': 'application/zip', 'buffer': b'PK\x03\x04nada'}]); await expect(g.locator('#fallo')).to_contain_text('No puedo leer')
    # chat de verdad en .zip, como lo saca el iPhone
    import io, zipfile
    texto = await g.evaluate('chatDeEjemplo()'); z = io.BytesIO()
    with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as f: f.writestr('_chat.txt', texto)
    await g.set_input_files('#archivo', files=[{'name': 'WhatsApp Chat - Los Panas.zip', 'mimeType': 'application/zip', 'buffer': z.getvalue()}])
    await expect(g.locator('#grupo')).to_have_value('Los Panas'); await expect(g.locator('#gente li')).to_have_count(8)
    await sin_desbordes(g, 'casting')
    fila = g.locator('#gente li[data-de="Paco"]'); await fila.locator('.n').fill('<b>Paco</b> de la O')
    await g.locator('#empezar').click(); await expect(g.locator('#escena')).to_contain_text('Los Panas')
    await premio(4); await sin_desbordes(g, 'ganador')
    await g.locator('[data-diploma]').click(); await guardar_imagen(g, 'diploma-gratis.png')
    # aquí se acaba lo gratis
    await g.locator('[data-ir]').click(); await expect(g.locator('#escena')).to_contain_text('Quedan 11 sobres')
    await g.locator('[data-palmares]').click(); await guardar_imagen(g, 'palmares-gratis.png')
    await desbloquear(g, 'bocadillos', g.locator('[data-comprar]'))
    await g.locator('[data-sobre]').click(); await expect(g.locator('.ganador')).to_be_visible(timeout=4000)
    vistos = 5
    while await g.locator('[data-ir]').inner_text() != 'Cerrar la gala':
        await g.locator('[data-ir]').click()
        if await g.locator('.chopped').count(): assert '<b>Paco</b> de la O' in await g.locator('#escena').inner_text(); await sin_desbordes(g, 'chopped'); continue
        await g.locator('[data-sobre]').click(); await expect(g.locator('.ganador')).to_be_visible(timeout=4000); vistos += 1
    assert vistos == 15, vistos
    await g.locator('[data-diploma="oro"]').click(); await guardar_imagen(g, 'diploma-oro.png')
    await g.locator('[data-ir]').click(); await expect(g.locator('.lista.dip li')).to_have_count(15); await sin_desbordes(g, 'fin')
    await g.locator('[data-palmares]').click(); await guardar_imagen(g, 'palmares.png')
    # sigue abierta al volver, y va en modo avión
    async def otra(g):
        await g.locator('#demo').click(); await g.locator('[data-ir]').click(); await g.locator('[data-sobre]').click(); await expect(g.locator('.ganador')).to_be_visible(timeout=4000)
        assert await g.evaluate("escenas.at(-1).t") == 'fin'
    await sin_internet(c, g, otra)
    assert not g.errores, g.errores; await c.close()

async def cuadralo(b):
    c, g = await abrir(b, 'cuadralo')
    legal = "Object.values(corregir(caso(), e.filas).personas).every(p => p.avisos.every(a => a.nivel !== 'mal'))"
    await expect(g.locator('#tabla tbody tr')).to_have_count(5); assert await g.evaluate(legal)
    await sin_desbordes(g, 'cuadralo')
    async def pone(persona, dia, turno):
        await g.locator('#tabla tbody tr').nth(persona).locator('.ficha').nth(dia).click(); await g.locator('.elige button', has_text=turno).click(); await expect(g.locator('dialog')).to_have_count(0)
    async def cuadra():
        await g.locator('#cuadrar').click(); await expect(g.locator('#cuadrar')).to_have_text('Cuadrar otra vez', timeout=8000)
    # un cambio a mano que rompe la ley se marca en rojo y se respeta al cuadrar
    await pone(0, 0, 'Noche'); await pone(0, 1, 'Mañana')
    await expect(g.locator('#notas')).to_contain_text('Lucía: entre el lunes y el martes hay 9 h de descanso'); await expect(g.locator('td.mal')).to_have_count(2)
    await g.screenshot(path=str(FOTOS / 'cuadralo-rojo.png'))
    await cuadra(); assert await g.evaluate("e.filas[e.gente[0].id].slice(0, 2).join()") == 't1,t0'
    await pone(0, 1, 'Que decida'); await cuadra(); assert await g.evaluate(legal); await expect(g.locator('td.mal')).to_have_count(0)
    await g.locator('#mandar').click(); await guardar_imagen(g, 'cuadrante-gratis.png')
    # la sexta persona es de pago
    await g.locator('#siguiente').click(); await expect(g.locator('dialog')).to_contain_text('49 €'); await g.locator('dialog .cerrar').click()
    await desbloquear(g, 'cuadralo', g.locator('#mas')); await expect(g.locator('#equipo .persona')).to_have_count(6)
    await g.locator('.persona[open] [data-k=nombre]').fill('Eva <i>'); await g.locator('.persona[open] [data-k=horas]').fill('30'); await g.locator('.persona[open] [data-k=horas]').blur()
    await expect(g.locator('#tabla tbody tr').nth(5)).to_contain_text('Eva <i>')
    # encadena semanas sin romper el descanso del domingo al lunes
    for _ in range(3):
        antes = await g.evaluate('e.lunes'); await g.locator('#siguiente').click(); await expect(g.locator('#cuadrar')).to_have_text('Cuadrar otra vez', timeout=8000)
        assert await g.evaluate('e.lunes') > antes and await g.evaluate('Object.keys(caso().antes).length') == 6; assert await g.evaluate(legal)
    async with g.expect_download() as d: await g.locator('#excel').click()
    csv = pathlib.Path(await (await d.value).path()).read_text('utf-8-sig').splitlines(); assert len(csv) == 7 and csv[0].startswith('"Persona";"lunes'), csv[0]
    async with g.expect_download() as d: await g.locator('#copia').click()
    copia = pathlib.Path(await (await d.value).path()).read_bytes()
    await g.locator('#equipo .persona').nth(5).locator('[data-quitar]').click(); await expect(g.locator('#tabla tbody tr')).to_have_count(5)
    await g.set_input_files('#cargar', files=[{'name': 'x.json', 'mimeType': 'application/json', 'buffer': b'{"gente":[]}'}]); await expect(g.locator('#aviso')).to_contain_text('no es una copia')
    await g.set_input_files('#cargar', files=[{'name': 'c.json', 'mimeType': 'application/json', 'buffer': copia}]); await expect(g.locator('#tabla tbody tr')).to_have_count(6)
    # negocio nuevo con turno partido
    await g.locator('#nuevo').click(); await g.select_option('#tipo', 'comidas'); await g.fill('#como', 'Casa Pepa'); await g.fill('#cuantos', '8'); await g.locator('dialog form button').click()
    await expect(g.locator('#cuadrar')).to_have_text('Cuadrar otra vez', timeout=8000); await expect(g.locator('#negocio')).to_have_text('Casa Pepa'); assert await g.evaluate(legal); await sin_desbordes(g, 'partido')
    await g.locator('#mandar').click(); await guardar_imagen(g, 'cuadrante-partido.png')
    await g.evaluate("document.querySelectorAll('.persona')[0].open = true"); await sin_desbordes(g, 'ajustes abiertos')
    # mi turno
    await g.locator('.tira a').nth(1).click(); await expect(g.locator('#veredicto')).to_contain_text('No cumple la norma general'); await sin_desbordes(g, 'mi turno')
    await expect(g.locator('#mensaje')).to_contain_text('Entre el lunes y el martes hay 9 h')
    await g.locator('#compartir').click(); await guardar_imagen(g, 'mi-turno.png')
    await g.fill('#de-1', '12:00'); await g.fill('#a-1', '20:00'); await g.locator('#a-1').blur(); await expect(g.locator('#veredicto')).to_contain_text('Cumple la norma general'); await expect(g.locator('#carta')).to_be_hidden()
    await g.locator('#partido').click(); await g.locator('#dos').click(); await expect(g.locator('#horario input[type=time]')).to_have_count(56); await sin_desbordes(g, 'mi turno partido')
    async def otra(g):
        await expect(g.locator('#mi-turno h1')).to_be_visible(); await g.goto(WEB + 'cuadralo/'); await expect(g.locator('#tabla tbody tr')).to_have_count(8)
    await sin_internet(c, g, otra)
    assert not g.errores, g.errores; await c.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--disable-background-networking', '--disable-component-update'])
        mal = 0
        for app in sys.argv[1:] or ['puentazo', 'bocadillos', 'cuadralo']:
            try: await globals()[app](b); print('BIEN', app)
            except Exception as e: mal += 1; print('FALLA', app, type(e).__name__, str(e)[:700], '| línea', [x.lineno for x in traceback.extract_tb(e.__traceback__) if x.filename.endswith('e2e.py')])
        await b.close(); sys.exit(mal)
if __name__ == '__main__': asyncio.run(main())
