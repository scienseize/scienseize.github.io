// The plants of the page background, all from Agatha Christie: foxglove (The Herb of Death), monkshood (4.50 from
// Paddington), hemlock (Five Little Pigs), yew (A Pocket Full of Rye), The Blue Geranium and Yellow Iris.
// Each grows up from (0, 0) and is about 300 units tall.
import { hash } from './noise';

type Pen = OffscreenCanvasRenderingContext2D;
type Point = { x: number; y: number; a: number };

// Draws on two plates at once: `line` takes the outlines; `tint` takes the flowers' colour, which only the pointer shows.
// Every shape first wipes what lies behind it, so a petal hides the stem it covers.
export class Hand {
  private zoom = 1;
  constructor(private line: Pen, private tint: Pen, private width: number) {}
  at(x: number, y: number, turn: number, size: number, draw: () => void, flip = 1) {
    const before = this.zoom;
    for (const c of [this.line, this.tint]) { c.save(); c.translate(x, y); c.rotate(turn); c.scale(size * flip, size); }
    this.zoom *= size;
    draw();
    this.zoom = before;
    for (const c of [this.line, this.tint]) c.restore();
  }
  shape(d: string, color?: string) {
    const path = new Path2D(d);
    for (const c of [this.line, this.tint]) {
      c.globalCompositeOperation = 'destination-out';
      c.fill(path);
      c.lineWidth = this.width * 4 / this.zoom; // and a little round it, so it stands clear
      c.stroke(path);
      c.globalCompositeOperation = 'source-over';
    }
    if (color) { this.tint.fillStyle = color; this.tint.fill(path); }
    this.mark(d);
  }
  mark(d: string, weight = 1) {
    this.line.lineWidth = this.width * weight / this.zoom;
    this.line.stroke(new Path2D(d));
  }
  // A tapering stalk along a curve. Returns the curve, to hang leaves and flowers on.
  stalk([x0, y0, x1, y1, x2, y2, x3, y3]: number[], from: number, to: number) {
    const on = (t: number): Point => {
      const s = 1 - t, b = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t], e = [s * s, 2 * s * t, t * t];
      const dx = e[0] * (x1 - x0) + e[1] * (x2 - x1) + e[2] * (x3 - x2), dy = e[0] * (y1 - y0) + e[1] * (y2 - y1) + e[2] * (y3 - y2);
      return { x: b[0] * x0 + b[1] * x1 + b[2] * x2 + b[3] * x3, y: b[0] * y0 + b[1] * y1 + b[2] * y2 + b[3] * y3, a: Math.atan2(dx, -dy) };
    };
    const left: string[] = [], right: string[] = [];
    for (let i = 0; i <= 16; i++) {
      const { x, y, a } = on(i / 16), w = (from + (to - from) * i / 16) / 2, nx = Math.cos(a) * w, ny = Math.sin(a) * w;
      left.push(`${x - nx} ${y - ny}`);
      right.unshift(`${x + nx} ${y + ny}`);
    }
    this.shape(`M${left.join('L')}L${right.join('L')}`);
    return on;
  }
}
type Plant = (h: Hand) => void;

const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

