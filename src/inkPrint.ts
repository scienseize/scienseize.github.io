// Worker: prints the page background (see components/InkBackdrop.astro). Thorny scrollwork, like the engraving on an
// old railway ticket, with Agatha Christie's plants (plants.ts) growing from it, is drawn as outlines, then broken into
// a stipple over a mottled wash of dots.
import { hash, noise } from './noise';
import { Hand, garden, type Name } from './plants';

export type Job = { width: number; height: number; ratio: number; dark: boolean };
export type Print = { print: ImageBitmap; strokes: ImageBitmap };
type Pen = OffscreenCanvasRenderingContext2D;

// The 8x8 Bayer threshold at a cell, from 0 to 1.
const bayer = Float32Array.from({ length: 64 }, (_, i) => {
  let v = 0;
  for (let x = i & 7, y = i >> 3, bit = 0; bit < 3; bit++) v = v * 4 + [0, 2, 3, 1][((y >> bit) & 1) * 2 + ((x >> bit) & 1)];
  return (v + 0.5) / 64;
});

// One stem: two rough edges that taper to a point while the stem winds into a curl, with thorns and smaller stems
// growing from alternate sides. `seed` fixes every random choice, so each page shows the same drawing.
function stem(c: Pen, x: number, y: number, angle: number, length: number, turn: number, seed: number, points: number[][], depth = 0) {
  const step = 3, n = Math.round(length / step), thick = length * 0.013 + 0.8;
  const left: number[][] = [], right: number[][] = [];
  let next = 0.16 + 0.1 * hash(seed, 1), side = turn > 0 ? -1 : 1;
  for (let i = 0; i <= n; i++) {
    const t = i / n, w = thick * (1 - t) ** 0.7, nx = -Math.sin(angle), ny = Math.cos(angle);
    points.push([x, y]);
    const l = w * (0.6 + 0.9 * noise(i * 0.16, seed)), r = w * (0.6 + 0.9 * noise(i * 0.16, seed + 40));
    left.push([x + nx * l, y + ny * l]);
    right.push([x - nx * r, y - ny * r]);
    if (t > next && t < 0.86) {
      const k = hash(seed, i), room = length * (1 - t * 0.5);
      if (depth < 2 && room > 90) stem(c, x, y, angle + side * (0.35 + 0.4 * k), room * (0.4 + 0.3 * k), side * (0.8 + 0.5 * k), seed * 7 + i, points, depth + 1);
      const reach = w * 1.6 + 3 + 6 * k, tip = angle - side * 0.7;
      c.moveTo(x - Math.cos(angle) * 2, y - Math.sin(angle) * 2);
      c.lineTo(x + Math.cos(tip) * reach, y + Math.sin(tip) * reach);
      c.lineTo(x + Math.cos(angle) * 2, y + Math.sin(angle) * 2);
      side = -side;
      next = t + 0.13 + 0.14 * hash(seed, i + 9);
    }
    // Nearly straight at the root, then tighter and tighter: the last third winds into the curl.
    angle += turn * step / length * (0.5 + 16 * t ** 4) + (noise(i * 0.07, seed + 80) - 0.5) * 0.07;
    x += Math.cos(angle) * step;
    y += Math.sin(angle) * step;
  }
  for (const edge of [left, right]) edge.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
}

// The vines: x and y as shares of the window, then heading (turns of a circle), length (share of u), curl and seed.
const VINES = [
  [-0.01, 1.02, -0.2, 0.8, 1, 3],
  [-0.01, 0.52, -0.16, 0.5, -1.1, 11],
  [0.1, -0.02, 0.2, 0.55, 1.1, 23],
  [1.01, -0.02, 0.32, 0.8, 1, 31],
  [1.01, 0.5, 0.36, 0.5, -1.1, 47],
  [0.9, 1.02, -0.3, 0.55, 1.1, 59],
  [0.36, 1.02, -0.12, 0.5, -1, 67],
  [0.62, -0.02, 0.38, 0.5, -1, 71],
];
// The plants, three to a side: which, side (-1 left, 1 right), how far from the window's edge to the text (0 to 1),
// where its foot stands (share of the height), lean and size. Each moves to the nearest vine that leaves it
// clear of the text, and grows from there.
const PLANTS: [Name, number, number, number, number, number][] = [
  ['yew', -1, 0.36, 0.4, 0.3, 0.9],
  ['iris', -1, 0.68, 0.7, 0.02, 0.88],
  ['foxglove', -1, 0.4, 0.97, -0.03, 0.92],
  ['hemlock', 1, 0.6, 0.38, -0.04, 0.88],
  ['monkshood', 1, 0.28, 0.64, 0.04, 0.9],
  ['geranium', 1, 0.66, 0.98, -0.04, 0.85],
];
const COLUMN = 660; // the text and the nav bar

