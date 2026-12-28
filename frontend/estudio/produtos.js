/* A linha de produtos CorteCerto, como foto de estúdio: embalagens modeladas em código, rótulos desenhados com
   a fonte da marca, mechas de cabelo e fundo infinito. Medidas em centímetros; y = 0 é a mesa e +z olha para a câmera. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AZUL, acabar, mat, materiais, peca } from './modelos.js';
import { Fios } from './cabecas.js';

const { PI, sin, cos, sqrt, abs, pow, min, max, hypot, floor } = Math;
const mix = (a, b, t) => a + (b - a) * t, suave = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
let semente = 5;
const acaso = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };
const TINTA = '#0b0f12', BRANCO = '#f4f7f8';
// o azul do chão é corrigido: com a luz rebatendo nele mesmo, a foto sai no azul da marca
const ACHAO = '#18abd6';

/* ---------- Materiais ---------- */
const plastico = (color, roughness = 0.38, extra = {}) => mat({ color, roughness, metalness: 0, ...extra });
const vidro = () => mat({ color: '#ffffff', roughness: 0.02, metalness: 0, transmission: 1, ior: 1.5, thickness: 0.4 });
const liquido = (cor, distancia, extra = {}) => mat({ color: '#ffffff', roughness: 0, metalness: 0, transmission: 1, ior: 1.36, attenuationColor: new THREE.Color(cor), attenuationDistance: distancia, thickness: 4, ...extra });

/* ---------- Formas ---------- */
/** perfil com os cantos arredondados: cada ponto é [raio, altura, arredondamento] */
function perfil(pts, n = 9) {
  return pts.flatMap(([r, y, k = 0], i) => {
    const a = pts[i - 1], b = pts[i + 1];
    if (!k || !a || !b) return [[r, y]];
    const la = hypot(a[0] - r, a[1] - y), lb = hypot(b[0] - r, b[1] - y), ka = min(k, la * 0.5) / la, kb = min(k, lb * 0.5) / lb;
    const p = [r + (a[0] - r) * ka, y + (a[1] - y) * ka], q = [r + (b[0] - r) * kb, y + (b[1] - y) * kb];
    return Array.from({ length: n + 1 }, (_, j) => { const t = j / n, u = 1 - t; return [u * u * p[0] + 2 * u * t * r + t * t * q[0], u * u * p[1] + 2 * u * t * y + t * t * q[1]]; });
  });
}
const torno = (pts, m, seg = 220, vinco = 0.55) => peca(acabar(Array.from(new THREE.LatheGeometry(perfil(pts).map(([r, y]) => new THREE.Vector2(max(0.0001, r), y)), seg).toNonIndexed().attributes.position.array), vinco), m);
/** tampa com serrilha para a mão não escorregar */
function serrilhada(r, h, m, n = 90) {
  const seg = n * 6, p = perfil([[r - 0.02, 0, 0.05], [r, 0, 0.08], [r, h, 0.16], [0, h]]), pos = [], v = (i, j) => { const [a, y] = p[j], q = (i / seg) * 2 * PI, d = a > r * 0.985 && y > 0.1 && y < h - 0.16 ? 0.035 * (0.5 + 0.5 * cos(n * q)) : 0; return [cos(q) * max(0.0001, a - d), y, sin(q) * max(0.0001, a - d)]; };
  for (let i = 0; i < seg; i++) for (let j = 0; j < p.length - 1; j++) { const A = v(i, j), B = v(i + 1, j), C = v(i, j + 1), D = v(i + 1, j + 1); pos.push(...A, ...C, ...B, ...B, ...C, ...D); }
  return peca(acabar(pos, 0.7), m);
}
const poe = (o, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); return o; };
const grupo = (...os) => { const g = new THREE.Group(); g.add(...os); return g; };