// A long leaf pointing up, with a midrib and side veins.
const blade = (h: Hand, l: number, w: number, veins = 5) => {
  h.shape(`M0 0C${-w} ${-l * 0.25} ${-w * 0.9} ${-l * 0.65} 0 ${-l}C${w * 0.9} ${-l * 0.65} ${w} ${-l * 0.25} 0 0Z`);
  let d = `M0 0L0 ${-l * 0.92}`;
  for (let i = 1; i <= veins; i++) {
    const y = -l * (0.1 + 0.68 * i / (veins + 1)), reach = w * 0.62 * Math.sin(Math.PI * (0.18 + 0.7 * i / (veins + 1)));
    d += `M0 ${y}L${-reach} ${y - l * 0.09}M0 ${y}L${reach} ${y - l * 0.09}`;
  }
  h.mark(d, 0.8);
};
// A hand-shaped leaf of pointed (cut near 0) or rounded lobes round its stalk.
const palm = (h: Hand, r: number, lobes: number, cut: number, round: boolean, spread = 4.6) => {
  const p = (a: number, d: number) => `${(Math.sin(a) * d).toFixed(1)} ${(-Math.cos(a) * d).toFixed(1)}`;
  const step = spread / lobes;
  let d = 'M0 0', veins = '';
  for (let i = 0; i < lobes; i++) {
    const a = -spread / 2 + step * (i + 0.5), far = r * (1 - 0.3 * Math.abs(a) / (spread / 2));
    d += round
      ? `L${p(a - step * 0.46, far * cut)}Q${p(a - step * 0.42, far)} ${p(a - step * 0.16, far * 0.94)}L${p(a, far * 1.04)}L${p(a + step * 0.16, far * 0.94)}Q${p(a + step * 0.42, far)} ${p(a + step * 0.46, far * cut)}`
      : `L${p(a - step * 0.4, far * cut)}L${p(a - step * 0.36, far * 0.66)}L${p(a - step * 0.2, far * 0.64)}L${p(a - step * 0.16, far * 0.86)}L${p(a, far)}L${p(a + step * 0.16, far * 0.86)}L${p(a + step * 0.2, far * 0.64)}L${p(a + step * 0.36, far * 0.66)}L${p(a + step * 0.4, far * cut)}`;
    veins += `M0 0L${p(a, far * 0.8)}`;
  }
  h.shape(`${d}Z`);
  h.mark(veins, 0.8);
};

const foxglove = (color: string): Plant => (h) => {
  for (const [turn, l] of [[-1.25, 88], [1.2, 96], [-0.75, 104], [0.7, 98]]) h.at(0, -8, turn, 1, () => blade(h, l, 21, 6));
  const on = h.stalk([0, 0, -6, -110, 10, -220, 4, -330], 7, 2);
  h.at(on(0.22).x, on(0.22).y, 0.9, 1, () => blade(h, 52, 12, 4));
  h.at(on(0.3).x, on(0.3).y, -0.9, 1, () => blade(h, 42, 10, 4));
  for (let i = 17; i >= 0; i--) { // from the buds down, so the lower bells lie in front
    const t = 0.36 + 0.62 * i / 17, p = on(t), side = i % 2 ? 1 : -1, size = 1.12 - 0.85 * (i / 17) ** 1.1;
    h.at(p.x, p.y, -side * (0.95 - 0.25 * i / 17), size, () => {
      if (i > 13) return h.shape('M-5 0C-8 8 -6 17 0 19C6 17 8 8 5 0Z', color);
      h.shape('M-4 2C-6 11 -11 17 -12 27C-17 30 -16 37 -9 36C-5 42 5 42 9 36C16 37 17 30 12 27C11 17 6 11 4 2Z', color);
      h.mark('M-12 27C-7 22 7 22 12 27C8 31 -8 31 -12 27');
      h.mark(circle(-4, 33, 1.1) + circle(1, 35, 1.1) + circle(5, 32, 1.1) + circle(0, 31, 0.8));
      h.shape('M0 -2C-9 -1 -9 6 -8 9C-4 8 -2 6 0 4C2 6 4 8 8 9C9 6 9 -1 0 -2Z');
    });
  }
};

