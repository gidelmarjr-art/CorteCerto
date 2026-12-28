/* node limpar.cjs [item,item]  ->  tira o granulado de saida/<item>.png e grava em ../public/img/<item>.webp
   Sem itens, faz todas as fotos de produto.
   Médias não locais: cada ponto vira a média dos vizinhos cuja vizinhança se parece com a dele.
   O fundo liso fica limpo e as letras dos rótulos, que não se parecem com nada em volta, ficam como estão.
   Um quarto da foto original volta no fim: segura os detalhes finos e evita faixas no fundo. */
const sharp = require('sharp'), { join } = require('node:path');

const TODOS = ['favoritos', 'linha', 'pomada-matte', 'pomada-brilho', 'po-modelador', 'spray-de-sal', 'shampoo', 'creme-para-cachos', 'oleo-de-barba', 'balm-de-barba', 'fio-liso', 'fio-ondulado', 'fio-cacheado', 'fio-crespo', 'fio-barba',
  ...['pomada-matte', 'pomada-brilho', 'po-modelador', 'spray-de-sal', 'shampoo', 'creme-para-cachos', 'oleo-de-barba', 'balm-de-barba'].map((p) => `solo-${p}`)];
module.exports = { TODOS };

function limpa(src, w, h, { raio = 6, remendo = 1, forca = 6 } = {}) {
  const n = w * h, c = [0, 1, 2].map((k) => Float32Array.from({ length: n }, (_, i) => src[i * 4 + k])), soma = [0, 1, 2].map((k) => Float32Array.from(c[k])), peso = new Float32Array(n).fill(1);
  const dif = new Float32Array(n), linha = new Float32Array(n), lado = 2 * remendo + 1, h2 = 1 / (forca * forca * 3 * lado * lado);
  for (let dy = 0; dy <= raio; dy++) for (let dx = -raio; dx <= raio; dx++) {
    if (dy === 0 && dx <= 0) continue; // cada par é visto uma vez e vale para os dois
    if (dx * dx + dy * dy > raio * raio) continue;
    const x0 = Math.max(0, -dx), x1 = Math.min(w, w - dx), y1 = h - dy, salto = dy * w + dx;
    dif.fill(0); linha.fill(0);
    for (let y = 0; y < y1; y++) for (let x = x0, i = y * w + x0; x < x1; x++, i++) { const j = i + salto, a = c[0][i] - c[0][j], b = c[1][i] - c[1][j], d = c[2][i] - c[2][j]; dif[i] = a * a + b * b + d * d; }
    // soma no remendo, primeiro na linha e depois na coluna
    for (let y = 0; y < y1; y++) for (let x = Math.max(x0, remendo), i = y * w + x; x < x1 - remendo; x++, i++) { let s = 0; for (let k = -remendo; k <= remendo; k++) s += dif[i + k]; linha[i] = s; }
    for (let y = remendo; y < y1 - remendo; y++) for (let x = x0, i = y * w + x0; x < x1; x++, i++) {
      let s = 0; for (let k = -remendo; k <= remendo; k++) s += linha[i + k * w];
      const e = s * h2; if (e > 5 || linha[i] === 0) continue;
      const p = Math.exp(-e), j = i + salto;
      for (let k = 0; k < 3; k++) { soma[k][i] += p * c[k][j]; soma[k][j] += p * c[k][i]; } peso[i] += p; peso[j] += p;
    }
  }
  const fim = Buffer.from(src); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) fim[i * 4 + k] = Math.round(0.75 * (soma[k][i] / peso[i]) + 0.25 * c[k][i]);
  return fim;
}
if (require.main === module) (async () => {
  for (const item of process.argv[2]?.split(',') ?? TODOS) {
    const { data, info } = await sharp(join(__dirname, 'saida', `${item}.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const fio = item.startsWith('fio-'); // no cabelo o granulado e o fio se confundem: não passa por aqui
    let foto = sharp(fio ? data : limpa(data, info.width, info.height), { raw: { width: info.width, height: info.height, channels: 4 } });
    if (fio || item.startsWith('solo-')) foto = foto.trim({ threshold: 1 }); // sem sobra em volta: a mecha pende do alto do cartão e o recorte assenta na base
    const i = await foto.webp({ quality: 86, alphaQuality: 92, effort: 5 }).toFile(join(__dirname, '..', 'public', 'img', `${item}.webp`));
    console.log(item, `${i.width}x${i.height}`, `${Math.round(i.size / 1024)} kB`);
  }
})();
