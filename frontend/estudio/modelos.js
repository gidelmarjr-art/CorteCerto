/* As ferramentas do site, modeladas em código. Cada item devolve um grupo deitado no plano XY, visto de cima (+Z). */
import * as THREE from 'three';
import { busto } from './cabecas.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const { PI, sin, cos, sqrt, abs, sign, pow, min, max } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const suave = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
/** curva por pontos [x, valor]: cúbica monótona, passa pelos pontos sem criar ondas */
const curva = (pts) => {
  const n = pts.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  return (x) => {
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < n; i++) if (x <= pts[i][0]) { const h = pts[i][0] - pts[i - 1][0], t = (x - pts[i - 1][0]) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * pts[i - 1][1] + (t3 - 2 * t2 + t) * h * m[i - 1] + (3 * t2 - 2 * t3) * pts[i][1] + (t3 - t2) * h * m[i]; }
    return pts[n - 1][1];
  };
};
let semente = 7;
const acaso = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };

export const AZUL = '#0a9fd8';
const mat = (o) => new THREE.MeshPhysicalMaterial(o);
export const materiais = {
  aco: mat({ color: '#d9dde0', metalness: 1, roughness: 0.17 }),
  fio: mat({ color: '#eef1f3', metalness: 1, roughness: 0.08 }),
  acoFosco: mat({ color: '#b4babf', metalness: 1, roughness: 0.38 }),
  preto: mat({ color: '#0d0f11', metalness: 0, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.22 }),
  borracha: mat({ color: '#101214', metalness: 0, roughness: 0.72 }),
  azul: mat({ color: AZUL, metalness: 0, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.2 }),
  resina: mat({ color: '#08090a', metalness: 0, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }),
};

/** Casca que liga seções fechadas (todas com o mesmo número de pontos). */
function casca(secoes, vinco = 0.5) {
  const n = secoes[0].length, pos = [], tri = (a, b, c) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  for (let i = 0; i < secoes.length - 1; i++) for (let j = 0; j < n; j++) {
    const a = secoes[i][j], b = secoes[i][(j + 1) % n], c = secoes[i + 1][j], d = secoes[i + 1][(j + 1) % n];
    tri(a, c, b); tri(b, c, d);
  }
  for (const [s, inv] of [[secoes[0], false], [secoes.at(-1), true]]) {
    const m = s.reduce((t, p) => t.add(p), V(0, 0)).divideScalar(n);
    for (let j = 0; j < n; j++) inv ? tri(m, s[(j + 1) % n], s[j]) : tri(m, s[j], s[(j + 1) % n]);
  }
  return acabar(pos, vinco);
}
function acabar(pos, vinco) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  // orienta as faces para fora, qualquer que seja o sentido das seções
  let vol = 0; const a = V(0, 0), b = V(0, 0), c = V(0, 0);
  for (let i = 0; i < pos.length; i += 9) { a.fromArray(pos, i); b.fromArray(pos, i + 3); c.fromArray(pos, i + 6); vol += a.dot(b.cross(c)); }
  if (vol < 0) for (let i = 0; i < pos.length; i += 9) for (let k = 0; k < 3; k++) { const p = g.attributes.position.array; [p[i + 3 + k], p[i + 6 + k]] = [p[i + 6 + k], p[i + 3 + k]]; }
  g.computeVertexNormals();
  return toCreasedNormals(g, vinco);
}
/** superelipse no plano YZ em x */
const oval = (x, cy, cz, ry, rz, e = 2, n = 48) => Array.from({ length: n }, (_, i) => {
  const t = (i / n) * 2 * PI, c = cos(t), s = sin(t);
  return V(x, cy + sign(c) * pow(abs(c), 2 / e) * ry, cz + sign(s) * pow(abs(s), 2 / e) * rz);
});
const peca = (g, m) => new THREE.Mesh(g, m);
const junta = (...o) => { const g = new THREE.Group(); g.add(...o); return g; };
function tubo(pontos, raio, n = 80, achata = 1) {
  const c = new THREE.CatmullRomCurve3(pontos, false, 'centripetal'), secoes = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = c.getPointAt(t), d = c.getTangentAt(t), lado = V(-d.y, d.x, 0).normalize(), r = raio(t);
    secoes.push(Array.from({ length: 32 }, (_, k) => { const a = (k / 32) * 2 * PI; return V(p.x + lado.x * cos(a) * r, p.y + lado.y * cos(a) * r, p.z + sin(a) * r * achata); }));
  }
  return casca(secoes, 0.9);
}
const placa = (forma, fundo, chanfro, seg = 4) => { const g = new THREE.ExtrudeGeometry(forma, { depth: fundo - 2 * chanfro, bevelEnabled: chanfro > 0, bevelSize: chanfro, bevelThickness: chanfro, bevelSegments: seg, curveSegments: 48 }); g.translate(0, 0, chanfro - fundo / 2); return toCreasedNormals(g, 0.6); };
function anel(cx, cy, rx, ry, tubo_, m, z = 0, achata = 1) {
  const g = new THREE.TorusGeometry(1, 1, 40, 120), p = g.attributes.position;
  for (let i = 0; i <= 40; i++) for (let j = 0; j <= 120; j++) {
    const k = i * 121 + j, v = (i / 40) * 2 * PI, u = (j / 120) * 2 * PI;
    const nx = cos(u) / rx, ny = sin(u) / ry, l = sqrt(nx * nx + ny * ny);
    p.setXYZ(k, cx + cos(u) * rx + (nx / l) * cos(v) * tubo_, cy + sin(u) * ry + (ny / l) * cos(v) * tubo_, z + sin(v) * tubo_ * achata);
  }
  g.computeVertexNormals();
  return peca(g, m);
}

