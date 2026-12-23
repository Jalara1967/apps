// Grupo inventado para probar la gala. Se escribe con el formato de WhatsApp y pasa por el mismo lector que un chat de verdad.
'use strict';
function chatDeEjemplo() {
  let s = 20261231; const az = () => ((s = Math.imul(s ^ s >>> 15, s | 1) + 0x6d2b79f5 | 0) >>> 0) / 4294967296, uno = l => l[Math.floor(az() * l.length)];
  const comunes = ['Quién viene el sábado?', 'Yo me apunto', 'Croquetas?', 'Yo llevo croquetas', 'Las croquetas las pone Tere', 'Qué risa', 'Reservo mesa en la terraza?', 'Alguien ha visto el partido?', 'Me quedo en casa', 'Traigo hielo', 'Vale', 'Cenamos en la terraza?', 'Buen plan', 'Ni idea', 'Os llamo luego', 'La terraza de siempre', 'Barbacoa este finde?', 'Me toca trabajar', 'jajaja', 'Barbacoa en casa de Nacho', 'Gracias!'];
  const propias = {
    Marta: ['‎audio omitido', '‎audio omitido', '‎audio omitido', 'Os lo cuento en un audio', 'Felicidades!! 🎂', 'Os quiero ❤️'],
    Dani: ['Tío', 'Eh', 'No', 'Que', 'Es', 'Bueno', 'JAJAJAJA', 'NO ME LO CREO'],
    Lucía: ['‎imagen omitida', '‎imagen omitida', 'Mirad qué foto', '‎video omitido', 'Gracias por ayer', '😍😍'],
    Rober: ['A ver si quedamos', 'Hay que quedar ya', 'A ver si quedamos este mes', 'Quién falta por hacerme el bizum?', 'El bizum de la cena, por favor', 'Mañana gimnasio'],
    Sofi: ['jajajaja 😂😂', '😂😂😂', 'jajajaj no puedo', 'Me meo 🤣', 'Qué dices?', 'Y a qué hora?'],
    Nacho: ['Ya salgo', 'Estoy llegando', '5 min', 'Vale', 'Ok', '‎Eliminaste este mensaje.', 'Vale'],
    Tere: ['Buenos días', 'https://ejemplo.es/receta-de-croquetas', 'Buenos días a todos', 'Gracias'],
  };
  const peso = ['Marta', 'Dani', 'Dani', 'Dani', 'Lucía', 'Lucía', 'Rober', 'Rober', 'Sofi', 'Sofi', 'Nacho'], l = [], d2 = n => String(n).padStart(2, '0');
  const di = (f, q, t) => l.push(`[${f.getDate()}/${f.getMonth() + 1}/26, ${d2(f.getHours())}:${d2(f.getMinutes())}:${d2(f.getSeconds())}] ${q}: ${t}`);
  di(new Date(2026, 0, 1, 0, 5), 'Los del Domingo', '‎Los mensajes y las llamadas están cifrados de extremo a extremo.');
  for (let dia = 0; dia < 350; dia++) {
    if (dia % 5 === 2) di(new Date(2026, 0, 1 + dia, 20, 15), 'Paco', uno(['Me parece bien', 'Lo que digáis']));
    if (dia === 194) di(new Date(2026, 6, 14, 8, 50), 'Lucía', 'Bueno, os cuento lo del piso, que es largo. '.repeat(16));
    if (az() < .25) continue;
    let f = new Date(2026, 0, 1 + dia, 9 + Math.floor(az() * 13), Math.floor(az() * 60));
    if (dia % 9 === 4) di(new Date(2026, 0, 1 + dia, 7, 40), 'Tere', uno(propias.Tere));
    for (let n = 3 + Math.floor(az() * 14); n--;) {
      const q = uno(peso); if (q === 'Nacho') f = new Date(+f + 12e5 + az() * 3e6);
      di(f, q, az() < .55 ? uno(propias[q]) : uno(comunes));
      if (q === 'Dani') for (let k = Math.floor(az() * 5); k--;) { f = new Date(+f + 4e3); di(f, 'Dani', uno(propias.Dani)); }
      f = new Date(+f + 2e4 + az() * (q === 'Marta' ? 9e4 : 4e5));
    }
    if (az() < .12) di(new Date(2026, 0, 2 + dia, 3, 12), 'Sofi', 'Sigo despierta jajaja');
  }
  return l.join('\n');
}
if (typeof module !== 'undefined') module.exports = { chatDeEjemplo };
