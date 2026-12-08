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
  const exploreBtns = Array.from(document.querySelectorAll('[data-action="explore-studio"]'));
  const modesGroup = document.querySelector('.game-modes');
  const menuBtn = studioRoot.querySelector('[data-game-menu]');
  const exitBtn = studioRoot.querySelector('[data-action="exit-studio"]');
  const entranceBtn = studioRoot.querySelector('[data-action="return-entrance"]');
  const lightBtn = studioRoot.querySelector('[data-action="toggle-light"]');
  const proxBtn = studioRoot.querySelector('[data-proximity-prompt]');
  const proxKey = studioRoot.querySelector('[data-proximity-key]');
  const proxLabel = studioRoot.querySelector('[data-proximity-label]');
  const zoneBadge = studioRoot.querySelector('[data-zone-badge]');
  const liveStatus = studioRoot.querySelector('[data-studio-status]');
  const fallbackNote = studioRoot.querySelector('[data-canvas-fallback]');
  const message = studioRoot.querySelector('[data-studio-message]');
  const messageTitle = message.querySelector('[data-message-title]');
  const messageBody = message.querySelector('[data-message-body]');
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
    patio: 'Patio de entrada',
    taller: 'El Taller · Servicios y Proceso',
    galeria: 'Galería · Pared de proyectos'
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
  if (modesGroup && exploreBtns.length > 1) {
    modesGroup.addEventListener('keydown', ev => {
      const idx = exploreBtns.indexOf(document.activeElement);
      if (idx < 0) return;
      let next = -1;
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') next = (idx + 1) % exploreBtns.length;
      else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') next = (idx - 1 + exploreBtns.length) % exploreBtns.length;
      else if (ev.key === 'Home') next = 0;
      else if (ev.key === 'End') next = exploreBtns.length - 1;
      if (next >= 0) {
        ev.preventDefault();
        exploreBtns[next].focus();
      }
    });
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
        card.hidden = card.dataset.casePreview !== opts.projectKey;
      }
    }

    loadPanelImages(target);
    const closeBtn = target.querySelector('[data-close-modal]');
    const activeTab = target.querySelector('[role="tab"][aria-selected="true"]');
    (activeTab || closeBtn || target).focus({ preventScroll: true });
  }

  function closeStudioPanel() {
    if (!activeModal || !modalBackdrop) return;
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
  }

  if (modalBackdrop) {
    modalBackdrop.addEventListener('click', ev => {
      if (ev.target === modalBackdrop || ev.target.closest('[data-close-modal]')) {
        closeStudioPanel();
      }
    });
    modalBackdrop.addEventListener('keydown', ev => {
      if (!activeModal) return;
      if (ev.key === 'Escape') {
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
    if (kind === 'contacto') openStudioPanel('contacto', {}, pin);
    else if (kind === 'servicios') openStudioPanel('taller', { tab: 'servicios' }, pin);
    else if (kind === 'proceso') openStudioPanel('taller', { tab: 'proceso' }, pin);
    else if (kind === 'galeria') openStudioPanel('galeria', { family: 'todos' }, pin);
    else if (kind.startsWith('caso-')) openStudioPanel('caso', { projectKey: kind.replace('caso-', '') }, pin);
  });

  // Botones rápidos de la barra superior del estudio (HUD)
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

  function updateLighting(evening, shouldAnnounce = true) {
    if (!lightBtn) return;
    const pressed = String(Boolean(evening));
    const nextLabel = evening ? 'Modo día' : 'Modo tarde';
    if (lightBtn.getAttribute('aria-pressed') !== pressed) {
      lightBtn.setAttribute('aria-pressed', pressed);
    }
    if (lightBtn.textContent !== nextLabel) {
      lightBtn.textContent = nextLabel;
    }
    if (shouldAnnounce) {
      announce(evening ? 'Luz cálida de tarde activada.' : 'Luz natural de día activada.');
    }
  }

  function closeMessage(restore = true) {
    if (message.hidden) return false;
    message.hidden = true;
    world?.setPanelOpen(false);
    if (restore) (messageTrigger?.getClientRects().length ? messageTrigger : viewport).focus({ preventScroll: true });
    messageTrigger = null;
    return true;
  }

  function openMessage(title, body, trigger) {
    releaseStick();
    messageTrigger = trigger;
    messageTitle.textContent = title;
    messageBody.textContent = body;
    message.hidden = false;
    world?.setPanelOpen(true);
    message.focus({ preventScroll: true });
  }

  message.addEventListener('click', () => closeMessage());

  async function ensureWorldLoaded() {
    if (world) return world;
    if (loadingWorld) return loadingWorld;

    loadingWorld = (async () => {
      try {
        if (!canvas?.getContext('2d', { alpha: false })) throw new Error('Canvas 2D no disponible');
        const { createStudioWorld } = await import('./studio-world.js');
        const instance = createStudioWorld({
          canvas,
          reducedMotion,
          onZoneChange(zone) {
            const label = ZONE_NAMES[zone] || 'Estudio';
            if (zoneBadge && cachedZoneText !== label) {
              cachedZoneText = label;
              zoneBadge.textContent = label;
            }
            announce('Área actual: ' + label + '.');
          },
          onProximityChange(info) {
            syncProximityDom(info);
          },
          onInteract(st, extra) {
            const control = document.activeElement;
            const trigger = control === proxBtn || control === mobileInteractBtn ? control : viewport;
            if (st.panel === 'toggle-light') {
              updateLighting(extra.evening, true);
              openMessage(st.actionLabel, extra.evening ? 'Cae la tarde y los faroles del estudio iluminan la casa.' : 'La luz clara de día vuelve al estudio y al jardín.', trigger);
            } else if (st.message) openMessage(st.actionLabel, st.message, trigger);
            else if (st.panel === 'contacto') openStudioPanel('contacto', {}, trigger);
            else if (st.panel === 'taller') openStudioPanel('taller', { tab: st.tab }, trigger);
            else if (st.panel === 'galeria') openStudioPanel('galeria', { family: st.family }, trigger);
            else if (st.panel === 'caso') openStudioPanel('caso', { projectKey: st.projectKey }, trigger);
          }
        });
        if (!instance) throw new Error('No se pudo iniciar el recorrido');
        world = instance;
        updateLighting(instance.isEvening(), false);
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

  async function enterExploreMode(triggerBtn) {
    exploring = true;
    exploreTrigger = triggerBtn;
    const mode = triggerBtn.dataset.mode;
    studioRoot.dataset.mode = mode;
    viewport.dataset.mode = mode;
    document.body.dataset.studioMode = mode;
    studioRoot.classList.add('is-exploring');
    document.body.classList.add('studio-exploring-active');
    for (const b of exploreBtns) b.setAttribute('aria-expanded', 'true');

    window.scrollTo({ top: 0, behavior: 'instant' });

    const instance = await ensureWorldLoaded();
    if (!exploring || exploreTrigger !== triggerBtn) return;
    if (instance) {
      updateLighting(instance.isEvening(), false);
      instance.returnToEntrance();
      instance.resume();
      viewport.tabIndex = 0;
      viewport.focus({ preventScroll: true });
      announce(mode === 'desktop'
        ? 'Usa WASD o las flechas para caminar y E para abrir estaciones.'
        : 'Mueve la palanca para caminar. Usa A para abrir estaciones y B para cerrar diálogos.');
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
    if (world) world.suspend();
    viewport.tabIndex = -1;
    announce('Volviste a la pantalla de título.');
    (exploreTrigger || exploreBtns[0])?.focus({ preventScroll: true });
  }

  for (const btn of exploreBtns) {
    btn.addEventListener('click', () => {
      if (exploring) exitExploreMode();
      else enterExploreMode(btn);
    });
  }

  exitBtn.addEventListener('click', exitExploreMode);
  function back() {
    if (activeModal) closeStudioPanel();
    else if (!closeMessage() && !closeMenu(true)) exitExploreMode();
  }
  mobileBackBtn.addEventListener('click', back);

  if (entranceBtn) {
    entranceBtn.addEventListener('click', () => {
      if (world) {
        closeMessage(false);
        closeMenu();
        world.returnToEntrance();
        announce('De vuelta en el puente de entrada.');
        viewport.focus({ preventScroll: true });
      }
    });
  }

  if (lightBtn) {
    lightBtn.addEventListener('click', () => {
      if (world) {
        closeMessage(false);
        closeMenu();
        updateLighting(world.toggleLighting(), true);
        viewport.focus({ preventScroll: true });
      }
    });
  }

  if (proxBtn) {
    proxBtn.addEventListener('click', ev => {
      ev.stopPropagation();
      if (!closeMessage() && world) world.interactCurrent();
    });
  }

  if (mobileInteractBtn) {
    mobileInteractBtn.addEventListener('click', () => {
      if (!closeMessage() && world) world.interactCurrent();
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
      if (!ev.repeat) back();
      return;
    }

    const onStage = document.activeElement === viewport;
    const interact = ev.code === 'KeyE' || ((onStage || document.activeElement === message) && (ev.key === 'Enter' || ev.code === 'Space'));
    if (interact) {
      ev.preventDefault();
      if (!ev.repeat && !closeMessage()) world?.interactCurrent();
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

  motionQuery.addEventListener('change', ev => {
    reducedMotion = ev.matches;
    if (world) world.setReducedMotion(reducedMotion);
  });
})();