/* ---------- Tesoura ---------- o eixo fica na origem; `lado` 1 = cabo de cima, -1 = cabo de baixo (com o apoio do dedo) */
function metade(lado) {
  const g = new THREE.Group(), M = materiais, z0 = lado > 0 ? -0.13 : 0.13;
  const L = 9.6, secoes = [], fios = [];
  const dorso = curva([[-1.5, -0.42], [-0.4, -0.66], [0.9, -0.62], [4, -0.5], [7.2, -0.33], [9.0, -0.13], [L, 0.03]]);
  const corte = curva([[-1.5, 0.42], [-0.5, 0.58], [0.5, 0.5], [1.4, 0.24], [5, 0.15], [L, 0.05]]);
  const grossura = curva([[-1.5, 0.17], [0, 0.17], [L * 0.7, 0.12], [L, 0.045]]);
  for (let i = 0; i <= 160; i++) {
    const x = mix(-1.5, L, i / 160), d = dorso(x), c = corte(x), t = grossura(x), w = c - d, k = suave(0.6, 2, x);
    const vinco = c - w * mix(0.12, 0.42, k), f = mix(t * 0.9, 0.012, k); // chanfro até o fio
    secoes.push([V(x, d + w * 0.06, -t), V(x, c, -t * mix(1, 0.3, k)), V(x, c, f), V(x, vinco, t), V(x, d + w * 0.16, t), V(x, d, t * 0.35), V(x, d, -t * 0.5)]);
    if (x > 1.6) fios.push([V(x, vinco - 0.004, t + 0.002), V(x, vinco + (c - vinco) * 0.5, mix(t, f, 0.5) + 0.004), V(x, c, f + 0.003), V(x, c, f - 0.01), V(x, vinco, t - 0.02)]);
  }
  g.add(peca(casca(secoes, 0.28), M.aco), peca(casca(fios, 0.2), M.fio));
  const ax = -7.35, ay = 1.42;
  g.add(peca(tubo([V(-0.7, 0), V(-2.2, 0.06), V(-3.8, 0.3), V(-5.2, 0.62), V(-6.3, 0.86)], (t) => mix(0.5, 0.27, suave(0, 0.55, t)), 90, 0.52), M.aco));
  g.add(anel(ax, ay, 1.3, 1.08, 0.26, M.aco, 0, 0.86), anel(ax, ay, 1.06, 0.84, 0.12, M.azul, 0, 1.7));
  if (lado < 0) g.add(peca(tubo([V(-8.35, 2.05), V(-8.95, 2.42), V(-9.6, 2.5), V(-10.25, 2.2)], (t) => mix(0.21, 0.13, t), 50, 0.85), M.aco));
  g.position.z = z0;
  if (lado < 0) g.scale.y = -1;
  return g;
}
function parafuso() {
  const M = materiais, g = new THREE.Group(), n = 28, forma = new THREE.Shape();
  for (let i = 0; i <= n * 8; i++) { const a = (i / (n * 8)) * 2 * PI, r = 0.46 + 0.022 * cos(a * n); i ? forma.lineTo(cos(a) * r, sin(a) * r) : forma.moveTo(r, 0); }
  const disco = peca(placa(forma, 0.24, 0.05), M.aco); disco.position.z = 0.42;
  const miolo = peca(new THREE.CylinderGeometry(0.27, 0.29, 0.1, 64), M.azul); miolo.rotation.x = PI / 2; miolo.position.z = 0.57;
  const fenda = peca(new THREE.BoxGeometry(0.4, 0.07, 0.05), M.borracha); fenda.position.z = 0.61; fenda.rotation.z = 0.5;
  g.add(disco, miolo, fenda); return g;
}
export const tesoura = (abertura = 0) => { const a = metade(1), b = metade(-1); a.rotation.z = -abertura; b.rotation.z = abertura; return junta(a, b, parafuso()); };

