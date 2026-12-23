const test = require('node:test'), ok = require('node:assert/strict'), zlib = require('node:zlib');
const B = require('../bocadillos/logica.js'), { chatDeEjemplo } = require('../bocadillos/demo.js');
const dice = m => m.map(x => [x.de, x.tipo, x.t]);

test('iPhone en español, con avisos del sistema, archivos y mensajes de varias líneas', () => {
  const m = B.leerChat(['[23/12/26, 15:23:10] Los Panas: \u200eLos mensajes y las llamadas están cifrados.', '\u200e[23/12/26, 15:24:00] Ana: \u200eimagen omitida', '[23/12/26, 15:24:30] Luis: Hola: qué tal', 'segunda línea',
    '[23/12/26, 15:25:00] ~\u202fPepe: \u200eEliminaste este mensaje.', '[23/12/26, 15:26:00] Ana: vale \u200e<Se editó este mensaje.>', '[23/12/26, 15:27:00] Ana: \u200e<adjunto: 00000012-AUDIO-2026-12-23-15-27-00.opus>', '[23/12/26, 15:28:00] Luis: \u200eLuis salió del grupo'].join('\r\n'));
  ok.deepEqual(dice(m), [['Ana', 'foto', ''], ['Luis', 'texto', 'Hola: qué tal\nsegunda línea'], ['Pepe', 'borrado', ''], ['Ana', 'texto', 'vale'], ['Ana', 'audio', '']]);
  ok.equal(+m[1].f, +new Date(2026, 11, 23, 15, 24, 30));
});
test('Android en español', () => {
  const m = B.leerChat(['23/12/2026, 9:05 - Los mensajes y las llamadas están cifrados de extremo a extremo.', '23/12/2026, 9:05 - Ana añadió a Luis', '23/12/2026, 9:06 - Ana: <Multimedia omitido>', '23/12/2026, 9:07 - +34 600 11 22 33: Hola', '23/12/2026, 9:08 - Ana cambió el asunto a "Cena: viernes"', '23/12/2026, 9:09 - Ana: PTT-20261223-WA0003.opus (archivo adjunto)'].join('\n'));
  ok.deepEqual(dice(m), [['Ana', 'medio', ''], ['+34 600 11 22 33', 'texto', 'Hola'], ['Ana', 'audio', '']]);
});
test('hora de 12 h con espacios raros', () => {
  const m = B.leerChat('[3/1/26, 12:05:00\u202fa.\u00a0m.] Ana: medianoche\n[3/1/26, 3:23:10\u202fp.\u00a0m.] Ana: tarde\n[25/1/26, 9:00:00\u202fa.\u00a0m.] Ana: x');
  ok.deepEqual(m.map(x => [x.f.getDate(), x.f.getMonth(), x.f.getHours()]), [[3, 0, 0], [3, 0, 15], [25, 0, 9]]);
});
test('Android en inglés de EE. UU.: el mes va primero', () => {
  const m = B.leerChat('1/3/26, 3:05 PM - Ana: hi\n1/25/26, 9:00 AM - Bob: <Media omitted>');
  ok.deepEqual(m.map(x => [x.f.getDate(), x.f.getMonth(), x.f.getHours(), x.tipo]), [[3, 0, 15, 'texto'], [25, 0, 9, 'medio']]);
});
test('abre el .zip del iPhone, comprimido o no, y también el .txt', async () => {
  const cuerpo = Buffer.from('[23/12/26, 15:24:30] Luis: ñandú 😂');
  for (const metodo of [0, 8]) {
    const datos = metodo ? zlib.deflateRawSync(cuerpo) : cuerpo, nom = Buffer.from('_chat.txt');
    const loc = Buffer.alloc(30); loc.writeUInt32LE(0x04034b50, 0); loc.writeUInt16LE(metodo, 8); loc.writeUInt16LE(nom.length, 26);
    const cen = Buffer.alloc(46); cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(metodo, 10); cen.writeUInt32LE(datos.length, 20); cen.writeUInt32LE(cuerpo.length, 24); cen.writeUInt16LE(nom.length, 28);
    const fin = Buffer.alloc(22); fin.writeUInt32LE(0x06054b50, 0); fin.writeUInt16LE(1, 10); fin.writeUInt32LE(30 + nom.length + datos.length, 16);
    ok.equal(await B.textoDe(new Blob([loc, nom, datos, cen, nom, fin])), cuerpo.toString());
  }
  ok.equal(await B.textoDe(new Blob([cuerpo])), cuerpo.toString());
  await ok.rejects(B.textoDe(new Blob([Buffer.from('PK\x03\x04basura')])));
});
test('cuenta bien: rachas, silencios, respuestas y risas provocadas', () => {
  const l = (h, q, t) => `[${h}] ${q}: ${t}`;
  const a = B.analizar(B.leerChat([l('1/3/26, 10:00:00', 'Ana', 'a'), l('1/3/26, 10:00:05', 'Ana', 'b'), l('1/3/26, 10:00:09', 'Ana', 'chiste'), l('1/3/26, 10:01:09', 'Luis', 'JAJAJAJA'), l('1/3/26, 10:01:20', 'Luis', 'jajaja'), l('13/3/26, 3:00:00', 'Ana', 'NO PUEDO DORMIR')].join('\n')));
  const [ana, luis] = ['Ana', 'Luis'].map(n => a.gente.find(s => s.nombre === n));
  ok.deepEqual([ana.racha, ana.comico, ana.buho, ana.gritos, ana.abre, luis.cierra, luis.risa, Math.floor(ana.silencio / 864e5)], [3, 1, 1, 1, 1, 1, 2, 11]);
});
test('se puede limitar el periodo, renombrar, juntar y quitar gente', () => {
  const m = B.leerChat('[1/3/25, 10:00:00] Ana: viejo\n[1/3/26, 10:00:00] Ana: a\n[1/3/26, 10:01:00] +34 600: b\n[1/3/26, 10:02:00] Luis: c');
  const a = B.analizar(m, { desde: new Date(2026, 0, 1), hasta: new Date(2027, 0, 1), nombres: new Map([['Ana', 'Ana'], ['+34 600', 'Ana'], ['Luis', null]]) });
  ok.deepEqual(a.gente.map(s => [s.nombre, s.mensajes]), [['Ana', 2]]);
});
test('la gala de ejemplo: ganadores ciertos, variados y con gran premio al final', () => {
  const a = B.analizar(B.leerChat(chatDeEjemplo())), g = B.programa(a);
  ok.ok(!a.gente.some(s => s.nombre === 'Los del Domingo'));
  ok.ok(g.pases.length >= 10); ok.equal(g.pases.at(-1).id, 'oro');
  for (const p of g.pases) { ok.ok(p.nominados.includes(p.gana)); if (p.valor) for (const s of a.gente) if (p.valor(s) !== null) ok.ok(p.valor(a.gente.find(x => x.nombre === p.gana)) >= p.valor(s), p.id); }
  const ganan = new Set(g.pases.slice(0, 4).map(p => p.gana)); ok.equal(ganan.size, 4);   // los 4 gratis, a 4 personas distintas
  const todos = new Set([...g.pases.map(p => p.gana), ...g.chopped]); for (const s of a.gente) ok.ok(todos.has(s.nombre));
  console.log(g.pases.map(p => `${p.nombre}: ${p.gana} (${p.cifra})`).join('\n'), '\nchopped', g.chopped);
});
test('un chat grande se lee en menos de 3 segundos', () => {
  const l = []; for (let i = 0; i < 150000; i++) { const f = new Date(2026, 0, 1, 0, i * 3); l.push(`[${f.getDate()}/${f.getMonth() + 1}/26, ${f.getHours()}:${f.getMinutes()}:00] P${i % 9}: mensaje número ${i} con unas cuantas palabras jajaja 😂`); }
  const t = Date.now(), g = B.programa(B.analizar(B.leerChat(l.join('\n')))); ok.ok(Date.now() - t < 3000, `${Date.now() - t} ms`); ok.ok(g.pases.length);
});
