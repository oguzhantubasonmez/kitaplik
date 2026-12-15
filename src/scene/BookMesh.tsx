import { useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useTexture } from '@react-three/drei';
import type { Book } from '../types';
import { boxGeo, noRay } from './geom';

const STYLE_TEX = ['leather_red_02', 'leather_red_03', 'brown_leather', 'fabric_leather_01', 'fabric_leather_02', 'denim_fabric'];
const base = import.meta.env.BASE_URL + 'assets/textures/';
const urls = STYLE_TEX.flatMap((t) => [base + t + '/diff.webp', base + t + '/nor.webp', base + t + '/arm.webp']);
const loaded: Record<string, THREE.Texture[]> = {};
/** Kitap kapağı dokuları (Poly Haven deri/kumaş PBR) — Bookshelf içinde bir kez yüklenir */
export function useBookTextures() {
  const t = useTexture(urls) as THREE.Texture[];
  useMemo(() => {
    STYLE_TEX.forEach((id, i) => {
      const [d, n, a] = [t[i * 3], t[i * 3 + 1], t[i * 3 + 2]];
      for (const x of [d, n, a]) { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8; }
      d.colorSpace = THREE.SRGBColorSpace; n.colorSpace = THREE.NoColorSpace; a.colorSpace = THREE.NoColorSpace;
      loaded[id] = [d, n, a];
    });
  }, [t]);
}

const coverMats = new Map<string, THREE.MeshStandardMaterial>();
/** Doku parlaklığını taban renkle çarparak her kitaba farklı renkli ama gerçek deri/kumaş detaylı kapak üretir. */
export function coverMat(style: number, color: string): THREE.MeshStandardMaterial {
  const key = style + color; let m = coverMats.get(key); if (m) return m;
  const [d, n, a] = loaded[STYLE_TEX[style % STYLE_TEX.length]];
  m = new THREE.MeshStandardMaterial({ map: d, normalMap: n, normalScale: new THREE.Vector2(1.2, 1.2), aoMap: a, roughnessMap: a, color: new THREE.Color(color), roughness: 0.85, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec4 sd = texture2D( map, vMapUv ); float lum = dot(sd.rgb, vec3(0.299,0.587,0.114)); diffuseColor.rgb *= clamp(lum * 3.2, 0.25, 2.0);');
  };
  m.customProgramCacheKey = () => 'bookcover';
  coverMats.set(key, m); return m;
}
let paperMat: THREE.MeshStandardMaterial | null = null;
export function paper(): THREE.MeshStandardMaterial {
  if (paperMat) return paperMat;
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d')!;
  g.fillStyle = '#e9dcc0'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) { g.fillStyle = 'rgba(120,95,60,' + (0.12 + Math.random() * 0.18) + ')'; g.fillRect(0, y, 128, 1); }
  const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  paperMat = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.95, color: '#f4ead2' }); return paperMat;
}
let endMat: THREE.MeshStandardMaterial | null = null;
const endpaper = () => (endMat ??= new THREE.MeshStandardMaterial({ color: '#d9c7a0', roughness: 0.9 }));