/* ---------- Rótulos ---------- */
let fontes;
const carregaFontes = () => (fontes ??= Promise.all([['Notch', 'notch'], ['Texto', 'texto']].map(async ([nome, f]) => document.fonts.add(await new FontFace(nome, `url(/fontes/${f}.woff2)`, { weight: '200 700' }).load()))));
function tela(w, h, ppc) { const c = document.createElement('canvas'); c.width = Math.round(w * ppc); c.height = Math.round(h * ppc); const x = c.getContext('2d'); x.scale(ppc, ppc); return [c, x]; }
const textura = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; };
/** as faixas do poste, na largura toda e sem emenda */
function faixas(x, y0, larg, alt, passo = 1.5) {
  const n = Math.max(1, Math.round(larg / passo)), p = larg / n, cai = alt * 0.85;
  x.save(); x.beginPath(); x.rect(0, y0, larg, alt); x.clip(); x.fillStyle = '#ffffff'; x.fillRect(0, y0, larg, alt);
  for (let i = -4; i < n + 4; i++) for (const [q, cor] of [[0, AZUL], [0.5, TINTA]]) { const a = (i + q) * p; x.fillStyle = cor; x.beginPath(); x.moveTo(a, y0 + alt); x.lineTo(a + p / 4, y0 + alt); x.lineTo(a + p / 4 + cai, y0); x.lineTo(a + cai, y0); x.fill(); }
  x.restore();
}
/** o símbolo da marca, a tesoura que também é um sinal de certo */
function simbolo(x, px, py, tam, cor) {
  x.save(); x.translate(px, py); x.scale(tam / 24, tam / 24); x.strokeStyle = cor; x.lineWidth = 2.6; x.lineCap = 'round';
  x.beginPath(); x.moveTo(3.5, 8.2); x.lineTo(15.6, 17.4); x.moveTo(9.2, 17.6); x.lineTo(21.5, 2.6); x.stroke();
  for (const [a, b] of [[18, 19.4], [7.2, 20]]) { x.beginPath(); x.arc(a, b, 2.7, 0, 7); x.stroke(); }
  x.restore();
}
function escreve(x, t, px, py, tam, cor, { fonte = 'Notch', peso = 700, aperto = -0.035, alinha = 'left' } = {}) { x.font = `${peso} ${tam}px ${fonte}`; x.letterSpacing = `${aperto * tam}px`; x.fillStyle = cor; x.textAlign = alinha; x.textBaseline = 'alphabetic'; x.fillText(t, px, py); }
/** Rótulo de volta inteira: marca em cima, nome grande, para que serve e quanto vem. bloco é a largura da parte da frente. */
function rotulo({ larg, alt, bloco, fundo, cor, destaque = cor, nome, linha, medida, faixa = 1.1, tam = 1.5, topo = 0.5, ppc = 105 }) {
  const [c, x] = tela(larg, alt, ppc), x0 = larg / 2 - bloco / 2;
  x.fillStyle = fundo; x.fillRect(0, 0, larg, alt);
  const base = alt - (faixa ? faixa : 0);
  if (faixa) faixas(x, base, larg, faixa, faixa * 1.35);
  const m = tam * 0.5;
  simbolo(x, x0 - m * 0.12, topo, m * 1.15, destaque); escreve(x, 'CorteCerto', x0 + m * 1.2, topo + m * 0.94, m, cor);
  let desce = topo + m * 1.9;
  for (const linhaNome of nome) { const [t, k] = [linhaNome, tam].flat(); desce += k * (linhaNome === nome[0] ? 0.95 : 0.94); escreve(x, t, x0 - k * 0.05, desce, k, cor, { aperto: -0.045 }); }
  const p = tam * 0.29, y = base - tam * 0.36;
  // a medida vai na mesma linha, à direita; se não couber, desce para a linha de baixo
  x.font = `700 ${p}px Texto`; x.letterSpacing = '0px'; const cabe = x.measureText(linha + medida).width + p < bloco;
  escreve(x, linha, x0, cabe ? y : y - p * 1.35, p, cor, { fonte: 'Texto', peso: 500, aperto: 0 });
  escreve(x, medida, cabe ? x0 + bloco : x0, y, p, cor, { fonte: 'Texto', peso: 700, aperto: 0, alinha: cabe ? 'right' : 'left' });
  return textura(c);
}
/** cola o rótulo em volta de um cilindro; volta = parte da circunferência */
const manga = (r, y0, alt, t, { volta = 1, rugoso = 0.42, extra = {} } = {}) => { const g = new THREE.CylinderGeometry(r, r, alt, 260, 1, true, -PI * volta, 2 * PI * volta), o = peca(g, mat({ map: t, color: '#ffffff', roughness: rugoso, side: volta < 1 ? THREE.DoubleSide : THREE.FrontSide, ...extra })); o.position.y = y0 + alt / 2; return o; };
/** impressão redonda da tampa */
function selo(r, fundo, cor, nome) {
  const [c, x] = tela(2 * r, 2 * r, 130), n = 36;
  x.fillStyle = fundo; x.fillRect(0, 0, 2 * r, 2 * r); x.translate(r, r);
  const fora = r * 0.95, dentro = r * 0.8, gira = 0.16;
  x.fillStyle = '#ffffff'; x.beginPath(); x.arc(0, 0, fora, 0, 7); x.arc(0, 0, dentro, 0, 7, true); x.fill();
  for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, l = PI / n; x.fillStyle = i % 2 ? TINTA : AZUL; x.beginPath(); for (let k = 0; k <= 6; k++) { const t = k / 6, q = a + t * gira, R = mix(dentro, fora, t); x.lineTo(cos(q) * R, sin(q) * R); } for (let k = 6; k >= 0; k--) { const t = k / 6, q = a + l + t * gira, R = mix(dentro, fora, t); x.lineTo(cos(q) * R, sin(q) * R); } x.fill(); }
  simbolo(x, -r * 0.24, -r * 0.6, r * 0.48, AZUL); escreve(x, 'CorteCerto', 0, r * 0.2, r * 0.27, cor, { alinha: 'center' }); escreve(x, nome, 0, r * 0.44, r * 0.125, cor, { fonte: 'Texto', peso: 500, aperto: 0, alinha: 'center' });
  const o = peca(new THREE.CircleGeometry(r, 200), mat({ map: textura(c), color: '#ffffff', roughness: 0.42 })); o.rotation.x = -PI / 2; return o;
}

