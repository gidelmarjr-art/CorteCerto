/* node poste.cjs  ->  ../public/img/poste.webp, a partir de saida/poste.png e saida/poste-claro.png
   Junta o metal das pontas com a luz do cilindro. No meio a imagem é só sombra e brilho, com transparência:
   as faixas passam por trás dela. As medidas impressas são as do border-image de .poste-luz, em globals.css. */
const sharp = require('sharp'), { join } = require('node:path');
const ler = async (n) => { const { data, info } = await sharp(join(__dirname, 'saida', n)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { d: data, L: info.width, A: info.height }; };
(async () => {
  const { d: e, L, A } = await ler('poste.png'), { d: c } = await ler('poste-claro.png'), px = (b, x, y, k) => b[(y * L + x) * 4 + k], my = A >> 1;
  let x0 = 0, x1 = L - 1; while (px(e, x0, my, 3) < 128) x0++; while (px(e, x1, my, 3) < 128) x1--;
  const cx = (x0 + x1) / 2, R = (x1 - x0 + 1) / 2, xm = Math.round(cx);
  // onde o cilindro começa e termina, no centro e perto da lateral: a boca do anel é uma elipse
  const claro = (x, y) => { let s = 0; for (let i = -4; i <= 4; i++) s += px(c, x + i, y, 1) - px(e, x + i, y, 1); return s / 9 > 70; };
  const borda = (x, passo) => { let y = my; while (claro(x, y)) y += passo; return y - passo; };
  const xl = Math.round(cx - R * 0.42), k = 1 - Math.sqrt(1 - 0.42 ** 2), topo = borda(xm, -1), base = borda(xm, 1), ct = (borda(xl, -1) - topo) / k, cb = (borda(xl, 1) - base) / k;
  // brilho: média das linhas do meio, sem o ruído do traçado
  const luz = Array.from({ length: L }, (_, x) => [0, 1, 2].map((q) => { let s = 0, n = 0; for (let y = my - 260; y < my + 260; y++) { s += px(e, x, y, q); n++; } return s / n; }));
  const tinta = [11, 15, 18], sai = Buffer.alloc(L * A * 4);
  for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) {
    const i = (y * L + x) * 4, u = Math.min(1, Math.abs(x - cx) / R), el = 1 - Math.sqrt(1 - u * u), yt = topo + ct * el, yb = base + cb * el;
    const dentro = Math.abs(x - cx) <= R ? Math.min(1, Math.max(0, Math.min(y - yt, yb - y) + 0.5)) : 0;
    const m = [0, 1, 2, 3].map((q) => px(e, x, y, q));
    if (!dentro) { for (let q = 0; q < 4; q++) sai[i + q] = m[q]; continue; }
    const d = Math.min(y - yt, yb - y) / R, passa = (1 - 0.5 * u ** 3.2) * (1 - 0.62 * Math.exp(-Math.max(0, d) / 0.13)), a = 1 - passa;
    const cor = [0, 1, 2].map((q) => Math.max(0, luz[x][q] - tinta[q]) * 0.92 * (1 - 0.6 * Math.exp(-Math.max(0, d) / 0.1))), alfa = Math.min(1, a + Math.max(...cor) / 255 * (1 - a));
    for (let q = 0; q < 3; q++) sai[i + q] = Math.round((1 - dentro) * m[q] + dentro * (alfa ? Math.min(255, cor[q] / alfa) : 0));
    sai[i + 3] = Math.round((1 - dentro) * m[3] + dentro * alfa * 255);
  }
  // o meio é todo igual: guarda só um pedaço
  const cima = Math.round(topo + R * 0.9), baixo = A - Math.round(base - R * 0.9), meio = 24, img = sharp(sai, { raw: { width: L, height: A, channels: 4 } }), corta = (top, height) => img.clone().extract({ left: 0, top, width: L, height }).png().toBuffer();
  const partes = [[await corta(0, cima), 0], [await corta(my, meio), cima], [await corta(A - baixo, baixo), cima + meio]];
  const i = await sharp({ create: { width: L, height: cima + meio + baixo, channels: 4, background: '#0000' } }).composite(partes.map(([input, top]) => ({ input, left: 0, top }))).webp({ quality: 88, alphaQuality: 100, effort: 6 }).toFile(join(__dirname, '..', 'public', 'img', 'poste.webp'));
  console.log(`poste.webp ${i.width}x${i.height}, ${Math.round(i.size / 1024)} kB | border-image: ${cima} 0 ${baixo} | cilindro: ${((2 * R) / L).toFixed(4)} da largura, centro ${(cx / L).toFixed(4)} | anel ${(topo / L).toFixed(3)} em cima, ${((A - base) / L).toFixed(3)} embaixo`);
})();