/* ---------- Pente ---------- */
export function pente(m = materiais.preto, comprimento = 15) {
  const f = new THREE.Shape(), L = comprimento / 2, alto = 1.45, raiz = 0.42, ponta = -1.35;
  f.moveTo(-L, raiz); f.lineTo(-L + 0.05, 0.9); f.quadraticCurveTo(-L + 0.1, alto, -L + 0.9, alto); f.lineTo(L - 0.9, alto - 0.12); f.quadraticCurveTo(L - 0.1, alto - 0.12, L - 0.05, 0.8); f.lineTo(L, raiz);
  f.lineTo(L - 0.1, ponta + 0.25); f.quadraticCurveTo(L - 0.2, ponta, L - 0.36, ponta + 0.2); f.lineTo(L - 0.4, raiz);
  let x = L - 0.4;
  while (x > -L + 0.62) {
    const grosso = x < 0.2, vao = grosso ? 0.17 : 0.085, dente = grosso ? 0.17 : 0.085, h = ponta + (grosso ? 0 : 0.05);
    x -= vao; f.lineTo(x + vao * 0.2, raiz + 0.04); f.lineTo(x, raiz);
    f.lineTo(x - dente * 0.22, h + 0.12); f.quadraticCurveTo(x - dente * 0.5, h - 0.03, x - dente * 0.78, h + 0.12); x -= dente; f.lineTo(x, raiz);
  }
  x -= 0.1; f.lineTo(x, raiz); f.lineTo(x - 0.03, ponta + 0.2); f.quadraticCurveTo(-L + 0.2, ponta, -L + 0.08, ponta + 0.25); f.lineTo(-L, raiz);
  const g = junta(peca(placa(f, 0.34, 0.028, 2), m));
  const friso = new THREE.Shape(); friso.moveTo(-L + 1, 0.98); friso.lineTo(L - 1, 0.88); friso.lineTo(L - 1, 0.8); friso.lineTo(-L + 1, 0.88);
  const fr = peca(placa(friso, 0.05, 0.01, 1), m); fr.position.z = 0.18; g.add(fr);
  return g;
}

