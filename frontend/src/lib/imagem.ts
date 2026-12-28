/* Prepara a foto no aparelho do dono antes de enviar: reduz, apara a sobra transparente e descobre se ela tem fundo. */
const LADO = 1400, MINIMO = 400;
export interface FotoPronta { arquivo: Blob; recorte: boolean; deitado: boolean }

const emBlob = (c: HTMLCanvasElement, tipo: string, q?: number) => new Promise<Blob | null>((r) => c.toBlob(r, tipo, q));
function tela(w: number, h: number) {
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  c.width = w; c.height = h;
  if (!x) throw new Error('Este navegador não conseguiu abrir a foto.');
  return [c, x] as const;
}

export async function prepararFoto(original: File): Promise<FotoPronta> {
  const img = await createImageBitmap(original).catch(() => { throw new Error('Não deu para abrir esse arquivo. Use uma foto em JPG, PNG ou WebP.'); });
  if (Math.max(img.width, img.height) < MINIMO) throw new Error(`Essa foto é pequena e ficaria borrada. Use uma com ${MINIMO} pixels ou mais.`);
  const k = Math.min(1, LADO / Math.max(img.width, img.height)), w = Math.max(1, Math.round(img.width * k)), h = Math.max(1, Math.round(img.height * k));
  let [c, x] = tela(w, h);
  x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, w, h); img.close();

  const px = x.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1, vazios = 0;
  for (let i = 3, p = 0; i < px.length; i += 4, p++) {
    if ((px[i] ?? 0) < 12) { vazios++; continue; }
    const cx = p % w, cy = (p - cx) / w;
    if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy;
  }
  if (x1 < 0) throw new Error('Essa imagem está vazia.');
  const recorte = vazios > w * h * 0.04;
  if (recorte) { const inteira = c; [c, x] = tela(x1 - x0 + 1, y1 - y0 + 1); x.drawImage(inteira, -x0, -y0); }

  // o Safari não grava WebP: ali a foto vai em JPEG, ou em PNG se não tiver fundo
  let arquivo = await emBlob(c, 'image/webp', 0.86);
  if (arquivo?.type !== 'image/webp') arquivo = await emBlob(c, recorte ? 'image/png' : 'image/jpeg', 0.86);
  if (!arquivo) throw new Error('Não deu para preparar a foto. Tente outra.');
  return { arquivo, recorte, deitado: c.width > c.height };
}
