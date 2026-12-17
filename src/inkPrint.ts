// A botanical border for each margin, stippled like the railway print.
// The same paths supply the resting ink and the colour revealed by the pointer.
import { noise } from './noise';
import { Hand, garden } from './plants';

export type Job = { width: number; height: number; ratio: number; dark: boolean };
export type Print = { print: ImageBitmap; strokes: ImageBitmap };
type Pen = OffscreenCanvasRenderingContext2D;

// The 8x8 Bayer threshold at a cell, from 0 to 1.
const bayer = Float32Array.from({ length: 64 }, (_, i) => {
  let v = 0;
  for (let x = i & 7, y = i >> 3, bit = 0; bit < 3; bit++) v = v * 4 + [0, 2, 3, 1][((y >> bit) & 1) * 2 + ((x >> bit) & 1)];
  return (v + 0.5) / 64;
});

// A pointed, curved leaf. The smaller cuts follow the centre vein.
function leaf(hand: Hand, x: number, y: number, turn: number, length: number, flip = 1) {
  hand.at(x, y, turn, length / 100, () => {
    hand.shape('M0 0C-24 -41 -8 -80 26 -100C8 -71 23 -34 0 0Z');
    hand.mark('M0 0Q-5 -57 20 -91M-1 -24Q-9 -44 -6 -60M1 -20Q10 -37 11 -65', 0.75);
  }, flip);
}

// The two borders share a silhouette. An S-shaped stem winds round two sprays,
// turning in towards the title at the top and opening into a fan at the foot.
function border(hand: Hand, plants: ReturnType<typeof garden>, right: boolean) {
  hand.shape(`M-30 923C82 817 265 804 323 626
    C379 456 246 391 125 344C-48 277 9 35 219 51
    C302 57 331 142 288 166C256 184 233 141 262 132
    C240 152 271 178 292 152C314 125 285 64 219 60
    C20 49 -22 274 131 333C253 380 401 449 336 632
    C283 801 84 860 26 929Z`);
  hand.mark(`M-5 913C98 830 278 794 330 629C388 457 250 387 128 339
    C-32 274 12 42 219 55Q269 60 292 100`);
  // The crest and the return stroke of the upper arch.
  hand.mark('M12 261C-24 147 69 19 219 37C289 45 346 102 328 166C323 186 303 204 282 209');
  leaf(hand, 53, 297, -0.26, 80, -1);
  leaf(hand, 55, 300, 0.07, 72);
  leaf(hand, 211, 53, 1.58, 94, -1);
  leaf(hand, 293, 87, 2.13, 79, -1);
  leaf(hand, 327, 168, -2.74, 92, -1);
  leaf(hand, 317, 186, -2.04, 62, -1);
  leaf(hand, 331, 145, 2.7, 68);

  // Lower branches spring from the same sweeping base as the main stem.
  hand.shape('M22 917Q94 836 103 792Q112 840 48 913Z');
  hand.mark('M35 909Q100 835 103 792');
  hand.mark('M60 921C131 843 340 790 354 602M104 912C185 841 349 790 354 602');
  leaf(hand, 49, 897, -0.22, 127, -1);
  leaf(hand, 27, 914, -0.47, 154, -1);
  leaf(hand, 99, 880, 1.13, 172);
  leaf(hand, 128, 893, 1.42, 128);
  leaf(hand, 230, 820, 1.03, 125, -1);
  leaf(hand, 282, 761, 0.53, 105);

  // Keep the flower heads in the open spaces inside the two curves.
  hand.at(132, 341, 0.23, right ? 0.78 : 0.85, () => (right ? plants.hemlock : plants.yew)(hand));
  hand.at(104, 804, -0.09, 1.13, () => (right ? plants.monkshood : plants.foxglove)(hand));
  hand.at(217, 773, 0.045, right ? 1.01 : 0.91, () => (right ? plants.geranium : plants.iris)(hand));
}

// In a narrower margin, stagger the three plants vertically on one climbing vine.
function upright(hand: Hand, plants: ReturnType<typeof garden>, right: boolean) {
  hand.shape(`M28 925C34 796 193 748 154 606C115 480 8 454 33 322
    C54 220 180 236 173 124C169 92 161 80 137 60
    C169 79 177 96 180 124C189 241 65 225 42 324
    C18 445 132 494 164 603C209 749 57 819 49 925Z`);
  hand.mark('M38 920C47 798 201 746 159 605C123 487 13 451 37 324C61 216 181 244 176 124');
  leaf(hand, 154, 77, -1.2, 78);
  leaf(hand, 46, 437, -0.48, 71);
  leaf(hand, 46, 435, -0.84, 58);
  leaf(hand, 156, 709, 0.56, 88, -1);
  leaf(hand, 50, 866, -0.44, 120);
  leaf(hand, 52, 866, 0.94, 125);
  leaf(hand, 42, 889, 1.3, 89);
  hand.at(58, 286, 0.17, 0.62, () => (right ? plants.hemlock : plants.yew)(hand));
  hand.at(118, 524, 0.03, 0.72, () => (right ? plants.geranium : plants.iris)(hand));
  hand.at(80, 823, -0.05, 0.78, () => (right ? plants.monkshood : plants.foxglove)(hand));
}

