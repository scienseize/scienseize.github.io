import {
  Group, LatheGeometry, Mesh, OrthographicCamera, Scene, ShaderMaterial,
  SphereGeometry, Vector2, WebGLRenderer,
} from 'three';

// One world unit is the radius of the opening. The extra room on the right and
// below the lens lets the handle turn without moving the optical centre.
export function createMagnifier(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) return;
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const size = Math.min(1280, Math.ceil(canvas.clientWidth * Math.max(1.5, devicePixelRatio)));
  renderer.setSize(size, size, false);
  const scene = new Scene();
  const camera = new OrthographicCamera(-1.2, 2.4, 1.2, -2.4, .1, 10);
  camera.position.z = 5;
  const glass = new Group();
  scene.add(glass);

  // Painted studio reflections follow the surface normals as the glass tilts.
  // This keeps the brass bright without loading an environment map on first paint.
  const vertexShader = `
    varying vec3 n;
    varying vec3 p;
    void main() {
      n = normalMatrix * normal;
      p = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }
  `;
  const metal = new ShaderMaterial({
    vertexShader,
    fragmentShader: `
      varying vec3 n;
      void main() {
        vec3 r = reflect(vec3(0.,0.,-1.), normalize(n));
        float a = dot(r, normalize(vec3(-.55,.88,.36)));
        float light = .42 + .3*a + .22*cos(6.*a) + .16*sin(8.*r.x);
        vec3 gold = mix(vec3(.15,.065,.025), vec3(.96,.71,.33), clamp(light,0.,1.));
        float glint = smoothstep(.84,.96,a) + .76*smoothstep(.82,1.,cos(6.*a - .9));
        gl_FragColor = vec4(mix(gold, vec3(1.,.96,.78),glint), 1.);
      }
    `,
  });
  const wood = new ShaderMaterial({
    vertexShader,
    fragmentShader: `
      varying vec3 n;
      varying vec3 p;
      void main() {
        vec3 v = normalize(n);
        float light = max(0., dot(v,normalize(vec3(-.68,.22,.8))));
        float grain = sin(p.x*240. + 3.*sin(p.y*7.) + sin(p.z*130.));
        vec3 lacquer = vec3(.08,.025,.014) + vec3(.39,.105,.045) * light * (.9+.1*grain);
        gl_FragColor = vec4(lacquer + vec3(.45,.33,.25)*pow(light,45.),1.);
      }
    `,
  });

  // Turn the stepped bezel, ferrule and grip from their radial profiles.
  function turn(profile: number[][], material: ShaderMaterial, rim = false) {
    const geometry = new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), rim ? 160 : 48);
    const part = new Mesh(geometry, material);
    if (rim) part.rotation.x = Math.PI / 2;
    else part.rotation.z = -Math.PI * (matchMedia('(max-aspect-ratio: 4/5)').matches ? .86 : .75);
    glass.add(part);
  }
  turn([
    [1.09,-.065], [1.1,-.05], [1.1,.045], [1.09,.064], [1.078,.07], [1.068,.068],
    [1.055,.05], [1.045,.047], [1.034,.056], [1.023,.064], [1.008,.063],
    [.991,.047], [.982,.022], [.982,-.05], [1.09,-.065],
  ], metal, true);
  turn([
    [0,1.06], [.094,1.06], [.094,1.115], [.068,1.135], [.068,1.21],
    [.112,1.23], [.124,1.25], [.124,1.29], [.105,1.3], [.122,1.315], [.122,1.35], [0,1.35],
  ], metal);
  turn([
    [0,1.33], [.11,1.33], [.134,1.39], [.13,1.46], [.105,1.67], [.098,1.84],
    [.113,2.05], [.149,2.35], [.152,2.42], [.135,2.49], [.115,2.51], [0,2.51],
  ], wood);
  turn([
    [0,2.46], [.145,2.46], [.148,2.48], [.128,2.5], [.128,2.53],
    [.143,2.55], [.136,2.58], [.096,2.61], [0,2.625],
  ], metal);

  // The dome reflects light over the magnified live type beneath the canvas.
  const crystal = new ShaderMaterial({
    transparent: true, vertexShader,
    fragmentShader: `
      varying vec3 n;
      varying vec3 p;
      void main() {
        vec3 v = normalize(n);
        float edge = pow(1. - v.z, 2.);
        float shine = pow(max(0.,dot(v,normalize(vec3(-.24,.29,1.)))), 210.);
        float band = smoothstep(.52,.65,-p.x*.65+p.y*.76);
        gl_FragColor = vec4(.81,.91,1.,.04 + edge*.7 + shine*.62 + band*.12);
      }
    `,
  });
  const dome = new Mesh(new SphereGeometry(1, 96, 48), crystal);
  dome.scale.z = .22;
  glass.add(dome);

  return {
    render(tilt: number) {
      glass.rotation.set(.15 * tilt, -.16 * tilt, .18 * tilt);
      renderer.render(scene, camera);
    },
    dispose() {
      for (const part of glass.children as Mesh[]) part.geometry.dispose();
      for (const material of [metal, wood, crystal]) material.dispose();
      renderer.dispose();
    },
  };
}