/* ---------- Embalagens ---------- */
/** creme batido com o dedo: sulco em espiral e uma ponta no meio */
function creme(r, y, cor, { altura = 0.3, rugoso = 0.62, extra = {} } = {}) {
  const nr = 90, na = 260, pos = [], h = (a, q) => { const t = a / r, s = cos(2 * PI * t * 2.1 - q); return y + altura * (0.55 * s * suave(1, 0.82, t) * suave(0, 0.18, t) + 0.9 * pow(1 - t, 3)) + 0.02 * sin(q * 7 + t * 18) * suave(1, 0.8, t); };
  const v = (i, j) => { const a = (i / nr) * r, q = (j / na) * 2 * PI; return [cos(q) * a, h(a, q), sin(q) * a]; };
  for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const A = v(i, j), B = v(i + 1, j), C = v(i, j + 1), D = v(i + 1, j + 1); pos.push(...A, ...C, ...B, ...B, ...C, ...D); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return peca(acabar(pos, 1.2), plastico(cor, rugoso, { side: THREE.DoubleSide, ...extra }));
}
function pomadaMatte({ aberta = true } = {}) {
  const r = 3.9, h = 3.1, corpo = plastico('#101417', 0.46), t = rotulo({ larg: 2 * PI * r, alt: 2.5, bloco: 5.4, fundo: '#101417', cor: BRANCO, destaque: AZUL, nome: ['Pomada matte'], linha: 'Fixação forte, sem brilho', medida: '100 g', faixa: 0, tam: 0.8, topo: 0.2, ppc: 125 });
  const pote = grupo(torno([[0, 0], [r, 0, 0.22], [r, h, 0.06], [r - 0.12, h, 0.04], [r - 0.12, h + 0.55, 0.05], [r - 0.3, h + 0.55, 0.05], [r - 0.3, 0.4], [0, 0.4]], corpo), manga(r + 0.012, 0.3, 2.5, t));
  if (!aberta) return grupo(pote, poe(serrilhada(r + 0.06, 1.15, corpo, 110), 0, h + 0.02), poe(selo(r - 0.12, '#101417', BRANCO, 'Pomada matte'), 0, h + 1.18));
  const tampa = grupo(serrilhada(r + 0.06, 1.15, corpo, 110), poe(selo(r - 0.12, '#101417', BRANCO, 'Pomada matte'), 0, 1.16));
  tampa.rotation.set(PI / 2 - 0.3, 0, 0); const apoio = grupo(tampa); apoio.rotation.y = -0.28; apoio.position.set(5.4, 3.95, -3.9);
  return grupo(pote, creme(r - 0.31, h + 0.18, '#d9d5cb', { altura: 0.42 }), apoio);
}
function pomadaBrilho() {
  const r = 3.7, h = 4.7, t = rotulo({ larg: 6.9, alt: 3.1, bloco: 5.3, fundo: BRANCO, cor: TINTA, destaque: AZUL, nome: ['Pomada brilho'], linha: 'Base de água, sai no banho', medida: '120 g', faixa: 0.55, tam: 0.76, topo: 0.2, ppc: 190 });
  const g = grupo(
    torno([[0, 0], [r, 0, 0.7], [r, h - 0.7, 0.5], [r - 0.35, h, 0.1], [r - 0.7, h, 0.05], [r - 0.7, h - 0.7, 0.4], [r - 0.42, h - 1.3, 0.5], [r - 0.42, 0.75, 0.6], [0, 0.75]], vidro()),
    torno([[0, 0.76], [r - 0.43, 0.76, 0.6], [r - 0.43, h - 1.5, 0.12], [0, h - 1.5]], liquido('#16a9e8', 3.4, { ior: 1.4 })),
    manga(r + 0.015, 0.8, 3.1, t, { volta: 6.9 / (2 * PI * r) }), poe(serrilhada(r - 0.12, 1.5, plastico('#0d1113', 0.34), 100), 0, h - 0.12), poe(selo(r - 0.3, '#0d1113', BRANCO, 'Pomada brilho'), 0, h + 1.39),
  );
  const ar = mat({ color: '#fff', transmission: 1, ior: 0.72, roughness: 0 });
  g.add(peca(mergeGeometries(Array.from({ length: 70 }, () => { const a = acaso() * 2 * PI, d = (r - 0.6) * sqrt(acaso()); return new THREE.SphereGeometry(0.03 + 0.07 * pow(acaso(), 3), 16, 12).translate(cos(a) * d, 1 + acaso() * (h - 2.8), sin(a) * d); })), ar));
  return g;
}
function poModelador() {
  const r = 1.95, h = 7.4, t = rotulo({ larg: 2 * PI * r, alt: h - 0.5, bloco: 2.95, fundo: BRANCO, cor: TINTA, destaque: AZUL, nome: [['Pó', 2.1], ['modelador', 0.6]], linha: 'Volume seco', medida: '20 g', faixa: 1.4, tam: 1.05, topo: 0.42, ppc: 165 });
  return grupo(torno([[0, 0], [r, 0, 0.18], [r, h, 0.3], [r - 0.5, h + 0.3, 0.1], [0, h + 0.3]], plastico(BRANCO, 0.42)), manga(r + 0.01, 0.2, h - 0.5, t), poe(serrilhada(r - 0.06, 1.75, plastico('#0d1113', 0.36), 64), 0, h + 0.06));
}
/** monte de pó com grãos soltos em volta */
function po(raio, alt, cor = '#f5f7f8') {
  const pos = [], n = 120, H = (x, z) => { const d = hypot(x / raio, z / (raio * 0.72)); return max(0, alt * pow(max(0, 1 - d), 0.85) * (1 + 0.16 * sin(x * 3.1 + z * 2) + 0.12 * sin(z * 5.3 - x * 2.2)) + (d < 1 ? 0.05 * (sin(x * 17 + z * 9) + sin(z * 23 - x * 11)) * (1 - d) : 0)) - 0.01; };
  const v = (i, j) => { const x = mix(-raio, raio, i / n), z = mix(-raio, raio, j / n); return [x, H(x, z), z]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const A = v(i, j), B = v(i + 1, j), C = v(i, j + 1), D = v(i + 1, j + 1); pos.push(...A, ...C, ...B, ...B, ...C, ...D); }
  const m = plastico(cor, 0.95), g = grupo(peca(acabar(pos, 1.4), m)), grao = new THREE.IcosahedronGeometry(1, 1), todos = [];
  for (let i = 0; i < 1500; i++) { const a = acaso() * 2 * PI, d = raio * (0.55 + 1.2 * pow(acaso(), 1.8)), s = 0.012 + 0.05 * pow(acaso(), 4), x = cos(a) * d, z = sin(a) * d * 0.72, p = grao.attributes.position; for (let k = 0; k < p.count; k++) todos.push(p.getX(k) * s + x, p.getY(k) * s + max(0, H(x, z)) + s * 0.7, p.getZ(k) * s + z); }
  g.add(peca(acabar(todos, 1.5), m)); return g;
}
/** gotas de água presas na embalagem */
function gotas(g, r, y0, y1, n) {
  const m = mat({ color: '#ffffff', transmission: 1, ior: 1.33, roughness: 0, thickness: 0.1 }), base = new THREE.SphereGeometry(1, 18, 12), todas = [];
  for (let i = 0; i < n; i++) { const a = (acaso() - 0.5) * PI * 1.15, s = 0.035 + 0.13 * pow(acaso(), 3), o = peca(base, m); o.scale.set(s, s * mix(1, 1.25, acaso()), s * 0.55); o.position.set(sin(a) * (r + s * 0.12), mix(y0, y1, acaso()), cos(a) * (r + s * 0.12)); o.rotation.y = a; o.updateMatrix(); todas.push(base.clone().applyMatrix4(o.matrix)); }
  g.add(peca(mergeGeometries(todas), m));
}
function spraySal() {
  const r = 2.45, h = 11.6, t = rotulo({ larg: 5.4, alt: 7.3, bloco: 3.75, fundo: BRANCO, cor: TINTA, destaque: AZUL, nome: ['Spray', 'de sal'], linha: 'Textura de praia', medida: '200 ml', faixa: 1.5, tam: 1.3, topo: 0.55, ppc: 180 }), preto = plastico('#0d1113', 0.32);
  const g = grupo(
    torno([[0, 0], [r, 0, 0.45], [r, h, 1.5], [1.15, h + 1.1, 0.35], [1.15, h + 1.7], [0.92, h + 1.7], [0.92, h + 0.95, 0.35], [r - 0.2, h - 0.2, 1.3], [r - 0.2, 0.4, 0.35], [0, 0.4]], mat({ color: '#ffffff', roughness: 0.02, transmission: 1, ior: 1.5, thickness: 0.4, attenuationColor: new THREE.Color('#1badee'), attenuationDistance: 0.55 })),
    torno([[0, 0.42], [r - 0.21, 0.42, 0.35], [r - 0.21, h - 1.4], [0, h - 1.4]], liquido('#8fdcfa', 7, { ior: 1.33 })),
    manga(r + 0.012, 1.5, 7.3, t, { volta: 5.4 / (2 * PI * r) }), poe(serrilhada(1.42, 1.25, preto, 46), 0, h + 1.05), poe(torno([[0, 0], [1.02, 0, 0.05], [1.02, 1.75, 0.3], [0, 1.9]], preto), 0, h + 2.35),
    poe(peca(new THREE.CylinderGeometry(0.13, 0.13, h - 0.6, 24), plastico('#dfe6ea', 0.3, { transmission: 0.6 })), 0, h / 2 + 0.6),
  );
  const bico = peca(new THREE.CylinderGeometry(0.3, 0.34, 0.16, 40), plastico('#e9eef0', 0.3)); bico.rotation.x = PI / 2; bico.rotation.z = 0; g.add(poe(bico, 0, h + 3.35, 1.05));
  return g;
}
function shampoo() {
  const r = 3.1, h = 14.6, preto = plastico('#0d1113', 0.3), t = rotulo({ larg: 2 * PI * r, alt: h - 1.7, bloco: 4.5, fundo: '#14191d', cor: BRANCO, destaque: AZUL, nome: ['Shampoo', 'cabelo', 'e barba'], linha: 'Limpa sem ressecar', medida: '300 ml', faixa: 2, tam: 1.18, topo: 1.1 });
  const bico = new THREE.CatmullRomCurve3([[0, 0, 0], [-0.9, 0.1, 0.35], [-1.9, 0.04, 0.8], [-2.45, -0.22, 1.04], [-2.62, -0.62, 1.1]].map((p) => new THREE.Vector3(...p)));
  return grupo(
    torno([[0, 0], [r, 0, 0.35], [r, h, 1.3], [1.5, h + 0.75, 0.25], [1.5, h + 1.1], [0, h + 1.1]], plastico('#14191d', 0.42)), manga(r + 0.012, 0.45, h - 1.7, t),
    poe(serrilhada(1.72, 1.5, preto, 54), 0, h + 0.8), poe(torno([[0, 0], [0.62, 0], [0.62, 1.2, 0.08], [0, 1.2]], preto), 0, h + 2.25), poe(torno([[0, 0], [0.34, 0], [0.34, 1.1], [0, 1.1]], materiais.aco), 0, h + 3.3),
    poe(torno([[0, 0], [1.02, 0, 0.18], [0.98, 0.95, 0.32], [0, 1.08]], preto), 0, h + 4.2), poe(peca(new THREE.TubeGeometry(bico, 60, 0.4, 36), preto), 0, h + 4.62),
  );
}
/** bisnaga em pé sobre a tampa: redonda embaixo e achatada na solda de cima */
function cremeCachos() {
  const r = 2.35, y0 = 2.35, h = 13.4, n = 240, k = 120, larg = 2 * PI * r, solda = 1.05;
  const t = rotulo({ larg, alt: h, bloco: 4, fundo: AZUL, cor: TINTA, destaque: TINTA, nome: ['Creme', 'para', 'cachos'], linha: 'Define sem pesar', medida: '250 ml', faixa: 1.9, tam: 1.38, topo: 2.1, ppc: 125 });
  const v = (q, j) => { const f = j / k, y = f * h, a = pow(suave(0.02, (h - solda) / h, f), 1.15), rx = mix(r, larg / 4 - 0.02, a), rz = mix(r, 0.09, a), e = mix(1, 0.55, a), s = sin(q), c = cos(q), rib = y > h - solda ? 0.03 * sin((y - h + solda) * 26) : 0; return [Math.sign(s) * pow(abs(s), e) * rx, y + y0, Math.sign(c) * pow(abs(c), mix(1, 0.8, a)) * (rz + rib)]; };
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= k; j++) {
    // pontos a distâncias iguais na volta, para a impressão não esticar onde a bisnaga achata
    const N = 1440, volta = Array.from({ length: N + 1 }, (_, i) => v(-PI + (i / N) * 2 * PI, j)), soma = [0]; for (let i = 1; i <= N; i++) soma.push(soma[i - 1] + hypot(volta[i][0] - volta[i - 1][0], volta[i][2] - volta[i - 1][2]));
    for (let i = 0, p = 0; i <= n; i++) { const alvo = (i / n) * soma[N]; while (p < N - 1 && soma[p + 1] < alvo) p++; const t = min(1, max(0, (alvo - soma[p]) / (soma[p + 1] - soma[p] || 1))); pos.push(...volta[p].map((c, z) => mix(c, volta[p + 1][z], t))); uv.push(i / n, j / k); }
  }
  for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return grupo(peca(g, mat({ map: t, color: '#ffffff', roughness: 0.34, clearcoat: 0.35, clearcoatRoughness: 0.25, side: THREE.DoubleSide })), torno([[0, 0], [r - 0.1, 0, 0.18], [r - 0.02, 2.2, 0.12], [r - 0.35, 2.36], [0, 2.36]], plastico('#0d1113', 0.34)));
}
function oleoBarba() {
  const r = 1.8, h = 6.1, t = rotulo({ larg: 4.4, alt: 3.95, bloco: 2.75, fundo: BRANCO, cor: TINTA, destaque: AZUL, nome: ['Óleo', 'de barba'], linha: 'Amacia o fio', medida: '30 ml', faixa: 0.75, tam: 0.72, topo: 0.32, ppc: 240 }), preto = plastico('#0d1113', 0.4);
  return grupo(
    torno([[0, 0], [r, 0, 0.35], [r, h, 0.85], [0.98, h + 0.75, 0.25], [0.98, h + 1.2], [0.78, h + 1.2], [0.78, h + 0.65, 0.25], [r - 0.22, h - 0.12, 0.75], [r - 0.22, 0.45, 0.3], [0, 0.45]], vidro()),
    torno([[0, 0.46], [r - 0.23, 0.46, 0.3], [r - 0.23, h - 0.9, 0.05], [0, h - 0.9]], liquido('#e79a1c', 2.6, { ior: 1.46 })),
    manga(r + 0.012, 0.75, 3.95, t, { volta: 4.4 / (2 * PI * r) }), poe(serrilhada(1.22, 1.3, preto, 44), 0, h + 0.72), poe(torno([[0, 0], [0.72, 0, 0.1], [0.78, 0.5, 0.2], [0.62, 0.8, 0.3], [0.66, 2.1, 0.3], [0.46, 2.75, 0.4], [0, 2.85]], plastico('#15191c', 0.7)), 0, h + 1.95),
    poe(torno([[0.24, 0], [0.31, 0.25], [0.31, h - 0.2], [0.23, h - 0.2], [0.23, 0.28], [0.16, 0]], vidro(), 60), 0, 1),
  );
}
function balm({ dePe = true } = {}) {
  const r = 3.4, h = 2.2, branco = () => plastico(BRANCO, 0.36), lata = () => { const [c, x] = tela(2 * PI * r, 1.5, 130); faixas(x, 0, 2 * PI * r, 1.5, 1.5); return grupo(torno([[0, 0], [r - 0.06, 0, 0.2], [r - 0.06, h, 0.05], [0, h]], branco()), torno([[r - 0.05, 0.62, 0.02], [r, 0.62, 0.03], [r, h, 0.24], [0, h]], branco()), manga(r + 0.012, 0.66, 1.3, textura(c)), poe(selo(r - 0.24, BRANCO, TINTA, 'Balm de barba'), 0, h + 0.008)); };
  const g = grupo(lata()); if (!dePe) return g;
  const b = lata(), apoio = grupo(b); b.rotation.x = PI / 2 - 0.2; apoio.rotation.y = 0.3; apoio.position.set(-0.6, h + r - 0.1, -1.2); g.add(apoio); return g;
}