/* ---------- Navalha ---------- */
export function navalha() {
  const g = new THREE.Group(), M = materiais, lam = new THREE.Group();
  const secoes = [], x0 = 0.9, x1 = 9.1;
  for (let i = 0; i <= 140; i++) {
    const x = mix(x0, x1, i / 140), fim = max(0, (x - (x1 - 0.8)) / 0.8), ombro = suave(x0, x0 + 1.15, x);
    const topo = 0.62 - 0.5 * pow(fim, 3), base = mix(0.12, -1.42, ombro) + (fim > 0 ? 0.5 * pow(fim, 4) : 0), h = topo - base, t = mix(0.24, 0.29, ombro) * (1 - 0.35 * pow(fim, 3));
    const frente = [], tras = [];
    for (let k = 0; k <= 18; k++) { const u = k / 18, esp = u < 0.12 ? t * sqrt(max(0.02, 1 - pow(1 - u / 0.12, 2))) : t * mix(pow(1 - (u - 0.12) / 0.88, 2.1), 1 - (u - 0.12) * 0.25, 1 - ombro); frente.push(V(x, topo - u * h, max(0.008, esp))); tras.push(V(x, topo - u * h, -max(0.008, esp))); }
    secoes.push([...frente, ...tras.reverse()]);
  }
  lam.add(peca(casca(secoes, 0.35), M.fio));
  lam.add(peca(tubo([V(1.3, 0.38), V(0.2, 0.3), V(-0.9, 0.3), V(-1.9, 0.62), V(-2.75, 1.35)], (t) => mix(0.27, 0.13, suave(0.4, 1, t)), 80, 0.8), M.aco));
  g.add(lam);
  const cabo = new THREE.Group(), lados = [];
  for (const z of [0.36, -0.36]) {
    const s = [];
    for (let i = 0; i <= 120; i++) { const u = i / 120, x = mix(0.55, -9.7, u), arco = -0.95 * sin(u * PI) * 0.62, larg = 0.36 + 0.34 * pow(sin(min(1, u * 1.08) * PI * 0.82), 1.2), ponta = sqrt(max(0.001, 1 - pow(2 * u - 1, 24))); s.push(oval(x, 0.3 + arco, z, larg * ponta, 0.13 * ponta, 2.6, 40)); }
    lados.push(peca(casca(s, 0.8), M.resina));
  }
  cabo.add(...lados);
  for (const [x, y] of [[0, 0.3], [-9.15, 0.2]]) { const p = peca(new THREE.CylinderGeometry(0.15, 0.17, 1.06, 40), M.aco); p.rotation.x = PI / 2; p.position.set(x, y, 0); const a = peca(new THREE.CylinderGeometry(0.075, 0.075, 1.12, 32), M.azul); a.rotation.x = PI / 2; a.position.copy(p.position); cabo.add(p, a); }
  cabo.rotation.z = 0.3; g.add(cabo);
  return g;
}

