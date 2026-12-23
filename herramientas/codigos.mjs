// Crea códigos de compra y los suma a los que ya hay. Uso: node herramientas/codigos.mjs [cuántos]
// Las huellas van a cada app; los códigos, a un archivo privado FUERA de la carpeta que se publica.
import { createHash, randomInt } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
const cuantos = +process.argv[2] || 50, ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const trozo = () => Array.from({ length: 4 }, () => ABC[randomInt(ABC.length)]).join('');
const LISTA = '../codigos-PRIVADO.txt';
let privado = existsSync(LISTA) ? '' : 'CÓDIGOS PRIVADOS. No subas este archivo a internet.\nEl primero de cada lista es para que lo pruebes tú.\n';
for (const [app, prefijo] of [['puentazo', 'PUENTE'], ['bocadillos', 'GALA'], ['cuadralo', 'CUADRA']]) {
  const codigos = Array.from({ length: cuantos }, () => `${prefijo}-${trozo()}-${trozo()}`);
  const huellas = codigos.map(c => createHash('sha256').update(app + c.replaceAll('-', '')).digest('hex').slice(0, 24));
  const antes = existsSync(`${app}/codigos.js`) ? JSON.parse(/\[[\s\S]*\]/.exec(readFileSync(`${app}/codigos.js`, 'utf8'))[0]) : [];
  writeFileSync(`${app}/codigos.js`, `// Huellas de los códigos de compra (los códigos están en tu archivo privado).\n'use strict';\nconst CODIGOS = ${JSON.stringify([...antes, ...huellas].sort(), null, 1)};\n`);
  privado += `\n${app}\n${codigos.join('\n')}\n`;
}
appendFileSync(LISTA, privado);