// A pair of tapered sprigs in the outer gutters when there is no room for blooms.
function sprigs(hand: Hand, width: number, height: number) {
  const length = Math.min(height * 0.34, 148 + width * 2.5);
  const reach = Math.min(width * 0.37, length / 5);
  for (const end of [0, height]) {
    hand.at(width / 2, end, end ? 0 : Math.PI, 1, () => {
      const stem = hand.stalk([0, 0, -reach, -length * 0.4, reach, -length * 0.65, 0, -length], width < 32 ? 0 : 3, 0);
      for (let i = 1; i < 9; i++) {
        const p = stem(i / 9), side = i % 2 ? -1 : 1;
        const x = side * reach * (1 - i / 20), y = -length * (0.14 - i * 0.006);
        hand.at(p.x, p.y, 0, 1, () => {
          hand.mark(`M0 0Q${x} ${y / 3} ${x} ${y}Q0 ${y * 0.7} 0 0Z`, 0.85);
          if (width > 40) hand.mark(`M0 0L${x * 0.85} ${y * 0.85}`, 0.7);
        });
      }
    });
  }
}

const COLUMN = 640; // width of main and the navigation

function draw(c: Pen, tint: Pen, w: number, h: number, margin: number, dark: boolean) {
  const plants = garden(dark);
  // Fit either a 400 × 900 arch or a 210 × 900 upright. Cap the stretch
  // on panoramic displays and keep the frame close to the reading column.
  const width = Math.min(margin, h * 0.56);
  const wide = width >= h * 0.34;
  const slim = width < h * 0.135 || width < 110;
  const sx = slim ? 1 : width / (wide ? 400 : 210), sy = slim ? 1 : h / 900;
  const offset = (margin - width) * 0.8;
  const hand = new Hand(c, tint, c.lineWidth / Math.sqrt(sx * sy));
  for (const right of [false, true]) {
    const side = right ? -1 : 1;
    for (const ctx of [c, tint]) {
      ctx.save();
      ctx.translate(right ? w - offset : offset, 0);
      ctx.scale(side * sx, sy);
    }
    if (slim) sprigs(hand, width, h);
    else if (wide) border(hand, plants, right);
    else upright(hand, plants, right);
    for (const ctx of [c, tint]) ctx.restore();
  }
}

self.onmessage = ({ data }: MessageEvent<Job>) => {
  const { width, height, ratio, dark } = data;
  const w = Math.round(width * ratio), h = Math.round(height * ratio);
  const ink = dark ? [243, 227, 184] : [42, 33, 17];

  // The strokes: keep a pixel of the drawing only where the screen lets it through, so lines read as rows of dots.
  const plate = new OffscreenCanvas(w, h), c = plate.getContext('2d', { willReadFrequently: true })!;
  c.scale(ratio, ratio);
  const margin = Math.max(12, (width - COLUMN) / 2);
  c.lineWidth = margin < 32 ? 0.75 : 1.3;
  c.lineJoin = c.lineCap = 'round';
  // The flowers' colour, flat, on a plate of its own.
  const wash = new OffscreenCanvas(w, h), t = wash.getContext('2d', { willReadFrequently: true })!;
  t.scale(ratio, ratio);
  draw(c, t, width, height, margin, dark);
  const image = c.getImageData(0, 0, w, h), px = image.data, cell = Math.max(1, Math.round(ratio));
  const petals = t.getImageData(0, 0, w, h).data;
  for (let y = 0, p = 3; y < h; y++) for (let x = 0; x < w; x++, p += 4) {
    if (!px[p] && !petals[p]) continue;
    const threshold = bayer[((y / cell) & 7) * 8 + ((x / cell) & 7)];
    px[p - 3] = ink[0]; px[p - 2] = ink[1]; px[p - 1] = ink[2];
    if (px[p]) {
      const pressure = 0.44 + 0.34 * noise(x / ratio / 34, y / ratio / 26);
      px[p] = threshold < Math.sqrt(px[p] / 255) * pressure ? 255 : px[p] * 0.25;
    } else {
      // A light stipple inside the blooms gives them more weight than the vines.
      px[p] = threshold < 0.2 ? 136 : 0;
    }
  }
  c.putImageData(image, 0, 0);

  // The print: clouds of dots under the strokes.
  const sheet = new OffscreenCanvas(w, h), s = sheet.getContext('2d')!, pitch = Math.round(3 * ratio);
  s.fillStyle = `rgb(${ink})`;
  for (let j = 0; j * pitch < h; j++) for (let i = 0; i * pitch < w; i++) {
    const edge = Math.min(i * pitch / ratio, width - i * pitch / ratio);
    if (edge >= margin) continue;
    const x = i * pitch / ratio / 160, y = j * pitch / ratio / 160, a = x + 0.8 * noise(y + 5, x * 1.3), b = y + 0.7 * noise(x + 6, y);
    const cloud = 0.5 * noise(a, b) + 0.33 * noise(b * 2.3, a * 2.4) + 0.17 * noise(a * 6, b * 6);
    if (bayer[(j & 7) * 8 + (i & 7)] < 0.03 + Math.max(0, cloud - 0.46) * 1.5) {
      s.globalAlpha = (dark ? 0.11 : 0.14) * Math.min(1, 4 * (1 - edge / margin));
      s.fillRect(i * pitch, j * pitch, cell, cell);
    }
  }
  s.globalAlpha = dark ? 0.34 : 0.38;
  s.drawImage(plate, 0, 0);

  // What the pointer inks in: the same strokes, with the flowers in colour.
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
