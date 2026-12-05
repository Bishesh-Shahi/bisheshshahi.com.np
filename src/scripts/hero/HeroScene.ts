/**
 * Hero: your portrait assembled from data blocks, Bronze → Silver → Gold.
 * All animation runs in the vertex shader (one draw call for ~11k blocks); the CPU only
 * updates a few uniforms per frame. Geometry (block + gates) comes from Blender via blocks.glb.
 */
import {
  BufferGeometry,
  Color,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  Vector3,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildStages, GATE_Z, parsePortrait } from './points';

export interface HeroOptions {
  container: HTMLElement;
  onStage?: (stage: 'bronze' | 'silver' | 'gold', counts: { bronze: number; silver: number; gold: number }) => void;
  /** Average frame interval (ms) over frames 6–25, i.e. after shader compile. */
  onPerf?: (avgMs: number) => void;
}

export interface HeroHandle {
  play(): void;
  pause(): void;
  readonly playing: boolean;
  setDark(dark: boolean): void;
  dispose(): void;
}

const ASSEMBLE_MS = 2800;
const GATE_FADE_MS = 500;

const vertex = /* glsl */ `
  attribute vec3 aStart;
  attribute vec3 aGrid;
  attribute vec3 aTarget;
  attribute float aLuma;
  attribute float aSeed;
  attribute float aDup;

  uniform float uProgress;   // 0..1 assembly
  uniform float uTime;       // seconds
  uniform vec3  uPointer;    // world-space, z = 0 plane
  uniform float uPointerAmt; // 0..1

  varying vec3 vNormal;
  varying vec3 vColor;
  varying vec3 vViewPos;
  varying float vAlpha;

  const vec3 BRONZE = vec3(0.62, 0.33, 0.13);
  const vec3 SILVER = vec3(0.40, 0.42, 0.46);

  vec3 goldRamp(float l) {
    vec3 dark = vec3(0.025, 0.011, 0.004);
    vec3 mid  = vec3(0.40, 0.21, 0.065);
    vec3 lite = vec3(1.0, 0.72, 0.33);
    return l < 0.55 ? mix(dark, mid, l / 0.55) : mix(mid, lite, (l - 0.55) / 0.45);
  }

  mat3 rotXYZ(vec3 a) {
    float cx = cos(a.x), sx = sin(a.x), cy = cos(a.y), sy = sin(a.y), cz = cos(a.z), sz = sin(a.z);
    mat3 rx = mat3(1., 0., 0., 0., cx, sx, 0., -sx, cx);
    mat3 ry = mat3(cy, 0., -sy, 0., 1., 0., sy, 0., cy);
    mat3 rz = mat3(cz, sz, 0., -sz, cz, 0., 0., 0., 1.);
    return rz * ry * rx;
  }

  float easeInOut(float t) { return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0; }

  void main() {
    float d = aSeed * 0.22;
    float p1 = easeInOut(clamp((uProgress - d * 0.5) / 0.42, 0.0, 1.0));          // bronze -> silver grid
    float p2 = easeInOut(clamp((uProgress - 0.46 - d) / 0.32, 0.0, 1.0));          // silver -> gold portrait

    vec3 pos = mix(aStart, aGrid, p1);
    // pass through the gold gate on the way forward: slight arc
    vec3 fwd = mix(aGrid, aTarget, p2);
    fwd.xy *= 1.0 - 0.18 * sin(p2 * 3.14159);
    pos = mix(pos, fwd, step(0.0001, p2));

    // size: messy raw sizes -> uniform grid -> darker areas slightly larger (matches the Blender render)
    float raw = 0.0035 + aSeed * 0.006;
    float gridS = 0.0058;
    float gold = 0.0060 + 0.0014 * (1.0 - aLuma);
    float s = mix(mix(raw, gridS, p1), gold, p2);
    s *= 1.0 - aDup * smoothstep(0.55, 1.0, p1);   // duplicates merge away in silver
    s *= 1.0 + 1.8 * (1.0 - p2);                   // bigger while far back so the early stages read

    // rotation: tumbling -> aligned -> faint tilt
    vec3 ang = (1.0 - p1) * vec3(aSeed * 6.28, aSeed * 9.4, aSeed * 3.1) + p2 * (vec3(aSeed, fract(aSeed * 7.3), fract(aSeed * 3.7)) - 0.5) * 0.2;
    mat3 R = rotXYZ(ang);

    // idle breathing + pointer: blocks part around the cursor and spring back (uniforms are eased in JS)
    vec2 dp = pos.xy - uPointer.xy;
    float f = exp(-dot(dp, dp) / 0.012) * uPointerAmt * p2;
    pos.xy += normalize(dp + 1e-5) * f * 0.05;
    pos.z += f * 0.06 + sin(uTime * 1.1 + aSeed * 6.28) * 0.003 * p2;

    vec3 local = R * (position * s) + pos;
    vec4 mv = modelViewMatrix * vec4(local, 1.0);
    vViewPos = mv.xyz;
    vNormal = normalize(normalMatrix * (R * normal));
    vColor = mix(mix(BRONZE, SILVER, p1), goldRamp(aLuma), p2);
    vAlpha = mix(0.75 + 0.25 * p1, 1.0, p2);
    gl_Position = projectionMatrix * mv;
  }
`;

