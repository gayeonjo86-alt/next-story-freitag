// Interactions for the added sections: scroll reveals, chapter index, counters,
// keyword/dot toggles, campaign flow progress, symbol modes, key-visual hotspots, view cursor.
(() => {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  root.classList.add('px-js');

  // Reveal: stagger siblings a little so rows read left to right.
  const revealables = [...document.querySelectorAll('[data-px], .px-divider, .px-sym-stage, .px-lockup, .px-band, .px-tf-glyph')];
  revealables.forEach((el) => {
    const group = el.parentElement ? [...el.parentElement.children].filter((c) => c.hasAttribute('data-px')) : [];
    const i = group.indexOf(el);
    if (i > 0) el.style.setProperty('--px-delay', `${Math.min(i, 4) * 0.08}s`);
  });
  const reveal = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) entry.target.classList.add('is-in');
      else if (entry.target.matches('.px-divider, .px-sym-stage, .px-tf-glyph')) entry.target.classList.remove('is-in');
    });
  }, { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
  revealables.forEach((el) => reveal.observe(el));

  // Count-up numbers.
  const counter = new IntersectionObserver((entries, obs) => {
    entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      obs.unobserve(target);
      const end = Number(target.dataset.count);
      if (reduce.matches) { target.textContent = end; return; }
      const start = end - 60, t0 = performance.now(), dur = 1400;
      const step = (now) => {
        const k = Math.min(1, (now - t0) / dur);
        target.textContent = Math.round(start + (end - start) * (1 - (1 - k) ** 3));
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }, { threshold: 0.6 });
  document.querySelectorAll('[data-count]').forEach((el) => counter.observe(el));

  // Story number roll in the graphic elements.
  document.querySelectorAll('[data-roll]').forEach((el) => {
    let n = 1, timer = 0;
    const fig = el.closest('.px-el');
    const tick = () => { n = n % 999 + 1; el.textContent = `No. ${String(n).padStart(3, '0')}`; };
    fig.addEventListener('mouseenter', () => { if (!reduce.matches) timer = setInterval(tick, 90); });
    fig.addEventListener('mouseleave', () => { clearInterval(timer); n = 0; tick(); });
  });

  // Tap toggles for touch screens (hover covers desktop).
  const toggleOne = (selector) => {
    document.querySelectorAll(selector).forEach((btn) => btn.addEventListener('click', () => {
      const open = !btn.classList.contains('is-open');
      btn.parentElement.querySelectorAll(selector).forEach((b) => b.classList.remove('is-open'));
      btn.classList.toggle('is-open', open);
    }));
  };
  toggleOne('.px-kw');
  toggleOne('.px-dot');

  // Scroll-linked values: essence fill and campaign flow line.
  const fills = [...document.querySelectorAll('[data-px-fill]')];
  const flow = document.querySelector('[data-px-flow]');
  const flowItems = flow ? [...flow.children] : [];
  const progressOf = (el, from = 0.85, to = 0.35) => {
    const r = el.getBoundingClientRect();
    const k = (innerHeight * from - r.top) / (innerHeight * (from - to));
    return Math.max(0, Math.min(1, k));
  };
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    fills.forEach((el) => el.style.setProperty('--fill', reduce.matches ? 1 : progressOf(el).toFixed(3)));
    if (flow) {
      const p = reduce.matches ? 1 : progressOf(flow, 0.9, 0.4);
      flow.style.setProperty('--flow', p.toFixed(3));
      flowItems.forEach((li, i) => li.classList.toggle('is-on', p >= i / (flowItems.length - 1) - 0.001));
    }
    const max = document.documentElement.scrollHeight - innerHeight;
    root.style.setProperty('--lane-p', max > 0 ? (scrollY / max).toFixed(4) : 0);
    syncIndex();
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll);

  // Chapter index built from the chapter covers.
  const nav = document.querySelector('.px-index');
  const chapters = [['overview', 'OVERVIEW'], ['values', 'BRAND LANGUAGE'], ['campaign', 'CAMPAIGN & CONCEPT'], ['logo', 'LOGO & SYMBOL'], ['color', 'VISUAL GUIDE'], ['keyvisual', 'KEY VISUAL'], ['poster', 'CONTENTS & MOCKUP']];
  const covers = chapters.map(([id, title], i) => {
    const el = document.getElementById(id);
    return el && Object.assign(el, { pxNum: String(i + 1).padStart(2, '0'), pxTitle: title });
  }).filter(Boolean);
  const hero = document.getElementById('top');
  const closing = document.getElementById('closing');
  const links = covers.map((cover) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = `#${cover.id}`;
    a.innerHTML = `<span class="px-index-name"></span><span>${cover.pxNum}</span>`;
    a.querySelector('.px-index-name').textContent = cover.pxTitle;
    li.append(a);
    nav.querySelector('ol').append(li);
    return a;
  });
  nav.hidden = false;
  function syncIndex() {
    const mid = innerHeight * 0.5;
    let current = -1;
    covers.forEach((cover, i) => { if (cover.getBoundingClientRect().top <= mid) current = i; });
    links.forEach((a, i) => a.setAttribute('aria-current', String(i === current)));
    const heroOut = hero ? hero.getBoundingClientRect().bottom < mid : true;
    const beforeEnd = closing ? closing.getBoundingClientRect().top > mid : true;
    nav.classList.toggle('is-off', !(heroOut && beforeEnd));
  }

  // Key-visual hotspots, auto-advancing until the visitor picks one.
  const kv = document.querySelector('.px-kv');
  if (kv) {
    const hots = [...kv.querySelectorAll('.px-hot')];
    const panels = [...document.querySelectorAll('[data-kv-panel]')];
    let index = 1, timer = 0, auto = true, inView = false;
    const show = (i) => {
      index = i;
      hots.forEach((h, k) => h.classList.toggle('is-on', k === i));
      panels.forEach((p, k) => { p.hidden = k !== i; });
    };
    const sync = () => {
      clearInterval(timer);
      if (auto && inView && !reduce.matches) timer = setInterval(() => show((index + 1) % hots.length), 4200);
    };
    hots.forEach((h, i) => h.addEventListener('click', () => { auto = false; show(i); sync(); }));
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; sync(); }, { threshold: 0.3 }).observe(kv);
  }

  // "VIEW" cursor over zoomable images (mouse only).
  const cursor = document.querySelector('.px-cursor');
  if (cursor && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    root.classList.add('px-cursor-on');
    let x = 0, y = 0, cx = 0, cy = 0, raf = 0;
    const follow = () => {
      cx += (x - cx) * 0.22; cy += (y - cy) * 0.22;
      cursor.style.transform = `translate(${cx}px, ${cy}px)`;
      raf = Math.abs(x - cx) + Math.abs(y - cy) > 0.5 ? requestAnimationFrame(follow) : 0;
    };
    addEventListener('pointermove', (e) => {
      x = e.clientX; y = e.clientY;
      if (reduce.matches) { cx = x; cy = y; cursor.style.transform = `translate(${x}px, ${y}px)`; }
      else if (!raf) raf = requestAnimationFrame(follow);
      cursor.classList.toggle('is-on', !!e.target.closest?.('[data-zoom]'));
    }, { passive: true });
    document.addEventListener('pointerleave', () => cursor.classList.remove('is-on'));
    document.querySelector('.image-dialog')?.addEventListener('close', () => cursor.classList.remove('is-on'));
  }

  // From truck to bag: scroll position drives every part of the drawing.
  const jt = document.getElementById('journey');
  if (jt) {
    const q = (sel) => jt.querySelector(sel);
    const truck = q('.jt-truck'), tarp = q('.jt-tarp'), bag = q('.jt-bag');
    const pieces = [...jt.querySelectorAll('.jt-piece')].map((g) => {
      const [rx, ry] = g.dataset.r.split(',').map(Number);
      const end = g.dataset.piece === 'body' ? [650, 400] : [650, 378];
      return { g, rx, ry, end, push: g.dataset.piece === 'body' ? 36 : -36 };
    });
    const steps = [...jt.querySelectorAll('.jt-steps li')];
    const cuts = [0, 0.16, 0.34, 0.5, 0.66, 0.84, 1];
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
    const seg = (p, a, b) => ease(Math.max(0, Math.min(1, (p - a) / (b - a))));
    const mix = (a, b, t) => a + (b - a) * t;
    const set = (k, v) => jt.style.setProperty(k, v.toFixed(3));
    const draw = (p) => {
      set('--jp', p);
      set('--road', seg(p, 0.02, 0.14));
      set('--lane', -p * 2600);
      set('--road-dim', 1 - 0.75 * seg(p, 0.36, 0.46) + 0.75 * seg(p, 0.86, 0.94));
      // Truck: drives in, stops, then leaves without its tarp.
      const tx = mix(-900, 363, seg(p, 0.12, 0.3)) + mix(0, 1400, seg(p, 0.4, 0.52));
      const ty = 424;
      truck.setAttribute('transform', `translate(${tx} ${ty})`);
      set('--wear', 0.15 + 0.85 * seg(p, 0.18, 0.32));
      // Tarp: rides on the trailer, then lifts off and lays flat.
      const lift = seg(p, 0.34, 0.46);
      const s = mix(1, 1.3, lift);
      const ox = mix(Math.min(tx, 363) + 10, 410, lift), oy = mix(ty + 10, 140, lift);
      const cut = seg(p, 0.5, 0.6), sep = seg(p, 0.6, 0.66), sew = seg(p, 0.68, 0.82);
      tarp.setAttribute('transform', `translate(${ox} ${oy}) scale(${s})`);
      tarp.style.opacity = String(1 - Math.max(0.8 * sep, sew));
      set('--cut', cut * (1 - sew));
      set('--pieces', p >= 0.5 ? 1 : 0);
      pieces.forEach(({ g, rx, ry, end, push }) => {
        const px0 = ox + push * sep, py0 = oy;
        const k = mix(s, 1, sew);
        const x = mix(px0, end[0] - rx, sew), y = mix(py0, end[1] - ry, sew);
        g.setAttribute('transform', `translate(${x} ${y}) scale(${k})`);
      });
      set('--sew', seg(p, 0.74, 0.86));
      set('--next', seg(p, 0.88, 0.96));
      const grow = mix(1, 1.45, seg(p, 0.84, 0.94));
      bag.setAttribute('transform', `translate(${-40 * seg(p, 0.9, 0.98)} ${-30 * seg(p, 0.84, 0.94)}) translate(800 500) scale(${grow}) translate(-800 -500)`);
      jt.classList.toggle('is-final', p > 0.9 && !reduce.matches);
      const idx = Math.max(0, cuts.findIndex((c, i) => p >= c && p < (cuts[i + 1] ?? 2)));
      steps.forEach((li, i) => li.classList.toggle('is-on', i === Math.min(idx, steps.length - 1)));
    };
    let jtTick = false;
    const jtUpdate = () => {
      jtTick = false;
      const r = jt.getBoundingClientRect();
      const p = reduce.matches ? 1 : Math.max(0, Math.min(1, -r.top / (r.height - innerHeight)));
      draw(p);
    };
    addEventListener('scroll', () => { if (!jtTick) { jtTick = true; requestAnimationFrame(jtUpdate); } }, { passive: true });
    addEventListener('resize', jtUpdate);
    jtUpdate();
  }

  // Keyword roll: one word at a time slides into the blue bar.
  const roll = document.querySelector('.hs-roll-list');
  if (roll) {
    const words = [...roll.children];
    words.forEach((w) => roll.append(w.cloneNode(true)));
    words.forEach((w) => roll.append(w.cloneNode(true)));
    const all = [...roll.children];
    let i = words.length, rollTimer = 0;
    const place = (animate) => {
      roll.style.transition = animate ? '' : 'none';
      roll.style.translate = `0 calc(var(--row) * ${2 - i})`;
      all.forEach((w, k) => w.classList.toggle('is-mid', k === i));
    };
    place(false);
    const step = () => {
      i += 1; place(true);
      if (i >= words.length * 2) setTimeout(() => { i -= words.length; place(false); }, 820);
    };
    new IntersectionObserver(([e]) => {
      clearInterval(rollTimer);
      if (e.isIntersecting && !reduce.matches) rollTimer = setInterval(step, 1500);
    }).observe(roll);
  }

  onScroll();
})();