/* ---------- Pincel ---------- cerdas de verdade, uma a uma */
export function pincel() {
  const g = new THREE.Group(), M = materiais;
  const perfil = [[0, -7.4], [1.25, -7.4], [1.42, -7.25], [1.46, -6.9], [1.3, -6.35], [1.02, -5.8], [0.8, -5.1], [0.78, -4.5], [1.0, -3.7], [1.32, -3.0], [1.46, -2.3], [1.4, -1.7], [1.18, -1.32], [1.12, -1.2]];
  const c = new THREE.SplineCurve(perfil.map(([r, y]) => new THREE.Vector2(r, y)));
  const cabo = peca(acabar(Array.from(new THREE.LatheGeometry(c.getPoints(160), 160).toNonIndexed().attributes.position.array), 0.7), M.resina);
  const aro = (y, h, r, m) => { const a = peca(new THREE.CylinderGeometry(r, r, h, 128), m); a.position.y = y; return a; };
  const p = new THREE.Group(); p.add(cabo, aro(-0.93, 0.56, 1.17, M.aco), aro(-0.68, 0.1, 1.22, M.aco), aro(-1.18, 0.1, 1.22, M.aco), aro(-6.95, 0.16, 1.475, M.azul));
  const pos = [], cor = [], nor = [], N = 15000, base = new THREE.Color('#cbb9a0'), faixa = new THREE.Color('#1d1712'), clara = new THREE.Color('#f3ece0'), t1 = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const r = sqrt((i + 0.5) / N), a = i * 2.399963, abre = 1.0 + 0.72 * pow(r, 0.9), L = 5.1 * (1 - 0.34 * pow(r, 2.6)) + (acaso() - 0.5) * 0.22, tr = r * 1.06, torto = (acaso() - 0.5) * 0.22, torto2 = (acaso() - 0.5) * 0.22, raio = 0.021;
    const pt = [0, 0.3, 0.6, 0.85, 1].map((u) => { const e = tr * (mix(1, abre, suave(0, 0.75, u)) - 0.1 * r * suave(0.7, 1, u)); return V(cos(a) * e + torto * u * u, -0.75 + L * u, sin(a) * e + torto2 * u * u); });
    const tom = 0.86 + acaso() * 0.28;
    for (let k = 0; k < 4; k++) for (let s = 0; s < 3; s++) {
      const a0 = (s / 3) * 2 * PI, a1 = ((s + 1) / 3) * 2 * PI, r0 = raio * (1 - k * 0.2), r1 = raio * (1 - (k + 1) * 0.22);
      const q = (P, an, rr) => [P.x + cos(an) * rr, P.y, P.z + sin(an) * rr], A = q(pt[k], a0, r0), B = q(pt[k], a1, r0), C = q(pt[k + 1], a0, r1), D = q(pt[k + 1], a1, r1);
      const n = (an) => [cos(an), 0.15, sin(an)], cc = (kk) => { const u = [0, 0.3, 0.6, 0.85, 1][kk]; t1.copy(base).lerp(faixa, suave(0.2, 0.4, u)).lerp(clara, suave(0.55, 0.8, u)).multiplyScalar(tom); return [t1.r, t1.g, t1.b]; };
      pos.push(...A, ...C, ...B, ...B, ...C, ...D); nor.push(...n(a0), ...n(a0), ...n(a1), ...n(a1), ...n(a0), ...n(a1)); cor.push(...cc(k), ...cc(k + 1), ...cc(k), ...cc(k), ...cc(k + 1), ...cc(k + 1));
    }
  }
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); h.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); h.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
  p.add(peca(h, mat({ vertexColors: true, roughness: 0.55, metalness: 0, sheen: 0.4 })));
  p.rotation.z = -PI / 2; p.position.x = 1.6; g.add(p);
  return g;
}

