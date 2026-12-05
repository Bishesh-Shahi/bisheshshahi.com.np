/**
 * A tiny damped spring (PLAN.md §6 motion tokens). No dependency, ~1 KB.
 * stepSpring is pure so it can be unit-tested; animateSpring drives it with rAF.
 */

export const SPRINGS = {
  snappy: { stiffness: 500, damping: 32 },
  gentle: { stiffness: 260, damping: 26 },
} as const;

export interface SpringState { x: number; v: number }

/** Semi-implicit Euler step towards `to`. dt in seconds. */
export function stepSpring(s: SpringState, to: number, stiffness: number, damping: number, dt: number): SpringState {
  const a = -stiffness * (s.x - to) - damping * s.v;
  const v = s.v + a * dt;
  return { x: s.x + v * dt, v };
}

export const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Animates from `from` to `to`, calling onUpdate each frame. Returns a cancel function.
 * Under reduced motion it jumps straight to the end.
 */
export function animateSpring(opts: {
  from: number;
  to: number;
  velocity?: number;
  spring?: { stiffness: number; damping: number };
  onUpdate: (x: number) => void;
  onDone?: () => void;
}): () => void {
  const { to, onUpdate, onDone } = opts;
  const { stiffness, damping } = opts.spring ?? SPRINGS.snappy;
  if (reducedMotion()) { onUpdate(to); onDone?.(); return () => {}; }
  let s: SpringState = { x: opts.from, v: opts.velocity ?? 0 };
  let last = performance.now();
  let raf = 0;
  const tick = (now: number) => {
    // fixed sub-steps keep it stable when a frame is late
    let dt = Math.min(0.064, (now - last) / 1000);
    last = now;
    while (dt > 0) { const h = Math.min(dt, 1 / 240); s = stepSpring(s, to, stiffness, damping, h); dt -= h; }
    if (Math.abs(s.x - to) < 0.0005 && Math.abs(s.v) < 0.005) { onUpdate(to); onDone?.(); return; }
    onUpdate(s.x);
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}
