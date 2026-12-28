/* Os bustos da seção Barbeiros: um manequim esculpido por fórmula e o cabelo fio a fio, um corte por barbeiro.
   Eixos: x para a orelha, y para cima, z para o rosto. Cerca de um centímetro por unidade. */
import * as THREE from 'three';

const { PI, sin, cos, sqrt, abs, pow, min, max, hypot, atan2, floor, exp } = Math;
const mix = (a, b, t) => a + (b - a) * t, prende = (v, a = 0, b = 1) => min(b, max(a, v));
const suave = (a, b, x) => { const t = prende((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const linha = (pts) => (x) => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) return mix(pts[i - 1][1], pts[i][1], suave(pts[i - 1][0], pts[i][0], x)); return pts.at(-1)[1]; };
/** curva suave que passa pelos pontos sem degraus (cúbica monótona) */
const curva = (pts) => {
  const n = pts.length, d = pts.slice(1).map((p, i) => (p[1] - pts[i][1]) / (p[0] - pts[i][0])), m = pts.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (x) => {
    if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0; while (x > pts[i + 1][0]) i++;
    const h = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / h, a = t * t * t, b = t * t;
    return (2 * a - 3 * b + 1) * pts[i][1] + (a - 2 * b + t) * h * m[i] + (3 * b - 2 * a) * pts[i + 1][1] + (a - b) * h * m[i + 1];
  };
};
let semente = 11;
const acaso = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };
/** ruído suave por posição: mechas vizinhas andam juntas */
const onda = (x, y, z, f, k = 0) => sin(x * f + k * 1.7 + sin(z * f * 0.8 + k)) * 0.5 + sin(y * f * 1.1 - k * 2.3 + sin(x * f * 0.7)) * 0.3 + sin(z * f * 0.9 + k * 3.1 + y * f * 0.4) * 0.2;

/* ---------- Manequim ---------- */
const elipse = (x, y, z, cx, cy, cz, rx, ry, rz) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k0 = hypot(a, b, c), k1 = hypot(a / rx, b / ry, c / rz); return k1 < 1e-6 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / k1; };
const capsula = (x, y, z, a, b, ra, rb) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = prende(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)); return hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - mix(ra, rb, t); };
const une = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const tira = (a, b, k) => -une(-a, b, k);
function cabeca(X, y, z) {
  const x = abs(X);
  let d = elipse(x, y, z, 0, 3.1, -1.4, 7.35, 8.5, 9.2);
  d = une(d, elipse(x, y, z, 0, -2.2, 2.4, 5.7, 8.0, 6.5), 3.2);
  d = une(d, elipse(x, y, z, 2.3, -7.4, 2.2, 3.4, 2.9, 5.0), 2.6); // maxilar
  d = une(d, elipse(x, y, z, 0, -9.0, 6.0, 2.5, 1.9, 2.3), 2.0); // queixo
  d = une(d, elipse(x, y, z, 3.9, -2.4, 5.4, 1.9, 1.7, 1.9), 2.4); // maçãs
  d = une(d, elipse(x, y, z, 1.9, 1.3, 7.3, 2.6, 0.85, 1.35), 1.6); // sobrancelha
  d = tira(d, elipse(x, y, z, 2.75, -0.7, 9.6, 1.7, 1.15, 1.7), 1.5);
  d = une(d, elipse(x, y, z, 2.7, -0.75, 7.0, 1.35, 0.95, 1.1), 0.7); // pálpebras fechadas
  d = une(d, capsula(x, y, z, [0, 0.7, 8.4], [0, -3.1, 10.5], 0.62, 0.86), 0.9); // nariz
  d = une(d, elipse(x, y, z, 0, -3.35, 10.5, 0.98, 0.88, 1.05), 0.6);
  d = une(d, elipse(x, y, z, 1.0, -3.65, 9.45, 0.72, 0.68, 0.95), 0.5);
  d = tira(d, elipse(x, y, z, 0, -4.9, 10.0, 0.42, 0.9, 0.7), 0.6);
  d = une(d, elipse(x, y, z, 0.55, -5.75, 8.55, 1.55, 0.5, 0.95), 0.45); // lábios
  d = une(d, elipse(x, y, z, 0, -6.75, 8.4, 1.6, 0.62, 0.95), 0.45);
  d = tira(d, elipse(x, y, z, 0, -7.75, 9.4, 1.5, 0.45, 0.9), 0.7);
  d = une(d, capsula(x, y, z, [0, -5.5, -2.6], [0, -17, -4.4], 5.0, 5.5), 2.6); // pescoço
  // orelha, um pouco virada para a frente
  const ox = x - 7.3, oz = z + 1.1, ex = ox * 0.86 - oz * 0.5, ez = ox * 0.5 + oz * 0.86;
  let o = elipse(ex, y, ez, 0.35, -0.7 + ez * 0.12, 0, 0.62, 2.75, 1.75);
  o = tira(o, elipse(ex, y, ez, 1.05, -0.45, 0.25, 0.72, 1.85, 1.0), 0.5);
  return une(d, o, 0.7);
}
const normal = (x, y, z, f = cabeca) => { const e = 0.05, a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };

