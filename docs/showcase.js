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

  function closeMessage(restore = true) {
    if (message.hidden) return false;
    if (typingTimer !== null) { clearInterval(typingTimer); typingTimer = null; }
    message.classList.remove('is-typing');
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
    messageFull.textContent = body;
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
    world?.setPanelOpen(true);
    message.focus({ preventScroll: true });
  }

  message.addEventListener('click', ev => {
    ev.stopPropagation();
    advanceMessage();
  });
  message.addEventListener('keydown', ev => {
    if (ev.key === 'Enter' || ev.key === ' ' || ev.code === 'KeyE') {
      ev.preventDefault();
      ev.stopPropagation();
      if (!ev.repeat) advanceMessage();
    }
  });
  void messageNext;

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
            if (st.message) openMessage(st.actionLabel, st.message, trigger);
            else if (st.panel === 'contacto') openStudioPanel('contacto', {}, trigger);
            else if (st.panel === 'taller') openStudioPanel('taller', { tab: st.tab }, trigger);
            else if (st.panel === 'galeria') openStudioPanel('galeria', { family: st.family }, trigger);
            else if (st.panel === 'caso') openStudioPanel('caso', { projectKey: st.projectKey }, trigger);
          }
        });
        if (!instance) throw new Error('No se pudo iniciar el recorrido');
        world = instance;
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

  // Intro tipo firma: «Portafolio de Hector Quezada» se escribe a mano y se abre el jardín.
  const intro = document.querySelector('[data-intro]');
  let introPlaying = false;
  function playIntro() {
    if (!intro) return Promise.resolve();
    introPlaying = true;
    announce('Portafolio de Hector Quezada.');
    intro.hidden = false;
    intro.classList.remove('is-leaving');
    // Reinicia las animaciones CSS al repetir la intro.
    void intro.offsetWidth;
    intro.classList.add('is-playing');
    return new Promise(resolve => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        intro.removeEventListener('pointerdown', finish);
        window.removeEventListener('keydown', onKey, true);
        resolve();
      };
      const onKey = ev => { if (ev.key !== 'Tab') { ev.preventDefault(); finish(); } };
      const timer = setTimeout(finish, reducedMotion ? 1400 : 3400);
      // Pequeña pausa antes de aceptar el salto, para que el toque de «Entrar» no la cierre.
      setTimeout(() => {
        if (done) return;
        intro.addEventListener('pointerdown', finish);
        window.addEventListener('keydown', onKey, true);
      }, 350);
    });
  }
  function closeIntro() {
    if (!intro || intro.hidden) return;
    intro.classList.add('is-leaving');
    setTimeout(() => {
      intro.hidden = true;
      intro.classList.remove('is-playing', 'is-leaving');
      introPlaying = false;
    }, reducedMotion ? 0 : 520);
  }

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
      target: () => ({ x: 248, y: 196 })
    }),
    use: () => ({
      icon: 'spark',
      text: isTouchMode() ? 'Toca lo que brilla para abrirlo. Empieza por la puerta.' : 'Haz clic en lo que brilla para abrirlo, o acércate y pulsa E. Empieza por la puerta.',
      target: () => world?.pointOf('entrada') || null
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
  function placeRing() {
    coachRaf = null;
    if (!coachStep || !world) return;
    const step = COACH_STEPS[coachStep]();
    const point = step.target();
    const p = point && world.project(point.x, point.y);
    const box = viewport.getBoundingClientRect();
    if (p && p.x > box.left + 20 && p.x < box.right - 20 && p.y > box.top + 20 && p.y < box.bottom - 20) {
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
  function back() {
    if (activeModal) closeStudioPanel();
    else if (!advanceMessage() && !closeMenu(true)) exitExploreMode();
  }
  mobileBackBtn.addEventListener('click', back);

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
        else back();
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
