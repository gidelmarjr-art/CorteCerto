// node folha.cjs item,item,... largura-da-celula  ->  saida/_folha.png (conferência, sobre três fundos)
const sharp = require('sharp');
(async () => {
  const nomes = process.argv[2].split(','), cel = +(process.argv[3] ?? 620), alt = Math.round(cel * +(process.argv[4] ?? 0.5)), fundos = ['#0c1013', '#17a9df', '#f2f5f6'], c = [];
  for (let i = 0; i < nomes.length; i++) for (let j = 0; j < 3; j++) c.push({ input: await sharp({ create: { width: cel, height: alt, channels: 3, background: fundos[j] } }).composite([{ input: await sharp(`saida/${nomes[i]}.png`).resize(cel - 20, alt - 20, { fit: 'inside' }).toBuffer() }]).png().toBuffer(), left: j * cel, top: i * alt });
  await sharp({ create: { width: cel * 3, height: alt * nomes.length, channels: 3, background: '#000' } }).composite(c).png().toFile('saida/_folha.png');
})();
