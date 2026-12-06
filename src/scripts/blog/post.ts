/**
 * Post page enhancements. The post reads fine without any of this:
 * - heading anchor links
 * - copy buttons on code blocks
 * - table of contents that marks the section you're reading
 * - image zoom (a native <dialog>)
 * - Mermaid diagrams, rendered in the browser only on posts that have one (the source stays visible without JS)
 */

const prose = () => document.querySelector<HTMLElement>('[data-post] .prose');
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function anchors(root: HTMLElement) {
  root.querySelectorAll<HTMLHeadingElement>('h2[id]:not(.sr-only), h3[id], h4[id]').forEach((h) => {
    if (h.querySelector('.anchor')) return;
    const a = document.createElement('a');
    a.className = 'anchor';
    a.href = `#${h.id}`;
    a.textContent = '#';
    a.setAttribute('aria-label', `Link to this section: ${h.textContent?.trim()}`);
    h.append(a);
  });
}

function copyButtons(root: HTMLElement) {
  const status = document.createElement('p');
  status.className = 'visually-hidden';
  status.setAttribute('aria-live', 'polite');
  root.append(status);
  root.querySelectorAll<HTMLPreElement>('pre').forEach((pre) => {
    if (pre.dataset.language === 'mermaid' || pre.parentElement?.classList.contains('code-block')) return;
    const wrap = document.createElement('div');
    wrap.className = 'code-block';
    pre.replaceWith(wrap);
    wrap.append(pre);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'copy-code';
    btn.textContent = 'Copy';
    const lang = pre.dataset.language;
    btn.setAttribute('aria-label', lang && lang !== 'plaintext' ? `Copy ${lang} code` : 'Copy code');
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(pre.innerText.replace(/\n$/, ''));
        btn.textContent = 'Copied';
        status.textContent = 'Code copied to clipboard';
      } catch {
        btn.textContent = 'Copy failed';
        status.textContent = 'Could not copy. Select the code and copy it instead.';
      }
      setTimeout(() => { btn.textContent = 'Copy'; status.textContent = ''; }, 1600);
    });
    wrap.append(btn);
  });
}

function tocHighlight() {
  const links = [...document.querySelectorAll<HTMLAnchorElement>('[data-toc] a')];
  if (!links.length) return;
  const targets = links
    .map((a) => document.getElementById(decodeURIComponent(a.hash.slice(1))))
    .filter((el): el is HTMLElement => !!el);
  let current = -1;
  let ticking = false;
  const update = () => {
    ticking = false;
    const line = innerHeight * 0.25;
    let idx = 0;
    targets.forEach((t, i) => { if (t.getBoundingClientRect().top <= line) idx = i; });
    // at the very bottom the last sections can never reach the line: mark the last one
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) idx = targets.length - 1;
    if (idx === current) return;
    current = idx;
    links.forEach((a, i) => (i === idx ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  update();
  // narrow screens: close the list after jumping to a section
  links.forEach((a) => a.addEventListener('click', () => {
    if (matchMedia('(max-width: 1099px)').matches) a.closest('details')?.removeAttribute('open');
  }));
}

function imageZoom(root: HTMLElement) {
  const imgs = [...root.querySelectorAll<HTMLImageElement>('img')].filter((img) => !img.closest('a, button'));
  if (!imgs.length) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'zoom';
  dialog.setAttribute('aria-label', 'Enlarged image');
  const big = document.createElement('img');
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'zoom-close';
  close.textContent = 'Close';
  dialog.append(big, close);
  document.body.append(dialog);
  const shut = () => dialog.close();
  close.addEventListener('click', shut);
  dialog.addEventListener('click', (e) => { if (e.target === dialog || e.target === big) shut(); });

  imgs.forEach((img) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'zoomable';
    btn.setAttribute('aria-label', `Enlarge image${img.alt ? `: ${img.alt}` : ''}`);
    img.replaceWith(btn);
    btn.append(img);
    btn.addEventListener('click', () => {
      big.src = img.currentSrc || img.src;
      big.alt = img.alt;
      dialog.dataset.motion = reduced() ? 'off' : 'on';
      dialog.showModal();
      close.focus();
    });
  });
}

async function mermaid(root: HTMLElement) {
  const blocks = [...root.querySelectorAll<HTMLPreElement>('pre[data-language="mermaid"]')];
  if (!blocks.length) return;
  // the library is large: fetch it only when a diagram is about to scroll into view
  await new Promise<void>((resolve) => {
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { io.disconnect(); resolve(); }
    }, { rootMargin: '200px 0px' });
    blocks.forEach((b) => io.observe(b));
  });
  const { default: m } = await import('mermaid');
  const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const draw = async () => {
    m.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: 'base',
      fontFamily: getComputedStyle(document.body).fontFamily,
      themeVariables: {
        background: css('--surface'),
        primaryColor: css('--surface'),
        primaryBorderColor: css('--muted'),
        primaryTextColor: css('--text'),
        lineColor: css('--muted'),
        textColor: css('--text'),
        fontSize: '15px',
      },
    });
    for (const [i, pre] of blocks.entries()) {
      const source = pre.dataset.source ?? pre.innerText;
      pre.dataset.source = source;
      try {
        const { svg } = await m.render(`mmd-${i}-${Date.now()}`, source);
        let fig = pre.nextElementSibling as HTMLElement | null;
        if (!fig?.classList.contains('mermaid-figure')) {
          fig = document.createElement('figure');
          fig.className = 'mermaid-figure';
          fig.setAttribute('role', 'img');
          fig.setAttribute('aria-label', `Diagram: ${source.split('\n').slice(1).join('; ').replace(/\s+/g, ' ').slice(0, 300)}`);
          pre.after(fig);
        }
        fig.innerHTML = svg;
        pre.hidden = true;
      } catch {
        pre.hidden = false; // leave the readable source if the diagram fails
      }
    }
  };
  await draw();
  addEventListener('theme:change', () => void draw());
}

export function enhancePost() {
  const root = prose();
  if (!root) return;
  anchors(root);
  copyButtons(root);
  imageZoom(root);
  tocHighlight();
  void mermaid(root);
}
