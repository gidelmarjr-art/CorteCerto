/* Abre um item, ilumina como estúdio e salva em PNG com fundo transparente.
   ?item=maquina&w=1600&spp=200 (spp=0: só a prévia rápida, sem traçado de raios) */
import * as THREE from 'three/webgpu';
import { WebGPUPathTracer } from 'three-gpu-pathtracer/webgpu';
import { itens } from './modelos.js';

const q = new URLSearchParams(location.search), nome = q.get('item'), W = +(q.get('w') ?? 1200), spp = +(q.get('spp') ?? 0), item = itens[nome];
const H = Math.round(W / item.proporcao);

/** Softboxes desenhados numa esfera: direção, meia-largura, meia-altura, força, cor */
function luzes(caixas, base) {
  const w = 1024, h = 512, d = new Float32Array(w * h * 4), v = new THREE.Vector3(), cs = caixas.map(([dir, lx, ly, f, cor = '#ffffff']) => {
    const c = new THREE.Vector3(...dir).normalize(), r = new THREE.Vector3(0, 1, 0).cross(c); if (r.lengthSq() < 1e-4) r.set(1, 0, 0); r.normalize();
    return { c, r, u: c.clone().cross(r), lx, ly, f, cor: new THREE.Color(cor) };
  }), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const phi = ((x + 0.5) / w - 0.5) * 2 * Math.PI, th = ((y + 0.5) / h - 0.5) * Math.PI, i = (y * w + x) * 4;
    v.set(Math.cos(th) * Math.cos(phi), Math.sin(th), Math.cos(th) * Math.sin(phi));
    let R = base, G = base, B = base * 1.08;
    for (const b of cs) { const t = v.dot(b.c); if (t <= 0.05) continue; const px = Math.abs(v.dot(b.r) / t), py = Math.abs(v.dot(b.u) / t), m = (1 - ss(b.lx * 0.82, b.lx * 1.12, px)) * (1 - ss(b.ly * 0.82, b.ly * 1.12, py)) * b.f; R += m * b.cor.r; G += m * b.cor.g; B += m * b.cor.b; }
    d.set([R, G, B, 1], i);
  }
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.FloatType);
  t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true;
  return t;
}
// Visto de cima: a luz grande fica atrás da câmera e à esquerda; tiras laterais desenham as bordas.
const deitado = [[[-0.35, 0.75, 1], 0.42, 0.2, 9], [[0.9, 0.25, 0.75], 0.16, 0.7, 5], [[-1, -0.2, 0.35], 0.3, 0.7, 5], [[0.1, -1, 0.35], 1.4, 0.16, 5], [[0.3, 1, 0.1], 1.6, 0.25, 9], [[0.25, -0.35, 1], 0.5, 0.08, 2.4]];
const emPe = [[[-1, 0.25, 0.35], 0.32, 1.5, 13], [[1, 0.2, 0.1], 0.22, 1.6, 11], [[0.1, 0.1, -1], 0.75, 1.1, 5.5, '#dff4ff'], [[-0.2, 1, 0.4], 0.8, 0.5, 7], [[0.55, 0.3, 1], 0.12, 0.5, 3]];

// Bustos: luz principal grande, alta e à esquerda; contraluz dos dois lados para soltar o cabelo escuro do fundo.
const retrato = [[[-0.6, 0.75, 0.9], 0.95, 0.9, 2.5], [[1, 0.35, -0.45], 0.5, 1.2, 5.5], [[-1, 0.3, -0.7], 0.45, 1.1, 4], [[0.6, 0.05, 1], 0.8, 0.8, 0.35], [[0, 1, -0.25], 1.1, 0.6, 2.4]];
const r = new THREE.WebGPURenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
await r.init();
r.setPixelRatio(1); r.setSize(W, H); r.setClearColor(0, 0); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1; document.body.append(r.domElement);
const cena = new THREE.Scene(); cena.environment = luzes(item.luz ? retrato : item.emPe ? emPe : deitado, item.luz ? 0.1 : item.emPe ? 0.05 : 0.12); cena.environmentIntensity = 1;
const obj = item.faz(); cena.add(obj);
const fov = item.emPe ? 16 : 14, dist = (item.largura / 2) / Math.tan((fov / 2) * Math.PI / 180) / item.proporcao, cam = new THREE.PerspectiveCamera(fov, item.proporcao, 1, 400), [cx, cy] = item.centro ?? [0, 0];
cam.position.set(cx, item.emPe ? cy + 1.2 : cy, dist); cam.lookAt(cx, cy, 0); cam.updateMatrixWorld();

const salvar = async (info) => { const blob = await new Promise((ok) => r.domElement.toBlob(ok, 'image/png')); await fetch(`/salvar?item=${nome}&spp=${spp}&info=${encodeURIComponent(info)}`, { method: 'POST', body: blob }); document.title = 'pronto'; };
try {
  const a = r.backend.device?.adapterInfo, gpu = a ? `${a.vendor} ${a.architecture} ${a.description ?? ''}` : 'WebGL', t0 = performance.now(), seg = () => Math.round((performance.now() - t0) / 1000);
  if (!spp) { r.render(cena, cam); await salvar(gpu); }
  else {
    const pt = new WebGPUPathTracer(r), limite = +(q.get('seg') ?? 50);
    Object.assign(pt, { maxBounces: item.emPe ? 24 : item.luz ? 4 : 8, filterGlossyFactor: 0.3, clampIndirect: 6, renderDelay: 0, fadeDuration: 0, dynamicLowRes: false, targetFrameTime: 60, maxSamples: spp });
    await pt.setScene(cena, cam);
    let n = { min: 0, avg: 0 };
    for (let i = 0; !pt.complete && seg() < limite; i++) { pt.renderSample(); await new Promise(requestAnimationFrame); if (i % 60 === 0) n = await pt.getSampleCountsAsync(); }
    n = await pt.getSampleCountsAsync(); pt.renderSample();
    await salvar(`${gpu} | ${Math.round(n.avg)} amostras em ${seg()}s`);
  }
} catch (e) { await avisa(e.stack ?? e); }
