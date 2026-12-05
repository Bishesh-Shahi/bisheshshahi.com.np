import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { filterItems, getStaticItems, type CommandGroup, type CommandItem } from './command-items';
import './command-menu.css';

const GROUP_ORDER: CommandGroup[] = ['Sections', 'Actions', 'Posts'];

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);
}

export default function CommandMenu() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [status, setStatus] = useState('');
  const listId = useId();
  const staticItems = useMemo(getStaticItems, []);

  const results = useMemo(() => {
    const filtered = filterItems(staticItems, query);
    return GROUP_ORDER.flatMap((g) => filtered.filter((i) => i.group === g));
  }, [staticItems, query]);

  const show = useCallback((trigger?: HTMLElement | null) => {
    returnFocus.current = trigger ?? (document.activeElement as HTMLElement | null);
    setQuery('');
    setActive(0);
    setStatus('');
    dialogRef.current?.showModal();
    setOpen(true);
    requestAnimationFrame(() => inputRef.current?.focus());
  }, []);

  const hide = useCallback(() => {
    dialogRef.current?.close();
  }, []);

  // Global shortcut + header trigger
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        if (dialogRef.current?.open) { e.preventDefault(); hide(); return; }
        if (isTypingTarget(e.target)) return;
        e.preventDefault();
        show();
      }
    };
    const onOpen = (e: Event) => show((e as CustomEvent<{ trigger?: HTMLElement }>).detail?.trigger);
    window.addEventListener('keydown', onKey);
    window.addEventListener('cmdk:open', onOpen);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('cmdk:open', onOpen);
    };
  }, [show, hide]);

  // Native close (Esc / backdrop / programmatic): restore focus
  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    const onClose = () => {
      setOpen(false);
      const el = returnFocus.current;
      if (el && document.contains(el)) el.focus();
    };
    d.addEventListener('close', onClose);
    return () => d.removeEventListener('close', onClose);
  }, []);

  // Keep the active option in view
  useEffect(() => {
    if (!open) return;
    document.getElementById(`${listId}-opt-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open, listId]);

  const runItem = async (item: CommandItem) => {
    if (item.run) {
      await item.run();
      setStatus(item.id === 'copy-email' ? 'Email copied to clipboard' : `${item.label} done`);
      if (item.id !== 'copy-email') hide();
      else setTimeout(hide, 700);
      return;
    }
    if (item.href) {
      hide();
      if (/^https?:/.test(item.href)) window.open(item.href, '_blank', 'noopener');
      else window.location.href = item.href;
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (results.length ? (a + 1) % results.length : 0)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (results.length ? (a - 1 + results.length) % results.length : 0)); }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
    else if (e.key === 'End') { e.preventDefault(); setActive(Math.max(0, results.length - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); const item = results[Math.min(active, results.length - 1)]; if (item) void runItem(item); }
  };

  let lastGroup: CommandGroup | null = null;

  return (
    <dialog
      ref={dialogRef}
      className="cmdk"
      aria-label="Search and commands"
      onClick={(e) => { if (e.target === dialogRef.current) hide(); }}
    >
      <div className="cmdk-panel">
        <div className="cmdk-search">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={results.length ? `${listId}-opt-${active}` : undefined}
            aria-label="Search sections, actions and posts"
            placeholder="Search sections, actions, posts…"
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActive(0); }}
            onKeyDown={onKeyDown}
          />
          <kbd aria-hidden="true">Esc</kbd>
        </div>

        <ul id={listId} role="listbox" aria-label="Results" className="cmdk-list">
          {results.map((item, i) => {
            const header = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            return (
              <li key={item.id} role="presentation">
                {header && <div className="cmdk-group" role="presentation" aria-hidden="true">{header}</div>}
                <div
                  id={`${listId}-opt-${i}`}
                  role="option"
                  aria-selected={i === active}
                  className="cmdk-option"
                  onMouseMove={() => setActive(i)}
                  onClick={() => void runItem(item)}
                >
                  <span className="cmdk-label">{item.label}</span>
                  {item.hint && <span className="cmdk-hint">{item.hint}</span>}
                  {item.href && /^https?:/.test(item.href) && <span className="cmdk-ext" aria-label="(opens in new tab)">↗</span>}
                </div>
              </li>
            );
          })}
        </ul>
        {results.length === 0 && <p className="cmdk-empty">No matches for “{query}”. Try “blog”, “email” or “dark”.</p>}

        <div className="cmdk-foot" aria-hidden="true">
          <span><kbd>↑</kbd><kbd>↓</kbd> move</span>
          <span><kbd>↵</kbd> open</span>
          <span><kbd>esc</kbd> close</span>
        </div>
        <p className="visually-hidden" role="status" aria-live="polite">
          {status || (open ? `${results.length} result${results.length === 1 ? '' : 's'}` : '')}
        </p>
      </div>
    </dialog>
  );
}