function draw(c: Pen, tint: Pen, w: number, h: number, dark: boolean) {
  const u = Math.sqrt(w * h), hand = new Hand(c, tint, c.lineWidth), plants = garden(dark), points: number[][] = [];
  c.beginPath();
  for (const [x, y, heading, length, turn, seed] of VINES) stem(c, x * w, y * h, heading * Math.PI * 2, length * u, turn, seed, points);
  c.stroke();
  // Where a margin is too narrow for a plant, they stand behind the page, and show between the paragraphs.
  const margin = (w - COLUMN) / 2, lane = margin > 280 ? margin : w * 0.42, scale = Math.min(u / 1140, h / 920);
  for (const [name, side, across, down, lean, size] of PLANTS) {
    const x = side < 0 ? across * lane : w - across * lane, y = down * h;
    let root = [x, y], near = Infinity;
    for (const p of points) {
      const d = Math.hypot(p[0] - x, p[1] - y);
      if (d < near && (side < 0 ? p[0] : w - p[0]) < lane - 100 * size * scale) { near = d; root = p; }
    }
    hand.at(root[0], root[1], lean, size * scale, () => plants[name](hand));
  }
}

self.onmessage = ({ data }: MessageEvent<Job>) => {
  const { width, height, ratio, dark } = data;
  const w = Math.round(width * ratio), h = Math.round(height * ratio);
  const ink = dark ? [243, 227, 184] : [42, 33, 17];

  // The strokes: keep a pixel of the drawing only where the screen lets it through, so lines read as rows of dots.
  const plate = new OffscreenCanvas(w, h), c = plate.getContext('2d', { willReadFrequently: true })!;
  c.scale(ratio, ratio);
  c.lineWidth = 1.3;
  c.lineJoin = c.lineCap = 'round';
  // The flowers' colour, flat, on a plate of its own.
  const wash = new OffscreenCanvas(w, h), t = wash.getContext('2d', { willReadFrequently: true })!;
  t.scale(ratio, ratio);
  draw(c, t, width, height, dark);
  const image = c.getImageData(0, 0, w, h), px = image.data, cell = Math.max(1, Math.round(ratio));
  for (let y = 0, p = 3; y < h; y++) for (let x = 0; x < w; x++, p += 4) {
    if (!px[p]) continue;
    const pressure = 0.3 + 0.4 * noise(x / ratio / 34, y / ratio / 26);
    const on = bayer[((y / cell) & 7) * 8 + ((x / cell) & 7)] < Math.sqrt(px[p] / 255) * pressure;
    px[p - 3] = ink[0]; px[p - 2] = ink[1]; px[p - 1] = ink[2]; px[p] = on ? 255 : 0;
  }
  c.putImageData(image, 0, 0);

  // The print: clouds of dots under the strokes.
  const sheet = new OffscreenCanvas(w, h), s = sheet.getContext('2d')!, pitch = Math.round(3 * ratio);
  s.fillStyle = `rgb(${ink})`;
  s.globalAlpha = dark ? 0.17 : 0.2;
  for (let j = 0; j * pitch < h; j++) for (let i = 0; i * pitch < w; i++) {
    const x = i * pitch / ratio / 160, y = j * pitch / ratio / 160, a = x + 0.8 * noise(y + 5, x * 1.3), b = y + 0.7 * noise(x + 6, y);
    const cloud = 0.5 * noise(a, b) + 0.33 * noise(b * 2.3, a * 2.4) + 0.17 * noise(a * 6, b * 6);
    if (bayer[(j & 7) * 8 + (i & 7)] < 0.03 + Math.max(0, cloud - 0.46) * 1.5) s.fillRect(i * pitch, j * pitch, cell, cell);
  }
  s.globalAlpha = dark ? 0.34 : 0.38;
  s.drawImage(plate, 0, 0);

  // What the pointer inks in: the same strokes, with the flowers in colour.
  const petals = t.getImageData(0, 0, w, h).data;
  for (let y = 0, p = 3; y < h; y++) for (let x = 0; x < w; x++, p += 4) {
    if (!petals[p]) continue;
    const line = px[p] === 255;
    for (let k = 1; k < 4; k++) px[p - k] = line ? petals[p - k] * 0.75 : petals[p - k];
    if (!line) px[p] = bayer[((y / cell) & 7) * 8 + ((x / cell) & 7)] < 0.42 ? 190 : 0;
  }
  c.putImageData(image, 0, 0);

  const result: Print = { print: sheet.transferToImageBitmap(), strokes: plate.transferToImageBitmap() };
  self.postMessage(result, { transfer: [result.print, result.strokes] });
};
