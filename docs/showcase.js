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

  // 3. Estudio en miniatura en portada (index.html)
  const studioRoot = document.querySelector('[data-studio]');
  if (!studioRoot) return;

  const viewport = studioRoot.querySelector('[data-studio-viewport]');
  const canvas = studioRoot.querySelector('[data-studio-canvas]');
  const exploreBtns = Array.from(document.querySelectorAll('[data-action="explore-studio"]'));
  const menuBtn = studioRoot.querySelector('[data-game-menu]');
  const exitBtn = studioRoot.querySelector('[data-action="exit-studio"]');
  const entranceBtn = studioRoot.querySelector('[data-action="return-entrance"]');
  const lightBtn = studioRoot.querySelector('[data-action="toggle-light"]');
  const proxBtn = studioRoot.querySelector('[data-proximity-prompt]');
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
  const dpadBtns = Array.from(studioRoot.querySelectorAll('[data-dpad]'));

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

  const ZONE_NAMES = {
    patio: 'Patio de entrada',
    taller: 'El Taller · Servicios y Proceso',
    galeria: 'Galería · Pared de proyectos'
  };

  const announce = text => {
    if (liveStatus) liveStatus.textContent = text;
  };

  function loadPanelImages(panel) {
    for (const img of panel.querySelectorAll('img[data-deferred-src]')) {
      if (img.closest('[hidden]')) continue;
      img.src = img.dataset.deferredSrc;
      img.removeAttribute('data-deferred-src');
    }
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

    lastTrigger = triggerEl || document.activeElement;
    closeMessage(false);
    for (const m of modals) m.hidden = m !== target;
    // Hidratar imágenes diferidas del modal únicamente cuando se abre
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

    // Si es el panel de un caso destacado individual, mostrar la ficha solicitada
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
    world?.clearInput();
    menuBtn.setAttribute('aria-expanded', 'true');
  });
  canvas.addEventListener('pointerdown', () => closeMenu());

  function updateLighting(evening) {
    lightBtn.setAttribute('aria-pressed', String(evening));
    lightBtn.textContent = evening ? 'Modo día' : 'Modo tarde';
    announce(evening ? 'Luz cálida de taller activada.' : 'Luz natural de día activada.');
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
    messageTrigger = trigger;
    messageTitle.textContent = title;
    messageBody.textContent = body;
    message.hidden = false;
    world.setPanelOpen(true);
    message.focus({ preventScroll: true });
  }

  message.addEventListener('click', () => closeMessage());

  // El mapa queda disponible mientras se carga el módulo y si falla el contexto 2D.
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
            zoneBadge.textContent = label;
            announce('Área actual: ' + label + '.');
          },
          onProximityChange(info) {
            const label = info?.station.actionLabel;
            proxBtn.hidden = !label;
            mobileInteractBtn.disabled = !label;
            if (label) {
              proxLabel.textContent = label;
              mobileInteractBtn.setAttribute('aria-label', 'Interactuar: ' + label);
            } else {
              mobileInteractBtn.setAttribute('aria-label', 'Interactuar');
            }
          },
          onInteract(st, extra) {
            const control = document.activeElement;
            const trigger = control === proxBtn || control === mobileInteractBtn ? control : viewport;
            if (st.panel === 'toggle-light') {
              updateLighting(extra.evening);
              openMessage(st.actionLabel, extra.evening ? 'La luz baja y el taller se ilumina con los faroles.' : 'La luz de día vuelve al estudio.', trigger);
            } else if (st.message) openMessage(st.actionLabel, st.message, trigger);
            else if (st.panel === 'contacto') openStudioPanel('contacto', {}, trigger);
            else if (st.panel === 'taller') openStudioPanel('taller', { tab: st.tab }, trigger);
            else if (st.panel === 'galeria') openStudioPanel('galeria', { family: st.family }, trigger);
            else if (st.panel === 'caso') openStudioPanel('caso', { projectKey: st.projectKey }, trigger);
          }
        });
        if (!instance) throw new Error('No se pudo iniciar el recorrido');
        world = instance;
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
    studioRoot.dataset.mode = triggerBtn.dataset.mode;
    viewport.dataset.mode = triggerBtn.dataset.mode;
    document.body.dataset.studioMode = triggerBtn.dataset.mode;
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
      const mode = triggerBtn.dataset.mode;
      announce(mode === 'desktop'
        ? 'Usa WASD o las flechas para caminar y E para interactuar.'
        : mode === 'mobile' ? 'Usa la cruceta para caminar y A para interactuar.'
          : 'Usa la palanca para caminar y A para interactuar.');
    } else {
      const firstPin = studioRoot.querySelector('[data-hotspot]');
      if (firstPin) firstPin.focus({ preventScroll: true });
    }
  }

  function exitExploreMode() {
    if (activeModal) closeStudioPanel();
    closeMessage(false);
    exploring = false;
    studioRoot.classList.remove('is-exploring');
    document.body.classList.remove('studio-exploring-active');
    closeMenu();
    delete document.body.dataset.studioMode;
    window.scrollTo({ top: 0, behavior: 'instant' });
    for (const b of exploreBtns) b.setAttribute('aria-expanded', 'false');
    if (proxBtn) proxBtn.hidden = true;
    if (world) world.suspend();
    viewport.tabIndex = -1;
    announce('Saliste del modo explorar.');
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
        announce('De vuelta en el patio de entrada.');
        viewport.focus({ preventScroll: true });
      }
    });
  }

  if (lightBtn) {
    lightBtn.addEventListener('click', () => {
      if (world) {
        closeMessage(false);
        closeMenu();
        updateLighting(world.toggleLighting());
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

  // Selección con ratón o toque sobre el lienzo
  if (canvas) {
    let downPt = null;
    canvas.addEventListener('pointerdown', ev => {
      if (!exploring || !world || activeModal || !message.hidden || !ev.isPrimary || ev.button !== 0) return;
      downPt = { x: ev.clientX, y: ev.clientY, pointer: ev.pointerId };
    });
    canvas.addEventListener('pointerup', ev => {
      if (downPt?.pointer !== ev.pointerId || !exploring || !world || activeModal) return;
      const moved = Math.hypot(ev.clientX - downPt.x, ev.clientY - downPt.y);
      downPt = null;
      if (moved < 10) {
        viewport.focus({ preventScroll: true });
        world.handlePointerSelect(ev.clientX, ev.clientY);
      }
    });
    canvas.addEventListener('pointercancel', () => { downPt = null; });
  }

  // Control táctil sencillo (D-pad) en modo caminable móvil
  for (const btn of dpadBtns) {
    const dir = btn.dataset.dpad;
    btn.addEventListener('pointerdown', ev => {
      if (!world || !exploring || activeModal || !message.hidden) return;
      ev.preventDefault();
      btn.setPointerCapture(ev.pointerId);
      world.setKey(dir, true);
    });
    const release = () => world?.setKey(dir, false);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('click', ev => {
      if (!ev.detail && world && exploring && message.hidden && !activeModal) {
        world.setKey(dir, true);
        setTimeout(release, 100);
      }
    });
  }

  let stickPointer = null;
  const stickThumb = stick.firstElementChild;
  function moveStick(ev) {
    if (ev.pointerId !== stickPointer || !world || activeModal || !message.hidden) return;
    const bounds = stick.getBoundingClientRect();
    const x = ev.clientX - bounds.left - bounds.width / 2;
    const y = ev.clientY - bounds.top - bounds.height / 2;
    const radius = Math.max(28, Math.hypot(x, y));
    stickThumb.style.transform = `translate(${Math.round(x / radius * 26)}px, ${Math.round(y / radius * 26)}px)`;
    world.setJoystick(x / radius, y / radius);
  }
  function releaseStick() {
    stickPointer = null;
    stickThumb.style.transform = '';
    world?.setJoystick(0, 0);
  }
  stick.addEventListener('pointerdown', ev => {
    if (stickPointer !== null || !world || !exploring || activeModal || !message.hidden) return;
    stickPointer = ev.pointerId;
    stick.setPointerCapture(ev.pointerId);
    moveStick(ev);
  });
  stick.addEventListener('pointermove', moveStick);
  stick.addEventListener('pointerup', releaseStick);
  stick.addEventListener('pointercancel', releaseStick);
  stick.addEventListener('lostpointercapture', releaseStick);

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

    if (ev.key === 'Escape') {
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

  window.addEventListener('blur', () => {
    releaseStick();
    if (world) world.clearInput();
  });

  motionQuery.addEventListener('change', ev => {
    reducedMotion = ev.matches;
    if (world) world.setReducedMotion(reducedMotion);
  });
})();