const monkshood = (color: string): Plant => (h) => {
  h.at(0, -10, -1.15, 1, () => { h.mark('M0 0L0 -34'); h.at(0, -34, 0.1, 1, () => palm(h, 58, 5, 0.16, false)); });
  h.at(0, -24, 1.1, 1, () => { h.mark('M0 0L0 -36'); h.at(0, -36, -0.1, 1, () => palm(h, 62, 5, 0.16, false)); });
  const on = h.stalk([0, 0, 8, -100, -8, -210, 2, -310], 6, 2);
  h.at(on(0.32).x, on(0.32).y, -0.9, 1, () => { h.mark('M0 0L0 -18'); h.at(0, -18, 0, 1, () => palm(h, 38, 5, 0.16, false)); });
  for (let i = 8; i >= 0; i--) {
    const p = on(0.42 + 0.57 * i / 8), side = i % 2 ? 1 : -1, size = 1.3 - 0.8 * i / 8, x = p.x + side * 19 * size, y = p.y - 13 * size;
    h.mark(`M${p.x} ${p.y}Q${p.x + side * 13 * size} ${p.y} ${x} ${y}`);
    h.at(x, y, side * 0.12, size, () => {
      if (i > 6) return h.shape('M-7 6C-10 -4 -5 -13 2 -12C8 -10 9 0 6 6C2 9 -4 9 -7 6Z', color);
      h.shape('M-4 4C-9 10 -8 22 -1 24C3 20 3 10 2 4Z', color); // the two narrow sepals below
      h.shape('M3 4C2 12 5 22 12 22C15 16 12 8 8 3Z', color);
      h.shape('M-11 0C-17 8 -11 18 -3 14C4 10 4 2 0 -2Z', color); // the side sepals
      h.shape('M1 -1C0 8 5 16 13 12C19 8 17 -1 11 -4Z', color);
      h.shape('M-13 3C-18 -14 -10 -31 3 -31C15 -30 19 -15 18 -2C23 1 21 5 16 4C10 -3 0 -4 -6 1C-9 4 -12 5 -13 3Z', color); // the hood
      h.mark('M-8 -3C-9 -14 -4 -24 3 -25M14 -5C14 -14 11 -21 7 -24', 0.8);
    }, side);
  }
};

const hemlock = (color: string): Plant => (h) => {
  const fern = (l: number) => {
    h.mark(`M0 0L0 ${-l}`);
    for (let i = 0; i < 7; i++) for (const side of [-1, 1]) {
      const r = l * 0.46 * (1 - i / 7.6);
      h.at(0, -l * (0.16 + 0.12 * i), side * 1.02, 1, () => {
        h.shape(`M0 0L${-r * 0.2} ${-r * 0.26}L${-r * 0.09} ${-r * 0.32}L${-r * 0.2} ${-r * 0.56}L${-r * 0.08} ${-r * 0.6}L0 ${-r}L${r * 0.08} ${-r * 0.6}L${r * 0.2} ${-r * 0.56}L${r * 0.09} ${-r * 0.32}L${r * 0.2} ${-r * 0.26}Z`);
      });
    }
  };
  const umbel = (r: number, rays: number) => {
    for (let i = 0; i < rays; i++) {
      const a = (i / (rays - 1) - 0.5) * 2.5, far = r * (0.86 + 0.14 * Math.cos(a * 1.4)), x = Math.sin(a) * far, y = -Math.cos(a) * far * 0.82;
      h.mark(`M0 0Q${x * 0.35} ${y * 0.65} ${x} ${y}`);
      h.at(x, y, a * 0.7, r / 74, () => {
        for (const [fx, fy] of [[-11, 1], [11, 1], [-7, -6], [7, -6], [0, -9], [-4, 0], [4, 0]]) h.shape(circle(fx, fy, 4.2), color);
      });
    }
  };
  h.at(0, -14, -1, 1, () => fern(112));
  h.at(0, -40, 1.05, 1, () => fern(104));
  const on = h.stalk([0, 0, 6, -90, -6, -170, 0, -252], 8, 3.5);
  for (let i = 0; i < 12; i++) { const p = on(0.05 + i * 0.075); h.mark(circle(p.x + (hash(i, 5) - 0.5) * 3, p.y, 0.8), 1.3); } // the purple spots on its stem
  for (const [t, side, l, r] of [[0.5, -1, 74, 44], [0.64, 1, 70, 46]]) {
    const p = on(t);
    h.at(p.x, p.y, side * 0.62, 1, () => { const arm = h.stalk([0, 0, 0, -l * 0.3, -side * 6, -l * 0.7, -side * 10, -l], 4, 2.5)(1); h.at(arm.x, arm.y, -side * 0.35, 1, () => umbel(r, 9)); });
  }
  h.at(on(1).x, on(1).y, 0, 1, () => umbel(74, 13));
};