/* ---------- Máquina ---------- */
export function maquina() {
  const g = new THREE.Group(), M = materiais;
  const larg = curva([[-9.2, 1.35], [-8.4, 1.85], [-6, 1.9], [-2.6, 1.6], [0.6, 1.72], [3.4, 2.05], [4.3, 2.02]]);
  const alt = curva([[-9.2, 0.9], [-8.4, 1.3], [-6, 1.42], [-2.4, 1.3], [1.2, 1.2], [4.3, 0.66]]);
  const corpo = (a, b, dy, dz, e = 3.2, n = 150) => { const s = []; for (let i = 0; i <= n; i++) { const x = mix(a, b, i / n), pa = sqrt(max(0.0008, 1 - pow(1 - min(1, (x - a) / 0.7), 2))), pb = sqrt(max(0.0008, 1 - pow(1 - min(1, (b - x) / 0.22), 2))), p = min(pa, pb); s.push(oval(x, 0, 0, (larg(x) + dy) * mix(0.55, 1, p) * (p < 0.05 ? 0.3 : 1), (alt(x) + dz) * mix(0.4, 1, p) * (p < 0.05 ? 0.3 : 1), e, 72)); } return casca(s, 0.75); };
  g.add(peca(corpo(-9.4, 4.3, 0, 0), M.preto));
  // faixa de aço em volta e tampa superior
  g.add(peca(corpo(-0.1, 0.25, 0.035, 0.035, 3.2, 40), M.aco));
  // pega emborrachada com frisos
  for (let i = 0; i < 13; i++) { const x = -7.3 + i * 0.42, s = []; for (let k = 0; k <= 14; k++) { const u = k / 14, xx = x + (u - 0.5) * 0.24, h = 0.05 * sin(u * PI); s.push(oval(xx, 0, 0, larg(xx) + h - 0.004, alt(xx) + h - 0.004, 3.2, 72)); } g.add(peca(casca(s, 0.9), M.borracha)); }
  // botão deslizante
  const trilho = new THREE.Shape(); trilho.absarc(-0.75, 0, 0.42, PI / 2, -PI / 2, false); trilho.absarc(0.75, 0, 0.42, -PI / 2, PI / 2, false);
  const t = peca(placa(trilho, 0.12, 0.03), M.borracha); t.position.set(2.0, 0, 1.06); t.rotation.y = 0.14;
  const b = peca(new THREE.CapsuleGeometry(0.27, 0.55, 16, 40), M.azul); b.rotation.z = PI / 2; b.scale.z = 0.62; b.position.set(2.28, 0, 1.13);
  g.add(t, b);
  // cabeça e lâminas
  const cab = new THREE.Shape(); cab.moveTo(4.15, -2.02); cab.lineTo(5.0, -2.12); cab.lineTo(5.0, 2.12); cab.lineTo(4.15, 2.02);
  const cabeca = peca(placa(cab, 0.95, 0.09), M.acoFosco); cabeca.position.z = 0.0; g.add(cabeca);
  const pentinho = (xa, xb, meia, n, comp, esp) => { const f = new THREE.Shape(), p = (2 * meia) / n; f.moveTo(xa, -meia); f.lineTo(xb, -meia); for (let i = 0; i < n; i++) { const y = -meia + i * p; f.lineTo(xb + comp - 0.05, y + p * 0.12); f.lineTo(xb + comp, y + p * 0.3); f.lineTo(xb + comp - 0.05, y + p * 0.48); f.lineTo(xb, y + p * 0.6); f.lineTo(xb, y + p); } f.lineTo(xa, meia); return placa(f, esp, 0.012, 1); };
  const fixa = peca(pentinho(4.6, 6.0, 2.2, 27, 0.72, 0.16), M.aco); fixa.position.z = 0.1;
  const movel = peca(pentinho(4.75, 5.85, 1.75, 17, 0.55, 0.14), M.fio); movel.position.z = 0.32;
  g.add(fixa, movel);
  for (const y of [-1.15, 1.15]) { const p = peca(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 40), M.acoFosco); p.rotation.x = PI / 2; p.position.set(5.2, y, 0.43); const f = peca(new THREE.BoxGeometry(0.26, 0.045, 0.03), M.borracha); f.position.set(5.2, y, 0.495); f.rotation.z = y; g.add(p, f); }
  // alavanca lateral
  g.add(peca(tubo([V(4.3, 2.05, 0.1), V(3.6, 2.4, 0.1), V(2.4, 2.42, 0.1), V(1.4, 2.2, 0.1)], (q) => mix(0.19, 0.13, q), 60, 0.8), M.aco));
  return g;
}