/* ---------- Mechas de cabelo ---------- */
/** Mecha cortada, deitada na mesa e presa por um elástico. tipo: 'liso', 'onda', 'cacho' (um só), 'cachos', 'crespo' ou 'barba'.
    solta: sem mesa embaixo, para a mecha pendurada */
export function mecha(tipo, { comp = 15, fios = { liso: 2600, onda: 2400, cacho: 1300, cachos: 1500, crespo: 1000, barba: 1500 }[tipo], cor = '#120d0a', grosso = 0.85, solta = false } = {}) {
  const F = new Fios(), n = { liso: 30, onda: 44, cacho: 110, cachos: 90, crespo: 170, barba: 14 }[tipo], emMolas = tipo === 'crespo' || tipo === 'cachos', grosso2 = tipo === 'cachos' ? 0.17 : 0.055, voltas = comp / 2.1, chao = solta ? -99 : 0.03;
  // eixo da mecha em t (0 a 1)
  const eixo = (t) => {
    if (tipo === 'cacho') { const R = 1.05 * suave(0, 0.12, t) * mix(1, 0.72, t), a = t * voltas * 2 * PI; return [t * comp, R + 0.3 + R * cos(a + PI), R * sin(a) + (solta ? 0 : 0.9 * sin(t * 2.4))]; }
    if (emMolas || tipo === 'barba') return [t * comp, solta || !emMolas ? 0.45 : mix(0.4, 0.95, suave(0, 0.25, t)), solta ? 0 : 0.9 * sin(t * 2.2)];
    const a = tipo === 'onda' ? 0.75 : 0.12; return [t * comp, 0.42 + (tipo === 'onda' ? 0.22 * sin(t * 13 + 1) * suave(0.05, 0.3, t) : 0), a * sin(t * (tipo === 'onda' ? 11 : 3)) * suave(0, 0.25, t) + (solta ? 0 : 1.4 * t * t)];
  };
  // crespo: molinhas finas; cachos: molas largas. Cada uma com o seu giro
  const largo = tipo === 'cachos', molas = Array.from({ length: largo ? 9 : 30 }, (_, i) => ({ q: largo ? i * 2.4 : acaso() * 2 * PI, d: largo ? sqrt((i + 0.3) / 9) : sqrt(acaso()), f: acaso() * 6.28, passo: largo ? mix(1.5, 1.95, acaso()) : mix(0.36, 0.5, acaso()), R: largo ? mix(0.36, 0.48, acaso()) : mix(0.13, 0.2, acaso()), fim: mix(0.72, 1, acaso()), lado: acaso() < 0.5 ? -1 : 1 }));
  for (let i = 0; i < fios; i++) {
    const q = acaso() * 2 * PI, d = sqrt(acaso()), fim = mix(0.8, 1.02, pow(acaso(), 0.6)), foge = acaso() < 0.05 ? 0.5 : 0.12, f1 = acaso() * 6.28, f2 = acaso() * 6.28, M = molas[i % molas.length];
    const abre = (t) => (tipo === 'cacho' ? mix(0.3, 0.42, t) : mix(0.42, grosso, suave(0, 0.5, t))) * mix(1, 0.62, suave(0.7, 1, t)) * (t < 0.07 ? mix(1.15, 0.8, t / 0.07) : 1);
    F.fio(Array.from({ length: n + 1 }, (_, k) => {
      const [x, y, z] = eixo((k / n) * (emMolas ? M.fim * mix(0.94, 1, fim) : fim)), t = x / comp;
      if (emMolas) {
        const abreM = mix(0.3, largo ? 1.25 : 1.5, suave(0.02, 0.7, t)) * M.d, R = M.R * suave(0.02, 0.12, t), a = M.lado * (x / M.passo) * 2 * PI + M.f, e = grosso2 * d * suave(-0.1, 0.1, t), s = foge * 0.5 * suave(0.1, 1, t);
        return [x + e * sin(q + a), max(chao, y + sin(M.q) * abreM * (solta ? 1 : 0.5) + R * cos(a) + e * cos(q) + s * 0.4 * sin(t * 11 + f1)), z + cos(M.q) * abreM + R * sin(a) + e * sin(q) + s * sin(t * 9 + f2)];
      }
      const r = (tipo === 'barba' ? mix(0.42, 1.25, suave(0, 0.8, t)) : abre(t)) * d, s = (tipo === 'barba' ? 0.24 : foge) * suave(0.1, 1, t);
      return [x, max(chao, y + sin(q) * r * (solta ? 0.8 : 0.62) + s * 0.35 * sin(t * 9 + f1)), z + cos(q) * r + s * sin(t * 7 + f2)];
    }), tipo === 'barba' ? 0.021 : 0.017);
  }
  const elastico = peca(new THREE.TorusGeometry(tipo === 'cacho' ? 0.34 : 0.42, 0.12, 24, 80), plastico(AZUL, 0.6)), [ex, ey, ez] = eixo(tipo === 'barba' ? 0.1 : 0.05); elastico.rotation.y = PI / 2; elastico.scale.y = solta ? 0.88 : 0.72; elastico.position.set(ex, ey, ez);
  return grupo(peca(F.geometria(), mat({ color: cor, roughness: 0.3, metalness: 0 })), elastico);
}
/** a mecha pendurada, para escolher o tipo de cabelo; sem fundo */
const pendurada = (tipo, comp, cor, dist = 56) => ({ faz: () => { semente = 5; const m = mecha(tipo, { comp, cor, solta: true }), g = grupo(m); m.position.set(-comp / 2, -0.45, 0); g.rotation.z = -PI / 2; const fora = grupo(g); fora.rotation.y = 0.5; return fora; }, proporcao: 1 / 2, camera: { alvo: [0, 0, 0], dist, sobe: 0, lado: 0, fov: 14, abre: 0.05 }, luz: 'retrato' });