const fragment = /* glsl */ `
  uniform float uDark;
  varying vec3 vNormal;
  varying vec3 vColor;
  varying vec3 vViewPos;
  varying float vAlpha;

  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(-vViewPos);
    // warm key upper-left, cool soft fill right, warm rim from behind (same rig as the Blender render)
    vec3 kd = normalize(vec3(-0.55, 0.5, 0.65));
    vec3 fd = normalize(vec3(0.7, -0.05, 0.7));
    vec3 rd = normalize(vec3(0.35, 0.45, -0.8));
    float key = max(dot(n, kd), 0.0);
    float fill = max(dot(n, fd), 0.0);
    float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0) * max(dot(n, rd) + 0.4, 0.0);
    vec3 h = normalize(kd + v);
    float spec = pow(max(dot(n, h), 0.0), 48.0);

    vec3 col = vColor * (0.32 + 1.05 * key * vec3(1.0, 0.95, 0.86) + 0.35 * fill * vec3(0.92, 0.95, 1.0));
    col += vColor * rim * 1.2 * vec3(1.0, 0.86, 0.62);
    col += spec * mix(vec3(1.0), vColor, 0.55) * 0.55;
    col *= mix(1.0, 1.12, uDark);        // a touch brighter on the dark theme
    col = pow(col, vec3(1.0 / 2.2));      // to sRGB
    gl_FragColor = vec4(col, vAlpha);
  }
`;