const yew = (color: string): Plant => (h) => {
  const twig = (l: number, bend: number, berries: number[]) => {
    const on = h.stalk([0, 0, bend, -l * 0.35, bend, -l * 0.7, 0, -l], 4.5, 1.5);
    const n = Math.round(l / 12);
    for (let i = 1; i <= n; i++) for (const side of [-1, 1]) {
      const p = on(i / n), size = 27 * (0.62 + 0.38 * Math.sin(Math.PI * Math.min(1, 0.15 + i / n * 0.95)));
      h.at(p.x, p.y, p.a + side * (1.12 - 0.5 * (i / n) ** 3), 1, () => h.shape(`M0 0C-3.2 ${-size * 0.3} -2.6 ${-size * 0.8} 0 ${-size}C2.6 ${-size * 0.8} 3.2 ${-size * 0.3} 0 0Z`));
    }
    for (const t of berries) {
      const p = on(Math.abs(t)), side = Math.sign(t);
      h.at(p.x + side * 13, p.y + 7, side * -0.35, 1, () => {
        h.shape('M-10 -2C-11 8 -6 13 0 13C6 13 11 8 10 -2C7 -8 -7 -8 -10 -2Z', color);
        h.mark('M-6 1C-5 -4 5 -4 6 1C5 6 -5 6 -6 1M-3 1C-2 -1 2 -1 3 1');
        h.mark('M-7 6C-6 9 -4 10 -2 11', 0.8);
      });
    }
    return on;
  };
  h.at(0, -70, -0.72, 1, () => twig(128, 8, [0.45, -0.75]));
  h.at(2, -112, 0.74, 1, () => twig(120, -8, [-0.4, 0.72]));
  h.at(0, -182, -0.6, 1, () => twig(84, 6, [0.6]));
  twig(290, 10, [0.3, -0.52, 0.8]);
};

const geranium = (color: string): Plant => (h) => {
  const flower = () => {
    for (let i = 0; i < 5; i++) h.at(0, 0, i * Math.PI * 0.4, 1, () => {
      h.shape('M0 0C-9 -9 -21 -22 -15 -36C-10 -43 -3 -41 0 -36C3 -41 10 -43 15 -36C21 -22 9 -9 0 0Z', color);
      h.mark('M0 -9L0 -29M-2 -10C-6 -16 -9 -22 -9 -30M2 -10C6 -16 9 -22 9 -30', 0.8);
    });
    h.shape(circle(0, 0, 4.5));
    for (let i = 0; i < 5; i++) h.mark(`M0 0L${Math.sin(i * 1.257 + 0.6) * 9} ${-Math.cos(i * 1.257 + 0.6) * 9}`);
  };
  const bud = () => { h.shape('M0 0C-8 -4 -8 -15 0 -22C8 -15 8 -4 0 0Z', color); h.mark('M-6 -5C-5 -10 -2 -13 0 -15C2 -13 5 -10 6 -5'); };
  const leaf = (x: number, y: number, turn: number, l: number, r: number) => h.at(x, y, turn, 1, () => {
    const tip = h.stalk([0, 0, 0, -l * 0.4, 4, -l * 0.7, 2, -l], 3, 2)(1);
    h.at(tip.x, tip.y, turn * -0.25, 1, () => palm(h, r, 7, 0.5, true, 5));
  });
  leaf(0, -10, -1.1, 66, 50);
  leaf(0, -20, 1.15, 60, 54);
  const on = h.stalk([0, 0, -10, -80, 8, -150, 0, -232], 5.5, 3);
  const arm = (t: number, turn: number, l: number, tilt: number, size: number, what: () => void) => {
    const p = on(t);
    h.at(p.x, p.y, turn, 1, () => { const tip = h.stalk([0, 0, 0, -l * 0.4, 5, -l * 0.7, 3, -l], 3, 2)(1); h.at(tip.x, tip.y, tilt, size, what); });
  };
  leaf(on(0.45).x, on(0.45).y, -0.95, 40, 36);
  arm(0.62, 0.85, 62, -0.5, 1, bud);
  arm(0.78, -0.75, 62, 0.4, 0.92, flower);
  arm(0.86, 0.72, 72, -0.2, 1, flower);
  arm(0.95, -0.25, 34, 0.6, 0.9, bud);
  h.at(on(1).x, on(1).y - 22, 0.2, 1.12, flower);
};