const spineCache = new Map<string, THREE.CanvasTexture>(); const flatCache = new Map<string, THREE.CanvasTexture>();
function fitText(g: CanvasRenderingContext2D, text: string, maxW: number, maxPx: number, font: string, minPx = 10) {
  let px = maxPx; g.font = 'bold ' + px + 'px ' + font; while (g.measureText(text).width > maxW && px > minPx) { px -= 1; g.font = 'bold ' + px + 'px ' + font; }
  if (g.measureText(text).width > maxW) { let t = text; while (t.length > 3 && g.measureText(t + '…').width > maxW) t = t.slice(0, -1); return t + '…'; } return text;
}
function luminance(hex: string) { const c = new THREE.Color(hex); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; }
const hashStr = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; };
const PPCM = 30;
/** Sırt dokusu: yuvarlak sırt gölgesi, kabartma bantlar, etiket, altın yaldız yazı. flat=true ise zemin renk de çizilir (uzak LOD). */
function drawSpineCanvas(b: Book, flat: boolean, ppcm = PPCM): HTMLCanvasElement {
  const W = Math.max(Math.round(1.6 * ppcm), Math.round(b.thickness * ppcm)), Hh = Math.round(b.height * ppcm);
  const c = document.createElement('canvas'); c.width = W; c.height = Hh; const g = c.getContext('2d')!;
  const dark = luminance(b.color) < 0.3; const rnd = hashStr(b.id); const font = 'Georgia, "Times New Roman", serif';
  const gold = dark ? '#e8c97e' : '#f0d28a'; const ink = dark ? '#e8c97e' : '#2b1d10';
  if (flat) {
    const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, shade(b.color, 0.35)); gr.addColorStop(0.18, shade(b.color, 0.72)); gr.addColorStop(0.5, shade(b.color, 0.82)); gr.addColorStop(0.82, shade(b.color, 0.7)); gr.addColorStop(1, shade(b.color, 0.33));
    g.fillStyle = gr; g.fillRect(0, 0, W, Hh);
    for (let i = 0; i < Hh * 0.9; i++) { g.fillStyle = 'rgba(' + (rnd * 255 > 128 ? '0,0,0' : '255,240,210') + ',' + (Math.random() * 0.06).toFixed(3) + ')'; g.fillRect(Math.random() * W, Math.random() * Hh, 1 + Math.random() * 5, 1); }
  } else {
    const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, 'rgba(0,0,0,0.42)'); gr.addColorStop(0.2, 'rgba(0,0,0,0.0)'); gr.addColorStop(0.5, 'rgba(255,240,210,0.10)'); gr.addColorStop(0.8, 'rgba(0,0,0,0.04)'); gr.addColorStop(1, 'rgba(0,0,0,0.38)');
    g.fillStyle = gr; g.fillRect(0, 0, W, Hh);
  }
  const thick = b.thickness > 2.4; const bandsN = thick ? 4 : 0; const lw = Math.max(2, Hh * 0.006);
  const line = (y: number, col: string, a: number, w = lw) => { g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(W * 0.04, y); g.lineTo(W * 0.96, y); g.stroke(); g.globalAlpha = 1; };
  // baş/kuyruk yaldız çizgileri
  for (const y of [Hh * 0.045, Hh * 0.062, Hh * 0.938, Hh * 0.955]) line(y, gold, 0.95);
  // kabartma bantlar (gölge + ışık + ince altın)
  const bandY: number[] = []; if (bandsN) for (const f of [0.12, 0.6, 0.72, 0.84]) bandY.push(Hh * f);
  for (const y of bandY) { line(y - lw * 1.4, 'rgba(0,0,0,0.65)', 1, lw * 1.2); line(y + lw * 1.2, 'rgba(255,235,190,0.30)', 1, lw * 1.1); line(y, gold, 0.9, Math.max(1.5, lw * 0.55)); }
  const lab0 = bandsN ? bandY[0] + lw * 3 : Hh * 0.1; const lab1 = bandsN ? bandY[1] - lw * 3 : Hh * 0.9;
  const hasLabel = thick && b.author !== '';
  g.save(); g.translate(W / 2, 0); g.rotate(Math.PI / 2); g.textBaseline = 'middle';
  if (hasLabel) {
    // etiket: koyu zemin + altın çerçeve; dönük sistemde x=boy ekseni, y=en
    const x0 = lab0, x1 = lab1, hw = W * 0.44; const cream = rnd < 0.55; const lc = cream ? '#e6d8b4' : (dark ? '#241512' : '#4a1814');
    g.fillStyle = lc; g.fillRect(x0, -hw, x1 - x0, hw * 2); g.strokeStyle = cream ? '#6b4a1c' : gold; g.lineWidth = Math.max(1.5, W * 0.02); g.strokeRect(x0 + 3, -hw + 3, x1 - x0 - 6, hw * 2 - 6);
    g.fillStyle = cream ? '#2a1a0c' : gold; g.textAlign = 'center';
    const t = fitText(g, b.title, (x1 - x0) * 0.92, Math.min(W * (W > 90 ? 0.4 : 0.5), 52), font, 12); g.fillText(t, (x0 + x1) / 2, b.author && W > 90 ? -hw * 0.22 : 0);
    if (W > 90) { const a = fitText(g, b.author, (x1 - x0) * 0.8, Math.min(W * 0.2, 26), font, 10); g.font = 'italic ' + g.font.replace('bold ', ''); g.globalAlpha = 0.85; g.fillText(a, (x0 + x1) / 2, hw * 0.46); g.globalAlpha = 1; }
    // alt bölmede yayınevi rozeti
    g.textAlign = 'center'; g.fillStyle = gold; g.globalAlpha = 0.9; g.font = 'bold ' + Math.round(W * 0.2) + 'px ' + font; g.fillText('✦', (bandY[2] + bandY[3]) / 2, 0); g.globalAlpha = 1;
  } else {
    g.fillStyle = flat || dark ? gold : ink; g.textAlign = 'left';
    const maxL = Hh * 0.8; const t = fitText(g, b.title, maxL, Math.min(W * 0.5, 44), font, 11); g.fillText(t, Hh * 0.1, 0);
  }
  g.restore();
  return c;
}
function drawSpine(b: Book, flat: boolean): THREE.CanvasTexture {
  const c = drawSpineCanvas(b, flat);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
function shade(hex: string, k: number) { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); }
const specKey = (b: Book) => b.id + b.title + b.author + b.thickness + b.height + b.color;
/** Raf satırı için düşük çözünürlüklü sırt kanvası (uzak LOD şeridi) */
export const spineStripCanvas = (b: Book, ppcm: number) => drawSpineCanvas(b, true, ppcm);
export const specSig = specKey;
export function spineTexture(b: Book): THREE.CanvasTexture { const key = specKey(b); let t = spineCache.get(key); if (!t) { t = drawSpine(b, false); spineCache.set(key, t); } return t; }
/** Uzak LOD için tek düzlem: zemin renkli sırt dokusu */
export function spineFlatTexture(b: Book): THREE.CanvasTexture { const key = specKey(b); let t = flatCache.get(key); if (!t) { t = drawSpine(b, true); flatCache.set(key, t); } return t; }
const coverCache = new Map<string, THREE.CanvasTexture>();
export function coverTexture(b: Book, onLoad?: () => void): THREE.CanvasTexture {
  const key = b.id + b.title + (b.coverImage ? b.coverImage.length : 0); const c0 = coverCache.get(key); if (c0) return c0;
  const W = 512, Hh = Math.round(512 * (b.height / b.depth)); const c = document.createElement('canvas'); c.width = W; c.height = Hh; const g = c.getContext('2d')!;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; coverCache.set(key, t);
  const gold = luminance(b.color) < 0.3 ? '#e2c27a' : '#2b1d10';
  const drawText = () => {
    g.clearRect(0, 0, W, Hh); g.strokeStyle = gold; g.lineWidth = 3; g.strokeRect(W * 0.07, Hh * 0.05, W * 0.86, Hh * 0.9); g.strokeRect(W * 0.09, Hh * 0.062, W * 0.82, Hh * 0.876);
    g.fillStyle = gold; g.textAlign = 'center'; g.textBaseline = 'middle'; const font = 'Georgia, "Times New Roman", serif';
    const words = b.title.split(' '); const lines: string[] = []; let cur = '';
    g.font = 'bold 44px ' + font; for (const w of words) { if (g.measureText(cur + ' ' + w).width > W * 0.7 && cur) { lines.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; } lines.push(cur);
    lines.slice(0, 5).forEach((l, i) => g.fillText(l, W / 2, Hh * 0.32 + i * 54)); g.font = 'italic 28px ' + font; g.fillText(b.author, W / 2, Hh * 0.78);
    t.needsUpdate = true;
  };
  if (b.coverImage) {
    const img = new Image(); img.onload = () => { const s = Math.max(W / img.width, Hh / img.height); g.drawImage(img, (W - img.width * s) / 2, (Hh - img.height * s) / 2, img.width * s, img.height * s); t.needsUpdate = true; onLoad?.(); }; img.src = b.coverImage;
  } else drawText();
  return t;
}

/** Tek kitap modeli: sırt + iki kapak (ön kapak menteşeli) + sayfa bloğu. Yerel: x=kalınlık, y=boy, z=derinlik; sırt +z yüzünde. */
export function BookMesh({ book, open = 0, detail = false, openRef }: { book: Book; open?: number; detail?: boolean; openRef?: MutableRefObject<number> }) {
  useBookTextures();
  const hinge = useRef<THREE.Group>(null!);
  useFrame(() => { if (openRef && hinge.current) hinge.current.rotation.y = -openRef.current * Math.PI * 0.93; });
  const t = book.thickness / 100, h = book.height / 100, d = Math.min(book.depth / 100, 0.32);
  const cover = useMemo(() => coverMat(book.coverStyle, book.color), [book.coverStyle, book.color]);
  const spineTex = useMemo(() => spineTexture(book), [book.id, book.title, book.author, book.thickness, book.height, book.color]);
  const frontTex = useMemo(() => (detail ? coverTexture(book) : null), [detail, book.id, book.title, book.author, book.coverImage]);
  const pg = paper(); const ep = endpaper();
  const cb = 0.0035;
  return (
    <group>
      <mesh position={[0, 0, d / 2 - cb / 2]} geometry={boxGeo(t, h, cb, 0.35)} material={cover} castShadow raycast={noRay} />
      <mesh position={[-(t / 2 - cb / 2), 0, -cb / 2]} geometry={boxGeo(cb, h, d - cb, 0.35)} material={cover} castShadow raycast={noRay} />
      <mesh position={[0, 0, -0.0015]} material={pg} raycast={noRay}><boxGeometry args={[t - cb * 2 - 0.0004, h - 0.009, d - cb - 0.004]} /></mesh>
      <group ref={hinge} position={[t / 2, 0, d / 2]} rotation={[0, -open * Math.PI * 0.93, 0]}>
        <mesh position={[-cb / 2, 0, -d / 2]} material={[cover, ep, cover, cover, cover, cover]} castShadow raycast={noRay}><boxGeometry args={[cb, h, d]} /></mesh>
        {detail && frontTex && (
          <mesh position={[0.0007, 0, -d / 2]} rotation={[0, Math.PI / 2, 0]} raycast={noRay}>
            <planeGeometry args={[d * 0.97, h * 0.97]} />
            <meshStandardMaterial map={frontTex} transparent roughness={0.45} metalness={0.35} polygonOffset polygonOffsetFactor={-1} />
          </mesh>
        )}
      </group>
      <mesh position={[0, 0, d / 2 + 0.0006]} raycast={noRay}>
        <planeGeometry args={[t * 0.98, h * 0.97]} />
        <meshStandardMaterial map={spineTex} transparent roughness={0.38} metalness={0.5} polygonOffset polygonOffsetFactor={-1} depthWrite={false} />
      </mesh>
    </group>
  );
}
