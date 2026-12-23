"""Prueba las apps como un iPhone: sin errores, bloqueo y desbloqueo de lo de pago, imagen para compartir y sin internet.
Uso: python3 pruebas/e2e.py [puentazo bocadillos cuadralo mi_dinero gimnasio]   (necesita Playwright y Chrome)"""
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

CSV_TR = """"datetime","date","account_type","category","type","asset_class","name","symbol","shares","price","amount","fee","tax","currency","original_amount","original_currency","fx_rate","description","transaction_id","counterparty_name","counterparty_iban","payment_reference","mcc_code"
"2026-09-01T10:00:00Z","2026-09-01","DEFAULT","CASH","TRANSFER_INBOUND","","","","","","2000.000000","","","EUR","","","","x","t1","Empresa","","",""
"2026-09-05T10:00:00Z","2026-09-05","DEFAULT","TRADING","BUY","FUND","ETF Mundo","IE2","10.0000000000","100.0000000000","-1000.00","-1.00","","EUR","","","","x","t2","","","",""
"2026-11-20T10:00:00Z","2026-11-20","DEFAULT","CASH","CARD_TRANSACTION","","KIOSCO 12","","","","-7.000000","","","EUR","","","","x","t5","","","","5999"
"2026-12-05T10:00:00Z","2026-12-05","DEFAULT","CASH","CARD_TRANSACTION","","<img src=x onerror=window.malo=1>","","","","-20.000000","","","EUR","","","","x","t3","","","","5813"
"2026-12-06T10:00:00Z","2026-12-06","DEFAULT","CASH","CARD_TRANSACTION","","PLATAFORMA P2P","","","","-100.000000","","","EUR","","","","x","t4","","","","6012"
"2026-12-07T10:00:00Z","2026-12-07","DEFAULT","CASH","CARD_TRANSACTION","","KIOSCO 7","","","","-3.500000","","","EUR","","","","x","t6","","","","5999"
""".encode()