export async function createHero({ container, onStage, onPerf }: HeroOptions): Promise<HeroHandle> {
  const [glb, bin] = await Promise.all([
    new GLTFLoader().loadAsync('/hero/blocks.glb'),
    fetch('/hero/portrait.bin').then((r) => {
      if (!r.ok) throw new Error(`portrait.bin ${r.status}`);
      return r.arrayBuffer();
    }),
  ]);
  const portrait = parsePortrait(bin);
  const stages = buildStages(portrait);

  const findGeo = (name: string): BufferGeometry => {
    const obj = glb.scene.getObjectByName(name) as Mesh | undefined;
    if (!obj?.geometry) throw new Error(`blocks.glb: missing ${name}`);
    return obj.geometry;
  };

  // --- blocks ---
  const block = findGeo('DataBlock');
  const geo = new InstancedBufferGeometry();
  geo.index = block.index;
  geo.setAttribute('position', block.getAttribute('position'));
  geo.setAttribute('normal', block.getAttribute('normal'));
  geo.setAttribute('aStart', new InstancedBufferAttribute(stages.start, 3));
  geo.setAttribute('aGrid', new InstancedBufferAttribute(stages.grid, 3));
  geo.setAttribute('aTarget', new InstancedBufferAttribute(stages.target, 3));
  geo.setAttribute('aLuma', new InstancedBufferAttribute(stages.luma, 1));
  geo.setAttribute('aSeed', new InstancedBufferAttribute(stages.seed, 1));
  geo.setAttribute('aDup', new InstancedBufferAttribute(stages.dup, 1));
  geo.instanceCount = stages.total;

  const uniforms = {
    uProgress: { value: 0 },
    uTime: { value: 0 },
    uPointer: { value: new Vector3() },
    uPointerAmt: { value: 0 },
    uDark: { value: 0 },
  };

  const mat = new ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms, transparent: true });
  const blocks = new Mesh(geo, mat);
  blocks.frustumCulled = false;

  // --- gates (Blender rings face +X; turn them to face the camera) ---
  const scene = new Scene();
  scene.add(blocks);
  const gates: { mesh: Mesh; mat: MeshBasicMaterial }[] = [];
  (
    [
      ['Gate_Bronze', '#C27A3E', GATE_Z.bronze, 0.68],
      ['Gate_Silver', '#C3CAD3', GATE_Z.silver, 0.65],
      ['Gate_Gold', '#E5B95A', GATE_Z.gold, 0.6],
    ] as const
  ).forEach(([name, color, z, scale]) => {
    const g = findGeo(name).clone();
    g.center();
    const m = new MeshBasicMaterial({ color: new Color(color), transparent: true, opacity: 0, depthWrite: false });
    const mesh = new Mesh(g, m);
    mesh.rotation.set(Math.PI / 2, 0, 0); // Blender torus lies flat (XY); stand it up to face the camera
    mesh.scale.setScalar(scale);
    mesh.position.set(0, 0, z);
    scene.add(mesh);
    gates.push({ mesh, mat: m });
  });

  // --- renderer / camera: framing matches the Blender ortho render (visible height ≈ 1.09 at z = 0) ---
  const camera = new PerspectiveCamera(30, 1, 0.05, 20);
  camera.position.set(0, 0, 0.545 / Math.tan((15 * Math.PI) / 180));
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.className = 'hero-canvas';
  container.appendChild(canvas);

  const resize = () => {
    const { width, height } = container.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  // --- pointer: eased toward the cursor (critically damped feel) ---
  const pointerTarget = { x: 0, y: 0, amt: 0 };
  const halfH = () => 0.545;
  let lastInteract = 0;
  const onMove = (e: PointerEvent) => {
    lastInteract = performance.now();
    kick();
    const r = canvas.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    const ny = -(((e.clientY - r.top) / r.height) * 2 - 1);
    pointerTarget.x = nx * halfH() * camera.aspect;
    pointerTarget.y = ny * halfH();
    pointerTarget.amt = 1;
  };
  const onLeave = () => (pointerTarget.amt = 0);
  const onDown = (e: PointerEvent) => {
    onMove(e);
    if (e.pointerType !== 'mouse') setTimeout(() => (pointerTarget.amt = 0), 450); // tap = ripple
  };
  container.addEventListener('pointermove', onMove);
  container.addEventListener('pointerleave', onLeave);
  container.addEventListener('pointerdown', onDown);

  // --- loop ---
  let raf = 0;
  let playing = false;
  let visible = true;
  let elapsed = 0; // assembly time, survives pauses
  let last = 0;
  let stage: 'bronze' | 'silver' | 'gold' | null = null;
  let frames = 0;
  let perfStart = 0;
  const counts = { bronze: stages.total, silver: stages.gold, gold: stages.gold };

  const frame = (now: number) => {
    raf = 0;
    if (!playing || !visible) return;
    const dt = last ? Math.min(100, now - last) : 16;
    last = now;
    elapsed += dt;
    const p = Math.min(1, elapsed / ASSEMBLE_MS);
    uniforms.uProgress.value = p;
    uniforms.uTime.value = now / 1000;

    const u = uniforms.uPointer.value;
    const k = 1 - Math.exp(-dt / 90); // ~90ms time constant
    u.x += (pointerTarget.x - u.x) * k;
    u.y += (pointerTarget.y - u.y) * k;
    uniforms.uPointerAmt.value += (pointerTarget.amt - uniforms.uPointerAmt.value) * (1 - Math.exp(-dt / 160));

    // gates glow while data flows, then recede (deference: they explain the change, then get out of the way)
    const flowIn = Math.min(1, elapsed / 300);
    const fadeOut = Math.max(0, Math.min(1, (elapsed - ASSEMBLE_MS) / GATE_FADE_MS));
    gates.forEach((g) => (g.mat.opacity = 0.5 * flowIn * (1 - fadeOut)));

    const s = p < 0.3 ? 'bronze' : p < 0.62 ? 'silver' : 'gold';
    if (s !== stage) { stage = s; onStage?.(s, counts); }

    renderer.render(scene, camera);
    frames++;
    if (frames === 6) perfStart = now;
    if (frames === 26) onPerf?.((now - perfStart) / 20);
    // Once assembled and nobody is interacting, stop the loop to save battery; a pointer move wakes it.
    const settled = elapsed > ASSEMBLE_MS + GATE_FADE_MS + 200;
    const idle = now - lastInteract > 2500 && uniforms.uPointerAmt.value < 0.01;
    if (settled && idle) { last = 0; return; }
    raf = requestAnimationFrame(frame);
  };
  const kick = () => { if (!raf && playing && visible) { last = 0; raf = requestAnimationFrame(frame); } };

  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; kick(); });
  io.observe(container);
  const onVis = () => { visible = document.visibilityState === 'visible'; kick(); };
  document.addEventListener('visibilitychange', onVis);

  const handle: HeroHandle = {
    play() { playing = true; kick(); },
    pause() { playing = false; if (raf) cancelAnimationFrame(raf); raf = 0; },
    get playing() { return playing; },
    setDark(dark: boolean) { uniforms.uDark.value = dark ? 1 : 0; if (!playing) renderer.render(scene, camera); },
    dispose() {
      handle.pause();
      io.disconnect(); ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      container.removeEventListener('pointermove', onMove);
      container.removeEventListener('pointerleave', onLeave);
      container.removeEventListener('pointerdown', onDown);
      geo.dispose(); mat.dispose(); gates.forEach((g) => { g.mesh.geometry.dispose(); g.mat.dispose(); });
      renderer.dispose(); canvas.remove();
    },
  };
  return handle;
}