/* ---------- Vidro azul ---------- em pé; a câmera deste item é outra (ver estudio.js) */
export function vidro() {
  const g = new THREE.Group(), M = materiais;
  const torno = (pts, m, seg = 160, vinco = 0.6) => peca(acabar(Array.from(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(max(0.0001, r), y)), seg).toNonIndexed().attributes.position.array), vinco), m);
  const vidroM = mat({ color: '#ffffff', roughness: 0.015, metalness: 0, transmission: 1, ior: 1.48, thickness: 0.3 });
  const liquido = mat({ color: '#ffffff', roughness: 0, metalness: 0, transmission: 1, ior: 1.34, attenuationColor: new THREE.Color('#0db4f0'), attenuationDistance: 2, thickness: 4 });
  const R = 2.55, canto = (r, y0, k, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * (PI / 2); return [r - k + k * sin(a), y0 + k - k * cos(a)]; });
  g.add(torno([[0, 0], ...canto(R, 0, 0.45), [R, 10.6], [R - 0.14, 10.85], [R - 0.05, 11.2], [R - 0.22, 11.3], [R - 0.3, 11.15], [R - 0.26, 10.6], ...canto(R - 0.24, 0.62, 0.4).reverse(), [0, 0.62]], vidroM));
  g.add(torno([[0, 0.64], ...canto(R - 0.26, 0.64, 0.4), [R - 0.26, 8.85], [0, 8.85]], liquido));
  // tampa de aço
  g.add(torno([[0, 12.35], [1.5, 12.35], [2.35, 12.2], [2.72, 11.9], [2.8, 11.5], [2.8, 11.05], [2.72, 11.0], [2.66, 11.1], [2.66, 11.5], [2.3, 11.95], [0, 12.05]], M.aco));
  g.add(torno([[0, 13.6], [0.42, 13.55], [0.62, 13.3], [0.62, 13.05], [0.36, 12.8], [0.3, 12.35], [0, 12.35]], M.aco));
  const p1 = pente(materiais.preto, 11); p1.scale.set(1, 0.9, 1); p1.rotation.set(0, 0.42, PI / 2 + 0.05); p1.position.set(-0.75, 6.3, -0.55); g.add(p1);
  const t = tesoura(0.05); t.scale.setScalar(0.55); t.rotation.set(0, 0, -PI / 2 - 0.05); t.position.set(0.42, 6.0, 0.6); g.add(t);
  // bolhas presas no vidro
  const bol = mat({ color: '#fff', transmission: 1, ior: 0.75, roughness: 0 });
  for (let i = 0; i < 46; i++) { const a = acaso() * 2 * PI, y = 1.2 + pow(acaso(), 0.6) * 7.4, r = 0.02 + acaso() * 0.05, b = peca(new THREE.SphereGeometry(r, 16, 12), bol); b.position.set(cos(a) * (R - 0.36), y, sin(a) * (R - 0.36)); g.add(b); }
  return g;
}

/* ---------- Poste ---------- em pé. As faixas giram no site (components/ui/Poste.tsx): daqui saem só o metal e a luz do
   cilindro, tirados da diferença entre um miolo escuro e um claro (ver poste.cjs). O meio é esticado; as pontas, não. */
export function poste(cor) {
  const g = new THREE.Group(), H = 10, n = 28;
  const arco = (f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  const anel_ = (r, y0, y1, salta) => arco((t) => [r + salta * pow(sin(t * PI), 0.55), mix(y0, y1, (1 - cos(t * PI)) / 2)]);
  const perfil = [
    [0, -0.32], ...anel_(1.84, -0.32, 0.26, 0.24), ...arco((t) => [1.84 - 0.1 * sin(t * PI), mix(0.26, 1.02, t)]), ...anel_(1.84, 1.02, 1.62, 0.32),
    ...arco((t) => [0.5 + 1.42 * cos(t * PI / 2), 1.62 + 1.3 * sin(t * PI / 2)]), ...anel_(0.44, 2.92, 3.24, 0.2), [0.4, 3.36], [0, 3.4],
  ];
  const torno = (pts) => peca(acabar(Array.from(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(max(0.0001, r), y)), 200).toNonIndexed().attributes.position.array), 0.6), materiais.aco);
  g.add(peca(new THREE.CylinderGeometry(1.62, 1.62, H, 200, 1, true), mat({ color: cor, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.03 })));
  for (const s of [1, -1]) {
    g.add(torno(perfil.map(([r, y]) => [r, s * (H / 2 + y)])));
    const b = peca(new THREE.SphereGeometry(0.94, 128, 96), materiais.aco); b.position.y = s * (H / 2 + 4.1); g.add(b);
  }
  return g;
}

