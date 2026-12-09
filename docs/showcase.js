(() => {
  'use strict';
  document.documentElement.classList.add('has-js');

  // 1. Filtro progresivo por familias en proyectos.html (sin romper anclas sin JS)
  const catalogFilter = document.querySelector('[data-catalog-filter]');
  if (catalogFilter) {
    const buttons = Array.from(catalogFilter.querySelectorAll('[data-filter-family]'));
    const sections = Array.from(document.querySelectorAll('[data-family-section]'));
    const status = document.querySelector('[data-catalog-status]');
    if (buttons.length && sections.length) {
      const applyFilter = (fam, announce = true) => {
        let count = 0;
        for (const sec of sections) {
          const show = fam === 'todos' || sec.dataset.familySection === fam;
          sec.hidden = !show;
          if (show) count += sec.querySelectorAll('.case-card').length;
        }
        for (const btn of buttons) {
          const active = btn.dataset.filterFamily === fam;
          btn.classList.toggle('is-active', active);
          btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        }
        if (announce && status) {
          status.textContent = fam === 'todos'
            ? `Mostrando las cuatro familias (${count} proyectos).`
            : `Filtro activo: ${count} proyectos en la familia seleccionada.`;
        }
      };
      for (const btn of buttons) {
        btn.addEventListener('click', ev => {
          ev.preventDefault();
          applyFilter(btn.dataset.filterFamily || 'todos');
        });
      }
    }
  }

  // 2. Botón secundario opcional para copiar correo comercial con alternativa manual
  for (const copyBtn of document.querySelectorAll('[data-copy-email]')) {
    copyBtn.hidden = false;
    copyBtn.addEventListener('click', async () => {
      const addr = copyBtn.dataset.copyEmail || '';
      const msg = copyBtn.parentElement?.querySelector('[data-copy-feedback]');
      try {
        await navigator.clipboard.writeText(addr);
        if (msg) msg.textContent = 'Correo copiado al portapapeles.';
      } catch {
        if (msg) msg.textContent = 'Selecciona y copia la dirección escrita abajo.';
      }
    });
  }

  // 3. Estudio jugable en portada (index.html)
  const studioRoot = document.querySelector('[data-studio]');
  if (!studioRoot) return;

  const viewport = studioRoot.querySelector('[data-studio-viewport]');
  const canvas = studioRoot.querySelector('[data-studio-canvas]');
  const exploreBtns = Array.from(document.querySelectorAll('[data-action="enter-garden"]'));
  const titleActions = document.querySelector('[data-game-start]');
  const menuBtn = studioRoot.querySelector('[data-game-menu]');
  const exitBtn = studioRoot.querySelector('[data-action="exit-studio"]');
  const entranceBtn = studioRoot.querySelector('[data-action="return-entrance"]');
  const proxBtn = studioRoot.querySelector('[data-proximity-prompt]');
  const proxKey = studioRoot.querySelector('[data-proximity-key]');
  const proxLabel = studioRoot.querySelector('[data-proximity-label]');
  const zoneBadge = studioRoot.querySelector('[data-zone-badge]');
  const liveStatus = studioRoot.querySelector('[data-studio-status]');
  const fallbackNote = studioRoot.querySelector('[data-canvas-fallback]');
  const message = studioRoot.querySelector('[data-studio-message]');
  const messageTitle = message.querySelector('[data-message-title]');
  const messageBody = message.querySelector('[data-message-body]');
  const messageFull = message.querySelector('[data-message-full]');
  const messageNext = message.querySelector('[data-message-next]');
  const messageNextLabel = message.querySelector('[data-message-next-label]');
  const messageLink = message.querySelector('[data-message-link]');
  const discoverCount = studioRoot.querySelector('[data-discover-count]');
  const discoverToast = studioRoot.querySelector('[data-discover-toast]');
  const stick = studioRoot.querySelector('[data-joystick]');
  const mobileBackBtn = studioRoot.querySelector('[data-action="mobile-back"]');
  const mobileInteractBtn = studioRoot.querySelector('[data-action="mobile-interact"]');

  const modalBackdrop = document.querySelector('[data-studio-modals]');
  const modals = modalBackdrop ? Array.from(modalBackdrop.querySelectorAll('[data-modal-id]')) : [];

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = motionQuery.matches;
  let world = null;
  let loadingWorld = null;
  let exploring = false;
  let activeModal = null;
  let lastTrigger = null;
  let exploreTrigger = null;
  let messageTrigger = null;
  let inertWhileModal = [];

  // Caché de estado DOM para escribir únicamente cuando cambia el contenido real
  let cachedZoneText = zoneBadge?.textContent || '';
  let cachedProxHidden = proxBtn ? proxBtn.hidden : true;
  let cachedProxLabel = proxLabel?.textContent || '';
  let cachedProxKey = proxKey?.textContent || '';
  let cachedInteractDisabled = mobileInteractBtn ? mobileInteractBtn.disabled : true;
  let cachedInteractAria = mobileInteractBtn?.getAttribute('aria-label') || 'Interactuar';
  let cachedAnnounce = '';

  const ZONE_NAMES = {
    jardin: 'Jardín',
    taller: 'Taller · Servicios y proceso',
    galeria: 'Galería · Vitrinas'
  };

  const announce = text => {
    if (liveStatus && text !== cachedAnnounce) {
      cachedAnnounce = text;
      liveStatus.textContent = text;
    }
  };

  function syncProximityDom(info) {
    const label = info?.station?.actionLabel || '';
    const keyText = info?.touch ? 'A' : 'E';
    const shouldHide = !label;
    const shouldDisable = !label;
    const nextAria = label ? 'Interactuar: ' + label : 'Interactuar';

    if (proxBtn && cachedProxHidden !== shouldHide) {
      cachedProxHidden = shouldHide;
      proxBtn.hidden = shouldHide;
    }
    if (label && proxLabel && cachedProxLabel !== label) {
      cachedProxLabel = label;
      proxLabel.textContent = label;
    }
    if (label && proxKey && cachedProxKey !== keyText) {
      cachedProxKey = keyText;
      proxKey.textContent = keyText;
    }
    if (mobileInteractBtn && cachedInteractDisabled !== shouldDisable) {
      cachedInteractDisabled = shouldDisable;
      mobileInteractBtn.disabled = shouldDisable;
    }
    if (mobileInteractBtn && cachedInteractAria !== nextAria) {
      cachedInteractAria = nextAria;
      mobileInteractBtn.setAttribute('aria-label', nextAria);
    }
  }

  function loadPanelImages(panel) {
    for (const img of panel.querySelectorAll('img[data-deferred-src]')) {
      if (img.closest('[hidden]')) continue;
      img.src = img.dataset.deferredSrc;
      img.removeAttribute('data-deferred-src');
    }
  }

  // Navegación por flechas en la pantalla de título RPG
  if (titleActions) {
    const titleBtns = () => Array.from(titleActions.querySelectorAll('.enter-btn, .quick-link')).filter(b => b.offsetParent !== null);
    titleActions.addEventListener('keydown', ev => {
      const list = titleBtns();
      const idx = list.indexOf(document.activeElement);
      if (idx < 0) return;
      let next = -1;
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') next = (idx + 1) % list.length;
      else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') next = (idx - 1 + list.length) % list.length;
      else if (ev.key === 'Home') next = 0;
      else if (ev.key === 'End') next = list.length - 1;
      if (next >= 0) {
        ev.preventDefault();
        list[next].focus();
      }
    });
  }

  // Carrusel de historia dentro de cada vitrina: una imagen a la vez, con contador anunciado.
  for (const story of document.querySelectorAll('[data-story]')) {
    const steps = Array.from(story.querySelectorAll('.story-step'));
    const prev = story.querySelector('[data-story-prev]');
    const next = story.querySelector('[data-story-next]');
    const count = story.querySelector('[data-story-count]');
    if (!steps.length) continue;
    story.classList.add('is-stepper');
    let index = 0;
    const show = i => {
      index = Math.max(0, Math.min(steps.length - 1, i));
      steps.forEach((step, k) => { step.hidden = k !== index; });
      if (count) count.textContent = (index + 1) + ' / ' + steps.length;
      if (prev) prev.disabled = index === 0;
      if (next) next.disabled = index === steps.length - 1;
      const modal = story.closest('[data-modal-id]');
      if (modal && modal === activeModal) loadPanelImages(modal);
    };
    story._showStep = show;
    prev?.addEventListener('click', () => show(index - 1));
    next?.addEventListener('click', () => show(index + 1));
    story.addEventListener('keydown', ev => {
      if (ev.key === 'ArrowRight') { ev.preventDefault(); show(index + 1); next?.disabled ? prev?.focus() : next?.focus(); }
      else if (ev.key === 'ArrowLeft') { ev.preventDefault(); show(index - 1); prev?.disabled ? next?.focus() : prev?.focus(); }
    });
    show(0);
  }

  // Gestión de pestañas accesibles dentro de los paneles del estudio (Taller y Galería)
  function activateTab(container, tabValue) {
    const tabs = Array.from(container.querySelectorAll('[role="tab"]'));
    for (const t of tabs) {
      const sel = t.dataset.tabTarget === tabValue;
      t.setAttribute('aria-selected', sel ? 'true' : 'false');
      t.tabIndex = sel ? 0 : -1;
      t.classList.toggle('is-active', sel);
    }
    for (const panel of container.querySelectorAll('[data-tab-panel]')) {
      panel.hidden = panel.dataset.tabPanel !== tabValue;
    }
    const gallery = container.querySelector('#panel-galeria');
    if (gallery) {
      gallery.setAttribute('aria-labelledby', 'tab-galeria-' + tabValue);
      for (const card of gallery.querySelectorAll('[data-family]')) {
        card.hidden = tabValue !== 'todos' && card.dataset.family !== tabValue;
      }
    }
    if (container === activeModal) loadPanelImages(container);
  }

  for (const modal of modals) {
    const tablists = Array.from(modal.querySelectorAll('[role="tablist"]'));
    for (const list of tablists) {
      const tabs = Array.from(list.querySelectorAll('[role="tab"]'));
      list.addEventListener('click', ev => {
        const tab = ev.target.closest('[role="tab"]');
        if (tab) activateTab(modal, tab.dataset.tabTarget);
      });
      list.addEventListener('keydown', ev => {
        const idx = tabs.indexOf(document.activeElement);
        if (idx < 0) return;
        let next = -1;
        if (ev.key === 'ArrowRight') next = (idx + 1) % tabs.length;
        else if (ev.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
        else if (ev.key === 'Home') next = 0;
        else if (ev.key === 'End') next = tabs.length - 1;
        if (next >= 0) {
          ev.preventDefault();
          tabs[next].focus();
          activateTab(modal, tabs[next].dataset.tabTarget);
        }
      });
    }
  }

  // Apertura y cierre de paneles HTML sobre el estudio con trampa y restauración de foco
  function openStudioPanel(panelId, opts = {}, triggerEl = null) {
    if (!modalBackdrop) return;
    const target = modals.find(m => m.dataset.modalId === panelId);
    if (!target) return;

    releaseStick();
    lastTrigger = triggerEl || document.activeElement;
    closeMessage(false);
    for (const m of modals) m.hidden = m !== target;
    modalBackdrop.hidden = false;
    activeModal = target;
    document.body.classList.add('has-studio-modal');
    inertWhileModal = [];
    for (let branch = modalBackdrop; branch !== document.body; branch = branch.parentElement) {
      for (const sibling of branch.parentElement.children) {
        if (sibling === branch || sibling.inert) continue;
        sibling.inert = true;
        inertWhileModal.push(sibling);
      }
    }

    if (world) world.setPanelOpen(true);

    if (opts.tab) activateTab(target, opts.tab);
    if (opts.family) activateTab(target, opts.family);

    if (panelId === 'caso' && opts.projectKey) {
      for (const card of target.querySelectorAll('[data-case-preview]')) {
        const match = card.dataset.casePreview === opts.projectKey;
        card.hidden = !match;
        if (match) {
          card.querySelector('[data-story]')?._showStep?.(0);
          const title = target.querySelector('#modal-caso-title');
          const name = card.querySelector('.vitrina-title')?.textContent;
          if (title && name) title.textContent = 'Vitrina · ' + name;
        }
      }
    }

    loadPanelImages(target);
    const closeBtn = target.querySelector('[data-close-modal]');
    const activeTab = target.querySelector('[role="tab"][aria-selected="true"]');
    (activeTab || closeBtn || target).focus({ preventScroll: true });
  }

  function closeStudioPanel() {
    if (!activeModal || !modalBackdrop) return;
    markClosed();
    modalBackdrop.hidden = true;
    activeModal.hidden = true;
    activeModal = null;
    document.body.classList.remove('has-studio-modal');
    for (const sibling of inertWhileModal) sibling.inert = false;
    inertWhileModal = [];

    if (world) world.setPanelOpen(false);

    const restore = lastTrigger?.isConnected && lastTrigger.getClientRects().length
      ? lastTrigger
      : (exploring ? viewport : exploreBtns[0]);
    lastTrigger = null;
    if (restore && typeof restore.focus === 'function') {
      restore.focus({ preventScroll: true });
    }
    queueCompletion();
  }

  if (modalBackdrop) {
    modalBackdrop.addEventListener('click', ev => {
      if (ev.target === modalBackdrop || ev.target.closest('[data-close-modal]')) {
        closeStudioPanel();
      }
    });
    modalBackdrop.addEventListener('keydown', ev => {
      if (!activeModal) return;
      if (ev.key === 'Escape' || (ev.code === 'KeyB' && !ev.altKey && !ev.ctrlKey && !ev.metaKey)) {
        ev.preventDefault();
        ev.stopPropagation();
        closeStudioPanel();
        return;
      }
      if (ev.key === 'Tab') {
        const focusables = Array.from(
          activeModal.querySelectorAll('a[href], button:not([disabled]), [tabindex="0"]')
        ).filter(el => el.tabIndex >= 0 && !el.closest('[hidden]') && el.offsetParent !== null);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (ev.shiftKey && document.activeElement === first) {
          ev.preventDefault();
          last.focus();
        } else if (!ev.shiftKey && document.activeElement === last) {
          ev.preventDefault();
          first.focus();
        }
      }
    });
  }

  // Los enlaces del póster conservan sus destinos cuando el visor está inactivo.
  studioRoot.addEventListener('click', ev => {
    const pin = ev.target.closest('[data-hotspot]');
    if (!pin || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    ev.preventDefault();
    const kind = pin.dataset.hotspot;
    if (kind === 'buzon' || kind === 'contacto') openStudioPanel('contacto', {}, pin);
    else if (kind === 'mesa') openStudioPanel('taller', { tab: 'servicios' }, pin);
    else if (kind === 'libreta') openStudioPanel('taller', { tab: 'proceso' }, pin);
    else if (kind === 'galeria') openStudioPanel('galeria', { family: 'todos' }, pin);
    else if (kind.startsWith('caso-')) openStudioPanel('caso', { projectKey: kind.replace('caso-', '') }, pin);
  });

  for (const titleLink of document.querySelectorAll('[data-title-open]')) {
    titleLink.addEventListener('click', ev => {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || !modalBackdrop) return;
      ev.preventDefault();
      const target = titleLink.dataset.titleOpen;
      if (target === 'contacto') openStudioPanel('contacto', {}, titleLink);
      else openStudioPanel('galeria', { family: 'todos' }, titleLink);
    });
  }

  // Botones rápidos de la barra superior del juego (HUD)
  for (const navBtn of studioRoot.querySelectorAll('[data-hud-open]')) {
    navBtn.addEventListener('click', ev => {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      ev.preventDefault();
      closeMenu();
      const target = navBtn.dataset.hudOpen;
      if (target === 'contacto') openStudioPanel('contacto', {}, navBtn);
      else if (target === 'servicios') openStudioPanel('taller', { tab: 'servicios' }, navBtn);
      else if (target === 'proceso') openStudioPanel('taller', { tab: 'proceso' }, navBtn);
      else if (target === 'galeria') openStudioPanel('galeria', { family: 'todos' }, navBtn);
    });
  }

  function closeMenu(focus = false) {
    if (menuBtn.getAttribute('aria-expanded') !== 'true') return false;
    menuBtn.setAttribute('aria-expanded', 'false');
    if (focus) menuBtn.focus({ preventScroll: true });
    return true;
  }
  menuBtn.addEventListener('click', () => {
    if (closeMenu()) return;
    releaseStick();
    world?.clearInput();
    menuBtn.setAttribute('aria-expanded', 'true');
  });
  canvas.addEventListener('pointerdown', () => closeMenu());

  // Diálogo RPG con máquina de escribir: la primera pulsación muestra la línea completa, la segunda cierra.
  let typingTimer = null;
  let typedFull = '';
  function finishTyping() {
    if (typingTimer === null) return false;
    clearInterval(typingTimer);
    typingTimer = null;
    messageBody.textContent = typedFull;
    message.classList.remove('is-typing');
    if (messageNextLabel) messageNextLabel.textContent = 'Cerrar diálogo';
    return true;
  }
  function advanceMessage() {
    if (message.hidden) return false;
    if (finishTyping()) return true;
    return closeMessage();
  }

  // Momento del último cierre (diálogo, panel, tutorial o menú): un segundo B o Esc
  // justo después no debe sacar del juego.
  let lastClosedAt = 0;
  function markClosed() { lastClosedAt = performance.now(); }

  function closeMessage(restore = true) {
    if (message.hidden) return false;
    markClosed();
    studioRoot.classList.remove('has-dialog');
    if (typingTimer !== null) { clearInterval(typingTimer); typingTimer = null; }
    message.classList.remove('is-typing');
    message.hidden = true;
    world?.setPanelOpen(false);
    if (restore) (messageTrigger?.getClientRects().length ? messageTrigger : viewport).focus({ preventScroll: true });
    messageTrigger = null;
    if (restore) queueCompletion();
    return true;
  }

  // Diálogo con enlace opcional («Ver el proyecto →»): un <a> real, accesible con Tab y Enter.
  function openMessage(title, body, trigger, link = null, pond = false) {
    releaseStick();
    messageTrigger = trigger;
    messageTitle.textContent = title;
    messageFull.textContent = body;
    if (messageLink) {
      if (link?.href) {
        messageLink.href = link.href;
        messageLink.firstChild.textContent = (link.label || 'Ver el proyecto') + ' ';
        messageLink.hidden = false;
      } else {
        messageLink.hidden = true;
        messageLink.removeAttribute('href');
      }
    }
    typedFull = body;
    if (typingTimer !== null) clearInterval(typingTimer);
    typingTimer = null;
    if (reducedMotion) {
      messageBody.textContent = body;
      if (messageNextLabel) messageNextLabel.textContent = 'Cerrar diálogo';
    } else {
      let shown = 0;
      messageBody.textContent = '';
      message.classList.add('is-typing');
      if (messageNextLabel) messageNextLabel.textContent = 'Mostrar todo el texto';
      typingTimer = setInterval(() => {
        shown = Math.min(body.length, shown + 2);
        messageBody.textContent = body.slice(0, shown);
        if (shown >= body.length) finishTyping();
      }, 32);
    }
    message.hidden = false;
    studioRoot.classList.add('has-dialog');
    placeDialog(pond);
    world?.setPanelOpen(true);
    message.focus({ preventScroll: true });
  }

  // El diálogo se coloca donde no tape al personaje (ni el agua en las estaciones del estanque).
  // Celular en horizontal: panel lateral del lado contrario al personaje.
  // Vertical y escritorio: abajo; si ahí tapa, arriba.
  const shortLandscape = window.matchMedia('(max-height: 520px) and (orientation: landscape)');
  let dialogPond = false;
  function placeDialog(pond = dialogPond) {
    dialogPond = pond;
    message.classList.remove('is-top', 'is-left', 'is-right');
    if (message.hidden || !world || !exploring) return;
    const hero = heroScreenRect();
    if (!hero) return;
    if (studioRoot.dataset.mode !== 'desktop' && shortLandscape.matches) {
      const box = viewport.getBoundingClientRect();
      message.classList.add((hero.left + hero.right) / 2 < box.left + box.width / 2 ? 'is-right' : 'is-left');
      return;
    }
    const pr = pond && world.pondRect?.();
    const a = pr && world.project(pr.x0, pr.y0);
    const z = pr && world.project(pr.x1, pr.y1);
    const water = a && z ? { left: a.x, top: a.y, right: z.x, bottom: z.y } : null;
    const covers = () => {
      const r = message.getBoundingClientRect();
      return rectsMeet(r, hero, 4) || rectsMeet(r, water, 0);
    };
    if (!covers()) return;
    message.classList.add('is-top');
    if (rectsMeet(message.getBoundingClientRect(), hero, 4)) message.classList.remove('is-top');
  }
  window.addEventListener('resize', () => { if (!message.hidden) placeDialog(); });

  message.addEventListener('click', ev => {
    ev.stopPropagation();
    if (ev.target.closest('[data-message-link]')) return; // el enlace navega normalmente
    advanceMessage();
  });
  message.addEventListener('keydown', ev => {
    if (ev.target.closest?.('[data-message-link]') && ev.key !== 'Escape') return;
    if (ev.key === 'Enter' || ev.key === ' ' || ev.code === 'KeyE') {
      ev.preventDefault();
      ev.stopPropagation();
      if (!ev.repeat) advanceMessage();
    }
  });
  void messageNext;

  // ——— Descubrimientos: contador en el HUD, aviso pixel y mensaje especial al completar ———
  let completionPending = false;
  let toastTimer = null;
  function renderCount(info) {
    if (!discoverCount || !info) return;
    discoverCount.hidden = false;
    const text = `${info.count}/${info.total}`;
    const num = discoverCount.querySelector('[data-discover-num]');
    if (num && num.textContent !== text) num.textContent = text;
    discoverCount.classList.toggle('is-complete', info.count >= info.total);
  }
  function showToast(text, special) {
    if (!discoverToast) return;
    discoverToast.textContent = text;
    discoverToast.classList.toggle('is-special', Boolean(special));
    discoverToast.hidden = false;
    studioRoot.classList.add('has-toast');
    discoverToast.classList.remove('is-in');
    void discoverToast.offsetWidth;
    discoverToast.classList.add('is-in');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { discoverToast.hidden = true; discoverToast.classList.remove('is-in'); studioRoot.classList.remove('has-toast'); }, special ? 4200 : 2600);
  }
  function handleDiscover(info) {
    renderCount(info);
    announceSoon(`Descubriste ${info.label}: ${info.count} de ${info.total}.`);
    if (info.complete) {
      completionPending = true;
      showToast(`¡Todo descubierto! ${info.count}/${info.total}`, true);
    } else {
      showToast(`Nuevo · ${info.label} · ${info.count}/${info.total}`);
    }
  }
  // Al cerrar el diálogo o el panel que completó la colección, aparece el mensaje especial.
  function queueCompletion() {
    if (!completionPending || !exploring) return;
    completionPending = false;
    setTimeout(() => {
      if (!exploring || activeModal || !message.hidden) { completionPending = true; return; }
      const total = world?.discovery().total || '';
      openMessage('Jardín completo',
        `Descubriste los ${total} rincones del jardín y la casa. Gracias por recorrerlo con calma. Si quieres platicar de un proyecto, el buzón está junto al camino.`,
        viewport, { href: './contacto.html', label: 'Escríbeme' });
    }, 260);
  }
  let pendingAnnounce = null;
  function announceSoon(text) {
    // Se anuncia después del aviso de proximidad para no pisarlo.
    clearTimeout(pendingAnnounce);
    pendingAnnounce = setTimeout(() => announce(text), 700);
  }

  async function ensureWorldLoaded() {
    if (world) return world;
    if (loadingWorld) return loadingWorld;

    loadingWorld = (async () => {
      try {
        if (!canvas?.getContext('2d', { alpha: false })) throw new Error('Canvas 2D no disponible');
        const { createStudioWorld, preloadWorldArt } = await import('./studio-world.js');
        await preloadWorldArt();
        const instance = createStudioWorld({
          canvas,
          reducedMotion,
          onActivity(kind) {
            coachActivity(kind);
          },
          onSceneChange(sceneId) {
            if (sceneId === 'casa') coachActivity('interact');
            announce(sceneId === 'casa' ? 'Entraste a la casa: taller a la izquierda, galería y vitrinas a la derecha.' : 'Saliste al jardín.');
          },
          onZoneChange(zone) {
            const label = ZONE_NAMES[zone] || 'Jardín';
            if (zoneBadge && cachedZoneText !== label) {
              cachedZoneText = label;
              zoneBadge.textContent = label;
            }
            announce('Área actual: ' + label + '.');
          },
          onProximityChange(info) {
            syncProximityDom(info);
            if (info?.station) announce('Cerca: ' + info.station.actionLabel + '. Pulsa ' + (info.touch ? 'A' : 'E') + ' para usar.');
          },
          onInteract(st, extra) {
            const control = document.activeElement;
            const trigger = control === proxBtn || control === mobileInteractBtn ? control : viewport;
            if (st.message) openMessage(st.actionLabel, st.message, trigger, st.href ? { href: st.href, label: 'Ver el proyecto' } : null, Boolean(st.pond));
            else if (st.panel === 'contacto') openStudioPanel('contacto', {}, trigger);
            else if (st.panel === 'taller') openStudioPanel('taller', { tab: st.tab }, trigger);
            else if (st.panel === 'galeria') openStudioPanel('galeria', { family: st.family }, trigger);
            else if (st.panel === 'caso') openStudioPanel('caso', { projectKey: st.projectKey }, trigger);
          },
          onDiscover(info) {
            handleDiscover(info);
          }
        });
        if (!instance) throw new Error('No se pudo iniciar el recorrido');
        world = instance;
        renderCount(instance.discovery());
        if (location.hash === '#depurar') window.__hqWorld = instance;
        studioRoot.classList.add('has-canvas');
        return world;
      } catch {
        fallbackNote.hidden = false;
        announce('Mapa ilustrado disponible. Elige una estación del estudio.');
        return null;
      }
    })();
    return loadingWorld;
  }

  function detectMode() {
    const coarse = window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !window.matchMedia('(hover: hover)').matches);
    if (!coarse) return 'desktop';
    return Math.min(window.innerWidth, window.innerHeight) >= 600 ? 'tablet' : 'mobile';
  }
  function applyMode(mode) {
    const changed = studioRoot.dataset.mode !== mode;
    studioRoot.dataset.mode = mode;
    if (changed && typeof coachStep === 'string' && coachStep) showCoachStep(coachStep);
    viewport.dataset.mode = mode;
    document.body.dataset.studioMode = mode;
  }
  window.addEventListener('resize', () => {
    if (exploring) applyMode(detectMode());
  });

  async function enterExploreMode(triggerBtn) {
    exploring = true;
    exploreTrigger = triggerBtn;
    const mode = detectMode();
    applyMode(mode);
    studioRoot.classList.add('is-exploring');
    document.body.classList.add('studio-exploring-active');
    for (const b of exploreBtns) b.setAttribute('aria-expanded', 'true');

    window.scrollTo({ top: 0, behavior: 'instant' });

    const instance = await ensureWorldLoaded();
    if (!exploring || exploreTrigger !== triggerBtn) return;
    if (instance) {
      instance.returnToEntrance();
      instance.resume();
      viewport.tabIndex = 0;
      viewport.focus({ preventScroll: true });
      announce(mode === 'desktop'
        ? 'Estás en el puente. Usa WASD o las flechas para caminar hacia la casa y E para usar lo que tengas cerca.'
        : 'Estás en el puente. Desliza la palanca para caminar, A para usar y B para cerrar.');
    } else {
      const firstPin = studioRoot.querySelector('[data-hotspot]');
      if (firstPin) firstPin.focus({ preventScroll: true });
    }
  }

  function exitExploreMode() {
    releaseStick();
    if (activeModal) closeStudioPanel();
    closeMessage(false);
    exploring = false;
    studioRoot.classList.remove('is-exploring');
    document.body.classList.remove('studio-exploring-active');
    closeMenu();
    delete document.body.dataset.studioMode;
    window.scrollTo({ top: 0, behavior: 'instant' });
    for (const b of exploreBtns) b.setAttribute('aria-expanded', 'false');
    syncProximityDom(null);
    if (coach && !coach.hidden) { coach.hidden = true; coachStep = null; if (coachRaf !== null) cancelAnimationFrame(coachRaf); coachRaf = null; }
    if (world) world.suspend();
    viewport.tabIndex = -1;
    announce('Volviste a la portada.');
    (exploreTrigger || exploreBtns[0])?.focus({ preventScroll: true });
  }

  // ——— Intro en pixel art ———
  // Atardecer dibujado en un canvas a baja resolución (1 píxel lógico = varios px de pantalla,
  // escalado con image-rendering: pixelated): el sol sube tras montañas violeta, «HECTOR QUEZADA»
  // se arma bloque a bloque con brillo ámbar, «PORTAFOLIO» aparece letra a letra y un barrido de
  // pétalos abre el jardín. Al cerrar, un barrido de bloques deja ver el juego.
  // Pétalo de cerezo en 4 cuadros (a = luz, b = medio, c = sombra); gira al caer.
  const PETAL_FRAMES = [['.ab', 'abc'], ['ab.', '.bc'], ['a.', 'bb', '.c'], ['.a', 'bc']];
  const PETAL_INK = { a: '#ffe3ee', b: '#ff9cc2', c: '#d9467f' };
  function paintPetal(c, x, y, phase) {
    x = Math.round(x); y = Math.round(y);
    const fr = PETAL_FRAMES[(((phase | 0) % 4) + 4) % 4];
    for (let j = 0; j < fr.length; j++) for (let i = 0; i < fr[j].length; i++) {
      const ch = fr[j][i];
      if (ch !== '.') { c.fillStyle = PETAL_INK[ch]; c.fillRect(x + i, y + j, 1, 1); }
    }
  }
  const intro = document.querySelector('[data-intro]');
  const introScene = intro ? createIntroScene(intro.querySelector('[data-intro-canvas]')) : null;
  let introPlaying = false;
  let introFinish = null;
  function playIntro() {
    if (!intro || !introScene) return Promise.resolve();
    introPlaying = true;
    announce('Portafolio de Hector Quezada.');
    let seen = false;
    try { seen = sessionStorage.getItem('hq-intro') === '1'; sessionStorage.setItem('hq-intro', '1'); } catch {}
    const mode = reducedMotion ? 'static' : seen ? 'quick' : 'full';
    intro.classList.remove('is-leaving', 'is-quick', 'is-static');
    intro.classList.toggle('is-quick', mode === 'quick');
    intro.classList.toggle('is-static', mode === 'static');
    return introScene.ready().then(() => new Promise(resolve => {
      introScene.start(mode);
      intro.hidden = false;
      void intro.offsetWidth;
      intro.classList.add('is-playing');
      let done = false;
      let armed = false;
      const finish = () => {
        if (done) return;
        done = true;
        introFinish = null;
        clearTimeout(timer);
        clearTimeout(armTimer);
        introScene.skip();
        intro.removeEventListener('pointerdown', onPointer);
        window.removeEventListener('keydown', onKey, true);
        resolve();
      };
      introFinish = finish;
      const onPointer = ev => { if (armed) { ev.preventDefault(); finish(); } };
      const onKey = ev => {
        if (ev.key === 'Tab' || ev.repeat) return;
        ev.preventDefault();
        if (armed) finish();
      };
      // Las teclas se capturan desde el inicio (para que no muevan nada detrás), pero solo saltan tras 300 ms,
      // para que el mismo toque o tecla de «Entrar» no cierre la intro.
      intro.addEventListener('pointerdown', onPointer);
      window.addEventListener('keydown', onKey, true);
      const armTimer = setTimeout(() => { armed = true; }, 300);
      const timer = setTimeout(finish, mode === 'static' ? 700 : mode === 'quick' ? 1200 : 3500);
    }));
  }
  function closeIntro() {
    if (!intro || intro.hidden) return;
    if (introFinish) introFinish();
    intro.classList.add('is-leaving');
    const ms = introScene.wipe(reducedMotion ? 0 : 560);
    setTimeout(() => {
      introScene.stop();
      intro.hidden = true;
      intro.classList.remove('is-playing', 'is-leaving', 'is-quick', 'is-static');
      introPlaying = false;
    }, reducedMotion ? 300 : ms);
  }

  function createIntroScene(canvas) {
    const ctx = canvas.getContext('2d');
    const FONT = '"HQ Pixel", ui-monospace, monospace';
    const END = 3500;
    const SWEEP0 = 2450, SWEEP1 = 3300;
    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const SKY = ['#1d1038', '#2b1350', '#42186a', '#632078', '#8c287c', '#b9366f', '#df4f69', '#f4705c', '#ff9450', '#ffbb58'];
    const INK = '#1a0f24';
    const NAME_ROWS = ['#fff1b8', '#fff1b8', '#ffd25e', '#ffd25e', '#ffa83a', '#ffa83a', '#ee7428'];
    const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
    const easeOut = v => 1 - Math.pow(1 - v, 3);
    const easeInOut = v => -(Math.cos(Math.PI * v) - 1) / 2;
    const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const garden = new Image();
    let gardenOk = false;
    garden.decoding = 'async';
    garden.onload = () => { gardenOk = true; };
    garden.onerror = () => { if (!garden.dataset.fallback) { garden.dataset.fallback = '1'; garden.src = './assets/studio-poster.webp'; } };
    garden.src = './assets/world/v2/jardin.png';

    let W = 0, H = 0, ps = 2, L = null;
    let raf = 0, t0 = 0, mode = 'full', skipped = false;
    let wipeAt = 0, wipeMs = 0;
    const patterns = new Map();

    function dither(color, level) {
      const key = color + level;
      if (!patterns.has(key)) {
        const tile = document.createElement('canvas');
        tile.width = tile.height = 4;
        const tc = tile.getContext('2d');
        tc.fillStyle = color;
        for (let i = 0; i < 16; i++) if (BAYER[i] < level) tc.fillRect(i % 4, i >> 2, 1, 1);
        patterns.set(key, ctx.createPattern(tile, 'repeat'));
      }
      return patterns.get(key);
    }
    const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

    // Texto de la fuente pixel → lista de bloques (1 bloque = 1 píxel de la fuente = k×k píxeles lógicos).
    function glyphBlocks(text, k) {
      const size = 10 * k;
      const m = document.createElement('canvas').getContext('2d');
      m.font = `${size}px ${FONT}`;
      const w = Math.ceil(m.measureText(text).width) + 2 * k;
      const c = document.createElement('canvas');
      c.width = w; c.height = 12 * k;
      const g = c.getContext('2d');
      g.font = `${size}px ${FONT}`;
      g.fillStyle = '#000';
      g.textBaseline = 'alphabetic';
      g.fillText(text, k, 9 * k);
      const data = g.getImageData(0, 0, c.width, c.height).data;
      const out = [];
      let maxX = 0;
      for (let fy = 0; fy < 12; fy++) {
        for (let fx = 0; fx * k < w; fx++) {
          const px = fx * k + (k >> 1), py = fy * k + (k >> 1);
          if (data[(py * c.width + px) * 4 + 3] > 127) { out.push({ fx: fx - 1, fy: fy - 2 }); maxX = Math.max(maxX, fx); }
        }
      }
      return { blocks: out, width: maxX * k };
    }

    function layout() {
      const vw = Math.max(1, window.innerWidth), vh = Math.max(1, window.innerHeight);
      ps = Math.max(2, Math.round(Math.max(vw / 512, vh / 288)));
      W = Math.ceil(vw / ps); H = Math.ceil(vh / ps);
      canvas.width = W; canvas.height = H;
      canvas.style.width = W * ps + 'px';
      canvas.style.height = H * ps + 'px';
      canvas.style.left = -Math.floor((W * ps - vw) / 2) + 'px';
      canvas.style.top = -Math.floor((H * ps - vh) / 2) + 'px';
      ctx.imageSmoothingEnabled = false;
      const portrait = H > W * 1.05;
      const hz = Math.round(H * (portrait ? 0.64 : 0.67));
      const R = Math.max(10, Math.round(Math.min(W, H) * 0.15));
      const sunX = W >> 1;
      const r = rng(7);
      L = { portrait, hz, R, sunX };

      // Cielo con bandas y transiciones en tramado
      const sky = document.createElement('canvas');
      sky.width = W; sky.height = hz;
      const sc = sky.getContext('2d');
      const img = sc.createImageData(W, hz);
      const pal = SKY.map(hex);
      for (let y = 0; y < hz; y++) {
        const f = Math.pow(y / hz, 0.85) * (pal.length - 1);
        const i = Math.floor(f), frac = f - i;
        for (let x = 0; x < W; x++) {
          const useNext = frac * 16 > BAYER[(y & 3) * 4 + (x & 3)] + 0.5 && i + 1 < pal.length;
          const c = pal[useNext ? i + 1 : i];
          const o = (y * W + x) * 4;
          img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
        }
      }
      sc.putImageData(img, 0, 0);
      L.sky = sky;

      // Montañas, pagoda y pinos (capa fija con transparencia)
      const mt = document.createElement('canvas');
      mt.width = W; mt.height = hz + 1;
      const mc = mt.getContext('2d');
      // Valle detrás del sol para que se vea completo al subir
      const valley = x => 0.3 + 0.7 * Math.min(1, Math.abs(x - sunX) / (W * 0.26));
      const ridge = (base, amp, seed, freq, dip) => {
        const rr = rng(seed); const a = rr() * 6, b = rr() * 6, c2 = rr() * 6;
        return x => Math.round(hz - (base + amp * (0.5 + 0.3 * Math.sin(x * freq + a) + 0.15 * Math.sin(x * freq * 2.3 + b) + 0.08 * Math.sin(x * freq * 5.1 + c2))) * (dip ? valley(x) : 1));
      };
      const farY = ridge(H * 0.07, H * 0.06, 11, 0.035, true);
      const fujiX = Math.round(W * (portrait ? 0.8 : 0.7));
      const fujiH = Math.round(H * (portrait ? 0.15 : 0.27));
      const fujiSlope = portrait ? 1.05 : 0.62;
      const fujiTop = hz - fujiH;
      const fuji = x => { const d = Math.abs(x - fujiX); return d < 3 ? fujiTop : Math.round(fujiTop + Math.pow(d - 2, 1.12) * fujiSlope); };
      for (let x = 0; x < W; x++) {
        const top = Math.min(farY(x), fuji(x));
        mc.fillStyle = '#6e3a86'; mc.fillRect(x, top, 1, hz - top + 1);
        // luz de borde del lado que mira al sol
        const facing = x < sunX ? farY(x + 1) < farY(x) || fuji(x + 1) < fuji(x) : farY(x - 1) < farY(x) || fuji(x - 1) < fuji(x);
        mc.fillStyle = facing ? '#e07aa4' : '#9a4f9e';
        mc.fillRect(x, top, 1, 1);
        if (fuji(x) <= farY(x)) {
          const snowLine = fujiTop + Math.round(fujiH * 0.26 + Math.sin(x * 1.7) * 2 + (x % 3 === 0 ? 2 : 0));
          if (top < snowLine) {
            mc.fillStyle = x > fujiX ? '#c9a6d9' : '#fbe7f4';
            mc.fillRect(x, top, 1, snowLine - top);
            mc.fillStyle = x > fujiX ? '#b28cc6' : '#ffffff';
            mc.fillRect(x, top, 1, 1);
          }
        }
      }
      const midY = ridge(H * 0.03, H * 0.045, 23, 0.06, true);
      L.sunY = farY(sunX) - Math.round(R * 0.3);
      for (let x = 0; x < W; x++) {
        const top = midY(x);
        mc.fillStyle = '#4a2063'; mc.fillRect(x, top, 1, hz - top + 1);
        mc.fillStyle = '#8e3c7c'; mc.fillRect(x, top, 1, 1);
      }
      const nearY = ridge(H * 0.005, H * 0.018, 31, 0.09);
      mc.fillStyle = '#2a1238';
      for (let x = 0; x < W; x++) { const top = nearY(x); mc.fillRect(x, top, 1, hz - top + 1); }
      // pinos
      const pr = rng(41);
      for (let i = 0; i < Math.round(W / 14); i++) {
        const px = Math.round(pr() * W), ph = 5 + Math.round(pr() * (H * 0.05));
        const base = nearY(px);
        for (let j = 0; j < ph; j++) { const hw = Math.floor((j / ph) * ph * 0.32) + (j % 3 === 2 ? 1 : 0); mc.fillRect(px - hw, base - ph + j, hw * 2 + 1, 1); }
      }
      // pagoda
      const pgX = Math.round(W * (portrait ? 0.2 : 0.2));
      const tiers = 3, unit = Math.max(2, Math.round(H * 0.012));
      let py = nearY(pgX);
      for (let t = 0; t < tiers; t++) {
        const bw = (6 - t) * unit, rw = bw + unit * 3;
        mc.fillRect(pgX - (bw >> 1), py - unit * 3, bw, unit * 3);
        mc.fillStyle = '#ffb04a';
        mc.fillRect(pgX - 1, py - unit * 2, 2, unit);
        mc.fillStyle = '#2a1238';
        py -= unit * 3;
        mc.fillRect(pgX - (rw >> 1), py - unit, rw, unit);
        mc.fillRect(pgX - (rw >> 1) - 1, py - unit - 1, 2, 1);
        mc.fillRect(pgX + (rw >> 1) - 1, py - unit - 1, 2, 1);
        py -= unit;
      }
      mc.fillRect(pgX, py - unit * 3, 1, unit * 3);
      L.mount = mt;

      // Ramas de cerezo que enmarcan las esquinas superiores
      const fg = document.createElement('canvas');
      fg.width = W; fg.height = H;
      const fc = fg.getContext('2d');
      const blossom = (cx, cy, rad, rr) => {
        // Racimo: varias flores pequeñas superpuestas, sombra violeta abajo, luz arriba a la izquierda
        const n = 6 + Math.round(rr() * 4);
        const pts = [];
        for (let i = 0; i < n; i++) pts.push([cx + Math.round((rr() - 0.5) * rad * 2), cy + Math.round((rr() - 0.5) * rad * 1.4), Math.max(1, Math.round(rad * (0.4 + rr() * 0.25)))]);
        for (const pass of [0, 1]) for (const [px, py, r0] of pts) for (let dy = -r0 - 1; dy <= r0 + 1; dy++) for (let dx = -r0 - 1; dx <= r0 + 1; dx++) {
          const d = Math.sqrt(dx * dx + dy * dy);
          if (pass === 0) { if (d <= r0 + 0.5) { fc.fillStyle = '#5a1c4a'; fc.fillRect(px + dx + 1, py + dy + 1, 1, 1); } continue; }
          if (d > r0 + 0.3) continue;
          const lit = dx + dy;
          fc.fillStyle = lit < -r0 * 0.5 ? '#ffe3ee' : lit > r0 * 0.6 ? '#e0568f' : '#ff9cc2';
          fc.fillRect(px + dx, py + dy, 1, 1);
        }
        for (let i = 0; i < n; i++) { fc.fillStyle = i % 2 ? '#fff6d0' : '#c2306f'; fc.fillRect(cx + Math.round((rr() - 0.5) * rad * 1.8), cy + Math.round((rr() - 0.5) * rad * 1.2), 1, 1); }
      };
      const branch = (sx, sy, dir, len, seed) => {
        const br = rng(seed);
        let x = sx, y = sy;
        const ends = [];
        for (let i = 0; i < len; i++) {
          const th = i < len * 0.35 ? 3 : i < len * 0.7 ? 2 : 1;
          fc.fillStyle = '#3a1830'; fc.fillRect(x, y, 1, th);
          fc.fillStyle = '#6b3048'; fc.fillRect(x, y, 1, 1);
          x += dir; if (br() < 0.42) y += br() < 0.75 ? 1 : -1;
          if (i > 6 && i % Math.round(len / 4) === 0) {
            let bx = x, by = y; const bl = 4 + Math.round(br() * len * 0.25), up = br() < 0.5 ? -1 : 1;
            for (let j = 0; j < bl; j++) { fc.fillStyle = '#3a1830'; fc.fillRect(bx, by, 1, 1); bx += dir; if (j % 2) by += up; }
            ends.push([bx, by]);
          }
        }
        ends.push([x, y]);
        const rad = Math.max(3, Math.round(Math.min(W, H) * 0.028));
        for (const [ex, ey] of ends) {
          blossom(ex, ey, rad, br);
          blossom(ex - dir * (rad + 1), ey + Math.round(rad * 0.6), rad - 1, br);
          if (br() < 0.7) blossom(ex + dir * Math.round(rad * 0.4), ey - rad, rad - 1, br);
        }
      };
      const bl = Math.round(W * (portrait ? 0.42 : 0.2));
      branch(-2, Math.round(H * 0.05), 1, bl, 51);
      branch(W + 1, Math.round(H * 0.11), -1, Math.round(bl * 0.8), 63);
      L.fg = fg;

      // Estrellas, nubes y ondas del agua
      L.stars = Array.from({ length: Math.round(W * hz / 260) }, () => ({ x: Math.floor(r() * W), y: Math.floor(r() * hz * 0.6), th: r(), tw: r() < 0.3 }));
      L.clouds = Array.from({ length: portrait ? 4 : 6 }, (_, i) => ({ x: r() * W, y: Math.round(hz * (0.18 + 0.12 * i) + r() * 6), len: Math.round(W * (0.08 + r() * 0.12)), v: 0.004 + r() * 0.006 }));
      L.ripples = Array.from({ length: Math.round(W / 6) }, () => ({ x: r() * W, y: hz + 2 + Math.floor(r() * (H - hz - 2)), len: 2 + Math.floor(r() * 7), v: 0.003 + r() * 0.004 }));

      // Nombre: una línea si cabe con buen tamaño; si no, en dos líneas.
      const fit = (lines, maxW) => {
        for (let k = 6; k >= 1; k--) {
          const ws = lines.map(t => glyphBlocks(t, k).width);
          if (Math.max(...ws) <= maxW) return k;
        }
        return 1;
      };
      let lines = ['HECTOR QUEZADA'];
      let k = portrait ? 0 : fit(lines, W * 0.74);
      if (k < 2) { lines = ['HECTOR', 'QUEZADA']; k = fit(lines, W * 0.84); }
      const k2 = Math.max(1, Math.round(k * 0.5));
      const gap = 3 * k;
      const lineH = 7 * k;
      const nameH = lines.length * lineH + (lines.length - 1) * gap;
      const subH = 7 * k2;
      const total = nameH + 3 * k + 3 * k2 + subH;
      const sunTop = L.sunY - R - 10;
      const top = Math.max(Math.round(H * 0.08), Math.round((sunTop - total) * (portrait ? 0.55 : 0.5)));
      const br2 = rng(97);
      const blocks = [];
      let minX = W, maxX = 0;
      lines.forEach((text, li) => {
        const g = glyphBlocks(text, k);
        const x0 = Math.round((W - g.width) / 2);
        const y0 = top + li * (lineH + gap);
        for (const b of g.blocks) {
          const x = x0 + b.fx * k, y = y0 + b.fy * k;
          minX = Math.min(minX, x); maxX = Math.max(maxX, x + k);
          blocks.push({ x, y, row: Math.max(0, Math.min(6, b.fy)), fall: 14 + Math.round(br2() * 28), spark: br2() < 0.3, vx: (br2() - 0.5) * 90, vy: -30 - br2() * 50 });
        }
      });
      for (const b of blocks) b.at = 320 + ((b.x - minX) / Math.max(1, maxX - minX)) * 880 + br2() * 160 + (b.y - top) * 2;
      const subY = top + nameH + 3 * k + 3 * k2;
      const word = 'PORTAFOLIO';
      const letters = [];
      let cursor = 0;
      const sp = 2 * k2;
      const glyphs = [...word].map(ch => glyphBlocks(ch, k2));
      const subW = glyphs.reduce((a, g) => a + g.width + sp, -sp);
      const sx0 = Math.round((W - subW) / 2);
      glyphs.forEach((g, i) => { letters.push({ x: sx0 + cursor, blocks: g.blocks, at: 1800 + i * 65 }); cursor += g.width + sp; });
      L.name = { k, k2, blocks, top, nameH, minX, maxX, subY, subW, sx0, letters };
      // Nubes solo entre el subtítulo y el horizonte para que nunca crucen el nombre
      const cTop = subY + subH + 6, cBot = hz - 6;
      L.clouds = cBot - cTop < 8 ? [] : L.clouds.map((c, i, arr) => ({ ...c, y: Math.round(cTop + (cBot - cTop) * (i + 0.5) / arr.length) }));

      // Umbrales del barrido de bloques al cerrar (diagonal + tramado ordenado)
      const B = Math.max(4, Math.round(Math.min(W, H) / 22));
      const cells = [];
      for (let by = 0; by < H; by += B) for (let bx = 0; bx < W; bx += B) {
        const ix = bx / B, iy = by / B;
        cells.push({ x: bx, y: by, th: clamp01((bx / W) * 0.6 + (by / H) * 0.22 + BAYER[(iy & 3) * 4 + (ix & 3)] / 16 * 0.18) });
      }
      L.wipe = { B, cells };

      // Pétalos del barrido y pétalos ambientales
      const pr2 = rng(123);
      L.sweep = Array.from({ length: Math.min(700, Math.round(W * H / 110)) }, () => ({ y: pr2() * H, o: -64 + pr2() * 70, ph: pr2() * 6.28, s: pr2() }));
      L.ambient = Array.from({ length: Math.max(14, Math.round(W * H / 2200)) }, () => ({ x: pr2() * W, y: pr2() * H, v: 0.008 + pr2() * 0.012, ph: pr2() * 6.28 }));
    }

    const petal = (x, y, phase) => paintPetal(ctx, x, y, phase);

    function sweepFront(s, y) {
      const p = easeInOut(clamp01((s - SWEEP0) / (SWEEP1 - SWEEP0)));
      const band = (y / 4) | 0;
      const jag = Math.round(Math.sin(band * 1.9) * 5 + Math.sin(band * 0.7) * 4);
      return Math.round(p * (W + 90) - 30 + jag);
    }

    function drawSunset(s, now) {
      const { hz, R, sunX } = L;
      ctx.drawImage(L.sky, 0, 0);
      // estrellas que se apagan al amanecer
      const night = 1 - clamp01(s / 1300);
      for (const st of L.stars) {
        if (st.th > night * 1.15) continue;
        if (st.tw && ((now / 180 + st.x) | 0) % 5 === 0) continue;
        ctx.fillStyle = st.th < night * 0.5 ? '#ffffff' : '#c9b6ff';
        ctx.fillRect(st.x, st.y, 1, 1);
      }
      // sol con halo tramado y franjas
      const rise = easeOut(clamp01(s / 1400));
      const cy = Math.round(hz + R + 2 - rise * (hz + R + 2 - L.sunY));
      const ring = (r0, r1, fill) => {
        ctx.fillStyle = fill;
        for (let dy = -r1; dy <= r1; dy++) {
          const y = cy + dy; if (y >= hz || y < 0) continue;
          const ho = Math.round(Math.sqrt(Math.max(0, r1 * r1 - dy * dy)));
          const hi = Math.abs(dy) < r0 ? Math.round(Math.sqrt(r0 * r0 - dy * dy)) : 0;
          if (hi) { ctx.fillRect(sunX - ho, y, ho - hi, 1); ctx.fillRect(sunX + hi, y, ho - hi, 1); }
          else ctx.fillRect(sunX - ho, y, ho * 2, 1);
        }
      };
      ring(R + 7, R + 14, dither('#ff9a52', 3));
      ring(R + 1, R + 7, dither('#ffbe62', 7));
      for (let dy = -R; dy <= R; dy++) {
        const y = cy + dy; if (y >= hz || y < 0) continue;
        const f = (dy + R) / (2 * R);
        if (f > 0.56) { const gapH = 1 + Math.floor((f - 0.56) * 7); if (((dy + 1000) % 5) < gapH) continue; }
        const hw = Math.round(Math.sqrt(R * R - dy * dy));
        ctx.fillStyle = f < 0.22 ? '#fff6d0' : f < 0.45 ? '#ffe08a' : f < 0.7 ? '#ffbf55' : '#ff9440';
        ctx.fillRect(sunX - hw, y, hw * 2, 1);
      }
      // nubes alargadas
      for (const c of L.clouds) {
        const x = Math.round(((c.x + now * c.v) % (W + c.len)) - c.len);
        ctx.fillStyle = '#ffc7c2'; ctx.fillRect(x + 3, c.y - 1, c.len - 8, 1);
        ctx.fillStyle = '#f08aa0'; ctx.fillRect(x, c.y, c.len, 1); ctx.fillRect(x + 2, c.y + 1, c.len - 3, 1);
        ctx.fillStyle = '#b8558a'; ctx.fillRect(x + 4, c.y + 2, c.len - 9, 1);
      }
      ctx.drawImage(L.mount, 0, 0);
      // agua con reflejo del sol
      ctx.fillStyle = '#2e1548'; ctx.fillRect(0, hz, W, H - hz);
      ctx.fillStyle = dither('#3d1d5c', 8); ctx.fillRect(0, hz, W, Math.round((H - hz) * 0.35));
      ctx.fillStyle = '#8a3f7f'; ctx.fillRect(0, hz, W, 1);
      ctx.fillStyle = dither('#1d0c30', 8); ctx.fillRect(0, Math.round(hz + (H - hz) * 0.65), W, H);
      const dh = hz - cy;
      const hwH = Math.abs(dh) < R ? Math.sqrt(R * R - dh * dh) : 0;
      if (hwH > 0) {
        const span = H - hz;
        for (let y = hz + 1; y < H; y++) {
          const d = (y - hz) / span;
          if (((y + ((now / 140) | 0)) % 3) === 0) continue;
          const w = Math.max(1, Math.round(hwH * (1 - d * 0.55)));
          const o = Math.round(Math.sin(y * 0.9 + now * 0.005) * 2);
          ctx.fillStyle = d < 0.28 ? '#ffc15a' : d < 0.6 ? '#ff9450' : '#d9566a';
          const cut = sunX + o + Math.round(Math.sin(y * 1.3 + now * 0.002) * w * 0.7);
          const gw = 1 + (y % 3);
          ctx.fillRect(sunX - w + o, y, Math.max(0, cut - (sunX - w + o)), 1);
          ctx.fillRect(cut + gw, y, Math.max(0, sunX + w + o - cut - gw), 1);
        }
      }
      ctx.fillStyle = '#6a3a8a';
      for (const rp of L.ripples) { const x = Math.round(((rp.x - now * rp.v) % W + W) % W); ctx.fillRect(x, rp.y, rp.len, 1); }
      // tinte nocturno que se aclara por pasos
      const lvl = Math.round(night * 8);
      if (lvl > 0) { ctx.fillStyle = dither('#120a24', lvl); ctx.fillRect(0, 0, W, H); }
      ctx.drawImage(L.fg, 0, 0);
    }

    function drawGarden() {
      if (!gardenOk) { ctx.fillStyle = '#1d3a2a'; ctx.fillRect(0, 0, W, H); return; }
      const gs = Math.max(1, W / garden.naturalWidth, H / garden.naturalHeight);
      const gw = Math.round(garden.naturalWidth * gs), gh = Math.round(garden.naturalHeight * gs);
      ctx.drawImage(garden, Math.round((W - gw) / 2), Math.round((H - gh) * 0.6), gw, gh);
    }

    function drawName(s, now) {
      const N = L.name, k = N.k;
      const depth = Math.max(1, Math.round(k / 2));
      // brillo ámbar tramado detrás del nombre al terminar de armarse
      if (s > 1500 && s < 2500) {
        const lv = Math.round(10 * (1 - Math.abs(s - 1800) / 700));
        if (lv > 0) {
          const rx = (N.maxX - N.minX) / 2 + 6 * k, ry = N.nameH / 2 + 5 * k;
          const cx = (N.minX + N.maxX) / 2, cy = N.top + N.nameH / 2;
          for (const [rs, l] of [[1, Math.min(2, lv)], [0.7, Math.min(4, lv)]]) {
            ctx.fillStyle = dither('#ffb04a', l);
            for (let dy = -Math.round(ry * rs); dy <= ry * rs; dy++) {
              const hw = Math.round(rx * rs * Math.sqrt(Math.max(0, 1 - (dy / (ry * rs)) ** 2)));
              ctx.fillRect(Math.round(cx - hw), Math.round(cy + dy), hw * 2, 1);
            }
          }
        }
      }
      const landed = [], falling = [];
      for (const b of N.blocks) {
        const dt = s - b.at;
        if (dt < -260) continue;
        if (dt < 0) falling.push([b, Math.round(b.y - b.fall * (dt / -260) ** 2)]);
        else landed.push(b);
      }
      ctx.fillStyle = INK;
      for (const b of landed) ctx.fillRect(b.x - 1, b.y - 1, k + 2, k + 2 + depth);
      ctx.fillStyle = '#8a2f4a';
      for (const b of landed) ctx.fillRect(b.x, b.y + depth, k, k);
      const shineOn = s > 1720 && s < 2200;
      const shineX = shineOn ? (s - 1720) / 480 * (N.maxX - N.minX + 16 * k) - 8 * k : -1e9;
      for (const b of landed) {
        const dt = s - b.at;
        const sx = (b.x - N.minX) + (b.y - N.top) * 0.7;
        ctx.fillStyle = dt < 90 ? '#ffffff' : (sx > shineX && sx < shineX + 3 * k) ? '#fffbe8' : NAME_ROWS[b.row];
        ctx.fillRect(b.x, b.y, k, k);
      }
      for (const [b, y] of falling) {
        ctx.fillStyle = INK; ctx.fillRect(b.x - 1, y - 1, k + 2, k + 2);
        ctx.fillStyle = NAME_ROWS[b.row]; ctx.fillRect(b.x, y, k, k);
      }
      // chispas al aterrizar
      for (const b of N.blocks) {
        if (!b.spark) continue;
        const dt = s - b.at;
        if (dt < 0 || dt > 360) continue;
        const t = dt / 1000;
        ctx.fillStyle = dt < 160 ? '#fff6cf' : '#ffb04a';
        ctx.fillRect(Math.round(b.x + k / 2 + b.vx * t), Math.round(b.y + b.vy * t + 220 * t * t), 1, 1);
      }
      // PORTAFOLIO, letra a letra
      const k2 = N.k2, d2 = Math.max(1, Math.round(k2 / 2));
      for (const L2 of N.letters) {
        const dt = s - L2.at;
        if (dt < 0) continue;
        const lift = dt < 80 ? k2 : 0;
        ctx.fillStyle = INK;
        for (const b of L2.blocks) ctx.fillRect(L2.x + b.fx * k2 - 1, N.subY + b.fy * k2 - lift - 1, k2 + 2, k2 + 2 + d2);
        ctx.fillStyle = '#b8467a';
        for (const b of L2.blocks) ctx.fillRect(L2.x + b.fx * k2, N.subY + b.fy * k2 - lift + d2, k2, k2);
        ctx.fillStyle = dt < 80 ? '#ffffff' : '#ffe1ec';
        for (const b of L2.blocks) ctx.fillRect(L2.x + b.fx * k2, N.subY + b.fy * k2 - lift, k2, k2);
      }
      // líneas que flanquean PORTAFOLIO
      const lp = clamp01((s - 2420) / 200);
      if (lp > 0) {
        const len = Math.round(lp * Math.min(10 * k2, N.sx0 - 6));
        const y = N.subY + 3 * k2;
        const gap = 3 * k2;
        ctx.fillStyle = INK;
        ctx.fillRect(N.sx0 - gap - len - 1, y - 1, len + 2, k2 + 2);
        ctx.fillRect(N.sx0 + N.subW + gap - 1, y - 1, len + 2, k2 + 2);
        ctx.fillStyle = '#ffb04a';
        ctx.fillRect(N.sx0 - gap - len, y, len, k2);
        ctx.fillRect(N.sx0 + N.subW + gap, y, len, k2);
      }
    }

    function draw(s, now) {
      if (s >= SWEEP0) {
        drawGarden();
        ctx.save();
        ctx.beginPath();
        let any = false;
        for (let y = 0; y < H; y += 4) { const fx = Math.max(0, sweepFront(s, y)); if (fx < W) { ctx.rect(fx, y, W - fx, 4); any = true; } }
        ctx.clip();
        if (any) drawSunset(s, now);
        ctx.restore();
      } else {
        drawSunset(s, now);
      }
      drawName(s, now);
      // barrido de pétalos que abre el jardín
      if (s >= SWEEP0 - 150 && s < SWEEP1 + 250) {
        for (const p of L.sweep) {
          const y = p.y + Math.sin(now * 0.004 + p.ph) * 4;
          const x = sweepFront(s, y) + p.o * (0.8 + p.s * 0.6) + Math.sin(now * 0.01 + p.ph) * 3;
          if (x < -2 || x > W) continue;
          petal(x, y, now * 0.012 + p.ph * 3);
        }
      }
      if (s >= SWEEP0) {
        const fade = clamp01((s - SWEEP0) / 600);
        const n = Math.round(L.ambient.length * fade);
        for (let i = 0; i < n; i++) {
          const p = L.ambient[i];
          const y = (p.y + now * p.v) % (H + 4) - 2;
          const x = ((p.x + now * p.v * 0.7 + Math.sin(now * 0.002 + p.ph) * 5) % (W + 4) + W + 4) % (W + 4) - 2;
          petal(x, y, now * 0.006 + p.ph * 3);
        }
      }
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      const el = now - t0;
      let s = mode === 'quick' ? 900 + el * ((END - 900) / 1200) : el;
      if (skipped) s = END;
      draw(Math.min(s, END), now);
      if (wipeAt) {
        const p = wipeMs ? clamp01((now - wipeAt) / wipeMs) : 1;
        const B = L.wipe.B;
        for (const c of L.wipe.cells) if (c.th < p * 1.02) ctx.clearRect(c.x, c.y, B, B);
        if (p >= 1) { cancelAnimationFrame(raf); raf = 0; }
      }
    }

    let fontReady = null;
    function onResize() { if (raf || mode === 'static') { layout(); if (!raf) draw(2440, performance.now()); } }
    return {
      ready() {
        if (!fontReady) {
          const load = document.fonts && document.fonts.load ? document.fonts.load(`20px ${FONT}`).catch(() => {}) : Promise.resolve();
          fontReady = Promise.race([load, new Promise(r => setTimeout(r, 600))]);
        }
        return fontReady;
      },
      start(m) {
        mode = m; skipped = false; wipeAt = 0;
        const skipText = canvas.parentElement.querySelector('[data-intro-skip]');
        if (skipText) skipText.textContent = window.matchMedia('(pointer: coarse)').matches ? 'Toca para saltar' : 'Pulsa una tecla o haz clic para saltar';
        layout();
        window.addEventListener('resize', onResize);
        cancelAnimationFrame(raf);
        t0 = performance.now();
        if (mode === 'static') { raf = 0; draw(2440, t0); return; }
        draw(mode === 'quick' ? 900 : 0, t0);
        raf = requestAnimationFrame(frame);
      },
      skip() { if (mode !== 'static') skipped = true; },
      wipe(ms) {
        if (mode === 'static' || !raf) return ms;
        wipeAt = performance.now(); wipeMs = ms;
        return ms + 40;
      },
      stop() {
        cancelAnimationFrame(raf); raf = 0; wipeAt = 0;
        window.removeEventListener('resize', onResize);
        canvas.width = canvas.height = 1;
      }
    };
  }

  // ——— Pétalos de cerezo en la pantalla de título (canvas a la escala de píxel del jardín) ———
  (function titlePetals() {
    const section = document.querySelector('[data-game-start]');
    const cv = section?.querySelector('[data-title-petals]');
    if (!cv) return;
    const c = cv.getContext('2d');
    let W = 0, H = 0, P = 2, list = [], raf = 0, last = 0;
    const r = (() => { let s = 99; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();
    function size() {
      const vw = section.clientWidth, vh = section.clientHeight;
      if (!vw || !vh) return false;
      P = Math.max(2, Math.round(Math.max(vw / 512, vh / 288)));
      W = Math.ceil(vw / P); H = Math.ceil(vh / P);
      cv.width = W; cv.height = H;
      cv.style.width = W * P + 'px'; cv.style.height = H * P + 'px';
      const n = Math.max(12, Math.min(40, Math.round(W * H / 2400)));
      list = Array.from({ length: n }, () => ({ x: r() * W, y: r() * H, v: 6 + r() * 9, a: 3 + r() * 6, ph: r() * 6.28, sp: 2 + r() * 4 }));
      return true;
    }
    function paint(now) {
      c.clearRect(0, 0, W, H);
      for (const p of list) {
        const x = Math.round(p.x + Math.sin(now / 1000 * 0.9 + p.ph) * p.a), y = Math.round(p.y);
        paintPetal(c, x, y, now / 1000 * p.sp + p.ph);
      }
    }
    function loop(now) {
      raf = 0;
      if (document.hidden || !section.clientWidth || reducedMotion) return;
      const dt = Math.min(0.1, (now - (last || now)) / 1000);
      last = now;
      for (const p of list) {
        p.y += p.v * dt; p.x += p.v * 0.45 * dt;
        if (p.y > H + 2) { p.y = -3; p.x = r() * W - W * 0.2; }
        if (p.x > W + 8) p.x = -6;
      }
      paint(now);
      raf = requestAnimationFrame(loop);
    }
    function kick() {
      if (!size()) return;
      if (reducedMotion) { paint(0); return; }
      if (!raf) { last = 0; raf = requestAnimationFrame(loop); }
    }
    new ResizeObserver(kick).observe(section);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
    motionQuery.addEventListener?.('change', kick);
  })();

  for (const btn of exploreBtns) {
    btn.addEventListener('click', async () => {
      if (introPlaying) return;
      if (exploring) { exitExploreMode(); return; }
      btn.classList.add('is-pressed');
      setTimeout(() => btn.classList.remove('is-pressed'), 160);
      const loading = ensureWorldLoaded();
      await playIntro();
      await loading;
      await enterExploreMode(btn);
      closeIntro();
      startCoach(false);
    });
  }

  // ——— Tutorial: dos pistas visuales, sin texto largo ———
  const coach = studioRoot.querySelector('[data-coach]');
  const coachRing = studioRoot.querySelector('[data-coach-ring]');
  const coachText = studioRoot.querySelector('[data-coach-text]');
  const coachIcon = studioRoot.querySelector('[data-coach-icon]');
  const coachOk = studioRoot.querySelector('[data-coach-ok]');
  const COACH_KEY = 'hq-tutorial-v1';
  let coachStep = null;
  let coachRaf = null;
  let coachTimer = null;
  const isTouchMode = () => studioRoot.dataset.mode !== 'desktop';
  const COACH_STEPS = {
    move: () => ({
      icon: isTouchMode() ? 'tap' : 'keys',
      text: isTouchMode() ? 'Toca el camino para caminar.' : 'Camina con las flechas del teclado o haz clic en el camino.',
      target: () => ({ x: 254, y: 196 }) // piedra del sendero, entre el puente y la casa
    }),
    use: () => ({
      icon: 'spark',
      text: isTouchMode() ? 'Toca lo que brilla para abrirlo. Empieza por la puerta.' : 'Haz clic en lo que brilla para abrirlo, o acércate y pulsa E. Empieza por la puerta.',
      target: () => {
        const mark = world?.pointOf('entrada');
        if (!mark) return null;
        // Si el destello queda bajo la barra de arriba (celular en horizontal), se señala la puerta.
        const p = world.project(mark.x, mark.y);
        const bar = studioRoot.querySelector('.studio-topbar')?.getBoundingClientRect();
        if (p && bar && p.y < bar.bottom + 24) return { x: mark.x, y: 110 };
        return mark;
      }
    }),
    done: () => ({
      icon: 'menu',
      text: 'Listo. En el menú de arriba tienes atajos a proyectos y contacto.',
      target: () => null
    })
  };
  function seenCoach() {
    try { return localStorage.getItem(COACH_KEY) === '1'; } catch { return false; }
  }
  function markCoachSeen() {
    try { localStorage.setItem(COACH_KEY, '1'); } catch {}
  }
  // Coloca la tarjeta del tutorial una sola vez por paso: arriba, abajo o al centro, la primera
  // posición que no tape el punto señalado ni al personaje. Se mide cada posición por separado
  // (no contra la posición actual), así la tarjeta no alterna sola. Solo se vuelve a decidir si
  // el punto o el personaje se movieron de forma notable.
  const COACH_SLOTS = ['', 'is-low', 'is-mid'];
  let coachPlace = null;
  function coachSlotRects() {
    const card = coach.querySelector('.coach-card');
    const prev = COACH_SLOTS.find(c => c && coach.classList.contains(c)) || '';
    const rects = COACH_SLOTS.map(slot => {
      coach.classList.remove('is-low', 'is-mid');
      if (slot) coach.classList.add(slot);
      return card.getBoundingClientRect();
    });
    coach.classList.remove('is-low', 'is-mid');
    if (prev) coach.classList.add(prev);
    return rects;
  }
  function heroScreenRect() {
    const h = world?.heroPoint();
    const p = h && world.project(h.x, h.y);
    if (!p) return null;
    return { left: p.x - 12 * p.scale, right: p.x + 12 * p.scale, top: p.y - 46 * p.scale, bottom: p.y };
  }
  const rectsMeet = (a, b, pad = 0) => a && b && a.left - pad < b.right && b.left - pad < a.right && a.top - pad < b.bottom && b.top - pad < a.bottom;
  function resetCoachPlace() {
    coachPlace = null;
    coach?.classList.remove('is-low', 'is-mid');
    coach?.style.removeProperty('--coach-mid-top');
    coach?.style.removeProperty('--coach-mid-shift');
  }
  function decideCoachSlot(p) {
    const hero = heroScreenRect();
    if (coachPlace && Math.hypot(p.x - coachPlace.x, p.y - coachPlace.y) < 40 &&
        (!hero || !coachPlace.hero || Math.hypot(hero.left - coachPlace.hero.left, hero.bottom - coachPlace.hero.bottom) < 40)) return;
    if (coachPlace && performance.now() - coachPlace.at < 900) return;
    const rects = coachSlotRects();
    const point = { left: p.x, right: p.x, top: p.y, bottom: p.y };
    const freeOfPoint = rects.map(r => !rectsMeet(r, point, 26));
    const freeOfHero = rects.map(r => !rectsMeet(r, hero, 6));
    let slot = COACH_SLOTS.findIndex((_, i) => freeOfPoint[i] && freeOfHero[i]);
    coach.style.removeProperty('--coach-mid-top');
    coach.style.removeProperty('--coach-mid-shift');
    if (slot < 0 && hero) {
      // Ninguna posición fija sirve: la tarjeta va justo debajo del punto si cabe antes del personaje.
      const box = coach.getBoundingClientRect();
      const h = rects[0].height;
      const top = p.y + 34;
      if (top + h < hero.top - 6 && top + h < box.bottom - 8) {
        coach.style.setProperty('--coach-mid-top', Math.round(top - box.top) + 'px');
        coach.style.setProperty('--coach-mid-shift', 'none');
        slot = 2;
      }
    }
    if (slot < 0) slot = freeOfPoint.findIndex(Boolean);
    if (slot < 0) slot = 0;
    coach.classList.remove('is-low', 'is-mid');
    if (COACH_SLOTS[slot]) coach.classList.add(COACH_SLOTS[slot]);
    coachPlace = { x: p.x, y: p.y, hero, at: performance.now() };
  }
  function placeRing() {
    coachRaf = null;
    if (!coachStep || !world) return;
    const step = COACH_STEPS[coachStep]();
    const point = step.target();
    const p = point && world.project(point.x, point.y);
    const box = viewport.getBoundingClientRect();
    if (p && p.x > box.left + 20 && p.x < box.right - 20 && p.y > box.top + 20 && p.y < box.bottom - 20) {
      decideCoachSlot(p);
      coachRing.hidden = false;
      coachRing.style.transform = `translate(${Math.round(p.x - box.left)}px, ${Math.round(p.y - box.top)}px)`;
    } else {
      coachRing.hidden = true;
    }
    coachRaf = requestAnimationFrame(placeRing);
  }
  function showCoachStep(name) {
    if (!coach) return;
    coachStep = name;
    clearTimeout(coachTimer);
    const step = COACH_STEPS[name]();
    coachText.textContent = step.text;
    coachIcon.dataset.icon = step.icon;
    coach.dataset.step = name;
    resetCoachPlace();
    coach.hidden = false;
    coachOk.textContent = name === 'done' ? 'Cerrar' : 'Entendido';
    if (coachRaf === null) coachRaf = requestAnimationFrame(placeRing);
    if (name === 'done') coachTimer = setTimeout(endCoach, 5000);
  }
  function startCoach(force) {
    if (!coach || !world) return;
    if (!force && seenCoach()) return;
    showCoachStep('move');
  }
  function endCoach() {
    if (!coach) return;
    coachStep = null;
    clearTimeout(coachTimer);
    coach.hidden = true;
    resetCoachPlace();
    markClosed();
    if (coachRaf !== null) cancelAnimationFrame(coachRaf);
    coachRaf = null;
    markCoachSeen();
  }
  function coachActivity(kind) {
    if (!coachStep) return;
    if (coachStep === 'move' && (kind === 'move' || kind === 'tap')) setTimeout(() => { if (coachStep === 'move') showCoachStep('use'); }, 700);
    else if (coachStep === 'use' && kind === 'interact') showCoachStep('done');
  }
  coachOk?.addEventListener('click', ev => {
    ev.stopPropagation();
    endCoach();
    viewport.focus({ preventScroll: true });
  });
  studioRoot.querySelector('[data-action="help"]')?.addEventListener('click', () => {
    closeMenu();
    if (world) {
      world.returnToEntrance();
      showCoachStep('move');
      viewport.focus({ preventScroll: true });
    }
  });

  exitBtn.addEventListener('click', exitExploreMode);
  // B cierra lo que esté abierto. Sin nada abierto no sale del juego (la salida está en el menú ☰).
  // Con teclado, Esc sí sale, pero no si algo se acaba de cerrar.
  function back(fromKey = false) {
    if (coachStep) { endCoach(); viewport.focus({ preventScroll: true }); return; }
    if (activeModal) { closeStudioPanel(); return; }
    if (advanceMessage()) return;
    if (closeMenu(true)) { markClosed(); return; }
    if (fromKey !== true) { announce('Para salir del jardín abre el menú de arriba.'); return; }
    if (performance.now() - lastClosedAt < 450) return;
    exitExploreMode();
  }
  mobileBackBtn.addEventListener('click', () => back(false));

  if (entranceBtn) {
    entranceBtn.addEventListener('click', () => {
      if (world) {
        closeMessage(false);
        closeMenu();
        world.returnToEntrance();
        announce('De vuelta en el puente.');
        viewport.focus({ preventScroll: true });
      }
    });
  }


  if (proxBtn) {
    proxBtn.addEventListener('click', ev => {
      ev.stopPropagation();
      if (!advanceMessage() && world) world.interactCurrent();
    });
  }

  if (mobileInteractBtn) {
    mobileInteractBtn.addEventListener('click', () => {
      if (!advanceMessage() && world) world.interactCurrent();
    });
  }

  // Selección con ratón o toque sobre el lienzo (ignorando toques secundarios mientras se usa el joystick)
  if (canvas) {
    let downPt = null;
    canvas.addEventListener('pointerdown', ev => {
      if (!exploring || !world || activeModal || !message.hidden || stickPointer !== null || !ev.isPrimary || ev.button !== 0) return;
      downPt = { x: ev.clientX, y: ev.clientY, pointer: ev.pointerId };
    });
    canvas.addEventListener('pointerup', ev => {
      if (downPt?.pointer !== ev.pointerId || !exploring || !world || activeModal || stickPointer !== null) {
        if (downPt?.pointer === ev.pointerId) downPt = null;
        return;
      }
      const moved = Math.hypot(ev.clientX - downPt.x, ev.clientY - downPt.y);
      downPt = null;
      if (moved < 10) {
        viewport.focus({ preventScroll: true });
        world.handlePointerSelect(ev.clientX, ev.clientY);
      }
    });
    canvas.addEventListener('pointercancel', () => { downPt = null; });
  }

  // Joystick circular continuo con caché geométrica, zona muerta, multitáctil y liberación garantizada fuera del control
  let stickPointer = null;
  let stickMetrics = null;
  let lastThumbX = 0;
  let lastThumbY = 0;
  const stickThumb = stick.firstElementChild;

  function measureStick() {
    const bounds = stick.getBoundingClientRect();
    const thumbW = stickThumb.offsetWidth || 40;
    const radius = Math.max(16, (bounds.width - thumbW) / 2 - 4);
    stickMetrics = {
      cx: bounds.left + bounds.width / 2,
      cy: bounds.top + bounds.height / 2,
      radius,
      deadZone: 6
    };
    return stickMetrics;
  }

  function moveStick(ev) {
    if (ev.pointerId !== stickPointer) return;
    if (!world || activeModal || !message.hidden) {
      releaseStick();
      return;
    }
    const m = stickMetrics || measureStick();
    const x = ev.clientX - m.cx;
    const y = ev.clientY - m.cy;
    const distance = Math.hypot(x, y);
    const span = Math.max(1, m.radius - m.deadZone);
    const strength = distance <= m.deadZone ? 0 : Math.min(1, (distance - m.deadZone) / span);
    const dx = distance > 0 ? (x / distance) * strength : 0;
    const dy = distance > 0 ? (y / distance) * strength : 0;
    const tx = Math.round(dx * m.radius);
    const ty = Math.round(dy * m.radius);
    if (tx !== lastThumbX || ty !== lastThumbY) {
      lastThumbX = tx;
      lastThumbY = ty;
      stickThumb.style.transform = tx || ty ? `translate(${tx}px, ${ty}px)` : '';
    }
    world.setJoystick(dx, dy, true);
  }

  function releaseStick(ev) {
    if (stickPointer === null || (ev && ev.pointerId !== undefined && ev.pointerId !== stickPointer)) return;
    const pointer = stickPointer;
    stickPointer = null;
    stickMetrics = null;
    try {
      if (stick.hasPointerCapture(pointer)) stick.releasePointerCapture(pointer);
    } catch {}
    delete stick.dataset.dragging;
    if (lastThumbX !== 0 || lastThumbY !== 0 || stickThumb.style.transform) {
      lastThumbX = 0;
      lastThumbY = 0;
      stickThumb.style.transform = '';
    }
    world?.setJoystick(0, 0, false);
  }

  stick.addEventListener('pointerdown', ev => {
    if ((ev.pointerType === 'mouse' && ev.button !== 0) || stickPointer !== null || !world || !exploring || activeModal || !message.hidden) return;
    ev.preventDefault();
    ev.stopPropagation();
    closeMenu();
    viewport.focus({ preventScroll: true });
    stickPointer = ev.pointerId;
    stick.dataset.dragging = '';
    measureStick();
    try {
      stick.setPointerCapture(ev.pointerId);
    } catch {}
    // Cancelar de inmediato cualquier ruta activa incluso dentro de la zona muerta
    world.cancelRoute();
    moveStick(ev);
  });

  window.addEventListener('pointermove', moveStick, { passive: true });
  window.addEventListener('pointerup', releaseStick, { passive: true });
  window.addEventListener('pointercancel', releaseStick, { passive: true });
  stick.addEventListener('lostpointercapture', releaseStick);
  stick.addEventListener('contextmenu', ev => { ev.preventDefault(); releaseStick(); });
  window.addEventListener('resize', () => { if (stickPointer !== null) measureStick(); });

  // Respaldo adicional ante liberación táctil fuera del navegador en móviles
  window.addEventListener('touchend', ev => {
    if (stickPointer !== null && ev.touches.length === 0) releaseStick();
  }, { passive: true });
  window.addEventListener('touchcancel', () => {
    if (stickPointer !== null) releaseStick();
  }, { passive: true });

  // Teclado acotado exclusivamente al modo explorar activo
  const KEY_MAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right'
  };

  window.addEventListener('keydown', ev => {
    if (!exploring || activeModal) return;
    if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (ev.key === 'Escape' || (!message.hidden && ev.code === 'KeyB')) {
      ev.preventDefault();
      if (!ev.repeat) {
        if (!message.hidden) closeMessage();
        else back(true);
      }
      return;
    }

    const onStage = document.activeElement === viewport;
    const interact = onStage && (ev.code === 'KeyE' || ev.key === 'Enter' || ev.code === 'Space');
    if (interact) {
      ev.preventDefault();
      if (!ev.repeat && !advanceMessage()) world?.interactCurrent();
      return;
    }
    if (!message.hidden || !onStage) return;
    if (ev.key === 'Shift') world?.setKey('shift', true);

    const dir = KEY_MAP[ev.code] || KEY_MAP[ev.key];
    if (dir && world) {
      ev.preventDefault();
      world.setKey(dir, true);
    }
  });

  window.addEventListener('keyup', ev => {
    if (!world) return;
    if (ev.key === 'Shift') world.setKey('shift', false);
    const dir = KEY_MAP[ev.code] || KEY_MAP[ev.key];
    if (dir) world.setKey(dir, false);
  });

  const resetAllInputs = () => {
    releaseStick();
    if (world) world.clearInput();
  };
  window.addEventListener('blur', resetAllInputs);
  window.addEventListener('pagehide', resetAllInputs);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) resetAllInputs();
  });

  const preload = () => import('./studio-world.js').then(m => m.preloadWorldArt()).catch(() => {});
  const idle = window.requestIdleCallback || (cb => setTimeout(cb, 1200));
  if (document.readyState === 'complete') idle(preload);
  else window.addEventListener('load', () => idle(preload), { once: true });
  for (const btn of exploreBtns) {
    btn.addEventListener('pointerenter', preload, { once: true });
    btn.addEventListener('focus', preload, { once: true });
  }

  motionQuery.addEventListener('change', ev => {
    reducedMotion = ev.matches;
    if (reducedMotion) finishTyping();
    if (world) world.setReducedMotion(reducedMotion);
  });
})();