/* ---------- Cenários ---------- */
/** fundo infinito: a mesa sobe em curva e vira parede */
function fundo(cor, { rugoso = 0.9, atras = 34, curva = 26 } = {}) {
  const p = [[70, 0], ...Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * (PI / 2); return [-atras - curva * sin(a), curva - curva * cos(a)]; }), [-atras - curva, 190]], pos = [], nor = [], idx = [], L = 190;
  p.forEach(([z, y], i) => { const a = i === 0 ? 0 : i > 41 ? PI / 2 : ((i - 1) / 40) * (PI / 2); for (const x of [-L, L]) { pos.push(x, y, z); nor.push(0, cos(a), sin(a)); } if (i) { const b = (i - 1) * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  return peca(g, mat({ color: cor, roughness: rugoso, metalness: 0, side: THREE.DoubleSide }));
}
const bloco = (r, h, cor) => torno([[0, 0], [r, 0], [r, h, 0.12], [0, h]], plastico(cor, 0.85));
const gira = (o, y) => { o.rotation.y = y; return o; };
const mesa = { azul: () => fundo(ACHAO), gelo: () => fundo('#dde2e4'), cinza: () => fundo('#bcc6cb'), escuro: () => fundo('#12181c', { rugoso: 0.42 }) };

/** faz(): o que está na mesa. alvo, dist, sobe (graus) e lado (graus) põem a câmera; abre é o tamanho da íris. */
const foto = (cenario, faz, camera, proporcao = 4 / 5) => ({ faz: async () => { await carregaFontes(); semente = 5; const g = new THREE.Group(); g.add(mesa[cenario](), ...[faz()].flat()); return g; }, proporcao, camera: { fov: 17, sobe: 12, lado: 0, abre: 0.35, ...camera }, luz: cenario === 'escuro' ? 'produto-escuro' : 'produto', exposicao: { azul: 0.8, gelo: 0.8, cinza: 0.84, escuro: 1 }[cenario] });
const cartao = (larg, y0, y1, z) => poe(peca(new THREE.PlaneGeometry(larg, y1 - y0), mat({ color: '#ffffff', roughness: 1, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.55, side: THREE.DoubleSide })), 0, (y0 + y1) / 2, z);
const solto = (faz, camera) => ({ faz: async () => { await carregaFontes(); semente = 5; return grupo(...[faz()].flat()); }, proporcao: 4 / 5, camera: { fov: 17, sobe: 8, lado: 0, abre: 0.03, ...camera }, luz: 'produto', exposicao: 0.9 });
export const produtos = {
  'fio-liso': pendurada('liso', 12, '#120d0a'), 'fio-ondulado': pendurada('onda', 12, '#24160d'), 'fio-cacheado': pendurada('cachos', 11, '#1b110b'), 'fio-crespo': pendurada('crespo', 9, '#120d0a', 44), 'fio-barba': pendurada('barba', 5.4, '#2a180e', 27),
  'pomada-matte': foto('azul', () => pomadaMatte(), { alvo: [1.3, 3.1, -1], dist: 64, sobe: 27, lado: -4 }),
  'pomada-brilho': foto('cinza', () => gira(pomadaBrilho(), 0.12), { alvo: [0, 3.1, 0], dist: 50, sobe: 13 }),
  'po-modelador': foto('escuro', () => [poe(gira(poModelador(), 0.1), -1.2, 0, 0), poe(po(2.9, 1.15), 3, 0, 1.6)], { alvo: [0.5, 4.4, 0], dist: 56, sobe: 15 }),
  'spray-de-sal': foto('cinza', () => { const s = spraySal(); gotas(s, 2.45, 0.8, 11, 260); return [poe(s, -1.6, 0, 0), poe(gira(mecha('onda', { comp: 11.5 }), -0.32), -2.4, 0, 4.2)]; }, { alvo: [0.7, 7.3, 0], dist: 74, sobe: 13 }),
  shampoo: foto('azul', () => gira(shampoo(), 0.06), { alvo: [-0.2, 9.9, 0], dist: 86, sobe: 9 }),
  'creme-para-cachos': foto('cinza', () => [poe(gira(cremeCachos(), 0.1), -1.4, 0, 0), poe(gira(mecha('cachos', { comp: 9 }), -0.28), -1.4, 0, 4.6)], { alvo: [0.5, 7.4, 0], dist: 74, sobe: 13 }),
  'oleo-de-barba': foto('escuro', () => gira(oleoBarba(), 0.1), { alvo: [0, 5.1, 0], dist: 58, sobe: 9 }),
  'balm-de-barba': foto('azul', () => balm(), { alvo: [0, 4, -0.3], dist: 56, sobe: 16 }),
  // recortados, sem mesa, para o carrossel do celular. O vidro ganha um cartão branco atrás, menor que ele: só aparece através do líquido
  'solo-pomada-matte': solto(() => pomadaMatte(), { alvo: [2.3, 3.3, -1], dist: 62, sobe: 20, lado: -4 }), 'solo-pomada-brilho': solto(() => [gira(pomadaBrilho(), 0.12), cartao(6.2, 0.5, 4, -3.75)], { alvo: [0, 2.9, 0], dist: 36, sobe: 12 }),
  'solo-po-modelador': solto(() => gira(poModelador(), 0.1), { alvo: [0, 4.6, 0], dist: 42 }), 'solo-spray-de-sal': solto(() => { const s = spraySal(); gotas(s, 2.45, 0.8, 11, 260); return [s, cartao(4, 0.6, 10.6, -2.5)]; }, { alvo: [0, 7.9, 0], dist: 68 }),
  'solo-shampoo': solto(() => gira(shampoo(), 0.06), { alvo: [-0.2, 9.8, 0], dist: 82 }), 'solo-creme-para-cachos': solto(() => gira(cremeCachos(), 0.1), { alvo: [0, 7.9, 0], dist: 68 }),
  'solo-oleo-de-barba': solto(() => [gira(oleoBarba(), 0.1), cartao(2.9, 0.5, 5.6, -1.85)], { alvo: [0, 5.4, 0], dist: 47 }), 'solo-balm-de-barba': solto(() => balm(), { alvo: [-0.3, 4.4, -0.3], dist: 44, sobe: 12 }),
  // os quatro favoritos em uma prateleira só, cada um no meio da sua coluna
  favoritos: foto('azul', () => { const s = spraySal(); gotas(s, 2.45, 0.8, 11, 200); return [
    poe(bloco(4.6, 4.2, ACHAO), -24, 0, 0), poe(gira(poModelador(), 0.14), -24.6, 4.2, 0.4), poe(po(1.25, 0.5), -22.3, 4.2, 1.9), poe(s, -8.3, 0, 0), poe(gira(mecha('onda', { comp: 13 }), -0.35), -7.4, 0, 4),
    poe(bloco(4.8, 3.2, ACHAO), 8, 0, 0), poe(gira(balm(), -0.12), 8, 3.2, 0.4), poe(gira(cremeCachos(), -0.14), 23.6, 0, 0), poe(gira(mecha('cachos', { comp: 8.5 }), -0.1), 17.6, 0, 5)]; }, { alvo: [0, 8.6, 0], dist: 92, sobe: 8, fov: 16.8, abre: 0.3 }, 64 / 27),
  // a linha inteira, para o alto da página de produtos; o vazio de cima é o lugar do título
  linha: foto('gelo', () => [
    poe(gira(pomadaBrilho(), 0.22), -20.4, 0, 1), poe(gira(shampoo(), 0.12), -12.2, 0, -3), poe(gira(poModelador(), 0.14), -6.7, 0, 1.4), poe(gira(spraySal(), 0.04), -0.6, 0, -3.4), poe(gira(oleoBarba(), -0.1), 5.2, 0, 1.6),
    poe(gira(cremeCachos(), -0.14), 11.4, 0, -2.6), poe(gira(balm(), -0.2), 20.2, 0, 0.6), poe(gira(pomadaMatte({ aberta: false }), 0.02), -0.7, 0, 7.4), poe(gira(mecha('cachos', { comp: 9 }), 0.12), 6.4, 0, 8), poe(gira(mecha('onda', { comp: 10 }), 0.1), -17.4, 0, 8)], { alvo: [0, 11.6, 0], dist: 92, sobe: 12, fov: 20, abre: 0.4 }, 16 / 9),
};
