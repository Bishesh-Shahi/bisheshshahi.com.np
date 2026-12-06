/**
 * Live layer of the refinery hero: the moving blocks, drawn between two Cycles plates
 * (refinery-{theme}-back.webp under the canvas, refinery-{theme}-fore.webp over it).
 *
 * The camera is orthographic and copied from Blender (public/hero/refinery.json), so blocks line up with the plates
 * exactly. Blocks are shaded with matcaps rendered in the same Blender scene, which gives them the scene's lighting.
 */
import {
  CanvasTexture,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  NoColorSpace,
  Object3D,
  OrthographicCamera,
  PlaneGeometry,
  Quaternion,
  Raycaster,
  Scene,
  ShaderMaterial,
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createSim, type Look, type Sim } from './refinery-sim';

export interface RefineryOptions {
  container: HTMLElement;
  dark: boolean;
  onCounts?: (c: { raw: number; deduped: number; gold: number }) => void;
  onHover?: (hit: { row: string; x: number; y: number } | null) => void;
  onPerf?: (avgMs: number) => void;
}

export interface RefineryHandle {
  play(): void;
  pause(): void;
  readonly playing: boolean;
  /** Fetch and decode a theme's matcaps without showing them. */
  loadTheme(dark: boolean): Promise<void>;
  /** Switch the blocks to a theme loaded with loadTheme, in the same frame as the caller swaps the plates. */
  applyTheme(dark: boolean): void;
  setHolding(on: boolean): void;
  readonly speed: number;
  dispose(): void;
}

interface RefineryData {
  camera: { orthoScale: number; aspect: number; position: number[]; quaternion: number[] };
  belt: { topY: number; lanes: number[]; startX: number; endX: number };
  stations: { hopper: [number, number, number]; dedupeX: number; pressX: number; phiX: number };
  block: number;
  looks: Look[];
  matcapCell: number;
}

const MAX_BLOCKS = 220;
const REST_AFTER_MS = 30_000;

const vertex = /* glsl */ `
  attribute float aLook;
  attribute float aAlpha;
  varying vec3 vN;
  varying float vLook;
  varying float vAlpha;
  void main() {
    vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vN = normalize(mat3(viewMatrix) * normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal));
    vLook = aLook;
    vAlpha = aAlpha;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragment = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform float uCells;
  varying vec3 vN;
  varying float vLook;
  varying float vAlpha;
  void main() {
    // Orthographic camera: the view-space normal is the position on the Blender-rendered sphere
    vec2 uv = normalize(vN).xy * 0.48 + 0.5;
    vec4 c = texture2D(uAtlas, vec2((floor(vLook + 0.5) + uv.x) / uCells, uv.y));
    gl_FragColor = vec4(c.rgb, c.a * vAlpha);
  }
`;

