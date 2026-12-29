// Une el formulario #f con el resultado. `calcular(x)` recibe los campos ya leídos y devuelve { titulo, total, lineas, aviso }.
'use strict';
const euros = (n, d = 2) => (Math.abs(n) < .005 ? 0 : n).toLocaleString('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always', minimumFractionDigits: d, maximumFractionDigits: d });
const pct = n => (Math.abs(n) < .00005 ? 0 : n * 100).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '\u00a0%';
function calculadora(calcular) {
  const $ = i => document.getElementById(i), f = $('f');
  const pinta = () => {
    const x = {}; let mal = false;
    for (const c of f.elements) {
      if (!c.name) continue;
      if (c.tagName === 'SELECT') { x[c.name] = c.value === '1'; continue; }
      const v = num(c.value), fallo = isNaN(v) || v > +(c.dataset.max || 1e9) || v < +(c.dataset.min || 0) || ('entero' in c.dataset && v % 1 !== 0);
      c.setAttribute('aria-invalid', fallo); mal ||= fallo;
      x[c.name] = 'pct' in c.dataset ? v / 100 : v;
    }
    const r = mal ? { titulo: 'Revisa las casillas en rojo', total: '—', lineas: [] } : calcular(x);
    $('titulo').textContent = r.titulo; $('total').textContent = r.total; $('aviso').textContent = r.aviso || '';
    $('lineas').replaceChildren(...r.lineas.map(([a, b]) => { const d = document.createElement('div'), t = document.createElement('dt'), v = document.createElement('dd'); t.textContent = a; v.textContent = b; d.append(t, v); return d; }));
  };
  f.addEventListener('input', pinta); f.addEventListener('submit', e => e.preventDefault()); pinta();
}
