// The home page's opening in 3D. A railway ticket on buff card stock floats in over the page, lit by a low light
// from the left so its fibre and the pressed-in letterpress show. A conductor's steel punch slides in and bites
// the stub, the punched-out dot drops to the desk, then the camera dives through the hole and the page is on the
// other side. About 2.6 seconds once three.js is here. TicketIntro.astro loads this only when the intro is due,
// and everything in it is thrown away when it ends.
import {
  CanvasTexture, CylinderGeometry, DirectionalLight, Euler, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  NeutralToneMapping, Path, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, Scene,
  ShadowMaterial, Shape, SRGBColorSpace, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// The printed ticket keeps its own colours in both themes: it is a thing on the desk, not part of the page.
const PAPER = '#e4cf9f', INK = '#2a2620', RED = '#9e2b25';
const W = 2.28, H = 1.2, T = 0.02; // a 57 × 30 mm card in scene units, a little thick so its edge catches the light
const STUB = 0.56, NOTCH = 0.045, R = 0.055; // stub width, perforation notches, the punched hole
const HX = W / 2 - STUB / 2, HY = H / 2 - 0.25; // where the hole goes, on the stub
const PX = 2048 / W; // print pixels per scene unit
const LIFT = 0.28; // the ticket's height over the desk
// A slight bow along its length, as a ticket that has been in a pocket: height and slope at x.
const bow = (x: number) => 0.03 * ((2 * x) / W) ** 2;
const slope = (x: number) => (0.24 * x) / (W * W);
// The punch's hinge, along it from the pin; the jaws' inner faces sit just clear of the card when shut.
const HINGE = 0.72, GAP = T / 2 + 0.004;
// Timeline, in seconds.
const PUNCH_IN = 0.6, BITE = 1.2, PUSH = 1.65, PUSH_FOR = 0.95;
const FONTS = ['150px Limelight', '60px "Special Elite"', '500 36px "Fira Code"'];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const span = (t: number, from: number, length: number) => clamp01((t - from) / length);
const outCubic = (p: number) => 1 - (1 - p) ** 3;
const inCubic = (p: number) => p ** 3;
const inOut = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
const outBack = (p: number) => 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2;

const sheet = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h });