// Typeface glyph cycle: outline draws, points appear, next glyph.
(() => {
  const boxes = [...document.querySelectorAll('[data-tf-cycle]')];
  if (!boxes.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const vis = new Set();
  const io = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? vis.add(e.target) : vis.delete(e.target))), { threshold: 0.2 });
  boxes.forEach((b) => io.observe(b));
  setInterval(() => {
    vis.forEach((box) => {
      const gs = [...box.querySelectorAll('.tf-g')];
      const i = gs.findIndex((g) => g.classList.contains('is-on'));
      gs[i].classList.remove('is-on');
      gs[(i + 1) % gs.length].classList.add('is-on');
    });
  }, 2600);
})();

// Instagram story reel: play the headline motion only while visible.
(() => {
  const reel = document.querySelector('[data-ig-reel]');
  if (!reel) return;
  new IntersectionObserver(([e]) => reel.classList.toggle('is-play', e.isIntersecting), { threshold: 0.15 }).observe(reel);
})();

// Lockup: logo explorations flick through type styles, then rest on Anton.
(() => {
  const box = document.querySelector('[data-lockup-cycle]');
  if (!box || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const N = 13; let v = 0; let t = null; let n = 0;
  const tick = () => {
    n += 1;
    if (n % 20 === 0) { v = 0; box.dataset.v = 0; t = setTimeout(tick, 1600); return; }
    v = 1 + ((v) % (N - 1)); box.dataset.v = v; t = setTimeout(tick, 140);
  };
  new IntersectionObserver(([e]) => { clearTimeout(t); if (e.isIntersecting) { n = 0; t = setTimeout(tick, 900); } else { box.dataset.v = 0; } }, { threshold: 0.3 }).observe(box);
})();

// Poster: frames start empty and fill one after another while the wall scrolls by.
(() => {
  const wall = document.querySelector('[data-poster-fill]');
  if (!wall) return;
  const fills = [...wall.querySelectorAll('.pw-fill')];
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { fills.forEach((f) => f.style.setProperty('--fill', 1)); return; }
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const ease = (t) => 1 - (1 - t) ** 3;
  let raf = 0;
  const render = () => {
    raf = 0;
    const r = wall.getBoundingClientRect(); const vh = innerHeight;
    // 0 when the frames reach the bottom of the screen, 1 when they reach the upper third.
    const frameTop = r.top + r.height * .27;
    const p = clamp((vh * .95 - frameTop) / (vh * .75));
    fills.forEach((f, i) => f.style.setProperty('--fill', ease(clamp(p * 1.8 - i * .4)).toFixed(4)));
  };
  const req = () => { if (!raf) raf = requestAnimationFrame(render); };
  addEventListener('scroll', req, { passive: true }); addEventListener('resize', req); render();
})();

// Instagram feed: phone swings in from the right, headline wipes in line by line.
(() => {
  const row = document.querySelector('[data-ig-feed]');
  if (!row || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const ease = (t) => 1 - (1 - t) ** 3;
  let raf = 0;
  const render = () => {
    raf = 0;
    const r = row.getBoundingClientRect(); const vh = innerHeight;
    const p = clamp((vh * 1.0 - r.top) / (vh * .8));
    row.style.setProperty('--tp', ease(clamp(p * 1.3)).toFixed(4));
    row.style.setProperty('--t1', ease(clamp(p * 1.8 - .45)).toFixed(4));
    row.style.setProperty('--t2', ease(clamp(p * 1.8 - .75)).toFixed(4));
  };
  const req = () => { if (!raf) raf = requestAnimationFrame(render); };
  addEventListener('scroll', req, { passive: true }); addEventListener('resize', req); render();
})();

// Colour system: rows wipe in, wheel spins into place.
(() => {
  const els = document.querySelectorAll('[data-cs], [data-cs-wheel]');
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { threshold: .2 });
  els.forEach((el) => io.observe(el));
})();

// Colour system v3 + goods flat-lay entrances.
(() => {
  const els = document.querySelectorAll('[data-cs2], [data-gd]');
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { threshold: .15 });
  els.forEach((el) => io.observe(el));
})();

