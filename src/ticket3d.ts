// The home page's opening in 3D, driven by a single synchronized RAF clock so every layer moves as one:
// an Art Deco brass booking-office shutter (Guichet No. 1) lifts to unveil a richly colored Heritage Express
// station platform, the arched window sweeps past you as a micro-beveled railway ticket slides into poise,
// a forged steel conductor's punch bites the stub, and the camera dives cleanly through the hole into the page.
// Engineered for locked 60/120 fps on both desktop Retina and mobile: the station platform, lifting shutter,
// expanding booking-office arch, vignette, and expanding hole cutout are baked once into GPU textures and
// composited in a single 2-triangle WebGL shader pass alongside the 3D ticket — zero per-frame DOM layouts,
// zero SVG re-rasterization, zero CSS mask-image repaints, and pre-warmed VRAM before frame 0.
import {
  BackSide, BoxGeometry, CanvasTexture, ClampToEdgeWrapping, Color, CylinderGeometry, DirectionalLight,
  ExtrudeGeometry, Group, HemisphereLight, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, NeutralToneMapping, NoBlending, NoColorSpace, OrthographicCamera, Path,
  PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, Scene, ShaderMaterial, Shape, SphereGeometry,
  SRGBColorSpace, Vector2, Vector3, Vector4, WebGLRenderer,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Printed Edmondson ticket palette — stays true card stock in both themes, lit differently by day and night.
const PAPER = '#e5d0a1', INK = '#26221c', RED = '#9e2b25';
const W = 2.28, H = 1.2, T = 0.022, BEVEL = 0.0022;
const STUB = 0.56, NOTCH = 0.045, R = 0.056;
const HX = W / 2 - STUB / 2, HY = H / 2 - 0.25;
const REF_PX = 2048 / W;
const LIFT = 0.28;

// Gentle pocket bow along the ticket's length: height and slope at x.
const bow = (x: number) => 0.03 * ((2 * x) / W) ** 2;
const slope = (x: number) => (0.24 * x) / (W * W);

// Nipper punch geometry tuning.
const HINGE = 0.72, GAP = T / 2 + 0.004;

// Synchronized multi-act timeline (seconds).
const SHUTTER_AT = 0.16, SHUTTER_FOR = 0.78;
const WINDOW_AT = 0.66, WINDOW_FOR = 0.88;
const TICKET_AT = 0.96, TICKET_FOR = 0.96;
const PUNCH_IN = 1.74, BITE = 2.30;
const PUSH = 2.46, PUSH_FOR = 1.04;

const FONTS = [
  '150px Limelight',
  '60px "Special Elite"',
  '500 36px "Fira Code"',
  'italic 16px Literata',
];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const span = (t: number, from: number, len: number) => clamp01((t - from) / len);
const outCubic = (p: number) => 1 - (1 - p) ** 3;
const outQuart = (p: number) => 1 - (1 - p) ** 4;
const outQuint = (p: number) => 1 - (1 - p) ** 5;
const inQuart = (p: number) => p ** 4;
const inOutQuad = (p: number) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);
const inOutCubic = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
const inOutQuart = (p: number) => (p < 0.5 ? 8 * p ** 4 : 1 - (-2 * p + 2) ** 4 / 2);
const inOutExpo = (p: number) =>
  p <= 0 ? 0 : p >= 1 ? 1 : p < 0.5 ? Math.pow(2, 20 * p - 10) / 2 : (2 - Math.pow(2, -20 * p + 10)) / 2;

const sheet = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h });

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fast seamless cotton-paper & fibre tile.
function paperTile(base: string, light: string, dark: string, fibreCount: number, speckCount: number, seed: number, S = 224) {
  const c = sheet(S, S), g = c.getContext('2d')!, rand = mulberry(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < speckCount; i++) {
    g.fillStyle = rand() < 0.5 ? light : dark;
    g.fillRect(rand() * S, rand() * S, 1 + rand() * 1.5, 1 + rand() * 1.5);
  }
  g.lineWidth = 1.1;
  for (let i = 0; i < fibreCount; i++) {
    const x = rand() * S, y = rand() * S, a = rand() * Math.PI * 2, l = 6 + rand() * 16;
    const cx = x + Math.cos(a) * l * 0.5 + (rand() - 0.5) * 5;
    const cy = y + Math.sin(a) * l * 0.5 + (rand() - 0.5) * 5;
    const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l;
    g.strokeStyle = rand() < 0.5 ? light : dark;
    for (const ox of [-S, 0, S]) {
      for (const oy of [-S, 0, S]) {
        if (x + ox < -20 || x + ox > S + 20 || y + oy < -20 || y + oy > S + 20) continue;
        g.beginPath();
        g.moveTo(x + ox, y + oy);
        g.quadraticCurveTo(cx + ox, cy + oy, ex + ox, ey + oy);
        g.stroke();
      }
    }
  }
  return c;
}

function diamond(g: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  g.beginPath();
  g.moveTo(cx, cy - r); g.lineTo(cx + r, cy); g.lineTo(cx, cy + r); g.lineTo(cx - r, cy);
  g.closePath();
  g.fill();
}