// Short curved strokes, the fibres in the card.
function fibres(g: CanvasRenderingContext2D, w: number, h: number, n: number, light: string, dark: string) {
  g.lineWidth = 1.4;
  for (let i = 0; i < n; i++) {
    const x = Math.random() * w, y = Math.random() * h, a = Math.random() * Math.PI, l = 6 + Math.random() * 22;
    g.strokeStyle = Math.random() < 0.5 ? light : dark;
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (Math.random() - 0.5) * 8, y + Math.sin(a) * l * 0.5 + (Math.random() - 0.5) * 8, x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
}

// The printing. It runs twice: in ink on the face, and in grey on the height map, where the ink is pressed in.
function print(g: CanvasRenderingContext2D, ink: string, red: string, day: string) {
  const w = W * PX, h = H * PX, perf = (W - STUB) * PX, mid = perf / 2, sx = perf + (STUB * PX) / 2;
  g.strokeStyle = g.fillStyle = ink;
  g.lineWidth = 8; g.strokeRect(44, 44, perf - 100, h - 88); g.strokeRect(perf + 56, 44, w - perf - 100, h - 88);
  g.lineWidth = 2.5; g.strokeRect(64, 64, perf - 140, h - 128); g.strokeRect(perf + 76, 64, w - perf - 140, h - 128);

  // B.C.A. RAILWAY, the points in red, shrunk to fit if the face runs wide.
  const parts: [string, string][] = [['B', ink], ['.', red], ['C', ink], ['.', red], ['A', ink], ['.', red], [' RAILWAY', ink]];
  g.font = '150px Limelight';
  const full = g.measureText(parts.map((p) => p[0]).join('')).width, size = Math.min(150, (150 * (perf - 280)) / full);
  g.font = `${size}px Limelight`; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  let x = mid - (full * size) / 150 / 2;
  for (const [s, c] of parts) { g.fillStyle = c; g.fillText(s, x, 270); x += g.measureText(s).width; }

  g.textAlign = 'center';
  g.fillStyle = red; g.font = '58px "Special Elite"'; g.fillText('— ADMIT ONE —', mid, 370);
  g.fillStyle = ink; g.fillRect(150, 420, perf - 300, 3);
  g.font = '72px "Special Elite"'; g.textAlign = 'left';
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
  // The perforation between body and stub.
  for (let y = 70; y < h - 60; y += 26) { g.beginPath(); g.arc(perf, y, 5, 0, 7); g.fill(); }
}

function faces(day: string) {
  const w = Math.round(W * PX), h = Math.round(H * PX), perf = (W - STUB) * PX;
  // The face: buff card, fibres, a little browning toward the edges, fine wavy security lines behind the
  // print, the print, then wear: specks of bare paper where the ink didn't take.
  const face = sheet(w, h), g = face.getContext('2d')!;
  g.fillStyle = PAPER; g.fillRect(0, 0, w, h);
  fibres(g, w, h, 2600, 'rgb(255 250 235 / 0.2)', 'rgb(110 85 40 / 0.1)');
  const age = g.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.62);
  age.addColorStop(0, 'rgb(120 85 30 / 0)'); age.addColorStop(1, 'rgb(120 85 30 / 0.24)');
  g.fillStyle = age; g.fillRect(0, 0, w, h);
  g.save(); g.beginPath(); g.rect(64, 64, perf - 140, h - 128); g.clip();
  g.strokeStyle = 'rgb(158 43 37 / 0.08)'; g.lineWidth = 1.6;
  for (let k = 0; k < 36; k++) {
    g.beginPath();
    for (let x = 64; x <= perf - 76; x += 8) {
      const y = h / 2 + Math.sin(x / 70 + k * 0.35) * 170 * Math.cos(x / 410 - k * 0.12) + (k - 18) * 14;
      if (x === 64) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  g.restore();
  print(g, INK, RED, day);
  g.fillStyle = PAPER;
  for (let i = 0; i < 9000; i++) { g.globalAlpha = 0.25 + Math.random() * 0.5; g.fillRect(Math.random() * w, Math.random() * h, 1.5 + Math.random() * 2.5, 1.5 + Math.random() * 2); }
  g.globalAlpha = 1;

  // The height map: mid grey, raised and sunken fibres, grain, and the print pressed in.
  const height = sheet(w, h), b = height.getContext('2d')!;
  b.fillStyle = '#808080'; b.fillRect(0, 0, w, h);
  fibres(b, w, h, 4200, 'rgb(255 255 255 / 0.35)', 'rgb(0 0 0 / 0.3)');
  for (let i = 0; i < 30000; i++) { b.fillStyle = Math.random() < 0.5 ? 'rgb(255 255 255 / 0.25)' : 'rgb(0 0 0 / 0.25)'; b.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  print(b, 'rgb(30 30 30 / 0.6)', 'rgb(30 30 30 / 0.6)', day);
  return { face, height };
}

// The card's outline: rounded corners, the two notches at the ends of the perforation, and the hole. The long
// edges are cut into short steps so the bow has vertices to bend.
function outline() {
  const s = new Shape(), x0 = -W / 2, x1 = W / 2, y0 = -H / 2, y1 = H / 2, p = W / 2 - STUB, c = 0.03;
  const run = (from: number, to: number, y: number) => {
    const n = Math.ceil(Math.abs(to - from) / 0.05);
    for (let i = 1; i <= n; i++) s.lineTo(from + ((to - from) * i) / n, y);
  };
  s.moveTo(x0 + c, y0);
  run(x0 + c, p - NOTCH, y0); s.absarc(p, y0, NOTCH, Math.PI, 0, true); run(p + NOTCH, x1 - c, y0);
  s.absarc(x1 - c, y0 + c, c, -Math.PI / 2, 0, false);
  s.lineTo(x1, y1 - c); s.absarc(x1 - c, y1 - c, c, 0, Math.PI / 2, false);
  run(x1 - c, p + NOTCH, y1); s.absarc(p, y1, NOTCH, 0, Math.PI, true); run(p - NOTCH, x0 + c, y1);
  s.absarc(x0 + c, y1 - c, c, Math.PI / 2, Math.PI, false);
  s.lineTo(x0, y0 + c); s.absarc(x0 + c, y0 + c, c, Math.PI, Math.PI * 1.5, false);
  const hole = new Path(); hole.absarc(HX, HY, R, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return s;
}

// Card stock: the faces take the print (their UVs are the outline's own x, y, which the textures map onto the
// card), the sides take the edge colour. The ticket is bowed; the dot it loses is cut from the same place.
function card() {
  const geo = new ExtrudeGeometry(outline(), { depth: T, bevelEnabled: false, curveSegments: 24 });
  geo.translate(0, 0, -T / 2);
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), a = -Math.atan(slope(x)), nx = nor.getX(i), nz = nor.getZ(i);
    pos.setZ(i, pos.getZ(i) + bow(x));
    nor.setXYZ(i, nx * Math.cos(a) + nz * Math.sin(a), nor.getY(i), -nx * Math.sin(a) + nz * Math.cos(a));
  }
  const dot = new ExtrudeGeometry(new Shape().absarc(HX, HY, R * 0.985, 0, Math.PI * 2, false), { depth: T, bevelEnabled: false, curveSegments: 24 });
  dot.translate(-HX, -HY, -T / 2);
  return { geo, dot };
}

// A conductor's nipper punch: two forged steel arms on a brass hinge, each a round jaw that tapers into a long
// handle in a dark grip, and a pin in the upper jaw. Its origin is the pin's centre at the card; the arms run up
// its y.
function nippers(steel: MeshStandardMaterial, grip: MeshStandardMaterial, brass: MeshStandardMaterial) {
  const s = new Shape();
  s.moveTo(0.12, 0); s.absarc(0, 0, 0.12, 0, Math.PI, true);
  for (const [x, y] of [[-0.07, 0.4], [-0.11, HINGE - 0.05], [-0.11, HINGE + 0.05], [-0.065, HINGE + 0.3], [-0.055, 2.5]]) s.lineTo(x, y);
  s.absarc(0, 2.5, 0.055, Math.PI, 0, true);
  for (const [x, y] of [[0.065, HINGE + 0.3], [0.11, HINGE + 0.05], [0.11, HINGE - 0.05], [0.07, 0.4]]) s.lineTo(x, y);
  const forged = new ExtrudeGeometry(s, { depth: 0.05, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 3, curveSegments: 24 });
  forged.translate(0, -HINGE, -0.025);
  const punch = new Group();
  const arm = (side: 1 | -1) => {
    const a = new Group();
    a.position.y = HINGE;
    const bar = new Mesh(forged, steel);
    bar.position.z = side * (GAP + 0.04);
    const sleeve = new Mesh(new RoundedBoxGeometry(0.16, 1.0, 0.1, 4, 0.045), grip);
    sleeve.position.set(0, 1.9 - HINGE, side * (GAP + 0.04));
    a.add(bar, sleeve);
    punch.add(a);
    return a;
  };
  const upper = arm(1), lower = arm(-1);
  const pin = new Mesh(new CylinderGeometry(R * 0.97, R * 0.97, 0.05, 28), steel);
  pin.rotation.x = Math.PI / 2; pin.position.set(0, -HINGE, GAP - 0.025);
  const cap = new Mesh(new CylinderGeometry(0.07, 0.075, 0.03, 28), brass);
  cap.rotation.x = Math.PI / 2; cap.position.set(0, -HINGE, GAP + 0.095);
  upper.add(pin, cap);
  const rivet = new Mesh(new CylinderGeometry(0.07, 0.07, 2 * GAP + 0.2, 28), brass);
  rivet.rotation.x = Math.PI / 2; rivet.position.y = HINGE;
  punch.add(rivet);
  punch.traverse((o) => { o.castShadow = true; });
  return { punch, upper, lower };
}

const texture = (c: HTMLCanvasElement, aniso: number) => {
  const t = new CanvasTexture(c);
  t.anisotropy = aniso;
  t.repeat.set(1 / W, 1 / H); t.offset.set(0.5, 0.5);
  return t;
};

// Plays the intro in the box's canvas, then calls done (which opens the page and takes the box away). Calls done
// straight away if there's no WebGL, or if getting ready took so long that the page should just open.
export async function play(box: HTMLElement, done: () => void) {
  const canvas = box.querySelector('canvas')!;
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    return done();
  }
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio || 1));
  renderer.setClearAlpha(0);
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  // The print uses the site's fonts; give them a moment.
  await Promise.race([Promise.all(FONTS.map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 1200))]).catch(() => {});
  const day = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Manila', day: '2-digit', month: 'short', year: '2-digit' }).format(new Date()).toUpperCase();
  const { face, height } = faces(day);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const map = texture(face, aniso), bump = texture(height, aniso);
  map.colorSpace = SRGBColorSpace;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer), room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04).texture;
  scene.environment = env;
  room.dispose();

  // A low light from the upper left, so the card's grain and the print's dents throw tiny shadows.
  const sun = new DirectionalLight(0xfff1dc, 2.6);
  sun.position.set(-2.8, 2.2, LIFT + 1.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 0.5, far: 9 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.radius = 5; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.01;
  scene.add(sun, sun.target);

  // The desk is the page itself: only the shadows on it are drawn, darker on a dark page.
  const bg = getComputedStyle(box).backgroundColor.match(/\d+/g)?.slice(0, 3).map(Number) ?? [255, 255, 255];
  const desk = new Mesh(new PlaneGeometry(40, 40), new ShadowMaterial({ opacity: bg[0] + bg[1] + bg[2] < 384 ? 0.55 : 0.2 }));
  desk.receiveShadow = true;
  scene.add(desk);

  const paper = new MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 1.6, roughness: 0.82, envMapIntensity: 0.55 });
  const edge = new MeshStandardMaterial({ color: '#cdb787', roughness: 0.95, envMapIntensity: 0.55 });
  const { geo, dot } = card();
  const ticket = new Group(), body = new Mesh(geo, [paper, edge]), chad = new Mesh(dot, [paper, edge]);
  body.castShadow = body.receiveShadow = chad.castShadow = true;
  chad.position.set(HX, HY, bow(HX));
  chad.rotation.y = -Math.atan(slope(HX));
  // The hole stays shut to the light, so the ticket's shadow on the page doesn't get a bright second hole: an
  // unseen copy of the dot that only casts a shadow.
  const plug = new Mesh(dot, new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  plug.position.copy(chad.position); plug.rotation.copy(chad.rotation); plug.castShadow = true;
  ticket.add(body, chad, plug);
  scene.add(ticket);

  const steel = new MeshStandardMaterial({ color: '#a9afb7', metalness: 1, roughness: 0.24 });
  const grip = new MeshStandardMaterial({ color: '#3b2a22', roughness: 0.55 });
  const brass = new MeshStandardMaterial({ color: '#c09a5b', metalness: 1, roughness: 0.35 });
  const { punch, upper, lower } = nippers(steel, grip, brass);
  const ANGLE = -0.6; // the punch comes in from the upper right
  punch.rotation.set(0, -Math.atan(slope(HX)), ANGLE);
  ticket.add(punch);
  const along = new Vector3(-Math.sin(ANGLE), Math.cos(ANGLE), 0);

  // The camera looks down at the card from a little in front and to the right, from far enough away that the
  // ticket is as wide as the CSS ticket was: most of a phone's width, at most 640px.
  const camera = new PerspectiveCamera(30, 1, 0.004, 40);
  const view = new Vector3(0.22, -0.62, 1).normalize(), aim = new Vector3(0, 0.05, LIFT);
  let far = 1;
  const fit = () => {
    const w = box.clientWidth || innerWidth, h = box.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    far = (W * h) / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.min(0.86 * w, 640));
  };
  fit();
  addEventListener('resize', fit);

  const hole = new Vector3(), normal = new Vector3(), ax = new Vector3(), ay = new Vector3(), from = new Vector3(), q = new Quaternion();
  const at = new Vector3(), dir = new Vector3(), c = new Vector3(), e = new Vector3();
  let fall: { v: Vector3; w: Vector3; flat: Quaternion | null } | null = null;
  let push: { d: number; from: Vector3 } | null = null, opened = false, frame = 0;

  const pose = (t: number, dt: number) => {
    // The ticket rises into place with a little overshoot, then hangs, and jolts when the punch bites.
    const p = outCubic(span(t, 0, 0.8)), r = outBack(span(t, 0, 0.85));
    const jolt = t < BITE ? 0 : Math.exp(-(t - BITE) * 14) * Math.sin((t - BITE) * 40);
    ticket.position.set(0.25 * (1 - p), -3 * (1 - p), LIFT + 0.9 * (1 - p) - 0.025 * jolt + 0.006 * Math.sin(t * 2.4));
    ticket.rotation.set(0.6 * (1 - r) + 0.03 * jolt, 0, -0.05 - 0.4 * (1 - r));

    // The punch slides in along its arms, open, shuts on the stub, opens, and slides out again.
    const d = 3.4 * (1 - outCubic(span(t, PUNCH_IN, 0.5))) + 3.4 * inCubic(span(t, BITE + 0.22, 0.4));
    const open = 0.1 * (1 - inCubic(span(t, BITE - 0.08, 0.08))) + 0.1 * outCubic(span(t, BITE + 0.06, 0.14));
    punch.visible = d < 3.39;
    punch.position.set(HX, HY, bow(HX)).addScaledVector(along, d);
    upper.rotation.x = -Math.min(0.1, open); lower.rotation.x = Math.min(0.1, open);

    ticket.updateMatrixWorld(true);
    hole.set(HX, HY, bow(HX) + T / 2).applyMatrix4(ticket.matrixWorld);
    ticket.getWorldQuaternion(q);
    normal.set(Math.sin(-Math.atan(slope(HX))), 0, Math.cos(-Math.atan(slope(HX)))).applyQuaternion(q);
    ax.set(1, 0, 0).applyQuaternion(q); ay.set(0, 1, 0).applyQuaternion(q);

    // The dot: knocked out of the back of the card and off to the right, it tumbles down to the desk, bounces
    // once or twice and lies flat.
    if (t >= BITE && !fall) {
      scene.attach(chad);
      fall = { v: normal.clone().multiplyScalar(-0.5).add(new Vector3(1.3, -0.35, 0)), w: new Vector3(9, 4, 2), flat: null };
    }
    if (fall) {
      fall.v.z -= 6 * dt;
      chad.position.addScaledVector(fall.v, dt);
      const spin = fall.w.length();
      if (spin > 0.01) chad.quaternion.premultiply(new Quaternion().setFromAxisAngle(dir.copy(fall.w).normalize(), spin * dt));
      if (chad.position.z < T / 2 + 0.002) {
        chad.position.z = T / 2 + 0.002;
        if (fall.v.z < 0) { fall.v.z *= -0.28; fall.v.x *= 0.55; fall.v.y *= 0.55; fall.w.multiplyScalar(0.4); }
        fall.flat ??= new Quaternion().setFromEuler(new Euler(0, 0, Math.random() * Math.PI));
      }
      if (fall.flat) { chad.quaternion.slerp(fall.flat, 1 - Math.exp(-dt * 10)); fall.w.multiplyScalar(Math.exp(-dt * 6)); }
    }

    // The camera: a slow drift in, then a dive at the hole that swings round to meet it square on.
    if (t < PUSH) {
      camera.position.copy(aim).addScaledVector(view, far * (1.05 - 0.05 * outCubic(span(t, 0, PUSH))));
      camera.lookAt(aim);
    } else {
      if (!push) push = { d: camera.position.distanceTo(hole), from: camera.position.clone().sub(hole).normalize() };
      const s = span(t, PUSH, PUSH_FOR);
      dir.copy(push.from).lerp(normal, inOut(s)).normalize();
      camera.position.copy(hole).addScaledVector(dir, push.d * (0.008 / push.d) ** (s * s));
      camera.lookAt(at.copy(aim).lerp(hole, outCubic(Math.min(1, s * 2.5))));
    }
    // reveal() projects through the camera before render() would refresh it: without this the cut-out trails the
    // hole by a frame, which shows as a second hole mid-dive (worst at phone frame rates).
    camera.updateMatrixWorld();
    return d;
  };

  // The page shows through the hole once the punch is out of the way: the box is masked by a circle the size
  // of the hole as it falls on the screen. Returns that circle's radius and how far it must grow to clear it.
  const reveal = () => {
    const w = box.clientWidth, h = box.clientHeight;
    const px = (v: Vector3, o: Vector3) => o.copy(v).project(camera).set(((o.x + 1) / 2) * w, ((1 - o.y) / 2) * h, 0);
    px(hole, c);
    const r = (px(from.copy(hole).addScaledVector(ax, R), e).distanceTo(c) + px(from.copy(hole).addScaledVector(ay, R), e).distanceTo(c)) / 2;
    const mask = `radial-gradient(circle at ${c.x}px ${c.y}px, transparent ${r}px, #000 ${r + 1}px)`;
    box.style.maskImage = mask;
    box.style.setProperty('-webkit-mask-image', mask);
    return r - Math.hypot(Math.max(c.x, w - c.x), Math.max(c.y, h - c.y));
  };

  const end = () => {
    cancelAnimationFrame(frame);
    removeEventListener('resize', fit);
    done();
    scene.traverse((o) => {
      if (o instanceof Mesh) { o.geometry.dispose(); ([] as MeshStandardMaterial[]).concat(o.material).forEach((m) => m.dispose()); }
    });
    for (const t of [map, bump, env]) t.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };

  // Compile everything before the clock starts, so the first frames don't stall; bail if that took too long
  // and the page has already been opened without us.
  pose(0, 0);
  await renderer.compileAsync(scene, camera).catch(() => {});
  if (!box.isConnected || performance.now() > 2800) return end();
  box.dataset.run = '';

  let start = 0, last = 0;
  const tick = (now: number) => {
    start ||= now;
    const t = (now - start) / 1000, dt = Math.min(1 / 30, (now - (last || now)) / 1000);
    last = now;
    const d = pose(t, dt);
    const left = t > BITE && d > 0.3 ? reveal() : -1;
    if (t >= PUSH + 0.12 && !opened) { opened = true; document.documentElement.classList.add('opened'); }
    renderer.render(scene, camera);
    if (left > 0 || t > PUSH + PUSH_FOR) return end();
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}