/** superfície da fórmula em triângulos (surface nets) */
function malha(f, [x0, y0, z0], [x1, y1, z1], p) {
  const nx = Math.ceil((x1 - x0) / p) + 1, ny = Math.ceil((y1 - y0) / p) + 1, nz = Math.ceil((z1 - z0) / p) + 1, v = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[at(i, j, k)] = f(x0 + i * p, y0 + j * p, z0 + k * p);
  const id = new Int32Array(v.length).fill(-1), pos = [], idx = [], cantos = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, (c >> 1) & 1, c >> 2]), arestas = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = cantos.map(([a, b, d]) => v[at(i + a, j + b, k + d)]); let n = 0, sx = 0, sy = 0, sz = 0;
    for (const [a, b] of arestas) if (c[a] < 0 !== c[b] < 0) { const t = c[a] / (c[a] - c[b]), A = cantos[a], B = cantos[b]; sx += mix(A[0], B[0], t); sy += mix(A[1], B[1], t); sz += mix(A[2], B[2], t); n++; }
    if (n) { id[at(i, j, k)] = pos.length / 3; pos.push(x0 + (i + sx / n) * p, y0 + (j + sy / n) * p, z0 + (k + sz / n) * p); }
  }
  const quad = (a, b, c, d, inv) => { if (min(a, b, c, d) < 0) return; inv ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = v[at(i, j, k)] < 0;
    if (s !== v[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== v[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== v[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  return { pos, idx };
}

/* ---------- Cabelo ---------- */
const COURO = linha([[0, 6.7], [24, 6.5], [40, 5.9], [54, 4.6], [63, 1.6], [69, -1.9], [77, -2.1], [81, 1.7], [98, 2.5], [111, 0.9], [122, -3.0], [140, -6.4], [180, -7.4]]);
const volta = (x, z) => (atan2(abs(x), z + 1.2) * 180) / PI;
/** quanto o ponto está dentro da linha do cabelo, em cm */
const dentro = (x, y, z) => y - COURO(volta(x, z));
/** na orelha não nasce nada */
const orelha = (x, y, z) => abs(x) > 6.95 && y < 2 && y > -4 && z > -3.6 && z < 1.4;
/** 0 = pele, 1 = cabelo cheio: sobe do zero na lateral e na nuca; na testa já começa cheio */
const degrade = (x, y, z, de, ate) => (dentro(x, y, z) < 0 ? 0 : max(suave(de, ate, y), suave(60, 46, volta(x, z))));
/** onde nasce barba: rosto de baixo, bigode e costeleta, com o contorno feito na navalha */
function barba(X, y, z) {
  const x = abs(X), g = volta(x, z);
  if (orelha(x, y, z) || g > 84 || y > 0.5 || y < -12) return -1;
  const alto = linha([[0, -4.45], [10, -4.5], [17, -5.0], [26, -5.2], [40, -4.2], [56, -2.4], [68, -1.0], [84, -0.6]])(g), baixo = linha([[0, -10.9], [30, -10.2], [60, -8.4], [84, -6.2]])(g);
  const boca = hypot(x / 2.35, (y + 6.2) / 1.05) - 1; // os lábios ficam livres
  return z < 2 && y < -8.6 ? -1 : min(alto - y, y - baixo, z > 6 ? boca * 1.6 : 9);
}
export class Fios {
  pos = []; nor = []; idx = [];
  fio(pts, r) {
    const n = pts.length, b = this.pos.length / 3;
    let lado = null;
    for (let i = 0; i < n; i++) {
      const a = pts[max(0, i - 1)], c = pts[min(n - 1, i + 1)], t = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], l = hypot(...t) || 1, T = t.map((v) => v / l);
      let u = lado ?? (abs(T[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]); const d = u[0] * T[0] + u[1] * T[1] + u[2] * T[2]; u = u.map((v, q) => v - T[q] * d); const m = hypot(...u) || 1; u = u.map((v) => v / m); lado = u;
      const w = [T[1] * u[2] - T[2] * u[1], T[2] * u[0] - T[0] * u[2], T[0] * u[1] - T[1] * u[0]], rr = r * mix(1, 0.25, pow(i / (n - 1), 2.5));
      for (let s = 0; s < 4; s++) { const q = (s / 4) * 2 * PI, e = u.map((v, k) => v * cos(q) + w[k] * sin(q)); this.nor.push(...e); this.pos.push(pts[i][0] + e[0] * rr, pts[i][1] + e[1] * rr, pts[i][2] + e[2] * rr); }
      if (i) for (let s = 0; s < 4; s++) { const p = b + (i - 1) * 4 + s, q = b + (i - 1) * 4 + ((s + 1) % 4); this.idx.push(p, q, p + 4, q, q + 4, p + 4); }
    }
  }
  geometria() { return geo(this.pos, this.idx, this.nor); }
}
function geo(pos, idx, nor, cor) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
  if (cor) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cor), 3));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); return g;
}
/** anda pela cabeça sem entrar nela: dir muda a cada passo; alto é a distância mínima até a pele */
function caminho(p, n, passos, comp, dir, alto = () => 0.05) {
  const pts = [p], s = comp / passos; let [x, y, z] = p, d = n;
  for (let i = 1; i <= passos; i++) {
    const t = i / passos, a = dir([x, y, z], d, t), l = hypot(...a) || 1; d = a.map((v) => v / l);
    x += d[0] * s; y += d[1] * s; z += d[2] * s;
    const f = cabeca(x, y, z), h = alto(t);
    if (f < h) { const m = normal(x, y, z); x += m[0] * (h - f); y += m[1] * (h - f); z += m[2] * (h - f); }
    pts.push([x, y, z]);
  }
  return pts;
}
const CORTES = {
  // degradê médio: zero na nuca e na lateral, textura jogada para a frente e para cima
  rafa: {
    raizes: 30000,
    sombra: (x, y, z) => pow(degrade(x, y, z, 0.2, 6.6), 0.7) * 0.97,
    fio(F, p, n) {
      const h = dentro(...p); if (h < 0) return;
      const g = volta(p[0], p[2]), topo = suave(5.6, 9, p[1] + 1.8 * suave(62, 48, g)), lado = degrade(...p, 0.2, 6.6);
      if (acaso() > pow(lado, 0.6)) return;
      const comp = mix(0.12 + 0.75 * lado, 3.1 + onda(...p, 0.9) * 0.9, topo) * mix(0.8, 1.1, acaso()), k = onda(...p, 1.5, 3);
      F.fio(caminho(p, n, topo > 0.3 ? 7 : 3, comp, (q, d, t) => [d[0] * 0.8 + k * 0.16, d[1] + 0.12 * topo, d[2] + topo * mix(0.42, 0.12, t) + k * 0.1], () => 0.04 + 0.25 * topo), topo > 0.3 ? 0.075 : 0.05);
    },
  },
  // médio na tesoura: repartido de lado, ondulado, até a nuca
  teo: {
    raizes: 15000,
    sombra: (x, y, z) => suave(-0.1, 0.5, dentro(x, y, z)),
    fio(F, p, n) {
      const h = dentro(...p); if (h < -0.05) return;
      if (volta(p[0], p[2]) < 80 && p[1] < 1.6) return F.fio(caminho(p, n, 3, 0.7, (q, d) => [d[0], d[1] - 0.5, d[2] - 0.35]), 0.055);
      const lado = p[0] > 2.1 ? 1 : -1, k = onda(...p, 0.55, 2), comp = mix(3.2, 12.5, suave(-6, 10, p[1])) * mix(0.93, 1.05, acaso()), fase = k * 5 + acaso() * 0.5;
      F.fio(caminho(p, n, 15, comp, (q, d, t) => {
        const frente = suave(1, 7, q[2]), tras = suave(1, -6, q[2]), cai = suave(0.1, 0.7, t), w = sin(t * 11 + fase) * 0.34 * suave(0.12, 0.5, t);
        return [d[0] * 0.74 + lado * 0.3 * (1 - cai * 0.7) + w * 0.5, d[1] * 0.74 + 0.26 * (1 - t * 3) - 0.34 * cai - 0.42 * tras, d[2] * 0.74 - (0.34 + frente * 0.22) * (1 - tras * 1.15) + w * 0.8];
      }, (t) => 0.2 + 0.85 * sin(prende(t * 1.25) * PI) * suave(0, 8, p[1]) + acaso() * 0.12), 0.085);
    },
  },
  // máquina baixa em cima e barba cheia, contorno na navalha
  duda: {
    raizes: 34000,
    sombra: (x, y, z) => max(suave(-0.05, 0.25, dentro(x, y, z)) * 0.93, suave(0, 0.22, barba(x, y, z)) * 0.97),
    fio(F, p, n) {
      const h = dentro(...p), b = barba(...p);
      if (b > 0) {
        const g = volta(p[0], p[2]), cheio = suave(0, 2.2, b) * mix(1, 0.35, suave(48, 78, g)), bigode = p[2] > 6.5 && p[1] > -6.2 && abs(p[0]) < 2.8, comp = (bigode ? 1.15 : mix(0.55, 3.4, cheio)) * mix(0.85, 1.1, acaso()), k = onda(...p, 1.6, 1);
        return F.fio(caminho(p, n, 6, comp, (q, d) => (bigode ? [d[0] + (p[0] > 0 ? 0.7 : -0.7), d[1] - 0.45, d[2]] : [d[0] * 0.9 + k * 0.2 - p[0] * 0.03, d[1] - 0.42, d[2] + 0.06 + k * 0.1]), () => 0.05), 0.07);
      }
      if (h > 0 && acaso() < 0.8) F.fio(caminho(p, n, 2, 0.42 * suave(-0.4, 1.4, h), (q, d) => [d[0], d[1], d[2] + 0.2]), 0.05);
    },
  },
  // cachos definidos em cima, volume redondo e lateral mais baixa
  nando: {
    raizes: 7000,
    sombra: (x, y, z) => pow(degrade(x, y, z, -3.2, 3.4), 0.7) * 0.97,
    fio(F, p, n) {
      const h = dentro(...p); if (h < 0) return;
      const g = volta(p[0], p[2]), topo = suave(2.4, 8.4, p[1] + 3.2 * suave(66, 48, g));
      if (acaso() > pow(degrade(...p, -3.2, 3.4), 0.6)) return;
      if (topo < 0.05) { for (let i = 0; i < 5; i++) { const q = [p[0] + (acaso() - 0.5) * 0.5, p[1] + (acaso() - 0.5) * 0.5, p[2] + (acaso() - 0.5) * 0.5]; F.fio([q, q.map((v, j) => v + n[j] * 0.35)], 0.05); } return; }
      const comp = mix(0.8, 4.9, topo) * mix(0.8, 1.12, acaso()), raio = mix(0.2, 0.42, topo) * mix(0.8, 1.2, acaso()), giros = comp / 0.62, passos = Math.ceil(giros * 7), fase = acaso() * 6.28, sentido = acaso() < 0.5 ? 1 : -1;
      const u0 = abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], du = u0[0] * n[0] + u0[1] * n[1] + u0[2] * n[2], u1 = u0.map((v, i) => v - n[i] * du), lu = hypot(...u1), u = u1.map((v) => v / lu), w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], tomba = [(acaso() - 0.5) * 0.7, (acaso() - 0.5) * 0.5 - 0.15, (acaso() - 0.5) * 0.7 + (g < 70 ? 0.25 : 0)];
      F.fio(Array.from({ length: passos + 1 }, (_, i) => { const t = i / passos, a = fase + sentido * t * giros * 2 * PI, r = raio * suave(0, 0.15, t); return [0, 1, 2].map((q) => p[q] + n[q] * comp * t * (1 - 0.18 * t) + tomba[q] * comp * 0.4 * t * t + (u[q] * cos(a) + w[q] * sin(a)) * r); }), 0.085);
    },
  },
};

