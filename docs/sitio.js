// Interacciones de las páginas del sitio (todo menos el juego de la portada). Sin dependencias.
// Si este archivo no carga, todo el contenido sigue visible y navegable.
(() => {
  'use strict';
  const root = document.documentElement;
  root.classList.add('has-js');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Iconos pixel dibujados como rejillas (X = color del texto)
  function pxIcon(rows, scale = 2) {
    const w = rows[0].length, h = rows.length;
    let d = '';
    rows.forEach((row, y) => {
      for (let x = 0; x < w;) {
        if (row[x] !== 'X') { x++; continue; }
        let e = x;
        while (e < w && row[e] === 'X') e++;
        d += `M${x} ${y}h${e - x}v1H${x}z`;
        x = e;
      }
    });
    return `<svg width="${w * scale}" height="${h * scale}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true" focusable="false"><path fill="currentColor" d="${d}"/></svg>`;
  }
  const ICON = {
    close: pxIcon(['XX....XX', 'XXX..XXX', '.XXXXXX.', '..XXXX..', '..XXXX..', '.XXXXXX.', 'XXX..XXX', 'XX....XX']),
    prev: pxIcon(['...XX', '..XX.', '.XX..', 'XX...', '.XX..', '..XX.', '...XX'], 3),
    next: pxIcon(['XX...', '.XX..', '..XX.', '...XX', '..XX.', '.XX..', 'XX...'], 3),
    zoom: pxIcon(['XXX..XXX', 'X......X', 'X......X', '........', '........', 'X......X', 'X......X', 'XXX..XXX'])
  };

  // 1. Menú de navegación en celular: cierra con Escape, al tocar fuera o al elegir un enlace
  const menu = document.querySelector('[data-nav-menu]');
  if (menu) {
    const summary = menu.querySelector('summary');
    const sync = () => summary.setAttribute('aria-label', menu.open ? 'Cerrar menú de navegación' : 'Abrir menú de navegación');
    menu.addEventListener('toggle', sync);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && menu.open) { menu.open = false; summary.focus(); }
    });
    document.addEventListener('click', e => { if (menu.open && !menu.contains(e.target)) menu.open = false; });
    menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => { menu.open = false; }));
  }

  // 2. Contadores que suben al aparecer (el número final ya está en el HTML)
  const counters = Array.from(document.querySelectorAll('[data-count-to]'));
  if (counters.length && !reduced && 'IntersectionObserver' in window) {
    const run = el => {
      const target = parseInt(el.dataset.countTo, 10) || 0;
      const t0 = performance.now(), dur = 700 + Math.min(target, 60) * 8;
      el.classList.add('is-counting');
      const tick = now => {
        const k = Math.min(1, (now - t0) / dur);
        el.textContent = String(Math.round(target * (1 - Math.pow(1 - k, 3))));
        if (k < 1) requestAnimationFrame(tick);
        else { el.textContent = String(target); el.classList.remove('is-counting'); }
      };
      el.textContent = '0';
      requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(entries => {
      for (const en of entries) if (en.isIntersecting) { io.unobserve(en.target); run(en.target); }
    }, { threshold: 0.6 });
    counters.forEach(el => io.observe(el));
  }

  // 3. Catálogo: las tarjetas «se reparten» al cambiar de familia (el filtro lo aplica showcase.js)
  const filter = document.querySelector('[data-catalog-filter]');
  if (filter) {
    const bar = filter.closest('.catalog-bar') || filter;
    filter.addEventListener('click', e => {
      const pill = e.target.closest('[data-filter-family]');
      if (!pill) return;
      setTimeout(() => {
        const sections = Array.from(document.querySelectorAll('[data-family-section]')).filter(s => !s.hidden);
        const first = sections[0];
        if (first) {
          const barH = bar.getBoundingClientRect().height;
          const top = first.getBoundingClientRect().top + scrollY - barH - 8;
          if (scrollY > top + 4) scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
        }
        if (reduced) return;
        let i = 0;
        for (const sec of sections) {
          for (const card of sec.querySelectorAll('.case-card')) {
            card.classList.remove('is-dealt');
            card.style.setProperty('--i', String(Math.min(i++, 8)));
            void card.offsetWidth;
            card.classList.add('is-dealt');
          }
        }
      }, 0);
    });
  }

  // 4. Visor de imágenes en las fichas (teclado: flechas, Escape; táctil: deslizar)
  const shots = Array.from(document.querySelectorAll('.case-hero .frame img, .case-story .story-step img, .gallery-item .frame img'));
  if (shots.length && typeof HTMLDialogElement === 'function') {
    const all = shots.map(img => {
      const fig = img.closest('figure');
      const detail = fig?.querySelector('.caption-detail');
      const title = fig?.querySelector('.story-step strong, figcaption strong');
      const text = fig?.querySelector('.story-text');
      const caption = detail ? detail.textContent : [title?.textContent, text?.textContent].filter(Boolean).join('. ');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'zoom-btn';
      btn.setAttribute('aria-label', 'Ampliar imagen: ' + (img.alt || caption || 'captura del proyecto'));
      img.replaceWith(btn);
      btn.append(img);
      btn.insertAdjacentHTML('beforeend', `<span class="zoom-hint" aria-hidden="true">${ICON.zoom}</span>`);
      return { btn, src: img.currentSrc || img.src, alt: img.alt, caption, w: img.width, h: img.height };
    });
    // Una imagen repetida en la página (portada y recorrido) aparece una sola vez en el visor;
    // su botón abre la primera aparición.
    const firstOf = new Map();
    const opener = new Map();
    const items = [];
    for (const it of all) {
      const key = it.src.split('#')[0];
      if (!firstOf.has(key)) { firstOf.set(key, items.length); items.push(it); }
      opener.set(it.btn, firstOf.get(key));
    }

    const dlg = document.createElement('dialog');
    dlg.className = 'lightbox';
    dlg.setAttribute('aria-label', 'Visor de imágenes');
    dlg.innerHTML = `<div class="lb-stage"><img class="lb-img" alt=""></div>
      <div class="lb-bar">
        <button type="button" class="lb-btn" data-lb-prev aria-label="Imagen anterior">${ICON.prev}</button>
        <p class="lb-caption"><span class="lb-count" aria-live="polite"></span><span class="lb-text"></span></p>
        <button type="button" class="lb-btn" data-lb-next aria-label="Imagen siguiente">${ICON.next}</button>
      </div>
      <button type="button" class="lb-btn lb-close" data-lb-close aria-label="Cerrar visor">${ICON.close}</button>`;
    document.body.append(dlg);
    const big = dlg.querySelector('.lb-img');
    const count = dlg.querySelector('.lb-count');
    const text = dlg.querySelector('.lb-text');
    const prevBtn = dlg.querySelector('[data-lb-prev]');
    const nextBtn = dlg.querySelector('[data-lb-next]');
    let at = 0;
    const show = (i, dir = 0) => {
      at = (i + items.length) % items.length;
      const it = items[at];
      big.src = it.src;
      big.alt = it.alt;
      big.width = it.w;
      big.height = it.h;
      count.textContent = `${at + 1} / ${items.length}`;
      text.textContent = it.caption;
      const single = items.length < 2;
      prevBtn.hidden = nextBtn.hidden = single;
      if (dir && !reduced) {
        big.classList.remove('from-left', 'from-right');
        void big.offsetWidth;
        big.classList.add(dir > 0 ? 'from-right' : 'from-left');
      }
    };
    all.forEach(it => it.btn.addEventListener('click', () => {
      show(opener.get(it.btn));
      dlg.showModal();
      root.classList.add('lb-open');
      dlg.querySelector('[data-lb-close]').focus();
    }));
    prevBtn.addEventListener('click', () => show(at - 1, -1));
    nextBtn.addEventListener('click', () => show(at + 1, 1));
    dlg.querySelector('[data-lb-close]').addEventListener('click', () => dlg.close());
    let lastOpener = null;
    all.forEach(it => it.btn.addEventListener('click', () => { lastOpener = it.btn; }));
    dlg.addEventListener('close', () => { root.classList.remove('lb-open'); (lastOpener || items[at].btn).focus({ preventScroll: true }); });
    dlg.addEventListener('click', e => { if (e.target === dlg || e.target.classList.contains('lb-stage')) dlg.close(); });
    dlg.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(at - 1, -1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); show(at + 1, 1); }
    });
    let sx = null;
    dlg.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') sx = e.clientX; });
    dlg.addEventListener('pointercancel', () => { sx = null; });
    dlg.addEventListener('pointerup', e => {
      if (sx === null) return;
      const dx = e.clientX - sx;
      sx = null;
      if (Math.abs(dx) > 50) show(at + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    });
  }
})();