// Letterpress print pass authored in 2048-wide logical coordinates, scaled cleanly to the texture size.
function print(g: CanvasRenderingContext2D, ink: string, red: string, day: string) {
  const w = W * REF_PX, h = H * REF_PX, perf = (W - STUB) * REF_PX, mid = perf / 2, sx = perf + (STUB * REF_PX) / 2;
  g.strokeStyle = g.fillStyle = ink;
  g.lineWidth = 8;
  g.strokeRect(44, 44, perf - 100, h - 88);
  g.strokeRect(perf + 56, 44, w - perf - 100, h - 88);
  g.lineWidth = 2.4;
  g.strokeRect(64, 64, perf - 140, h - 128);
  g.strokeRect(perf + 76, 64, w - perf - 140, h - 128);

  g.fillStyle = red;
  for (const [cx, cy] of [[86, 86], [perf - 98, 86], [86, h - 86], [perf - 98, h - 86]]) diamond(g, cx, cy, 8);

  const parts: [string, string][] = [['B', ink], ['.', red], ['C', ink], ['.', red], ['A', ink], ['.', red], [' RAILWAY', ink]];
  g.font = '150px Limelight';
  const full = g.measureText(parts.map((p) => p[0]).join('')).width;
  const size = Math.min(150, (150 * (perf - 280)) / full);
  g.font = `${size}px Limelight`; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  let x = mid - (full * size) / 150 / 2;
  for (const [s, c] of parts) { g.fillStyle = c; g.fillText(s, x, 270); x += g.measureText(s).width; }

  g.textAlign = 'center';
  g.fillStyle = red; g.font = '58px "Special Elite"'; g.fillText('— ADMIT ONE —', mid, 370);
  g.fillStyle = ink; g.fillRect(150, 420, perf - 300, 3);
  g.fillStyle = red; diamond(g, mid, 421.5, 9);

  g.fillStyle = ink; g.font = '72px "Special Elite"'; g.textAlign = 'left';
  g.fillText('FROM  ANYWHERE', 130, 580); g.fillText('TO    BILL', 130, 690);
  g.textAlign = 'right'; g.font = '60px "Special Elite"';
  g.fillText('FIRST CLASS', perf - 130, 580);
  g.fillStyle = red; g.fillText('No 2607', perf - 130, 690);
  g.fillStyle = ink; g.textAlign = 'center'; g.font = '30px "Special Elite"';
  g.fillText('ISSUED SUBJECT TO THE CONDITIONS OF THE LINE  ·  NOT TRANSFERABLE', mid, h - 120);

  g.font = '56px Limelight'; g.fillText('B.C.A.R.', sx, 430);
  g.font = '52px "Special Elite"'; g.fillText('GOOD FOR', sx, 590); g.fillText('ONE VISIT', sx, 660);
  g.fillStyle = red; g.font = '44px "Special Elite"'; g.fillText('No 2607', sx, 790);
  g.fillStyle = ink; g.font = '500 36px "Fira Code"'; g.fillText(day, sx, h - 120);

  for (let y = 70; y < h - 60; y += 26) { g.beginPath(); g.arc(perf, y, 5, 0, Math.PI * 2); g.fill(); }
}

