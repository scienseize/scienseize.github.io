// All artwork uses the same 235-unit print height, independent of the viewport.
// The long strips repeat at different speeds. Only the sky depends on the crop.
import { hash, noise } from './noise';

export type Phase = 'dawn' | 'day' | 'dusk' | 'night';
export const INK = '#29251e', PAPER = '#f2ebd7';
export const HEIGHT = 235, RAIL = 194;
type Pen = CanvasRenderingContext2D;

export function dot(c: Pen, x: number, y: number, r: number) {
  c.moveTo(x + r, y);
  c.arc(x, y, r, 0, Math.PI * 2);
}

function sheet(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w * 2;
  canvas.height = h * 2;
  const c = canvas.getContext('2d')!;
  c.scale(2, 2);
  c.fillStyle = c.strokeStyle = INK;
  return c;
}

// Print a staggered screen in a single fill. A zero radius leaves bare paper.
function screen(c: Pen, pitch: number, radius: (x: number, y: number) => number) {
  c.beginPath();
  for (let j = 0, y = 0; y < c.canvas.height / 2 + pitch; j++, y += pitch * 0.866) {
    for (let x = (j % 2) * pitch / 2; x < c.canvas.width / 2 + pitch; x += pitch) {
      const r = radius(x, y);
      if (r > 0.27) dot(c, x, y, r);
    }
  }
  c.fill();
}

export function sky(width: number, phase: Phase) {
  const c = sheet(Math.ceil(width), HEIGHT);
  const night = phase === 'night', day = phase === 'day', dawn = phase === 'dawn';
  const sx = width * (dawn ? 0.68 : day || night ? 0.835 : 0.79);
  const sy = dawn ? 83 : day || night ? 53 : 87, r = night ? 24 : day ? 21 : 30;
  c.fillStyle = PAPER;
  c.fillRect(0, 0, width + 1, HEIGHT);
  c.fillStyle = INK;
  screen(c, 5, (x, y) => {
    const dx = x - sx, dy = y - sy, dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < r) {
      if (night) return (dx + 10) ** 2 + (dy + 5) ** 2 < r * r * 0.86 ? 2.7 : 0;
      return dist > r - 4 ? 2.5 : day ? 1.3 : 0.76;
    }
    if (!night && dist > r + 6 && dist < r * 1.8 && Math.cos(Math.atan2(dy, dx) * 12) > 0.78) return 1.75;
    if (day) return 0;
    if (y < 87 && hash(x * 2, Math.round(y)) > 0.99) return 0;
    const v = Math.max(0, 1 - y / 156);
    return night ? 0.92 + v * 2.38 : (dawn ? 1.25 : 2.4) * v;
  });
  return c.canvas;
}

export function hills(phase: Phase) {
  const c = sheet(840, 96);
  const ridge = (x: number) => 38 + 14 * Math.cos(x * Math.PI / 140) + 9 * Math.sin(x * Math.PI / 84)
    + 6 * (noise((x % 840) * 0.04, 2) - 0.5);
  c.fillStyle = PAPER;
  c.beginPath();
  c.moveTo(0, 96);
  for (let x = 0; x <= 840; x += 5) c.lineTo(x, ridge(x));
  c.lineTo(840, 96);
  c.fill();
  c.fillStyle = INK;
  const tint = phase === 'dawn' ? 0.63 : phase === 'day' ? 0.94 : 1.38;
  screen(c, 5, (x, y) => {
    const height = y - ridge(x);
    if (height < 0) return 0;
    return tint * (0.72 + 0.6 * noise(x * 0.024, y * 0.056) + Math.min(height / 90, 0.32));
  });
  return c.canvas;
}

// A repeating translucent screen for woods, cottages, track ballast and clouds.
function tint(c: Pen, radius: number) {
  const tile = sheet(5, 9);
  tile.beginPath();
  dot(tile, 1.25, 2.25, radius);
  dot(tile, 3.75, 6.75, radius);
  tile.fill();
  const pattern = c.createPattern(tile.canvas, 'repeat')!;
  pattern.setTransform(new DOMMatrix().scale(0.5));
  return pattern;
}

