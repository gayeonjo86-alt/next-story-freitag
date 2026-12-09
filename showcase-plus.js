// Interactions for the added sections: scroll reveals, chapter index, counters,
// keyword/dot toggles, campaign flow progress, symbol modes, key-visual hotspots, view cursor.
(() => {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  root.classList.add('px-js');

  // Reveal: stagger siblings a little so rows read left to right.
  const revealables = [...document.querySelectorAll('[data-px], .px-divider, .px-sym-stage, .px-lockup')];
  revealables.forEach((el) => {
    const group = el.parentElement ? [...el.parentElement.children].filter((c) => c.hasAttribute('data-px')) : [];
    const i = group.indexOf(el);
    if (i > 0) el.style.setProperty('--px-delay', `${Math.min(i, 4) * 0.08}s`);
  });
  const reveal = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) entry.target.classList.add('is-in');
      else if (entry.target.matches('.px-divider, .px-sym-stage')) entry.target.classList.remove('is-in');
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

  // Symbol system modes.
  const stage = document.querySelector('.px-sym-stage');
  if (stage) {
    const tabs = [...stage.querySelectorAll('[role="tab"]')];
    tabs.forEach((tab) => tab.addEventListener('click', () => {
      stage.dataset.mode = tab.dataset.mode;
      tabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
    }));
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

  onScroll();
})();