// 1536px on both desktop and mobile keeps fine print razor-sharp even as the camera plunges through the stub,
// while mipmapping keeps per-frame GPU texture-fetch cost identical.
function faces(day: string, mobile: boolean) {
  const texW = 1536;
  const scale = texW / 2048;
  const w = texW, h = Math.round((H / W) * texW);
  const logW = W * REF_PX, logH = H * REF_PX, perf = (W - STUB) * REF_PX;
  const tileS = mobile ? 224 : 256;

  const face = sheet(w, h), g = face.getContext('2d')!;
  g.scale(scale, scale);
  const colorTile = paperTile(PAPER, 'rgb(255 250 236 / 0.24)', 'rgb(112 86 42 / 0.11)', mobile ? 85 : 115, mobile ? 360 : 520, 13, tileS);
  g.fillStyle = g.createPattern(colorTile, 'repeat')!;
  g.fillRect(0, 0, logW, logH);

  const age = g.createRadialGradient(logW / 2, logH / 2, logH * 0.28, logW / 2, logH / 2, logW * 0.62);
  age.addColorStop(0, 'rgb(120 85 30 / 0)');
  age.addColorStop(1, 'rgb(116 80 28 / 0.24)');
  g.fillStyle = age;
  g.fillRect(0, 0, logW, logH);

  g.save();
  g.beginPath(); g.rect(64, 64, perf - 140, logH - 128); g.clip();
  g.strokeStyle = 'rgb(158 43 37 / 0.08)'; g.lineWidth = 1.6;
  const waveCount = mobile ? 22 : 28, stepX = mobile ? 20 : 16;
  for (let k = 0; k < waveCount; k++) {
    g.beginPath();
    for (let x = 64; x <= perf - 76; x += stepX) {
      const y = logH / 2 + Math.sin(x / 70 + k * 0.45) * 165 * Math.cos(x / 410 - k * 0.14) + (k - waveCount / 2) * (mobile ? 21 : 17);
      if (x === 64) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  g.restore();

  print(g, INK, RED, day);

  const wearTile = paperTile('transparent', 'rgb(229 208 161 / 0.28)', 'rgb(229 208 161 / 0.16)', mobile ? 18 : 24, mobile ? 160 : 240, 41, tileS);
  g.fillStyle = g.createPattern(wearTile, 'repeat')!;
  g.fillRect(0, 0, logW, logH);

  const height = sheet(w, h), b = height.getContext('2d')!;
  b.scale(scale, scale);
  const bumpTile = paperTile('#808080', 'rgb(255 255 255 / 0.28)', 'rgb(0 0 0 / 0.26)', mobile ? 95 : 130, mobile ? 420 : 620, 79, tileS);
  b.fillStyle = b.createPattern(bumpTile, 'repeat')!;
  b.fillRect(0, 0, logW, logH);
  print(b, 'rgb(24 24 24 / 0.65)', 'rgb(24 24 24 / 0.65)', day);

  return { face, height };
}

// Compact HDR studio lightroom for PMREM (6-sided bright surround + HDR softboxes so brushed steel
// and brass gleam brightly without importing RoomEnvironment's heavy geometry).
function studioEnv(renderer: WebGLRenderer, dark: boolean) {
  const pmrem = new PMREMGenerator(renderer);
  const box = new Scene();
  const unit = new BoxGeometry(1, 1, 1);
  const room = new Mesh(unit, new MeshBasicMaterial({
    color: new Color().setRGB(dark ? 0.55 : 0.78, dark ? 0.52 : 0.76, dark ? 0.48 : 0.72),
    side: BackSide,
  }));
  room.scale.set(24, 24, 24);
  box.add(room);
  const addPanel = (r: number, g: number, b: number, pos: [number, number, number], scl: [number, number, number]) => {
    const m = new Mesh(unit, new MeshBasicMaterial({ color: new Color().setRGB(r, g, b) }));
    m.position.set(...pos);
    m.scale.set(...scl);
    box.add(m);
  };
  addPanel(4.2, 3.8, 3.2, [-6, 5, 5], [8, 7, 0.2]);
  addPanel(3.4, 3.7, 4.3, [7, 2, 4], [7, 8, 0.2]);
  addPanel(3.8, 3.7, 3.5, [0, 8, 2], [14, 0.2, 10]);
  addPanel(2.6, 2.4, 2.0, [0, 0, 9], [12, 8, 0.2]);
  const rt = pmrem.fromScene(box, 0.04);
  box.traverse((o) => { if (o instanceof Mesh) (o.material as MeshBasicMaterial).dispose(); });
  unit.dispose();
  pmrem.dispose();
  return rt;
}

// Tracked centered text helper for Canvas2D (consistent letter-spacing across Chrome, Safari, Firefox).
function fillTracked(
  ctx: CanvasRenderingContext2D,
  segments: [string, string][],
  cx: number,
  y: number,
  tracking: number,
) {
  const chars: [string, string][] = [];
  for (const [text, color] of segments) {
    for (const ch of text) chars.push([ch, color]);
  }
  const widths = chars.map(([ch]) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + Math.max(0, chars.length - 1) * tracking;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  let x = cx - total / 2;
  for (let i = 0; i < chars.length; i++) {
    ctx.fillStyle = chars[i][1];
    ctx.fillText(chars[i][0], x, y);
    x += widths[i] + tracking;
  }
}

// Snapshot an inline themed SVG (resolving all CSS custom properties & class rules onto the clone)
// into an offscreen HTMLImageElement decoded asynchronously off the main thread.
async function svgToImage(
  liveSvg: SVGSVGElement,
  viewBox: [number, number, number, number],
  pixelW: number,
  pixelH: number,
  skipIds: Set<string>,
  onlyIds?: Set<string>,
): Promise<HTMLImageElement> {
  const clone = liveSvg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('viewBox', viewBox.join(' '));
  clone.setAttribute('width', String(pixelW));
  clone.setAttribute('height', String(pixelH));

  const liveEls = liveSvg.querySelectorAll('*');
  const cloneEls = clone.querySelectorAll('*');
  const toRemove: Element[] = [];

  for (let i = 0; i < liveEls.length; i++) {
    const le = liveEls[i];
    const ce = cloneEls[i];
    const tag = le.tagName.toLowerCase();
    if (tag === 'text' || tag === 'tspan') {
      toRemove.push(ce);
      continue;
    }
    if (le.id && skipIds.has(le.id)) {
      toRemove.push(ce);
      continue;
    }
    const cs = getComputedStyle(le);
    if (tag === 'stop') {
      ce.setAttribute('stop-color', cs.stopColor);
      if (cs.stopOpacity && cs.stopOpacity !== '1') ce.setAttribute('stop-opacity', cs.stopOpacity);
      continue;
    }
    if (cs.display === 'none') {
      ce.setAttribute('display', 'none');
      continue;
    }
    if (cs.opacity && cs.opacity !== '1') ce.setAttribute('opacity', cs.opacity);
    if (tag === 'defs' || tag === 'lineargradient' || tag === 'radialgradient' || tag === 'clippath' || tag === 'g') {
      continue;
    }
    const normPaint = (v: string) => v.replace(/url\(["']?[^"'#)]*(#[^"')]+)["']?\)/g, 'url($1)');
    const rawFill = le.getAttribute('fill');
    if (!rawFill || !rawFill.startsWith('url(')) {
      ce.setAttribute('fill', normPaint(cs.fill));
    }
    const rawStroke = le.getAttribute('stroke');
    if (rawStroke && rawStroke.startsWith('url(')) {
      if (cs.strokeWidth) ce.setAttribute('stroke-width', cs.strokeWidth);
      if (cs.strokeLinecap) ce.setAttribute('stroke-linecap', cs.strokeLinecap);
    } else if (cs.stroke && cs.stroke !== 'none') {
      ce.setAttribute('stroke', normPaint(cs.stroke));
      if (cs.strokeWidth) ce.setAttribute('stroke-width', cs.strokeWidth);
      if (cs.strokeLinecap) ce.setAttribute('stroke-linecap', cs.strokeLinecap);
    }
  }

  for (const r of toRemove) r.remove();

  if (onlyIds) {
    // Keep only <defs> and the targeted subtree (used for isolating #guichet-shutter cleanly).
    for (const child of Array.from(clone.children)) {
      const tag = child.tagName.toLowerCase();
      if (tag === 'defs') continue;
      if (onlyIds.has(child.id) || [...onlyIds].some((id) => child.querySelector(`#${id}`))) continue;
      child.remove();
    }
  }

  const xml = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  try {
    await img.decode();
  } finally {
    URL.revokeObjectURL(url);
  }
  return img;
}

// Bake Station (viewport-cropped on portrait so 100% of texture pixels go to the visible slice),
// Guichet Wall, and Guichet Shutter once into crisp Retina sRGB CanvasTextures with live @font-face text.
async function bakeBackdropTextures(
  box: HTMLElement,
  vw: number,
  vh: number,
  aniso: number,
) {
  const stSvg = box.querySelector<SVGSVGElement>('svg.st');
  const gSvg = box.querySelector<SVGSVGElement>('#guichet-svg');
  if (!stSvg || !gSvg) return null;

  const portrait = vh > vw;
  const stVb: [number, number, number, number] = portrait
    ? (() => {
        const vbW = Math.min(1600, Math.max(660, Math.ceil(1000 * (vw / Math.max(1, vh)) * 1.38)));
        return [(1600 - vbW) / 2, 0, vbW, 1000];
      })()
    : [0, 0, 1600, 1000];
  const stH = portrait ? 1920 : 1280;
  const stW = Math.round((stVb[2] / stVb[3]) * stH);

  const gVb: [number, number, number, number] = portrait ? [410, -240, 780, 1480] : [0, 0, 1600, 1000];
  const gScale = portrait ? 1.65 : 1.35;
  const gW = Math.round(gVb[2] * gScale), gH = Math.round(gVb[3] * gScale);
  const shW = 1280, shH = Math.round((298 / 580) * shW);

  const [stImg, gImg, shImg] = await Promise.all([
    svgToImage(stSvg, stVb, stW, stH, new Set()),
    svgToImage(gSvg, gVb, gW, gH, new Set(['guichet-shutter'])),
    svgToImage(gSvg, [510, 438, 580, 298], shW, shH, new Set(), new Set(['guichet-shutter'])),
  ]);

  const rootCS = getComputedStyle(document.documentElement);
  const boxCS = getComputedStyle(box);
  const ink = rootCS.getPropertyValue('--ink').trim() || '#17160f';
  const muted = rootCS.getPropertyValue('--muted').trim() || '#6b675c';
  const accent = rootCS.getPropertyValue('--accent').trim() || '#9e2b25';
  const signTxt = boxCS.getPropertyValue('--sign-txt').trim() || '#f5ebd4';
  const medTxt = boxCS.getPropertyValue('--g-medallion-txt').trim() || '#f4ead2';
  const timeTxt = box.querySelector('#guichet-time')?.textContent?.trim() || '--:--';

  // 1. Station canvas + crisp PLATFORM 1 Limelight sign text
  const stCanvas = sheet(stW, stH), stCtx = stCanvas.getContext('2d')!;
  stCtx.drawImage(stImg, 0, 0, stW, stH);
  stCtx.save();
  stCtx.scale(stW / stVb[2], stH / stVb[3]);
  stCtx.translate(-stVb[0], -stVb[1]);
  stCtx.font = '22px Limelight';
  fillTracked(stCtx, [['PLATFORM 1', signTxt]], 879, 215, 2.2);
  stCtx.restore();

  // 2. Guichet wall canvas + NO. 1 medallion & sill dispatch text
  const gCanvas = sheet(gW, gH), gCtx = gCanvas.getContext('2d')!;
  gCtx.drawImage(gImg, 0, 0, gW, gH);
  gCtx.save();
  gCtx.scale(gW / gVb[2], gH / gVb[3]);
  gCtx.translate(-gVb[0], -gVb[1]);
  gCtx.font = '500 13px "Fira Code"';
  fillTracked(gCtx, [['NO. 1', medTxt]], 800, 424, 2.34);
  gCtx.font = '500 12px "Fira Code"';
  fillTracked(gCtx, [['B.C.A. RAILWAY  ·  FIRST CLASS  ·  ', muted], ['ISSUING', accent]], 800, 794, 2.16);
  gCtx.restore();

  // 3. Shutter panel canvas + B.C.A. wordmark, booking subtitle & motto
  const shCanvas = sheet(shW, shH), shCtx = shCanvas.getContext('2d')!;
  shCtx.drawImage(shImg, 0, 0, shW, shH);
  shCtx.save();
  shCtx.scale(shW / 580, shH / 298);
  shCtx.translate(-510, -438);
  shCtx.font = '60px Limelight';
  fillTracked(shCtx, [['B', ink], ['.', accent], ['C', ink], ['.', accent], ['A', ink], ['.', accent]], 800, 556, 4.8);
  shCtx.font = '500 13.5px "Fira Code"';
  fillTracked(shCtx, [[`BOOKING OFFICE · PLATFORM 1 · MANILA ${timeTxt}`, muted]], 800, 610, 1.89);
  shCtx.globalAlpha = 0.85;
  shCtx.font = 'italic 16px Literata';
  shCtx.fillStyle = muted;
  shCtx.textAlign = 'center';
  shCtx.textBaseline = 'alphabetic';
  shCtx.fillText('Built end to end, then taken apart.', 800, 644);
  shCtx.restore();

  const makeTex = (c: HTMLCanvasElement) => {
    const t = new CanvasTexture(c);
    t.colorSpace = NoColorSpace; // Raw sRGB sampled directly in un-tonemapped backdrop shader -> bit-identical to CSS SVG.
    t.wrapS = t.wrapT = ClampToEdgeWrapping;
    t.generateMipmaps = true;
    t.minFilter = LinearMipmapLinearFilter;
    t.magFilter = LinearFilter;
    t.anisotropy = aniso;
    return t;
  };

  return {
    stationTex: makeTex(stCanvas),
    guichetTex: makeTex(gCanvas),
    shutterTex: makeTex(shCanvas),
    stationVb: new Vector4(...stVb),
    guichetVb: new Vector4(...gVb),
  };
}

function outline(withHole: boolean, mobile: boolean) {
  const s = new Shape(), x0 = -W / 2, x1 = W / 2, y0 = -H / 2, y1 = H / 2, p = W / 2 - STUB, c = 0.03;
  const step = mobile ? 0.09 : 0.06;
  const run = (from: number, to: number, y: number) => {
    const n = Math.ceil(Math.abs(to - from) / step);
    for (let i = 1; i <= n; i++) s.lineTo(from + ((to - from) * i) / n, y);
  };
  s.moveTo(x0 + c, y0);
  run(x0 + c, p - NOTCH, y0); s.absarc(p, y0, NOTCH, Math.PI, 0, true); run(p + NOTCH, x1 - c, y0);
  s.absarc(x1 - c, y0 + c, c, -Math.PI / 2, 0, false);
  s.lineTo(x1, y1 - c); s.absarc(x1 - c, y1 - c, c, 0, Math.PI / 2, false);
  run(x1 - c, p + NOTCH, y1); s.absarc(p, y1, NOTCH, 0, Math.PI, true); run(p - NOTCH, x0 + c, y1);
  s.absarc(x0 + c, y1 - c, c, Math.PI / 2, Math.PI, false);
  s.lineTo(x0, y0 + c); s.absarc(x0 + c, y0 + c, c, Math.PI, Math.PI * 1.5, false);
  if (withHole) {
    const hole = new Path();
    hole.absarc(HX, HY, R + BEVEL, 0, Math.PI * 2, true);
    s.holes.push(hole);
  }
  return s;
}

function bend(geo: ExtrudeGeometry) {
  geo.translate(0, 0, -(T - BEVEL * 2) / 2);
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), a = -Math.atan(slope(x)), nx = nor.getX(i), nz = nor.getZ(i);
    pos.setZ(i, pos.getZ(i) + bow(x));
    nor.setXYZ(i, nx * Math.cos(a) + nz * Math.sin(a), nor.getY(i), -nx * Math.sin(a) + nz * Math.cos(a));
  }
  return geo;
}

function card() {
  const extrude = {
    depth: T - BEVEL * 2,
    bevelEnabled: true,
    bevelThickness: BEVEL,
    bevelSize: BEVEL,
    bevelSegments: 2,
    curveSegments: 22,
  };
  const intact = bend(new ExtrudeGeometry(outline(false, false), extrude));
  const punched = bend(new ExtrudeGeometry(outline(true, false), extrude));
  const dot = new ExtrudeGeometry(new Shape().absarc(HX, HY, R - BEVEL, 0, Math.PI * 2, false), extrude);
  dot.translate(-HX, -HY, -(T - BEVEL * 2) / 2);
  return { intact, punched, dot };
}

function nippers(steel: MeshStandardMaterial, grip: MeshStandardMaterial, brass: MeshStandardMaterial) {
  const s = new Shape();
  s.moveTo(0.12, 0); s.absarc(0, 0, 0.12, 0, Math.PI, true);
  for (const [x, y] of [[-0.07, 0.4], [-0.112, HINGE - 0.055], [-0.112, HINGE + 0.055], [-0.065, HINGE + 0.3], [-0.055, 2.5]]) s.lineTo(x, y);
  s.absarc(0, 2.5, 0.055, Math.PI, 0, true);
  for (const [x, y] of [[0.065, HINGE + 0.3], [0.112, HINGE + 0.055], [0.112, HINGE - 0.055], [0.07, 0.4]]) s.lineTo(x, y);
  const seg = 22;
  const forged = new ExtrudeGeometry(s, { depth: 0.05, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: seg });
  forged.translate(0, -HINGE, -0.025);
  const punch = new Group();
  const sleeveGeo = new RoundedBoxGeometry(0.16, 1.0, 0.1, 3, 0.045);
  const ferruleGeo = new CylinderGeometry(0.068, 0.074, 0.07, seg);
  const arm = (side: 1 | -1) => {
    const a = new Group();
    a.position.y = HINGE;
    const bar = new Mesh(forged, steel);
    bar.position.z = side * (GAP + 0.04);
    const sleeve = new Mesh(sleeveGeo, grip);
    sleeve.position.set(0, 1.9 - HINGE, side * (GAP + 0.04));
    const ferrule = new Mesh(ferruleGeo, brass);
    ferrule.position.set(0, 1.38 - HINGE, side * (GAP + 0.04));
    a.add(bar, sleeve, ferrule);
    punch.add(a);
    return a;
  };
  const upper = arm(1), lower = arm(-1);
  const pin = new Mesh(new CylinderGeometry(R * 0.96, R * 0.96, 0.055, seg), steel);
  pin.rotation.x = Math.PI / 2; pin.position.set(0, -HINGE, GAP - 0.024);
  const cap = new Mesh(new CylinderGeometry(0.068, 0.078, 0.032, seg), brass);
  cap.rotation.x = Math.PI / 2; cap.position.set(0, -HINGE, GAP + 0.095);
  upper.add(pin, cap);
  const rivet = new Mesh(new CylinderGeometry(0.072, 0.072, 2 * GAP + 0.21, seg), brass);
  rivet.rotation.x = Math.PI / 2; rivet.position.y = HINGE;
  const collar = new Mesh(new CylinderGeometry(0.092, 0.092, 2 * GAP + 0.18, seg), steel);
  collar.rotation.x = Math.PI / 2; collar.position.y = HINGE;
  punch.add(rivet, collar);
  return { punch, upper, lower };
}

const texture = (c: HTMLCanvasElement, aniso: number) => {
  const t = new CanvasTexture(c);
  t.anisotropy = aniso;
  t.repeat.set(1 / W, 1 / H); t.offset.set(0.5, 0.5);
  return t;
};

// Parse a CSS hex/rgb color into raw 0..1 sRGB triplet for the un-tonemapped backdrop shader.
function parseBgRgb(cssColor: string, dark: boolean): Vector3 {
  const c = sheet(1, 1), g = c.getContext('2d')!;
  g.fillStyle = dark ? '#15140f' : '#f7f5ef';
  g.fillStyle = cssColor;
  g.fillRect(0, 0, 1, 1);
  const d = g.getImageData(0, 0, 1, 1).data;
  return new Vector3(d[0] / 255, d[1] / 255, d[2] / 255);
}

const BACKDROP_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Single-pass GPU compositor for Station + Vignette + Lifting Shutter + Sweeping Guichet Arch + Hole Cutout.
const BACKDROP_FRAG = `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uStation;
  uniform sampler2D uGuichet;
  uniform sampler2D uShutter;
  uniform vec2 uRes;
  uniform vec4 uStationVb;
  uniform vec4 uGuichetVb;
  uniform vec3 uBgColor;
  uniform float uStageScale;
  uniform vec2 uStagePan;
  uniform float uShutterLift;
  uniform float uShutterOn;
  uniform float uGuichetScale;
  uniform float uGuichetAlpha;
  uniform float uHoleActive;
  uniform vec2 uHoleCenter;
  uniform vec2 uHoleRadius;

  vec2 coverUV(vec2 uv, float screenAspect, float texAspect) {
    vec2 s = screenAspect > texAspect
      ? vec2(1.0, texAspect / screenAspect)
      : vec2(screenAspect / texAspect, 1.0);
    return (uv - 0.5) * s + 0.5;
  }

  void main() {
    float alpha = 1.0;
    if (uHoleActive > 0.5) {
      vec2 px = vec2(vUv.x * uRes.x, (1.0 - vUv.y) * uRes.y);
      float dist = length((px - uHoleCenter) / uHoleRadius);
      float feather = clamp(uHoleRadius.x * 0.03, 1.2, 4.0) / max(uHoleRadius.x, uHoleRadius.y);
      alpha = smoothstep(max(0.0, 1.0 - feather), 1.0, dist);
      if (alpha < 0.004) discard;
    }

    float screenAspect = uRes.x / max(1.0, uRes.y);

    // 1. Station platform with GPU-driven parallax & zoom (cropped to visible portrait slice on phones for native Retina sharpness).
    vec2 stScreenUv = (vUv - 0.5 - vec2(uStagePan.x, -uStagePan.y)) / (1.08 * uStageScale) + 0.5;
    vec2 fullStUv = coverUV(stScreenUv, screenAspect, 1.6);
    float sx = fullStUv.x * 1600.0;
    float sySt = (1.0 - fullStUv.y) * 1000.0;
    vec2 stUv = clamp(vec2((sx - uStationVb.x) / uStationVb.z, 1.0 - (sySt - uStationVb.y) / uStationVb.w), 0.0, 1.0);
    vec3 col = texture2D(uStation, stUv).rgb;

    // 2. Soft screen-space vignette matching .st-vignette.
    float vr = length((vUv - 0.5) / vec2(0.68, 0.64));
    float vMix = clamp(0.14 * (1.0 - smoothstep(0.0, 0.56, vr)) + 0.42 * smoothstep(0.56, 1.0, vr), 0.0, 1.0);
    col = mix(col, uBgColor, vMix);

    // 3. Lifting counterweight shutter & sweeping Art Deco brass booking-office wall.
    if (uGuichetAlpha > 0.002) {
      vec2 gScreenUv = (vUv - 0.5) / uGuichetScale + 0.5;
      float gAspect = uGuichetVb.z / uGuichetVb.w;
      vec2 gUv = coverUV(gScreenUv, screenAspect, gAspect);

      if (uShutterOn > 0.5) {
        float gx = uGuichetVb.x + gUv.x * uGuichetVb.z;
        float gy = uGuichetVb.y + (1.0 - gUv.y) * uGuichetVb.w;
        if (gx >= 510.0 && gx <= 1090.0 && gy >= 438.0 && gy <= 736.0) {
          float sy = gy + uShutterLift;
          if (sy >= 438.0 && sy <= 736.0) {
            vec2 shUv = vec2((gx - 510.0) / 580.0, 1.0 - (sy - 438.0) / 298.0);
            vec4 sh = texture2D(uShutter, shUv);
            col = mix(col, sh.rgb, sh.a * uGuichetAlpha);
          }
        }
      }

      vec4 wall = texture2D(uGuichet, clamp(gUv, 0.0, 1.0));
      col = mix(col, wall.rgb, wall.a * uGuichetAlpha);
    }

    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

export async function play(
  box: HTMLElement,
  veil: HTMLElement | null,
  onOpen: () => void,
  onFinish: () => void,
) {
  const canvas = box.querySelector('canvas')!;
  const backdrop = box.querySelector<HTMLElement>('.st-backdrop');
  const guichet = box.querySelector<HTMLElement>('.guichet');
  const root = document.documentElement;
  const dark = root.dataset.theme === 'dark';
  const mobile = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 700;

  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: mobile ? 'default' : 'high-performance',
    });
  } catch {
    return onFinish();
  }
  // Full Retina DPR (up to 2.25x on 3x phones, 2x on desktop) stays locked at 60/120 fps because the
  // single-pass shader + shadowless HDR studio IBL draws only 2 backdrop triangles + 1 ticket mesh.
  renderer.setPixelRatio(Math.min(mobile ? 2.25 : 2, devicePixelRatio || 1));
  renderer.setClearAlpha(0);
  renderer.autoClear = false;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = dark ? 0.96 : 1.04;
  renderer.shadowMap.enabled = false;

  await Promise.race([
    Promise.all(FONTS.map((f) => document.fonts.load(f))),
    new Promise((r) => setTimeout(r, 850)),
  ]).catch(() => {});

  const aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const initW = box.clientWidth || innerWidth;
  const initH = box.clientHeight || innerHeight;

  // Kick off async SVG-to-image decode in parallel with synchronous ticket face painting & scene build.
  const backdropPromise = bakeBackdropTextures(box, initW, initH, aniso).catch(() => null);

  const day = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Manila', day: '2-digit', month: 'short', year: '2-digit',
  }).format(new Date()).toUpperCase();
  const { face, height } = faces(day, mobile);
  const map = texture(face, aniso), bump = texture(height, aniso);
  map.colorSpace = SRGBColorSpace;

  const scene = new Scene();
  const envRT = studioEnv(renderer, dark);
  scene.environment = envRT.texture;

  const key = new DirectionalLight(dark ? 0xffcf84 : 0xfff1da, dark ? 2.55 : 2.65);
  key.position.set(-2.9, 2.3, LIFT + 1.65);
  scene.add(key, key.target);

  const hemi = new HemisphereLight(dark ? 0x6f82a8 : 0xf4f7fc, dark ? 0x261d12 : 0xdfcba6, dark ? 0.54 : 0.44);
  scene.add(hemi);

  const rim = new DirectionalLight(dark ? 0x8ea8d6 : 0xfff6e5, dark ? 1.15 : 0.65);
  rim.position.set(2.6, -1.8, LIFT + 0.8);
  scene.add(rim);

  const paper = new MeshStandardMaterial({
    map,
    bumpMap: bump,
    bumpScale: 1.75,
    roughness: 0.84,
    envMapIntensity: dark ? 0.5 : 0.6,
  });
  const edge = new MeshStandardMaterial({ color: '#cbb483', roughness: 0.94, envMapIntensity: 0.48 });

  const { intact, punched, dot } = card();
  const ticket = new Group();
  const bodyIntact = new Mesh(intact, [paper, edge]);
  const bodyPunched = new Mesh(punched, [paper, edge]);
  const chad = new Mesh(dot, [paper, edge]);
  bodyPunched.visible = false;
  chad.visible = false;
  chad.position.set(HX, HY, bow(HX));
  chad.rotation.y = -Math.atan(slope(HX));
  ticket.add(bodyIntact, bodyPunched, chad);
  scene.add(ticket);

  const moteGeo = new SphereGeometry(0.006, 5, 5);
  const moteMat = new MeshStandardMaterial({ color: '#efe0be', roughness: 0.9, transparent: true, opacity: 0.9 });
  const motes: { mesh: Mesh; v: Vector3; life: number }[] = [];
  const moteCount = mobile ? 4 : 6;
  for (let i = 0; i < moteCount; i++) {
    const mesh = new Mesh(moteGeo, moteMat);
    mesh.position.set(HX, HY, LIFT);
    scene.add(mesh);
    motes.push({ mesh, v: new Vector3(), life: 0 });
  }

  const steel = new MeshStandardMaterial({ color: '#b4bac4', metalness: 1, roughness: 0.22, envMapIntensity: 1.2 });
  const grip = new MeshStandardMaterial({ color: '#38261e', roughness: 0.52 });
  const brass = new MeshStandardMaterial({ color: '#c8a05b', metalness: 1, roughness: 0.28, envMapIntensity: 1.15 });
  const { punch, upper, lower } = nippers(steel, grip, brass);
  const ANGLE = -0.6;
  punch.rotation.set(0, -Math.atan(slope(HX)), ANGLE);
  ticket.add(punch);
  const along = new Vector3(-Math.sin(ANGLE), Math.cos(ANGLE), 0);

  const camera = new PerspectiveCamera(30, 1, 0.004, 40);
  const view = new Vector3(0.22, -0.58, 1).normalize(), aim = new Vector3(0, 0.04, LIFT);
  let far = 1;
  let vw = innerWidth, vh = innerHeight;

  const baked = await backdropPromise;
  const bgScene = new Scene();
  const bgCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let bgMat: ShaderMaterial | null = null;
  let bgGeo: PlaneGeometry | null = null;

  if (baked) {
    const bgCss = getComputedStyle(root).getPropertyValue('--bg').trim();
    bgGeo = new PlaneGeometry(2, 2);
    bgMat = new ShaderMaterial({
      vertexShader: BACKDROP_VERT,
      fragmentShader: BACKDROP_FRAG,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: NoBlending,
      uniforms: {
        uStation: { value: baked.stationTex },
        uGuichet: { value: baked.guichetTex },
        uShutter: { value: baked.shutterTex },
        uRes: { value: new Vector2(vw, vh) },
        uStationVb: { value: baked.stationVb },
        uGuichetVb: { value: baked.guichetVb },
        uBgColor: { value: parseBgRgb(bgCss, dark) },
        uStageScale: { value: 1.07 },
        uStagePan: { value: new Vector2(0, 0) },
        uShutterLift: { value: 0 },
        uShutterOn: { value: 1 },
        uGuichetScale: { value: 1 },
        uGuichetAlpha: { value: 1 },
        uHoleActive: { value: 0 },
        uHoleCenter: { value: new Vector2(0, 0) },
        uHoleRadius: { value: new Vector2(1, 1) },
      },
    });
    bgScene.add(new Mesh(bgGeo, bgMat));
  }

  const fit = () => {
    vw = box.clientWidth || innerWidth;
    vh = box.clientHeight || innerHeight;
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh;
    camera.updateProjectionMatrix();
    const targetW = Math.min(0.84 * vw, 620, (0.56 * vh * W) / H);
    far = (W * vh) / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.max(120, targetW));
    if (bgMat) bgMat.uniforms.uRes.value.set(vw, vh);
  };
  fit();
  addEventListener('resize', fit);

  const hole = new Vector3(), normal = new Vector3(), ax = new Vector3(), ay = new Vector3();
  const sample = new Vector3(), at = new Vector3(), dir = new Vector3(), q = new Quaternion();
  const RIM_STEPS = mobile ? 12 : 16;
  const rimCos = Array.from({ length: RIM_STEPS }, (_, i) => Math.cos((i * Math.PI * 2) / RIM_STEPS));
  const rimSin = Array.from({ length: RIM_STEPS }, (_, i) => Math.sin((i * Math.PI * 2) / RIM_STEPS));

  let fall: { v: Vector3; w: Vector3 } | null = null;
  let push: { d: number; from: Vector3 } | null = null;
  let opened = false, prepared = false, frame = 0, ended = false;
  let skipping = false, skipAt = -1;

  const triggerSkip = () => { if (!opened && !skipping) skipping = true; };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === ' ') triggerSkip(); };
  box.addEventListener('pointerdown', triggerSkip, { passive: true });
  addEventListener('keydown', onKey);

  const maxGuichetGain = mobile ? 1.25 : 2.3;

  const pose = (t: number, dt: number) => {
    // 1. Booking-office shutter lift & step-through window expansion (pure GPU shader uniforms -> 0 DOM mutations).
    const lift = inOutExpo(span(t, SHUTTER_AT, SHUTTER_FOR));
    const step = inOutExpo(span(t, WINDOW_AT, WINDOW_FOR));
    const guichetAlpha = 1 - outCubic(span(t, WINDOW_AT + 0.36, 0.48));
    if (bgMat) {
      bgMat.uniforms.uShutterLift.value = lift * 304;
      bgMat.uniforms.uShutterOn.value = lift < 1 ? 1 : 0;
      bgMat.uniforms.uGuichetScale.value = 1 + maxGuichetGain * step;
      bgMat.uniforms.uGuichetAlpha.value = guichetAlpha;
    }

    // 2. Ticket arrival: hidden during Act I so only the 2-triangle backdrop quad shades while the shutter lifts.
    const showTicket = t >= TICKET_AT - 0.01;
    ticket.visible = showTicket;

    let d = 3.4, dive = 0;

    if (showTicket) {
      const tp = outQuint(span(t, TICKET_AT, TICKET_FOR));
      const tr = outQuart(span(t, TICKET_AT, TICKET_FOR + 0.1));
      const jolt = t < BITE ? 0 : Math.exp(-(t - BITE) * 15) * Math.sin((t - BITE) * 34);
      const driftZ = 0.006 * Math.sin(t * 2.1) + 0.0025 * Math.cos(t * 3.7);
      const driftRx = 0.011 * Math.sin(t * 1.45);
      const driftRy = 0.014 * Math.sin(t * 1.05 + 0.8);

      ticket.position.set(
        -0.22 * (1 - tp),
        -2.4 * (1 - tp),
        LIFT + 0.58 * (1 - tp) - 0.018 * jolt + driftZ * tp,
      );
      ticket.rotation.set(
        0.46 * (1 - tr) + 0.022 * jolt + driftRx * tr,
        -0.14 * (1 - tr) + driftRy * tr,
        -0.04 - 0.22 * (1 - tr),
      );

      // 3. Conductor's steel nipper punch
      d = 3.4 * (1 - outQuart(span(t, PUNCH_IN, 0.52))) + 3.4 * inOutCubic(span(t, BITE + 0.14, 0.42));
      const open = 0.1 * (1 - inQuart(span(t, BITE - 0.08, 0.08))) + 0.1 * outCubic(span(t, BITE + 0.06, 0.13));
      punch.visible = d < 3.38;
      punch.position.set(HX, HY, bow(HX)).addScaledVector(along, d);
      upper.rotation.x = -Math.min(0.1, open);
      lower.rotation.x = Math.min(0.1, open);

      ticket.updateMatrixWorld(true);
      hole.set(HX, HY, bow(HX) + T / 2).applyMatrix4(ticket.matrixWorld);
      ticket.getWorldQuaternion(q);
      normal.set(Math.sin(-Math.atan(slope(HX))), 0, Math.cos(-Math.atan(slope(HX)))).applyQuaternion(q);
      ax.set(1, 0, 0).applyQuaternion(q);
      ay.set(0, 1, 0).applyQuaternion(q);

      // 4. Clean intact-to-punched swap at BITE + tumbling chad + sunlit paper dust motes.
      if (t >= BITE && !fall) {
        bodyIntact.visible = false;
        bodyPunched.visible = true;
        chad.visible = true;
        scene.attach(chad);
        fall = {
          v: normal.clone().multiplyScalar(-0.48).add(new Vector3(1.18, -0.32, 0)),
          w: new Vector3(8.4, 3.6, 1.9),
        };
        const rand = mulberry(2607);
        for (const m of motes) {
          m.mesh.visible = true;
          m.mesh.position.copy(hole).addScaledVector(normal, -0.02);
          m.mesh.scale.setScalar(1);
          m.life = 0;
          const a = rand() * Math.PI * 2, spd = 0.25 + rand() * 0.45;
          m.v.copy(normal).multiplyScalar(-0.2 - rand() * 0.35).add(new Vector3(Math.cos(a) * spd + 0.3, Math.sin(a) * spd - 0.1, 0));
        }
      }
      if (fall) {
        fall.v.z -= 5.8 * dt;
        chad.position.addScaledVector(fall.v, dt);
        const spin = fall.w.length();
        if (spin > 0.01) chad.quaternion.premultiply(new Quaternion().setFromAxisAngle(dir.copy(fall.w).normalize(), spin * dt));
        for (const m of motes) {
          m.life += dt;
          m.v.multiplyScalar(Math.max(0, 1 - 1.6 * dt));
          m.v.z -= 0.9 * dt;
          m.mesh.position.addScaledVector(m.v, dt);
          m.mesh.scale.setScalar(Math.max(0.001, 1 - m.life * 1.15));
        }
      }

      // 5. Camera: gentle drift in, then C²-smooth plunge straight through the punched hole.
      if (t < PUSH) {
        const drift = outCubic(span(t, TICKET_AT, PUSH - TICKET_AT));
        camera.position.copy(aim).addScaledVector(view, far * (1.05 - 0.05 * drift));
        camera.lookAt(aim);
      } else {
        if (!push) push = { d: camera.position.distanceTo(hole), from: camera.position.clone().sub(hole).normalize() };
        dive = span(t, PUSH, PUSH_FOR);
        dir.copy(push.from).lerp(normal, inOutCubic(dive)).normalize();
        const dist = push.d * Math.pow(0.010 / push.d, inOutQuart(dive));
        camera.position.copy(hole).addScaledVector(dir, dist);
        camera.lookAt(at.copy(aim).lerp(hole, inOutCubic(Math.min(1, dive * 1.45))));
      }
      camera.updateMatrixWorld();
    }

    // 6. Camera-synced station parallax & zoom on both desktop and mobile at zero CPU cost.
    if (bgMat) {
      const openScale = 1.07 - 0.06 * outCubic(span(t, SHUTTER_AT, 1.35));
      const diveScale = dive > 0 ? 1 + 0.44 * inOutQuart(dive) : 1;
      const panX = dive > 0 ? -0.045 * inOutCubic(dive) : 0;
      const panY = dive > 0 ? 0.025 * inOutCubic(dive) : 0;
      bgMat.uniforms.uStageScale.value = openScale * diveScale;
      bgMat.uniforms.uStagePan.value.set(panX, panY);
    }

    return { showTicket, d, dive };
  };

  // Projects the punched hole rim directly into the backdrop GPU shader (zero CSS mask repaint, sub-pixel locked).
  const reveal = (dive: number) => {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const inset = 0.94 + 0.11 * inOutQuad(dive);
    const rad = R * inset;
    for (let i = 0; i < RIM_STEPS; i++) {
      sample
        .copy(hole)
        .addScaledVector(ax, rimCos[i] * rad)
        .addScaledVector(ay, rimSin[i] * rad)
        .project(camera);
      const sx = ((sample.x + 1) / 2) * vw;
      const sy = ((1 - sample.y) / 2) * vh;
      if (sx < minX) minX = sx;
      if (sx > maxX) maxX = sx;
      if (sy < minY) minY = sy;
      if (sy > maxY) maxY = sy;
    }
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    const rx = Math.max(0.5, (maxX - minX) / 2), ry = Math.max(0.5, (maxY - minY) / 2);
    if (bgMat) {
      bgMat.uniforms.uHoleActive.value = 1;
      bgMat.uniforms.uHoleCenter.value.set(cx, cy);
      bgMat.uniforms.uHoleRadius.value.set(rx, ry);
    }

    let maxCorner = 0;
    for (const [px, py] of [[0, 0], [vw, 0], [0, vh], [vw, vh]]) {
      const n = ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2;
      if (n > maxCorner) maxCorner = n;
    }
    return { cleared: maxCorner < 0.96, ratio: (rx * 2) / Math.min(vw, vh) };
  };

  const end = () => {
    if (ended) return;
    ended = true;
    cancelAnimationFrame(frame);
    removeEventListener('resize', fit);
    removeEventListener('keydown', onKey);
    box.removeEventListener('pointerdown', triggerSkip);
    onFinish();
    const geos = new Set<Mesh['geometry']>();
    const mats = new Set<MeshStandardMaterial>();
    scene.traverse((o) => {
      if (o instanceof Mesh) {
        geos.add(o.geometry);
        ([] as MeshStandardMaterial[]).concat(o.material).forEach((m) => mats.add(m));
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    bgGeo?.dispose();
    bgMat?.dispose();
    if (baked) {
      baked.stationTex.dispose();
      baked.guichetTex.dispose();
      baked.shutterTex.dispose();
    }
    map.dispose();
    bump.dispose();
    envRT.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };

  // Pre-compile shaders AND execute one full warmup render BEFORE frame 0 so all textures, mipmaps, and VBOs
  // are already resident in GPU VRAM (eliminating the mid-animation upload hitch at TICKET_AT = 0.96s).
  camera.position.copy(aim).addScaledVector(view, far);
  camera.lookAt(aim);
  bodyIntact.visible = bodyPunched.visible = chad.visible = ticket.visible = punch.visible = true;
  motes.forEach((m) => { m.mesh.visible = true; });
  await renderer.compileAsync(scene, camera).catch(() => {});
  renderer.clear();
  if (bgMat) renderer.render(bgScene, bgCam);
  renderer.render(scene, camera);

  // Reset to clean Act I frame 0 (closed booking-office shutter) and hand off seamlessly from inline SVG to WebGL.
  bodyPunched.visible = chad.visible = ticket.visible = punch.visible = false;
  motes.forEach((m) => { m.mesh.visible = false; });
  pose(0, 0);
  renderer.clear();
  if (bgMat) renderer.render(bgScene, bgCam);
  if (!box.isConnected || performance.now() > 4200) return end();
  if (bgMat) {
    if (backdrop) backdrop.style.display = 'none';
    if (guichet) guichet.style.display = 'none';
  }
  box.dataset.run = '';

  let t = 0, last = 0;
  const tick = (now: number) => {
    const dt = last ? Math.min(1 / 24, Math.max(0, (now - last) / 1000)) : 0;
    last = now;
    t += dt;

    if (skipping) {
      if (skipAt < 0) {
        skipAt = t;
        if (!prepared) { prepared = true; window.dispatchEvent(new Event('bca:intro-prepare')); }
        if (!opened) { opened = true; onOpen(); }
      }
      const p = span(t, skipAt, 0.32);
      box.style.opacity = (1 - outCubic(p)).toFixed(4);
      if (veil) veil.style.opacity = '0';
      if (p >= 1) return end();
      frame = requestAnimationFrame(tick);
      return;
    }

    const { showTicket, d, dive } = pose(t, dt);

    // Let TrainBanner draw its single static seeded frame once the booking-office shutter has cleared.
    if (!prepared && t >= TICKET_AT + 0.55) {
      prepared = true;
      window.dispatchEvent(new Event('bca:intro-prepare'));
    }

    let cleared = false, openRatio = 0;
    if (t >= BITE + 0.06 && d > 0.24) {
      const r = reveal(dive);
      cleared = r.cleared;
      openRatio = r.ratio;
      if (veil) {
        const veilAlpha = 0.88 * (1 - outCubic(span(dive, 0.06, 0.50)));
        veil.style.opacity = Math.max(0, veilAlpha).toFixed(4);
      }
    }

    if (!opened && (openRatio >= 0.28 || dive >= 0.42)) {
      opened = true;
      onOpen();
    }

    if (dive > 0.72) {
      const fade = 1 - inOutQuad(span(dive, 0.72, 0.28));
      box.style.opacity = fade.toFixed(4);
    }

    renderer.clear();
    if (bgMat) renderer.render(bgScene, bgCam);
    if (showTicket) renderer.render(scene, camera);
    if (cleared || t >= PUSH + PUSH_FOR) return end();
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}