export function countryside(lit: boolean) {
  const c = sheet(900, 78);
  const woods = tint(c, 1.72), roof = tint(c, 2.25);
  for (let i = 0; i < 18; i++) {
    const x = 19 + i * 50 + hash(i, 4) * 12;
    if (i === 4 || i === 14) {
      c.fillStyle = PAPER;
      c.fillRect(x - 20, 51, 40, 27);
      c.fillStyle = woods;
      c.fillRect(x - 20, 51, 40, 27);
      c.fillStyle = roof;
      c.beginPath();
      c.moveTo(x - 26, 52); c.lineTo(x, 34); c.lineTo(x + 26, 52);
      c.fill();
      c.fillRect(x + 10, 37, 5, 12);
      c.fillStyle = lit ? PAPER : INK;
      for (const dx of [-14, 6]) c.fillRect(x + dx, 58, 8, 10);
    } else if (hash(i, 5) > 0.28) {
      const h = 34 + hash(i, 7) * 38;
      c.fillStyle = woods;
      c.beginPath();
      for (let j = 0; j < 3; j++) {
        const y = 78 - h + j * h * 0.22, w = 9 + j * 3;
        c.moveTo(x, y); c.lineTo(x + w, y + h * 0.45); c.lineTo(x - w, y + h * 0.45);
      }
      c.fill();
      c.fillRect(x - 2, 62, 4, 16);
    }
  }
  return c.canvas;
}

export function clouds() {
  const c = sheet(840, 62);
  screen(c, 5, (x, y) => {
    const density = noise((x % 840) * 0.009, y * 0.039 + 4) * Math.sin(y * Math.PI / 62);
    return (density - 0.42) * 2.8;
  });
  return c.canvas;
}

export function lineside(lit: boolean) {
  const c = sheet(540, 164);
  c.fillStyle = c.strokeStyle = tint(c, 1.63);
  c.save();
  c.translate(0, 27);
  for (const x of [72, 342, 612]) {
    c.fillRect(x - 2, 1, 4, 94);
    for (const y of [9, 19]) {
      c.fillRect(x - 14, y - 2, 28, 4);
      c.beginPath();
      c.moveTo(x - 270, y);
      c.quadraticCurveTo(x - 135, y + 27, x, y);
      c.lineWidth = 3;
      c.stroke();
    }
  }
  c.restore();
  if (lit) {
    c.fillStyle = INK;
    c.fillRect(210, 54, 3, 67);
    c.fillRect(205, 40, 13, 16);
    c.fillStyle = PAPER;
    c.fillRect(207, 42, 9, 11);
    const glow = c.createRadialGradient(211, 48, 4, 211, 48, 28);
    glow.addColorStop(0, PAPER); glow.addColorStop(1, 'rgba(242,235,215,0)');
    c.fillStyle = glow;
    c.fillRect(183, 20, 56, 56);
  }
  c.fillStyle = PAPER;
  c.fillRect(0, 119, 540, 45);
  c.fillStyle = INK;
  c.fillRect(0, 120, 540, 3);
  for (let x = 0; x < 540; x += 20) c.fillRect(x, 124, 12, 4);
  c.fillStyle = tint(c, 1.65);
  c.fillRect(0, 128, 540, 36);
  return c.canvas;
}