/** Relógio de parede: aro de aço, anel com as faixas do poste e mostrador esmaltado. Números e ponteiros ficam na página. */
export function relogio() {
  const g = new THREE.Group(), arco = (r0, r1, z0, z1, salta, n = 26) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * PI; return [mix(r0, r1, (1 - cos(a)) / 2), mix(z0, z1, i / n) + salta * sin(a)]; });
  const torno = (pts, m) => { const l = new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(max(0.0001, r), z)), 360); l.rotateX(PI / 2); return peca(l, m); };
  const face = (m) => { m.side = THREE.DoubleSide; return m; }, louca = (cor) => face(mat({ color: cor, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.04 }));
  g.add(torno([[10.05, -1.4], ...arco(10.05, 9.12, 0, 0.1, 0.85)], face(materiais.aco)), torno(arco(8.42, 8.12, 0.1, 0, 0.3), materiais.aco), torno([[8.2, 0], [4, 0.05], [0, 0.06]], louca('#f7f9fa')));
  const n = 60, u = 14, v = 10, por = [[], [], []];
  for (let k = 0; k < n; k++) for (let i = 0; i < u; i++) for (let j = 0; j < v; j++) {
    const p = (a, b) => { const t = b / v, r = mix(8.38, 9.16, t), q = ((k + a / u) / n) * 2 * PI + t * 0.17; return [cos(q) * r, sin(q) * r, 0.05 + 0.32 * sin(t * PI)]; }, A = p(i, j), B = p(i + 1, j), C = p(i, j + 1), D = p(i + 1, j + 1);
    por[[0, 1, 2, 1][k % 4]].push(...A, ...B, ...C, ...B, ...D, ...C);
  }
  por.forEach((pos, i) => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.computeVertexNormals(); g.add(peca(b, louca([AZUL, '#f7f9fa', '#0b0f12'][i]))); });
  return g;
}

export const meiaTesoura = (lado) => { const g = junta(metade(lado)); if (lado < 0) g.add(parafuso()); return g; };
/* Pele clara para os fundos azuis, azul para os claros; cada um olha para o seu texto. */
const retrato = (nome, giro, pele) => ({ faz: () => { const g = busto(nome, { pele }); g.rotation.y = giro; return g; }, largura: 45, proporcao: 45 / 42, centro: [0, -3.6], luz: 'retrato' });
export const itens = {
  rafa: retrato('rafa', 1, '#dfe6e9'),
  teo: retrato('teo', -0.62, AZUL),
  duda: retrato('duda', 0.5, AZUL),
  nando: retrato('nando', -0.95, '#dfe6e9'),
  relogio: { faz: relogio, largura: 20.6, proporcao: 1 },
  'tesoura-a': { faz: () => meiaTesoura(1), largura: 22, proporcao: 22 / 7 },
  'tesoura-b': { faz: () => meiaTesoura(-1), largura: 22, proporcao: 22 / 7 },
  tesoura: { faz: () => tesoura(0.17), largura: 22, proporcao: 22 / 9.4, centro: [-0.3, 0] },
  maquina: { faz: maquina, largura: 17.6, proporcao: 17.6 / 6, centro: [-1.3, 0] },
  navalha: { faz: navalha, largura: 20.6, proporcao: 20.6 / 7.2, centro: [-0.2, -1.2] },
  pincel: { faz: pincel, largura: 13.6, proporcao: 13.6 / 5, centro: [0.1, 0] },
  pente: { faz: () => pente(), largura: 16.4, proporcao: 16.4 / 4 },
  poste: { faz: () => poste('#0b0f12'), largura: 4.6, proporcao: 4.6 / 20.6, emPe: true },
  'poste-claro': { faz: () => poste('#ffffff'), largura: 4.6, proporcao: 4.6 / 20.6, emPe: true },
  vidro: { faz: vidro, largura: 9.2, proporcao: 9.2 / 15.2, centro: [0, 6.8], emPe: true },
};

export { acabar, mat, peca };
