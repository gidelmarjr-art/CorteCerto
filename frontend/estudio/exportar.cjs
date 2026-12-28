// node exportar.cjs  ->  leva saida/*.png para ../public/img em WebP (o poste vai por poste.cjs e os produtos, por limpar.cjs)
const sharp = require('sharp'), { readdirSync } = require('node:fs'), { join, parse } = require('node:path');
const { TODOS } = require('./limpar.cjs');
const de = join(__dirname, 'saida'), para = join(__dirname, '..', 'public', 'img');
Promise.all(readdirSync(de).filter((f) => f.endsWith('.png') && !f.startsWith('_') && !f.startsWith('poste') && !TODOS.includes(parse(f).name)).map(async (f) => {
  const i = await sharp(join(de, f)).modulate({ hue: f.startsWith('vidro') ? -14 : 0 }).webp({ quality: 84, alphaQuality: 92, effort: 6 }).toFile(join(para, parse(f).name + '.webp'));
  console.log(f, `${i.width}x${i.height}`, `${Math.round(i.size / 1024)} kB`);
}));