// Stamp local shapes into the nearest cells once. The paper underprint keeps the
// telegraph wires and hillside from showing through the engine and its windows.
export function rollingStock(lit: boolean, coaches = 3, ink = INK, paper = PAPER) {
  const bodies: { x: number; mid: number; image: HTMLCanvasElement }[] = [];
  const wheels: { x: number; r: number }[] = [];
  const pitch = 4, row = pitch * 0.866;
  let pen: Pen, left: number, cols: number, cells: Float32Array;
  function car(start: number, end: number) {
    if (bodies.length) print();
    left = start - 4;
    const width = end - left + 4;
    pen = sheet(width, 96);
    pen.fillStyle = paper;
    cols = Math.ceil(width / pitch);
    cells = new Float32Array(cols * Math.ceil(96 / row));
    bodies.push({ x: left, mid: (start + end) / 2, image: pen.canvas });
  }
  function print() {
    pen.fillStyle = ink;
    pen.beginPath();
    for (let i = 0; i < cells.length; i++) {
      if (!cells[i]) continue;
      const j = Math.floor(i / cols);
      dot(pen, (i % cols + (j % 2) / 2) * pitch, j * row, cells[i]);
    }
    pen.fill();
  }
  function rect(x0: number, x1: number, y0: number, y1: number, d: number, win = false, radius = 0) {
    pen.fillRect(x0 - left, 96 + y0, x1 - x0, y1 - y0);
    const size = win && lit ? 0 : 2.19 * Math.sqrt(d);
    for (let j = Math.ceil((96 + y0) / row); j * row < 96 + y1; j++) {
      const offset = left + (j % 2) * pitch / 2;
      for (let i = Math.ceil((x0 - offset) / pitch); offset + i * pitch < x1; i++) {
        if (radius && (offset + i * pitch - x0 - radius) ** 2 + (j * row - 96 - y0 - radius) ** 2 > radius ** 2) continue;
        cells[j * cols + i] = size;
      }
    }
  }
  function circ(x: number, y: number, r: number, d: number, wheel = false) {
    if (wheel) wheels.push({ x, r });
    else rect(x - r, x + r, y - r, y + r, d, false, r);
  }
  // Wagons-Lits cars, 1930s style, as on the Orient Express: a rounded roof, a pale band under it where
  // the gold lettering runs, a long row of tall windows (some with the blind half down), a door at each
  // end, two four-wheel bogies, and bellows (the covered gangway) to the next car. The middle one is the
  // dining car, with wider windows.
  const L = 132, GAP = 8;
  for (let i = 0; i < coaches; i++) {
    const x = -254 - (i + 1) * L - i * GAP, x1 = x + L;
    car(x, x1 + GAP);
    rect(x1, x1 + GAP, -60, -22, 0.7); // bellows to the car in front
    rect(x, x1, -64, -18, 0.76); // body
    rect(x + 2, x1 - 2, -69, -64, 0.95); rect(x + 10, x1 - 10, -72, -69, 0.95); // rounded roof
    rect(x + 12, x1 - 12, -62, -58, 0.12); // the lettering band
    rect(x + 3, x + 10, -56, -20, 0.95); rect(x1 - 10, x1 - 3, -56, -20, 0.95); // end doors
    if (i === 1) for (let k = 0; k < 4; k++) rect(x + 15 + k * 27, x + 36 + k * 27, -54, -36, 0.075, true); // dining car
    else for (let k = 0; k < 6; k++) {
      const wx = x + 14 + k * 18;
      rect(wx, wx + 12, -54, -36, 0.075, true);
      if ((k + i) % 3 === 1) rect(wx, wx + 12, -54, -46, 0.6); // a blind half down
    }
    for (const b of [x + 8, x1 - 40]) { // bogies
      rect(b, b + 32, -19, -10, 0.95);
      circ(b + 7, -7, 7, 0.95, true); circ(b + 25, -7, 7, 0.95, true);
    }
  }
  // Tender with a heap of coal, on two bogies.
  car(-254, -180);
  rect(-254, -246, -30, -26, 0.9); // coupling
  rect(-246, -184, -60, -18, 0.86); circ(-215, -58, 14, 0.95);
  for (const b of [-240, -206]) { rect(b, b + 26, -19, -10, 0.95); circ(b + 6, -7, 7, 0.97, true); circ(b + 20, -7, 7, 0.97, true); }
  // The engine: a big European express engine (a Pacific). A long boiler, a roomy cab, three tall driving
  // wheels, a small bogie in front, and smoke deflectors (the tall plates beside the smokebox).
  car(-184, 6);
  rect(-180, -132, -82, -20, 0.9); rect(-184, -128, -88, -82, 0.98); // cab and its roof
  rect(-172, -148, -74, -58, 0.06, true); // cab window
  rect(-134, -12, -54, -22, 0.8); circ(-12, -38, 16, 0.9); // boiler and smokebox
  circ(-76, -55, 7, 0.95); rect(-104, -98, -60, -54, 0.95); // dome and safety valve
  rect(-31, -19, -72, -50, 0.95); rect(-34, -16, -76, -70, 1); // chimney
  rect(-48, -8, -62, -24, 0.97); // smoke deflector
  rect(-180, 4, -24, -18, 0.98); // running board
  rect(-1, 6, -60, -52, 0.95, true); // headlamp: lit at night, and the beam starts here
  rect(-129, -49, -51, -46, 0.24); // reflected light on the boiler
  rect(-84, -81, -53, -25, 0.32); // strap
  rect(-160, -157, -74, -58, 0.88); // window mullion
  rect(-178, -134, -51, -47, 0.25);
  rect(-38, 1, -19, -13, 0.82); // lead bogie
  circ(-122, -15, 15, 0.97, true); circ(-89, -15, 15, 0.97, true); circ(-56, -15, 15, 0.97, true); // driving wheels
  circ(-27, -7, 7, 0.97, true); circ(-9, -7, 7, 0.97, true); circ(-158, -9, 9, 0.97, true);
  print();
  return { bodies, wheels, ink };
}