async def mi_dinero(b):
    fuera = []
    c = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='es-ES', timezone_id='Europe/Madrid', accept_downloads=True)
    await c.clock.install(time='2026-12-23T19:30:00+01:00'); c.on('request', lambda r: fuera.append(r.url) if not r.url.startswith((WEB, 'data:', 'blob:')) else None)
    g = await c.new_page(); g.errores = []; g.on('pageerror', lambda e: g.errores.append(str(e))); g.on('console', lambda m: g.errores.append(m.text) if m.type == 'error' and 'ERR_INTERNET_DISCONNECTED' not in m.text else None)
    await g.goto(WEB + 'mi-dinero/')
    v, grande, d = g.locator('#vista'), g.locator('#vista .grande .precio'), g.locator('dialog')
    async def ir(s): await g.locator(f'nav a[href="#{s}"]').click()
    async def teclea(t): [await g.locator(f'[data-k="{k}"]').click() for k in t]
    async def subir(datos): await g.set_input_files('#archivo', files=[{'name': 'x.csv', 'mimeType': 'text/csv', 'buffer': datos}])
    # primera vez: avisa de lo que falta y calcula la fecha
    await g.fill('#sueldo', '1500'); await g.fill('#fijos', '400'); await g.fill('#invertir', '1200'); await v.locator('.boton').click(); await expect(v.locator('.error')).to_contain_text('suman más de lo que cobras')
    await g.fill('#invertir', '400'); await expect(v.locator('.queda')).to_contain_text('700,00'); await v.locator('.boton').click(); await expect(v.locator('.error')).to_contain_text('naciste')
    await g.fill('#nace', '1995-03'); await g.fill('#tengo', '10.000'); await g.fill('#vivir', '100'); await expect(v.locator('.queda')).to_contain_text('menos que tus gastos fijos'); await g.fill('#vivir', '1000'); await expect(v.locator('.queda')).not_to_contain_text('menos que tus gastos fijos'); await sin_desbordes(g, 'primera vez'); await v.locator('.boton').click()
    await expect(grande).to_have_text('700,00€'); await g.reload(); await expect(grande).to_have_text('700,00€')
    # un gasto: teclear, tocar dónde y ya; deshacer; el mismo dos veces sale en «lo de siempre»
    async def cafe():
        await g.locator('#apuntar').click(); await teclea('12,509⌫⌫'); await expect(d.locator('.tecleado')).to_have_text('12,00€'); await teclea('⌫⌫'); await teclea('0'); await expect(d.locator('.tecleado')).to_have_text('10,00€'); await g.fill('dialog [name=n]', 'Cena'); await d.locator('[data-c=bares]').click(); await expect(d).to_have_count(0)
    await g.locator('#apuntar').click(); await expect(d).to_be_focused(); await d.locator('[data-c=super]').click(); await expect(d.locator('.error')).to_contain_text('importe'); await d.locator('.cerrar').click()
    await cafe(); await expect(grande).to_have_text('690,00€'); await g.locator('#deshacer button').click(); await expect(grande).to_have_text('700,00€')
    await cafe(); await cafe(); await expect(grande).to_have_text('680,00€'); await v.locator('[data-siempre]').click(); await expect(grande).to_have_text('670,00€'); await sin_desbordes(g, 'mes')
    # cambiar y borrar
    await v.locator('[data-gasto]').first.click(); await expect(d.locator('[aria-pressed=true]')).to_have_text('Bares'); await teclea('⌫⌫'); await teclea('25'); await d.locator('[data-c=copas]').click(); await expect(grande).to_have_text('655,00€')
    await v.locator('[data-gasto]').filter(has_text='Copas').click(); await d.locator('#borrar').click(); await expect(grande).to_have_text('680,00€'); await g.locator('#deshacer button').click(); await expect(grande).to_have_text('655,00€')
    # pasarse del mes lo dice
    await g.locator('#apuntar').click(); await teclea('700'); await d.locator('[data-c=compras]').click(); await expect(v.locator('.mal')).to_contain_text('Te has pasado'); await expect(grande).to_have_text('45,00€'); await g.locator('#deshacer button').click(); await expect(v.locator('.mal')).to_have_count(0)
    # dinero extra, con horas
    await ir('extra'); await g.locator('#apuntar').click(); await teclea('60'); await g.fill('dialog [name=h]', '4'); await d.locator('[data-s="0"]').click()
    await expect(grande).to_have_text('60,00€'); await expect(v.locator('.unidad')).to_contain_text('Te faltan 440,00'); await expect(v.locator('.unidad')).to_contain_text('30 horas de Evaluar IA'); await sin_desbordes(g, 'extra')
    await g.locator('#apuntar').click(); await teclea('40'); await g.fill('dialog [name=n]', 'Vecina'); await d.locator('form button').click(); await expect(grande).to_have_text('100,00€')
    # préstamo: fechas, aviso y vuelta con intereses
    await ir('invertido'); await expect(grande).to_have_text('10.000,00€'); await g.locator('#apuntar').click()
    await g.fill('dialog [name=n]', 'Plataforma'); await g.fill('dialog [name=e]', '200'); await g.fill('dialog [name=i]', '10'); await g.fill('dialog [name=desde]', '2026-12-01'); await d.locator('form .boton').click(); await expect(d.locator('.error')).to_contain_text('cuándo vuelve')
    await g.fill('dialog [name=hasta]', '2027-01-30'); await d.locator('form .boton').click(); await expect(v.locator('[data-prestamo]')).to_contain_text('Vence en 38 días, el 30 de enero'); await expect(grande).to_have_text('10.200,00€')
    await v.locator('[data-avisar]').click(); assert '20270130T100000' in await d.locator('a').get_attribute('href')
    async with g.expect_download() as x: await d.locator('button.claro').click()
    assert b'BEGIN:VALARM' in pathlib.Path(await (await x.value).path()).read_bytes(); await d.locator('.cerrar').click()
    await sin_desbordes(g, 'invertido')
    # archivo de Trade Republic: entra, no repite, no ejecuta nada raro y se puede dejar como estaba
    await subir(b'fecha;importe\n1;2'); await expect(d).to_contain_text('no me vale'); await d.locator('.cerrar').click()
    await subir(CSV_TR); await expect(d).to_contain_text('He quitado los 10.000,00'); await sin_desbordes(g, 'leído'); await d.locator('.enlace').click(); await expect(grande).to_have_text('10.200,00€')
    await subir(CSV_TR); await d.locator('.boton').click(); await expect(grande).to_have_text('2.068,50€')
    await subir(CSV_TR); await expect(d.locator('.fila').first).to_have_text('Gastos nuevos0'); await d.locator('.boton').click(); await expect(grande).to_have_text('2.068,50€')
    await v.locator('[data-suelto]').click(); await expect(d.locator('[name=e]')).to_have_value('100'); await d.locator('[name=libre]').check(); await d.locator('form .boton').click(); await expect(v.locator('[data-suelto]')).to_have_count(0); await expect(grande).to_have_text('2.168,50€')
    await v.locator('[data-vuelto]').first.click(); await d.locator('form .boton').click(); await expect(v).to_contain_text('Intereses y dividendos de 2026'); await expect(grande).to_have_text('1.968,50€')
    # al mover un comercio se mueven los iguales, también los de otros meses
    await ir('mes'); await expect(v.get_by_text('<img src=x')).to_be_visible(); assert await g.evaluate('window.malo') is None
    await v.locator('[data-gasto]').filter(has_text='KIOSCO 7').click(); await d.locator('[data-c=estanco]').click(); await expect(g.locator('#aviso')).to_contain_text('otro igual')
    await g.locator('#antes').click(); await expect(g.locator('#titulo')).to_have_text('Noviembre'); await expect(v.locator('[data-gasto]')).to_contain_text('Estanco'); await expect(v.locator('.nombre').first).to_have_text('Te sobró en noviembre'); await g.locator('#despues').click()
    # la fecha: la misma que sale de las cuentas, y la barra lee cada edad
    await ir('fecha'); a = await g.evaluate("plan(D, D.yo.invertir, hoy()).edad"); await expect(grande).to_have_text(f'{a}años'); await expect(g.locator('#lectura')).to_contain_text('A los 40 tendrías')
    await g.locator('#edad').fill('50'); await expect(g.locator('#lectura')).to_contain_text('A los 50 tendrías'); await g.locator('summary').click(); await sin_desbordes(g, 'fecha')
    # copia: guardar, estropear, recuperar
    async with g.expect_download() as x: await g.locator('#numeros').click(); await g.evaluate("navigator.canShare = undefined"); await d.locator('[data-hacer=copiar]').click()
    copia = pathlib.Path(await (await x.value).path()).read_bytes(); antes = await g.evaluate("(() => { const { copia, ...x } = D; return JSON.stringify(x); })()")
    await g.set_input_files('#copia', files=[{'name': 'x.txt', 'mimeType': 'text/plain', 'buffer': b'{}'}]); await expect(d).to_contain_text('no es una copia'); await d.locator('.cerrar').click()
    await g.evaluate('localStorage.clear()'); await g.reload(); await expect(v).to_contain_text('¿Cuándo podrías dejar de trabajar?')
    await g.set_input_files('#copia', files=[{'name': 'x.txt', 'mimeType': 'text/plain', 'buffer': copia}]); await expect(grande).to_have_text(f'{a}años'); assert await g.evaluate("(() => { const { copia, ...x } = D; return JSON.stringify(x); })()") == antes
    # si el móvil no deja guardar, lo dice; si lo guardado está roto, lo aparta en vez de pisarlo
    await g.evaluate("void (Storage.prototype.setItem = () => { throw Error('lleno'); })"); await g.locator('#apuntar').click(); await d.locator('form .boton').click(); await expect(g.locator('#aviso')).to_contain_text('no me deja guardar')
    await g.reload(); await g.evaluate("localStorage.setItem('mi-dinero', '{roto')"); await g.reload(); await expect(g.locator('#aviso')).to_contain_text('los he apartado'); assert await g.evaluate("localStorage.getItem('mi-dinero.apartado')") == '{roto'
    await g.set_input_files('#copia', files=[{'name': 'x.txt', 'mimeType': 'text/plain', 'buffer': copia}]); await expect(grande).to_have_text(f'{a}años')
    # en Safari sin instalar, primero pide ponerla en la pantalla de inicio
    k = await b.new_context(user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1', viewport={'width': 390, 'height': 844}); i = await k.new_page(); await i.goto(WEB + 'mi-dinero/'); await expect(i.locator('#vista')).to_contain_text('pantalla de inicio'); await i.locator('.enlace').last.click(); await expect(i.locator('#sueldo')).to_be_visible(); await k.close()
    async def otra(g): await expect(g.locator('#vista .grande .precio')).to_have_text(f'{a}años'); await g.locator('nav a').first.click(); await g.locator('#apuntar').click(); await expect(g.locator('dialog')).to_be_visible()
    await sin_internet(c, g, otra)
    assert not fuera, fuera; assert not g.errores, g.errores; await c.close()

async def gimnasio(b):
    fuera = []; c = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='es-ES', timezone_id='Europe/Madrid', accept_downloads=True)
    g = await c.new_page(); g.errores = []; g.on('pageerror', lambda e: g.errores.append(str(e))); g.on('console', lambda m: g.errores.append(m.text) if m.type == 'error' and 'ERR_INTERNET_DISCONNECTED' not in m.text else None)
    g.on('request', lambda r: fuera.append(r.url) if not r.url.startswith((WEB, 'blob:', 'data:')) else None)
    await g.clock.install(time='2026-12-23T11:00:00+01:00'); await g.goto(WEB + 'gimnasio/')
    d, disco, antes, corre = g.locator('dialog'), g.locator('#disco'), g.locator('#antes'), g.clock.run_for
    datos = lambda: g.evaluate("JSON.parse(localStorage.gimnasio)")
    # primer día: zona, ejercicio y una serie con un toque
    await sin_desbordes(g, 'vacío'); await g.locator('[data-zona=torso]').click(); await expect(d.locator('[data-elige]')).to_have_count(18); await d.locator('[data-elige=dominadas]').click()
    await expect(g.locator('h1')).to_have_text('Dominadas'); await expect(antes).to_contain_text('La primera vez'); await expect(disco).to_contain_text('8'); await expect(g.locator('#que')).to_have_text('Serie 1 hecha')
    await g.locator('[data-paso=n][data-v="1"]').click(); await disco.click(); s = (await datos())['series']; assert [(x['e'], x['kg'], x['n'], x['f']) for x in s] == [('dominadas', 0, 9, '2026-12-23')], s
    await expect(g.locator('#que')).to_have_text('Descansa 1:30'); await corre(10000); await expect(g.locator('#que')).to_have_text('Descansa 1:20'); await g.locator('[data-hacer=mas]').click(); await expect(g.locator('#que')).to_have_text('Descansa 1:35')
    await corre(96000); await expect(g.locator('#que')).to_have_text('Serie 2 hecha'); await expect(g.locator('.descanso button')).to_have_count(0)
    # se puede apuntar sin esperar al descanso; el primer día no hay récord
    await disco.click(); await disco.click(); assert len((await datos())['series']) == 3; await expect(antes).to_have_text('Primer día con este ejercicio.'); await g.locator('[data-hacer=saltar]').click(); await expect(g.locator('#que')).to_have_text('Serie 4 hecha')
    # lastre: escrito a mano y manteniendo pulsado
    await g.locator('[data-teclea=kg]').click(); await d.locator('input').fill('7,5'); await d.locator('.boton').click(); await expect(disco).to_contain_text('7,5kg'); m = await g.locator('[data-paso=kg][data-v="1"]').bounding_box()
    await g.mouse.move(m['x'] + 20, m['y'] + 20); await g.mouse.down(); await corre(800); await g.mouse.up(); kg = await g.evaluate('pon.kg'); assert kg >= 17.5, kg; await corre(500); assert await g.evaluate('pon.kg') == kg
    for _ in range(40): await g.locator('[data-paso=kg][data-v="-1"]').click()
    assert await g.evaluate('pon.kg') == 0
    # tocar un disco de la barra: cambiar, borrar y deshacer
    await g.locator('[data-serie]').first.click(); await d.locator('[data-paso=n][data-v="1"]').click(); await d.locator('[data-ok]').click(); assert (await datos())['series'][0]['n'] == 10
    await g.locator('[data-serie]').nth(1).click(); await d.locator('[data-borra]').click(); assert len((await datos())['series']) == 2; await corre(50); await g.locator('#deshacer button').click(); assert len((await datos())['series']) == 3
    # ejercicio nuevo, con un nombre raro; no ejecuta nada
    await g.locator('.otro').click(); await d.locator('input').fill('<img src=x onerror=malo=1>'); await d.locator('[data-crea]').click(); await d.locator('label.pierna').click(); await d.get_by_text('Segundos').click(); await expect(d.locator('#saltos')).to_be_hidden(); await d.locator('.boton').click()
    await expect(g.locator('h1')).to_contain_text('<img'); assert await g.evaluate('window.malo') is None; await sin_desbordes(g, 'nombre largo')
    # cronómetro: cuenta atrás, cuenta y apunta lo que ha durado
    await expect(g.locator('#que')).to_have_text('Empezar'); await disco.click(); await expect(g.locator('#que')).to_have_text('Colócate'); await disco.click(); await expect(g.locator('#que')).to_have_text('Empezar')
    await disco.click(); await corre(3000); await expect(g.locator('#que')).to_have_text('Toca al acabar'); await corre(42000); await expect(disco).to_contain_text('0:4'); await disco.click(); assert (await datos())['series'][-1]['n'] in (42, 43), (await datos())['series'][-1]
    await g.locator('[data-hacer=saltar]').click(); await g.locator('[data-hacer=directo]').click(); assert (await datos())['series'][-1]['n'] in (42, 43) and len((await datos())['series']) == 5
    await g.locator('.tira [data-ir=dominadas]').click(); await expect(g.locator('h1')).to_have_text('Dominadas')
    # otro día: propone lo de la última vez, avisa del récord y repite el día entero
    await g.clock.set_system_time('2026-12-28T10:00:00+01:00'); await g.reload(); await expect(g.locator('[data-repetir]')).to_have_count(1); await expect(g.locator('[data-repetir]')).to_contain_text('Miércoles'); await g.locator('[data-repetir]').click()
    await expect(g.locator('.tira button')).to_have_count(2); await expect(g.locator('h1')).to_have_text('Dominadas'); await expect(antes).to_have_text('El miércoles hiciste 10, 9 y 9.'); await expect(disco).to_contain_text('10')
    await disco.click(); await expect(antes).to_contain_text('El miércoles'); await expect(disco).to_contain_text('9'); await g.locator('[data-paso=n][data-v="1"]').click(); await g.locator('[data-paso=n][data-v="1"]').click(); await disco.click(); await expect(antes).to_have_text('¡Récord! Nunca habías hecho 11 reps.')
    await sin_desbordes(g, 'entrenando')
    # días: calendario, detalle, progreso, cambiar de nombre
    await g.locator('#secciones a').last.click(); await expect(g.locator('h1')).to_have_text('Diciembre'); await expect(g.locator('.calendario button:not(:disabled)')).to_have_count(2); await expect(g.locator('#vista')).to_contain_text('Has entrenado 2 días este mes'); await g.locator('[data-dia="2026-12-23"]').click(); await expect(g.locator('#vista')).to_contain_text('5 series'); await sin_desbordes(g, 'días')
    await g.locator('[data-progreso=dominadas]').first.click(); await expect(d.locator('.sesion')).to_have_count(2); await expect(d).to_contain_text('Lo mejor: 11 reps, hoy'); await d.locator('[data-edita]').click(); await d.locator('[name=n]').fill('Dominadas anchas'); await d.locator('.boton').click(); await expect(g.locator('#vista')).to_contain_text('Dominadas anchas')
    await g.locator('[data-mes="-1"]').click(); await expect(g.locator('h1')).to_have_text('Noviembre'); await expect(g.locator('#vista')).to_contain_text('Ningún día apuntado'); await g.locator('[data-mes="1"]').click(); await expect(g.locator('[data-mes="1"]')).to_be_disabled()
    await g.get_by_text('2:00').click(); assert (await datos())['descanso'] == 120
    # copia: guardar, vaciar, recuperar; almacén lleno; datos rotos
    await g.evaluate('navigator.canShare = undefined')
    async with g.expect_download() as x: await g.locator('[data-hacer=copiar]').click()
    copia = pathlib.Path(await (await x.value).path()).read_bytes(); n = len((await datos())['series'])
    await g.set_input_files('#copia', files=[{'name': 'x.txt', 'mimeType': 'text/plain', 'buffer': b'{}'}]); await expect(d).to_contain_text('no es una copia'); await d.locator('.cerrar').click()
    await g.evaluate('localStorage.clear()'); await g.reload(); await g.set_input_files('#copia', files=[{'name': 'x.txt', 'mimeType': 'text/plain', 'buffer': copia}]); await expect(g.locator('.calendario button:not(:disabled)')).to_have_count(2); assert len((await datos())['series']) == n
    await g.evaluate("localStorage.setItem('gimnasio', '{roto')"); await g.reload(); await corre(400); await expect(g.locator('#aviso')).to_contain_text('los he apartado'); assert await g.evaluate("localStorage.getItem('gimnasio.apartado')") == '{roto'
    await g.set_input_files('#copia', files=[{'name': 'x.txt', 'mimeType': 'text/plain', 'buffer': copia}]); await g.locator('#secciones a').first.click(); await g.evaluate("void (Storage.prototype.setItem = () => { throw Error('lleno'); })"); await g.locator('.tira [data-ir=dominadas]').click(); await disco.click(); await corre(50); await expect(g.locator('#aviso')).to_contain_text('no me deja guardar'); await g.reload()
    # tamaño de los botones en un iPhone pequeño
    await g.set_viewport_size({'width': 320, 'height': 568}); corto = await g.evaluate("[...document.querySelectorAll('button')].filter(b => b.offsetParent && (b.offsetHeight < 44 || b.offsetWidth < 44)).map(b => b.textContent)"); assert not corto, corto; assert await g.evaluate('document.documentElement.scrollWidth') <= 320; await g.set_viewport_size({'width': 390, 'height': 844})
    # en Safari sin instalar, primero pide ponerla en la pantalla de inicio
    k = await b.new_context(user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1', viewport={'width': 390, 'height': 844}); i = await k.new_page(); await i.goto(WEB + 'gimnasio/'); await expect(i.locator('#vista')).to_contain_text('pantalla de inicio'); await i.locator('[data-hacer=seguir]').click(); await expect(i.locator('[data-zona]')).to_have_count(4); await k.close()
    assert not fuera, fuera; assert not g.errores, g.errores; await c.close()
    c, g = await abrir(b, 'gimnasio')
    async def otra(g): await g.locator('[data-zona=saltos]').click(); await g.locator('[data-elige=baloncesto]').click(); await g.locator('#disco').click(); await expect(g.locator('.barra text')).to_have_text('60')
    await sin_internet(c, g, otra); assert not g.errores, g.errores; await c.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--disable-background-networking', '--disable-component-update'])
        mal = 0
        for app in sys.argv[1:] or ['puentazo', 'bocadillos', 'cuadralo', 'mi_dinero', 'gimnasio']:
            try: await globals()[app](b); print('BIEN', app)
            except Exception as e: mal += 1; print('FALLA', app, type(e).__name__, str(e)[:700], '| línea', [x.lineno for x in traceback.extract_tb(e.__traceback__) if x.filename.endswith('e2e.py')])
        await b.close(); sys.exit(mal)
if __name__ == '__main__': asyncio.run(main())
