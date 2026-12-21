import { calm } from './motion';
import { hash } from './noise';

const root = document.documentElement;
const button = document.querySelector<HTMLButtonElement>('#theme')!;
let reveal: ViewTransition | null = null;

const toggle = () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  try { localStorage.setItem('theme', next); } catch {}
};

// The advancing pool catches up with the tendrils as it reaches the most distant corner.
function spread(x: number, y: number, width: number, height: number) {
  const reach = Math.ceil(Math.hypot(Math.max(x, width - x), Math.max(y, height - y))) + 4;
  const count = width <= 640 ? 52 : 38;
  const step = 2 * Math.PI / count;
  const point = (a: number, r: number, side = 0) =>
    `${Math.round(x + r * Math.cos(a) - side * Math.sin(a))} ${Math.round(y + r * Math.sin(a) + side * Math.cos(a))} `;

  return (t: number) => {
    const radius = reach * t;
    const depth = reach * Math.min(t * 0.85, 0.24, (1 - t) * 0.85);
    const swell = (a: number) => radius + depth * (0.13 * Math.sin(5 * a + t * 5) + 0.09 * Math.cos(9 * a - t * 7));
    const shoulder = (i: number, offset = 0) => point(i * step, swell(i * step), offset);
    let edge = 'M' + shoulder(0), forks = '';
    for (let i = 0; i < count; i++) {
      const a = (i + 0.5) * step, base = swell(a), width = step * base;
      const phase = hash(i, 1) * 2 * Math.PI;
      const length = depth * (0.15 + 0.78 * hash(i, 2) + 0.12 * Math.sin(phase + 13 * t));
      const bend = 0.26 * Math.sin(phase - 10 * t);
      const tip = 0.42 * Math.sin(phase - 10 * t + 1.6);
      const neck = 0.06 + 0.15 * hash(i, 3);
      // Local coordinates along and across the strand. Roll the shoulders into a narrow, hooked tip.
      const p = (along: number, across: number) => point(a, base + length * along, width * across);
      edge += 'C' + shoulder(i, width * 0.32) + p(0.24, bend - neck) + p(0.43, bend - neck)
        + 'C' + p(0.72, bend - neck) + p(0.79, tip - 0.04) + p(0.98, tip - 0.018)
        + 'Q' + p(1.02, tip) + p(0.98, tip + 0.018)
        + 'C' + p(0.79, tip + 0.04) + p(0.72, bend + neck) + p(0.43, bend + neck)
        + 'C' + p(0.24, bend + neck) + shoulder(i + 1, -width * 0.32) + shoulder(i + 1);

      // Finer threads split off and melt into neighbouring strands.
      if (hash(i, 2) > 0.28) {
        const fork = bend + 0.54 + 0.24 * Math.cos(phase + t * 15);
        const curl = fork + 0.28 * Math.sin(phase + t * 12);
        forks += 'M' + p(0.3, bend) + 'C' + p(0.6, bend) + p(0.51, fork) + p(0.8, fork)
          + 'Q' + p(0.94, fork) + p(1.08, curl) + 'Q' + p(0.93, fork + 0.04) + p(0.8, fork + 0.04)
          + 'C' + p(0.51, fork + 0.04) + p(0.52, bend + 0.18) + p(0.23, bend) + 'Z';
      }
    }
    return edge + 'Z' + forks;
  };
}

button.addEventListener('click', (event) => {
  if (reveal || !document.startViewTransition || calm() || !event.detail) {
    reveal?.skipTransition();
    return toggle();
  }

  const retract = root.dataset.theme === 'dark';
  const box = button.getBoundingClientRect();
  const width = Math.max(innerWidth, root.clientWidth), height = Math.max(innerHeight, root.clientHeight);
  const outline = spread(box.left + box.width / 2, box.top + box.height / 2, width, height);
  const ink = document.querySelector<SVGPathElement>('#theme-ink path')!;
  const paper = document.querySelector<SVGPathElement>('#theme-paper path')!;
  const train = document.querySelector('.train .hero')?.getBoundingClientRect();
  const trainMask = train?.width ? document.querySelector<SVGPathElement>('#theme-train path') : null;
  if (train && trainMask) {
    // The train has its own coordinate space. Keep its scrolled edge behind the fixed header.
    trainMask.setAttribute('transform', `translate(${-train.left} ${-train.top})`);
    const header = document.querySelector('.top')!.getBoundingClientRect();
    root.style.setProperty('--train-hidden', `${Math.max(0, header.bottom - train.top)}px`);
  }
  const screen = `M0 0H${width}V${height}H0Z`;
  const draw = (t: number) => {
    // The paper clears a little ahead of the dark page, leaving an ink rim over images.
    const inside = outline(t), outside = screen + outline(t + 0.025 * Math.sin(Math.PI * t));
    ink.setAttribute('d', inside);
    paper.setAttribute('d', outside);
    trainMask?.setAttribute('d', outside + inside);
  };
  draw(retract ? 1 : 0);
  root.classList.add('theme-reveal');
  reveal = document.startViewTransition(toggle);
  let frame = 0;
  reveal.ready.then(() => {
    // Use the transition's clock, but draw the paths in SVG. Animated CSS clip-path masks
    // can be cropped to a fraction of the viewport on high-density displays.
    const timing: KeyframeAnimationOptions = {
      duration: width <= 640 ? 1450 : 1650,
      easing: 'cubic-bezier(0.34, 0.19, 0.64, 0.83)',
      direction: retract ? 'reverse' : 'normal',
    };
    const clock = root.animate([{ opacity: 1 }, { opacity: 1 }], {
      ...timing, pseudoElement: '::view-transition-group(root)',
    });
    // The live train sits above the flashlight. Match the shade outside its beam in each theme.
    if (train?.width && document.querySelector('.flashlight.on')) {
      root.animate([{ filter: 'brightness(0.9)' }, { filter: 'brightness(0.78)' }], {
        ...timing, pseudoElement: '::view-transition-new(train)',
      });
    }
    const tick = () => {
      const t = clock.effect!.getComputedTiming().progress;
      if (t == null) return;
      draw(t);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }, () => {}); // A second tap can skip the transition before the snapshots are ready.
  reveal.finished.then(() => {
    cancelAnimationFrame(frame);
    root.classList.remove('theme-reveal');
    root.style.removeProperty('--train-hidden');
    reveal = null;
  });
});