export function driver(ink = INK, paper = PAPER) {
  const c = sheet(32, 32);
  c.fillStyle = paper;
  c.beginPath(); dot(c, 16, 16, 15); c.fill();
  c.fillStyle = ink;
  c.beginPath();
  for (let i = 0; i < 24; i++) {
    const a = Math.PI * i / 12;
    dot(c, 16 + Math.cos(a) * 13, 16 + Math.sin(a) * 13, 2.15);
    if (i % 3 === 0) for (const r of [5, 8, 11]) dot(c, 16 + Math.cos(a) * r, 16 + Math.sin(a) * r, 1.6);
  }
  dot(c, 16, 16, 3.8);
  c.fill();
  return c.canvas;
}

export function drawTrain(ctx: Pen, stock: ReturnType<typeof rollingStock>, wheel: HTMLCanvasElement, tx: number, distance: number, bob?: number[]) {
  for (let k = 0; k < stock.bodies.length; k++) {
    const { x, image } = stock.bodies[k];
    if (tx + x + image.width / 2 > 0) ctx.drawImage(image, tx + x, RAIL - 96 - (bob?.[k] ?? 0), image.width / 2, 96);
  }
  for (const { x, r } of stock.wheels) {
    if (tx + x < -r) continue;
    ctx.save();
    ctx.translate(tx + x, RAIL - r);
    ctx.rotate(distance / r);
    ctx.drawImage(wheel, -r, -r, 2 * r, 2 * r);
    ctx.restore();
  }
  // The coupling rod follows the crank pins on the three driving wheels.
  const crankX = tx + 7 * Math.cos(distance / 15), crankY = RAIL - 15 + 7 * Math.sin(distance / 15);
  ctx.fillStyle = stock.ink;
  ctx.fillRect(crankX - 122, crankY - 1.5, 66, 3);
}

// A small Philippine flag on a staff on the cab roof, for where I am. It is the one spot of color on the
// print, drawn sharp over the dots, and it streams back in the wind with a ripple that grows toward the
// free end. The flag is 1:2, with an equilateral white triangle at the staff holding a gold sun and three
// gold stars. It rides with the engine as it rocks.
export function drawFlag(ctx: Pen, tx: number, t: number, b = 0, ink = INK) {
  const X0 = -130, LEN = 24, HT = 12, TOP = -111;
  const P = (u: number, v: number) => [
    tx + (X0 - LEN * u),
    RAIL + (TOP + HT * v + Math.sin(t * 10 - u * 6) * 1.4 * u) - b,
  ];
  const shape = (pts: number[][], color: string) => {
    ctx.fillStyle = color; ctx.beginPath();
    pts.forEach(([u, v], i) => { const [x, y] = P(u, v); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    ctx.fill();
  };
  const band = (v0: number, v1: number) => [...Array(9).keys()].map((i) => [i / 8, v0]).concat([...Array(9).keys()].map((i) => [(8 - i) / 8, v1]));
  const starDot = (u: number, v: number, r: number) => { const [x, y] = P(u, v); dot(ctx, x, y, r); };
  ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.beginPath(); // the staff
  ctx.moveTo(tx + X0, RAIL - 88 - b); ctx.lineTo(tx + X0, RAIL + (TOP - 1) - b); ctx.stroke();
  shape(band(0, 0.5), '#0038a8'); // blue above
  shape(band(0.5, 1), '#ce1126'); // red below
  const tip = (0.866 * HT) / LEN;
  shape([[0, 0], [tip, 0.5], [0, 1]], '#fbf8ee'); // the white triangle
  ctx.fillStyle = '#fcd116'; ctx.beginPath();
  starDot(tip / 3, 0.5, 1.6); // the sun
  starDot(0.035, 0.12, 0.7); starDot(0.035, 0.88, 0.7); starDot(tip - 0.05, 0.5, 0.7); // the stars
  ctx.fill();
}