// Web: scale the Studio Display stage and play the site scroll while visible.
(() => {
  const sd = document.querySelector('.sd'); const stage = sd && sd.querySelector('[data-sd]');
  if (!stage) return;
  // Map the 1000x625 site screen onto the display's screen corners (image px, 1080x820 base).
  const screen = stage.querySelector('.sd-screen');
  const quad = [[277, 61], [779, 68], [779, 417], [277, 377]];
  const solve = (A, b) => { const n = b.length; for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]]; for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; } } const x = new Array(n); for (let i = n - 1; i >= 0; i--) { let t = b[i]; for (let c = i + 1; c < n; c++) t -= A[i][c] * x[c]; x[i] = t / A[i][i]; } return x; };
  const fit = () => {
    const k = sd.clientWidth / 1080; const W = 1000; const H = 625;
    const src = [[0, 0], [W, 0], [W, H], [0, H]]; const A = []; const b = [];
    src.forEach(([x, y], i) => { const [u, v] = [quad[i][0] * k, quad[i][1] * k]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); });
    const [a, c, e, d, f, g, h, i2] = solve(A, b);
    screen.style.setProperty('--sd-m', `matrix3d(${a},${d},0,${h},${c},${f},0,${i2},0,0,1,0,${e},${g},0,1)`);
  };
  new ResizeObserver(fit).observe(sd); fit();
  new IntersectionObserver(([e]) => sd.classList.toggle('is-playing', e.isIntersecting), { threshold: .2 }).observe(sd);
})();

