import { animateSpring, SPRINGS } from '../spring';

/**
 * Switches which stage view of a demo is visible, with a short spring entrance,
 * and announces the change in the demo's live region.
 */
export function createStageView(root: HTMLElement) {
  const views = [...root.querySelectorAll<HTMLElement>('[data-view]')];
  const live = root.querySelector<HTMLElement>('[data-live]');
  const steps = [...root.querySelectorAll<HTMLElement>('[data-step-item]')];
  let cancel = () => {};
  root.setAttribute('data-ready', '');

  function show(name: string, announce = true) {
    let idx = -1;
    views.forEach((v, i) => {
      const on = v.dataset.view === name;
      v.classList.toggle('is-active', on);
      if (on) idx = i;
    });
    steps.forEach((s, i) => {
      if (i === idx) s.setAttribute('aria-current', 'step');
      else s.removeAttribute('aria-current');
      s.classList.toggle('done', i < idx);
    });
    const view = views[idx];
    if (!view) return;
    if (announce && live) live.textContent = `${view.dataset.label}: ${view.querySelector('.view-note')?.textContent ?? ''}`;
    cancel();
    cancel = animateSpring({
      from: 0,
      to: 1,
      spring: SPRINGS.gentle,
      onUpdate: (x) => {
        view.style.opacity = String(Math.min(1, x));
        view.style.transform = `translateY(${(1 - x) * 10}px)`;
      },
      onDone: () => { view.style.opacity = ''; view.style.transform = ''; },
    });
  }
  return { show, names: views.map((v) => v.dataset.view!) };
}