function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  grd.addColorStop(0, 'rgba(0,0,0,0.55)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

/** Give the main thread back between start-up steps, so none of them is one long task (input stays responsive). */
const yieldToMain = () => new Promise<void>((r) => setTimeout(r, 0));

export async function createRefinery({ container, dark, onCounts, onHover, onPerf }: RefineryOptions): Promise<RefineryHandle> {
  const data: RefineryData = await fetch('/hero/refinery.json').then((r) => {
    if (!r.ok) throw new Error(`refinery.json ${r.status}`);
    return r.json();
  });

  const loader = new TextureLoader();
  const atlases = new Map<boolean, Promise<Texture>>();
  const ready = new Map<boolean, Texture>();
  const atlas = (isDark: boolean) => {
    if (!atlases.has(isDark)) {
      atlases.set(isDark, loader.loadAsync(`/hero/refinery-${isDark ? 'dark' : 'light'}-matcaps.png`).then((t) => {
        t.colorSpace = NoColorSpace; // the PNG already holds display colours
        ready.set(isDark, t);
        return t;
      }));
    }
    return atlases.get(isDark)!;
  };

  const sim: Sim = createSim({
    seed: 7,
    block: data.block,
    beltTopY: data.belt.topY,
    lanes: data.belt.lanes,
    hopper: data.stations.hopper,
    dedupeX: data.stations.dedupeX,
    pressX: data.stations.pressX,
    phiX: data.stations.phiX,
    endX: data.belt.endX,
  });
  sim.prewarm(20_000);
  await yieldToMain();
  const lookIndex = Object.fromEntries(data.looks.map((l, i) => [l, i])) as Record<Look, number>;

  // --- scene ---
  const scene = new Scene();
  const uniforms = { uAtlas: { value: await atlas(dark) }, uCells: { value: data.looks.length } };
  container.dataset.atlas = dark ? 'dark' : 'light'; // which matcaps the blocks use (read by the tests)
  const geo = new RoundedBoxGeometry(1, 1, 1, 2, 0.035);
  const aLook = new InstancedBufferAttribute(new Float32Array(MAX_BLOCKS), 1).setUsage(DynamicDrawUsage);
  const aAlpha = new InstancedBufferAttribute(new Float32Array(MAX_BLOCKS), 1).setUsage(DynamicDrawUsage);
  geo.setAttribute('aLook', aLook);
  geo.setAttribute('aAlpha', aAlpha);
  const mat = new ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms, transparent: true });
  const blocks = new InstancedMesh(geo, mat, MAX_BLOCKS);
  blocks.instanceMatrix.setUsage(DynamicDrawUsage);
  blocks.frustumCulled = false;
  blocks.renderOrder = 1;

  const shadowGeo = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const shadowMat = new MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, opacity: 0.5 });
  const shadows = new InstancedMesh(shadowGeo, shadowMat, MAX_BLOCKS);
  shadows.instanceMatrix.setUsage(DynamicDrawUsage);
  shadows.frustumCulled = false;
  scene.add(shadows, blocks);

  // --- camera: Blender's ortho camera; the scale spans the frame height (portrait frame, sensor fit auto) ---
  const halfH = data.camera.orthoScale / 2;
  const halfW = halfH * data.camera.aspect;
  const camera = new OrthographicCamera(-halfW, halfW, halfH, -halfH, 0.1, 200);
  camera.position.fromArray(data.camera.position);
  camera.quaternion.copy(new Quaternion().fromArray(data.camera.quaternion));
  camera.updateMatrixWorld();

  await yieldToMain();
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.className = 'hero-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  container.insertBefore(canvas, container.querySelector('[data-hero-fore]'));

  const resize = () => {
    const { width, height } = container.getBoundingClientRect();
    if (width && height) renderer.setSize(width, height, false);
  };
  resize();
  const ro = new ResizeObserver(() => { resize(); draw(); });
  ro.observe(container);

  // --- per-frame instance update ---
  const tmp = new Object3D();
  const shadowM = new Matrix4();
  let drawn: readonly { id: number }[] = [];
  const sync = () => {
    const list = sim.blocks;
    const n = Math.min(list.length, MAX_BLOCKS);
    for (let i = 0; i < n; i++) {
      const b = list[i];
      tmp.position.set(b.x, b.y, b.z);
      tmp.rotation.set(b.rot[0], b.rot[1], b.rot[2]);
      tmp.scale.set(b.scale[0], b.scale[1], b.scale[2]);
      tmp.updateMatrix();
      blocks.setMatrixAt(i, tmp.matrix);
      aLook.setX(i, lookIndex[b.look]);
      aAlpha.setX(i, b.alpha);
      // soft contact shadow: shrinks and fades as a block falls from higher up
      const h = Math.max(0, b.y - b.scale[1] / 2 - data.belt.topY);
      const s = Math.max(b.scale[0], b.scale[2]) * 1.7 * Math.max(0.25, 1 - h / 3);
      shadowM.makeScale(s, 1, s).setPosition(b.x, data.belt.topY + 0.004, b.z);
      shadows.setMatrixAt(i, shadowM);
    }
    blocks.count = shadows.count = n;
    blocks.instanceMatrix.needsUpdate = shadows.instanceMatrix.needsUpdate = true;
    aLook.needsUpdate = aAlpha.needsUpdate = true;
    drawn = list.slice(0, n);
  };
  const draw = () => { sync(); renderer.render(scene, camera); };

  // --- input: hover (raycast) ---
  const raycaster = new Raycaster();
  const ndc = new Vector2();
  let pointer: { x: number; y: number } | null = null;
  let lastInteract = performance.now();
  let holding = false;

  const hover = () => {
    if (!pointer || !onHover) return;
    const r = canvas.getBoundingClientRect();
    ndc.set((pointer.x / r.width) * 2 - 1, -(pointer.y / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObject(blocks, false)[0];
    const b = hit?.instanceId !== undefined ? drawn[hit.instanceId] : undefined;
    if (!b) return onHover(null);
    const full = sim.blocks.find((x) => x.id === b.id)!;
    const p = new Vector3(full.x, full.y + full.scale[1] / 2, full.z).project(camera);
    onHover({ row: sim.rowFor(b.id), x: ((p.x + 1) / 2) * r.width, y: ((1 - p.y) / 2) * r.height });
  };
  const onMove = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
    wake();
    if (!raf) hover();
  };
  const onLeave = () => { pointer = null; onHover?.(null); };
  container.addEventListener('pointermove', onMove);
  container.addEventListener('pointerleave', onLeave);

  // --- loop ---
  let raf = 0;
  let playing = false;
  let visible = true;
  let last = 0;
  let motion = 1;          // 1 = belt running, eases to 0 when resting
  let frames = 0;
  let perfStart = 0;
  let lastCounts = '';
  let lastCountsAt = 0;

  const frame = (now: number) => {
    raf = 0;
    if (!playing || !visible) return;
    const dt = last ? Math.min(100, now - last) : 16;
    last = now;
    const resting = !holding && now - lastInteract > REST_AFTER_MS;
    motion += ((resting ? 0 : 1) - motion) * (1 - Math.exp(-dt / 200));
    sim.step(dt * motion, holding);
    container.dataset.speed = (sim.speed * motion).toFixed(1); // speed readout, written only while frames run
    draw();
    if (pointer) hover();

    const c = sim.counts;
    const key = `${c.raw}/${c.deduped}/${c.gold}`;
    if (key !== lastCounts && now - lastCountsAt > 100) { lastCounts = key; lastCountsAt = now; onCounts?.({ ...c }); }

    frames++;
    if (frames === 6) perfStart = now;
    if (frames === 26) onPerf?.((now - perfStart) / 20);

    if (resting && motion < 0.002) { motion = 0; last = 0; return; } // at rest: stop the loop (battery)
    raf = requestAnimationFrame(frame);
  };
  const kick = () => { if (!raf && playing && visible) { last = 0; raf = requestAnimationFrame(frame); } };
  const wake = () => { lastInteract = performance.now(); kick(); };

  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); });
  io.observe(container);
  const onVis = () => { visible = document.visibilityState === 'visible'; if (visible) kick(); };
  document.addEventListener('visibilitychange', onVis);

  await yieldToMain();
  await renderer.compileAsync(scene, camera); // shaders compile off the main thread where the driver allows
  draw();

  const handle: RefineryHandle = {
    play() { playing = true; wake(); },
    pause() { playing = false; if (raf) cancelAnimationFrame(raf); raf = 0; },
    get playing() { return playing; },
    async loadTheme(isDark: boolean) {
      await atlas(isDark);
    },
    applyTheme(isDark: boolean) {
      const t = ready.get(isDark);
      if (!t) throw new Error('applyTheme before loadTheme');
      uniforms.uAtlas.value = t;
      container.dataset.atlas = isDark ? 'dark' : 'light';
      draw();
    },
    setHolding(on: boolean) { holding = on; wake(); },
    get speed() { return sim.speed * motion; },
    dispose() {
      handle.pause();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      container.removeEventListener('pointermove', onMove);
      container.removeEventListener('pointerleave', onLeave);
      geo.dispose(); mat.dispose(); shadowGeo.dispose(); shadowMat.map?.dispose(); shadowMat.dispose();
      atlases.forEach((p) => p.then((t) => t.dispose()));
      renderer.dispose();
      canvas.remove();
    },
  };
  return handle;
}