// Brand Strategy: each Market → Difference arrow draws with scroll.
(() => {
  const row = document.querySelector('[data-hs-arrows]');
  if (!row || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const spans = [...row.children]; const clamp = (v) => Math.max(0, Math.min(1, v));
  let raf = 0;
  const render = () => {
    raf = 0; const r = row.getBoundingClientRect(); const vh = innerHeight;
    const p = clamp((vh * .9 - r.top) / (vh * .45));
    spans.forEach((s, i) => s.style.setProperty('--d', clamp(p * 1.6 - i * .3).toFixed(3)));
  };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(render); }, { passive: true }); render();
})();

/* Brand Essence / Slogan: once the block comes into view, its text types itself in left to right. */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const split = el => {
    const text = el.textContent;
    el.setAttribute('aria-label', text);
    el.textContent = '';
    const chars = [...text].map(ch => {
      const s = document.createElement('span');
      s.className = 'ty-c'; s.textContent = ch; s.setAttribute('aria-hidden', 'true');
      el.appendChild(s); return s;
    });
    const caret = document.createElement('span');
    caret.className = 'ty-caret'; caret.setAttribute('aria-hidden', 'true');
    el.prepend(caret);
    return { el, chars, caret };
  };
  const reset = it => { it.chars.forEach(c => c.classList.remove('on')); it.el.prepend(it.caret); it.el.classList.remove('is-typing'); };
  const type = (it, step, done) => {
    let n = 0;
    it.el.classList.add('is-typing');
    const next = () => {
      if (n >= it.chars.length) { it.el.classList.remove('is-typing'); it.timer = 0; done && done(); return; }
      it.chars[n].classList.add('on'); it.chars[n].after(it.caret); n++;
      it.timer = setTimeout(next, step);
    };
    it.timer = setTimeout(next, 260);
  };
  document.querySelectorAll('.hs-essence, .hs-slogan').forEach(block => {
    const big = block.querySelector('[data-type][class*="-big"]');
    const sub = block.querySelector('[data-type]:not([class*="-big"])');
    if (!big) return;
    const a = split(big), b = sub && split(sub);
    const stop = () => [a, b].forEach(it => { if (it) { clearTimeout(it.timer); it.timer = 0; reset(it); } });
    let played = false;
    // Plays once per visit: it does not loop, but after the block fully leaves the screen
    // (scrolling past it or back up) it plays again the next time it comes into view.
    new IntersectionObserver(([e]) => {
      if (e.intersectionRatio >= .45 && !played) {
        played = true;
        type(a, 95, () => b && type(b, 55));
      } else if (!e.isIntersecting) {
        played = false; stop();
      }
    }, { threshold: [0, .45] }).observe(block);
  });
})();
