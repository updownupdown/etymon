import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

export interface PagerTab {
  id: string;
  node: React.ReactNode;
}

interface WordPagerProps {
  word: string;
  bar: React.ReactNode;
  sub: React.ReactNode;
  tabs: PagerTab[];
  /** Tab to start on, for coming back to a word. */
  startTab?: string;
  onTab: (id: string) => void;
  /** Hands the parent a way to open a tab. */
  goRef: React.MutableRefObject<((id: string) => void) | null>;
}

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const BAR = 54;

/**
 * The word page's frame: the big word, the tab row and one scrolling panel per tab. A finger swipes with
 * the browser's own scrolling, so vertical scrolling and Android's Back gesture stay the system's. A mouse
 * can drag. The big word shrinks into the bar on scrolling or on moving to another tab.
 */
export const WordPager: React.FC<WordPagerProps> = ({ word, bar, sub, tabs, startTab, onTab, goRef }) => {
  const [at, setAt] = useState(() => Math.max(0, tabs.findIndex((t) => t.id === startTab)));
  const frame = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const big = useRef<HTMLHeadingElement>(null);
  const subRef = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLElement>(null);
  const pager = useRef<HTMLDivElement>(null);
  const size = useRef({ head: 0, scale: 1 });
  const atRef = useRef(at);
  const tabIds = tabs.map((t) => t.id).join('|');
  const solo = tabs.length < 2;

  const step = () => {
    const c = pager.current?.children;
    return c && c.length > 1 ? (c[1] as HTMLElement).offsetLeft - (c[0] as HTMLElement).offsetLeft : pager.current?.clientWidth || 1;
  };

  /** Everything that follows the finger. Reads scroll positions and writes styles, with no React render. */
  const layout = useCallback(() => {
    const pg = pager.current;
    const f = frame.current;
    if (!pg || !f || !big.current || !subRef.current) return;
    const panels = Array.from(pg.children) as HTMLElement[];
    const x = clamp(pg.scrollLeft / step(), 0, panels.length - 1);
    const i = Math.floor(x + 0.001);
    const part = Math.max(0, x - i);
    const H = size.current.head;
    const open = (j: number) => (j === 0 ? clamp(H - panels[0].scrollTop, 0, H) : 0);
    const a = lerp(open(i), i + 1 < panels.length ? open(i + 1) : open(i), part);
    const t = H ? a / H : 1;
    f.style.setProperty('--a', `${a}px`);
    const big0 = size.current.scale;
    // Folded, the word is 23px high and stands beside the Home button.
    const small = 23 / 52;
    big.current.style.transform = `translate(${lerp(window.innerWidth > 768 ? 22 : 50, 22, t)}px, ${lerp(14.5, BAR, t)}px) scale(${lerp(Math.min(small, big0), big0, t)})`;
    subRef.current.style.opacity = String(clamp(t * 1.8 - 0.8, 0, 1));
    subRef.current.style.transform = `translateY(${(t - 1) * 46}px)`;
    subRef.current.style.visibility = t < 0.45 ? 'hidden' : 'visible';
    f.classList.toggle('lifted', a < 2 && (panels[Math.round(x)]?.scrollTop ?? 0) > (Math.round(x) ? 4 : H + 4));
    const btns = row.current?.querySelectorAll<HTMLElement>('[role=tab]');
    if (btns && btns.length > 1 && line.current) {
      const p = btns[i];
      const q = btns[i + 1] ?? p;
      line.current.style.width = `${lerp(p.offsetWidth, q.offsetWidth, part) - 22}px`;
      line.current.style.transform = `translateX(${lerp(p.offsetLeft, q.offsetLeft, part) + 11}px)`;
    }
  }, []);

  const measure = useCallback(() => {
    if (!head.current || !big.current || !frame.current) return;
    const room = frame.current.clientWidth - 44;
    const natural = big.current.offsetWidth;
    size.current.scale = natural > room ? room / natural : 1;
    head.current.style.setProperty('--word-h', `${Math.round(60 * Math.max(0.62, size.current.scale))}px`);
    size.current.head = head.current.offsetHeight;
    frame.current.style.setProperty('--head', `${size.current.head}px`);
    layout();
  }, [layout]);

  useLayoutEffect(() => {
    const i = Math.max(0, tabs.findIndex((t) => t.id === startTab));
    atRef.current = i;
    setAt(i);
    measure();
    pager.current?.scrollTo({ left: i * step(), behavior: 'instant' });
    layout();
    // A new word starts here; a tab that arrives late must not move the reader.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word]);

  useLayoutEffect(() => {
    measure();
  }, [tabIds, sub, measure]);

  useEffect(() => {
    let width = pager.current?.clientWidth;
    const ro = new ResizeObserver(() => {
      measure();
      if (pager.current && pager.current.clientWidth !== width) {
        width = pager.current.clientWidth;
        pager.current.scrollTo({ left: atRef.current * step(), behavior: 'instant' });
      }
    });
    if (pager.current) ro.observe(pager.current);
    let live = true;
    void document.fonts?.ready.then(() => live && measure());
    return () => {
      live = false;
      ro.disconnect();
    };
  }, [measure]);

  const go = useCallback((i: number) => {
    pager.current?.scrollTo({ left: i * step(), behavior: calm() ? 'instant' : 'smooth' });
  }, []);

  goRef.current = (id) => {
    const i = tabs.findIndex((t) => t.id === id);
    if (i >= 0) go(i);
  };

  const onPagerScroll = () => {
    layout();
    const i = clamp(Math.round((pager.current?.scrollLeft ?? 0) / step()), 0, tabs.length - 1);
    if (i !== atRef.current) {
      atRef.current = i;
      setAt(i);
      onTab(tabs[i].id);
      const b = row.current?.querySelectorAll<HTMLElement>('[role=tab]')[i];
      if (b && row.current && row.current.scrollWidth > row.current.clientWidth + 2) {
        row.current.scrollTo({ left: b.offsetLeft - 90, behavior: calm() ? 'instant' : 'smooth' });
      }
    }
  };

  // Dragging with a mouse
  const drag = useRef<{ x: number; left: number; at: number; t: number; d: number; moved: boolean } | null>(null);
  const swallow = useRef(false);
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const m = drag.current;
      const pg = pager.current;
      if (!m || !pg) return;
      m.d = e.clientX - m.x;
      if (!m.moved && Math.abs(m.d) > 6) {
        m.moved = true;
        pg.classList.add('dragging');
      }
      if (m.moved) pg.scrollLeft = m.left - m.d;
    };
    const up = () => {
      const m = drag.current;
      const pg = pager.current;
      drag.current = null;
      if (!m?.moved || !pg) return;
      swallow.current = true;
      window.setTimeout(() => (swallow.current = false), 0);
      const far = Math.abs(m.d) > pg.clientWidth * 0.22 || (Math.abs(m.d) > 36 && Date.now() - m.t < 300);
      go(clamp(m.at + (far ? -Math.sign(m.d) : 0), 0, pg.children.length - 1));
      window.setTimeout(() => pg.classList.remove('dragging'), calm() ? 0 : 420);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [go]);

  return (
    <div className={`wp ${solo ? 'wp-solo' : ''}`} ref={frame}>
      <div className="wp-top">
        <div className="wp-bar">{bar}</div>
        <div className="wp-head" ref={head}>
          <h1 className="wp-word" ref={big}>
            {word}
          </h1>
          <div className="wp-sub" ref={subRef}>
            {sub}
          </div>
        </div>
        {!solo && (
          <div
            className="wp-tabs"
            role="tablist"
            aria-label={`About “${word}”`}
            ref={row}
            onKeyDown={(e) => {
              const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
              if (!d) return;
              e.preventDefault();
              const i = clamp(at + d, 0, tabs.length - 1);
              go(i);
              row.current?.querySelectorAll<HTMLElement>('[role=tab]')[i]?.focus({ preventScroll: true });
            }}
          >
            {tabs.map((t, i) => (
              <button key={t.id} type="button" role="tab" id={`wp-tab-${t.id}`} aria-controls={`wp-panel-${t.id}`} aria-selected={i === at} tabIndex={i === at ? 0 : -1} onClick={() => go(i)}>
                {t.id}
              </button>
            ))}
            <i className="wp-line" ref={line} aria-hidden="true" />
          </div>
        )}
      </div>
      <div
        className="wp-pager"
        ref={pager}
        onScroll={(e) => e.target === pager.current && onPagerScroll()}
        onDragStart={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (e.pointerType !== 'mouse' || e.button !== 0 || solo) return;
          // Text can still be selected in the dictionary's note.
          if ((e.target as HTMLElement).closest('input, textarea, .wp-note')) return;
          drag.current = { x: e.clientX, left: pager.current!.scrollLeft, at: atRef.current, t: Date.now(), d: 0, moved: false };
        }}
        onClickCapture={(e) => {
          if (!swallow.current) return;
          swallow.current = false;
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        {tabs.map((t, i) => (
          <section
            key={t.id}
            className="wp-panel"
            role={solo ? undefined : 'tabpanel'}
            id={`wp-panel-${t.id}`}
            aria-labelledby={solo ? undefined : `wp-tab-${t.id}`}
            data-tab={t.id}
            inert={i !== at}
            onScroll={layout}
          >
            <div className="wp-in">{t.node}</div>
          </section>
        ))}
      </div>
    </div>
  );
};