/* ---------- Capa de barbeiro ---------- */
function capa(m, gola) {
  const rx = curva([[-29, 23], [-25, 22.4], [-21.5, 20], [-18.5, 15.6], [-16.2, 10.6], [-14.4, 7.3], [-13, 6.15], [-12.2, 5.9]]), rz = curva([[-29, 13.4], [-25, 12.8], [-21.5, 11.6], [-18.5, 9.9], [-16.2, 8.2], [-14.4, 6.9], [-13, 6.1], [-12.2, 5.9]]);
  const n = 260, k = 110, pos = [], idx = [];
  for (let j = 0; j <= k; j++) for (let i = 0; i < n; i++) {
    const y = mix(-12.2, -29, pow(j / k, 1.15)), a = (i / n) * 2 * PI, f = suave(-14, -21, y), d = (sin(a * 9 + sin(a * 3) * 1.6) * 0.42 + sin(a * 17 + 1) * 0.14) * f;
    pos.push(cos(a) * (rx(y) + d), y - abs(sin(a)) * 1.1 * f, sin(a) * (rz(y) + d) - 3.95 + 0.6 * f);
  }
  for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + ((i + 1) % n); idx.push(a, b, a + n, b, b + n, a + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // tira de papel no pescoço, por cima da capa, mais baixa na frente
  const faixa = new THREE.LatheGeometry([[5.9, -1.2], [6.2, -1.15], [6.34, -0.6], [6.36, 0], [6.3, 0.6], [6.16, 1.1], [5.9, 1.16]].map(([r, y]) => new THREE.Vector2(r, y)), 180); faixa.rotateX(0.14); faixa.translate(0, -11.9, -3.95);
  const G = new THREE.Group(); G.add(new THREE.Mesh(g, m), new THREE.Mesh(faixa, gola)); return G;
}

/** Um busto pronto. cores: pele, cabelo, capa e gola, em hexadecimal. */
export function busto(nome, { pele = '#17aee6', cabelo = '#0b0d0f', pano = '#0b0f12', gola = '#f6f8f9' } = {}) {
  semente = 11 + nome.length * 97 + nome.charCodeAt(0);
  const c = CORTES[nome], G = new THREE.Group(), { pos, idx } = malha(cabeca, [-9.6, -16, -12.4], [9.6, 13, 13], 0.2), nor = [], cor = [], cp = new THREE.Color(pele), cc = new THREE.Color(cabelo);
  for (let i = 0; i < pos.length; i += 3) { const p = [pos[i], pos[i + 1], pos[i + 2]], s = orelha(...p) ? 0 : c.sombra(...p); nor.push(...normal(...p)); cor.push(mix(cp.r, cc.r, s), mix(cp.g, cc.g, s), mix(cp.b, cc.b, s)); }
  // área acumulada, para as raízes caírem por igual na pele
  const soma = new Float64Array(idx.length / 3); let total = 0;
  for (let t = 0; t < soma.length; t++) { const [a, b, d] = [idx[t * 3] * 3, idx[t * 3 + 1] * 3, idx[t * 3 + 2] * 3], u = [0, 1, 2].map((q) => pos[b + q] - pos[a + q]), v = [0, 1, 2].map((q) => pos[d + q] - pos[a + q]); soma[t] = total += hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; }
  const F = new Fios();
  for (let i = 0; i < c.raizes * 2.2; i++) {
    const alvo = acaso() * total; let a = 0, b = soma.length - 1; while (a < b) { const m = (a + b) >> 1; soma[m] < alvo ? (a = m + 1) : (b = m); }
    let u = acaso(), v = acaso(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const [A, B, D] = [idx[a * 3] * 3, idx[a * 3 + 1] * 3, idx[a * 3 + 2] * 3], p = [0, 1, 2].map((q) => pos[A + q] * (1 - u - v) + pos[B + q] * u + pos[D + q] * v);
    if (p[1] < -12.5 || orelha(...p)) continue;
    c.fio(F, p, normal(...p));
  }
  const fosco = (o) => new THREE.MeshPhysicalMaterial({ metalness: 0, ...o });
  G.add(new THREE.Mesh(geo(pos, idx, nor, cor), fosco({ color: '#ffffff', vertexColors: true, roughness: 0.46, clearcoat: 0.25, clearcoatRoughness: 0.4 })));
  G.add(new THREE.Mesh(F.geometria(), fosco({ color: cabelo, roughness: 0.38 })), capa(fosco({ color: pano, roughness: 0.55, specularIntensity: 0.55 }), fosco({ color: gola, roughness: 0.7 })));
  G.userData.fios = F.idx.length / 3;
  return G;
}