const iris = (color: string): Plant => (h) => {
  for (const [turn, l, w, lean] of [[-0.3, 232, 10, -44], [0.34, 214, 10, 46], [-0.12, 268, 11, -22], [0.16, 190, 9, 26]]) h.at(0, 0, turn * 0.5, 1, () => {
    h.shape(`M${-w} 0C${-w} ${-l * 0.4} ${lean * 0.3 - w} ${-l * 0.7} ${lean} ${-l}C${lean * 0.3 + w} ${-l * 0.7} ${w} ${-l * 0.4} ${w} 0Z`);
    h.mark(`M0 -6C0 ${-l * 0.4} ${lean * 0.3} ${-l * 0.7} ${lean * 0.9} ${-l * 0.93}`, 0.8);
  });
  const flower = () => {
    h.shape('M-7 -8C-25 -24 -25 -56 -8 -72C4 -58 6 -28 0 -8Z', color); // the standards
    h.shape('M7 -8C25 -24 25 -56 8 -72C-4 -58 -6 -28 0 -8Z', color);
    h.mark('M-6 -14C-12 -30 -12 -48 -8 -62M6 -14C12 -30 12 -48 8 -62', 0.8);
    for (const side of [-1, 1]) h.at(0, 0, 0, 1, () => { // the falls at the sides
      h.shape('M0 -8C18 -24 42 -20 56 2C64 18 60 38 48 42C36 38 34 18 24 8C16 2 6 4 0 2Z', color);
      h.mark('M8 -6C24 -12 40 -6 48 10C52 20 52 28 49 34M14 -2C26 -4 36 4 41 16', 0.8);
    }, side);
    h.shape('M-7 -4C-26 14 -28 42 -12 62C-5 68 5 68 12 62C28 42 26 14 7 -4Z', color); // and in front
    h.mark('M0 2L0 48M-5 6C-11 20 -13 32 -11 46M5 6C11 20 13 32 11 46');
    h.shape('M-8 -10C-10 2 -6 12 0 16C6 12 10 2 8 -10C4 -14 -4 -14 -8 -10Z', color);
  };
  const on = h.stalk([0, 0, 6, -90, -4, -180, 0, -262], 7, 5);
  h.at(on(0.6).x, on(0.6).y, 0.42, 1, () => { h.stalk([0, 0, 0, -20, 2, -40, 0, -52], 4, 4); h.at(0, -44, 0, 1, () => { h.shape('M0 0C-10 -16 -9 -44 0 -62C9 -44 10 -16 0 0Z', color); h.mark('M-2 -8C2 -24 2 -40 0 -54', 0.8); h.shape('M0 8C-11 0 -10 -20 -4 -32C0 -20 6 -8 0 8Z'); }); });
  h.shape(`M${on(0.9).x - 6} ${on(0.9).y}C-12 -262 -10 -276 -4 -286C4 -276 8 -262 ${on(0.9).x + 6} ${on(0.9).y}Z`);
  h.at(on(1).x, on(1).y - 24, 0, 1, flower);
};

export const garden = (dark: boolean) => ({
  foxglove: foxglove(dark ? '#d67fb4' : '#a83f7e'),
  monkshood: monkshood(dark ? '#9a94ea' : '#4b45a6'),
  hemlock: hemlock(dark ? '#cfe0b0' : '#6f8a3e'),
  yew: yew(dark ? '#f0705f' : '#c22f25'),
  geranium: geranium(dark ? '#7fb0f5' : '#2c66c4'),
  iris: iris(dark ? '#f2cc4d' : '#d39a0c'),
});
export type Name = keyof ReturnType<typeof garden>;
