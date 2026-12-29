# Tres apps web: Puentazo, Los Bocadillos de Oro y Cuádralo

Cada carpeta es una app entera: se abre con un enlace, se instala en el móvil y funciona sin internet. No hay servidor ni cuentas de usuario.

`mi-dinero` y `gimnasio` son de uso propio: no se venden, no salen en la portada ni en el mapa del sitio, y lo que se apunta en ellas se queda en cada móvil.

`calculadoras` son páginas para que las encuentren en Google. Los cálculos están en `calculadoras/logica.js`, lo que une el formulario con el resultado en `pagina.js` y el aspecto en `estilo.css`. **Cada enero** hay que revisar los tramos de `logica.js` y las fechas y casillas que citan los textos.

## Publicar gratis en GitHub Pages
1. Crea en GitHub un repositorio público que se llame `apps` y sube todo lo que hay aquí.
2. En el repositorio: Settings, Pages, Branch `main`, carpeta `/ (root)`, Save.
3. En un par de minutos estarán en `https://jalara1967.github.io/apps/`.
4. Entra en Google Search Console, añade esa dirección y envía `sitemap.xml`. Sin esto, Google tarda mucho más en encontrarlas.

Si usas otra dirección, cámbiala en `config.js` de cada app (campo `web`), en `WEB` de `herramientas/preparar.mjs` y en las etiquetas `og:image`.

## Cobrar
1. Crea el producto en Lemon Squeezy, Gumroad o Payhip y pega su enlace en `config.js`, campo `enlace`.
2. Al comprador se le entrega uno de tus códigos. Están en `codigos-PRIVADO.txt`: **no lo subas nunca aquí**.
3. Cuando se acaben, crea más con `node herramientas/codigos.mjs 100`. Los que ya has vendido siguen valiendo.

## Cambiar algo
Después de cualquier cambio:

```
node herramientas/preparar.mjs     # copia lo común y renueva las páginas
node --test pruebas/*.test.js      # cálculos y normas
python3 pruebas/e2e.py             # las tres apps como en un iPhone (necesita Playwright y Chrome)
```

Lo común a las tres está en `comun.js`, en la raíz. Las copias de cada carpeta las hace `preparar.mjs`.
