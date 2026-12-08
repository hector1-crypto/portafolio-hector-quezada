// Jardín y casa de Hector Quezada: motor 2D en canvas con arte de SpriteCook.
// Dos escenas (jardín exterior e interior de la casa), máscaras de paso, profundidad por base,
// cámara de escala entera en píxeles de dispositivo y gestos ambientales que respetan el movimiento reducido.

const ART_BASE = new URL('./assets/world/', import.meta.url);
const ART_FILES = {
  jardin: 'jardin.png',
  frente: 'jardin-frente.png',
  casa: 'casa.png',
  heroe: 'heroe.png',
  buzon: 'buzon.png'
};

let artPromise = null;
export function preloadWorldArt() {
  if (!artPromise) {
    artPromise = Promise.all(Object.entries(ART_FILES).map(([key, file]) => new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve([key, img]);
      img.onerror = () => reject(new Error('No se pudo cargar ' + file));
      img.src = new URL(file, ART_BASE).href;
    }))).then(Object.fromEntries);
    artPromise.catch(() => { artPromise = null; });
  }
  return artPromise;
}

const VOID = '#0f140f';
const CELL = 4;
const NEAR = 20;
const HERO_W = 22;
const HERO_H = 44;
const DIRS = { down: 0, left: 1, right: 2, up: 3 };
const WALK_CYCLE = [1, 0, 2, 0];

const rect = (x0, y0, x1, y1) => ({ x0, y0, x1, y1 });
const inRect = (r, x, y) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;
function inPoly(poly, x, y) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// ——— Escenas ———
// Coordenadas en píxeles del mundo; la posición del héroe es el punto de apoyo de los pies.
const SCENES = {
  jardin: {
    id: 'jardin',
    image: 'jardin',
    width: 511,
    height: 291,
    spawn: { x: 235, y: 244, dir: 'up' },
    fromHouse: { x: 254, y: 128, dir: 'down' },
    walk: [
      rect(212, 226, 258, 291), // puente
      [[214, 230], [258, 230], [268, 206], [274, 176], [276, 150], [274, 136], [220, 136], [224, 160], [224, 190], [216, 214]], // sendero
      rect(219, 124, 276, 140), // escalones
      rect(100, 110, 330, 124), // engawa
      rect(96, 124, 216, 137), // pasto bajo la engawa
      [[160, 136], [228, 136], [228, 214], [204, 222], [166, 222], [160, 200]], // pasto junto al farol
      rect(262, 126, 440, 168), // pasto bajo el cerezo grande
      rect(262, 168, 322, 196) // orilla del estanque
    ],
    block: [
      rect(126, 104, 162, 121), // bonsái de la engawa
      rect(170, 189, 202, 210), // farol de piedra
      rect(298, 150, 310, 169), // tronco del cerezo joven
      rect(336, 116, 354, 134), // barril
      rect(273, 178, 291, 189), // buzón
      rect(286, 190, 330, 230), // roca de la orilla
      rect(440, 150, 511, 240) // tronco del cerezo grande
    ],
    exits: [{ zone: rect(239, 108, 270, 118), dir: 'up', to: 'casa' }],
    occluders: [
      { sx: 278, sy: 104, sw: 58, sh: 66, base: 168 }, // cerezo joven
      { sx: 334, sy: 90, sw: 177, sh: 148, base: 232 }, // cerezo grande
      { sx: 168, sy: 160, sw: 35, sh: 46, base: 206 } // farol
    ],
    sprites: [{ image: 'buzon', x: 272, y: 150, base: 188 }],
    pond: { cx: 398, cy: 212, rx: 66, ry: 30 },
    lantern: { x: 187, y: 188, r: 26 },
    window: { x: 254, y: 96 },
    canopies: [rect(286, 112, 330, 150), rect(338, 100, 500, 170), rect(26, 14, 100, 92)],
    stations: [
      { id: 'entrada', x: 254, y: 120, actionLabel: 'Entrar a la casa', action: 'enter', primary: true, mark: { x: 254, y: 68 }, hit: rect(236, 70, 272, 126) },
      { id: 'buzon', x: 270, y: 186, panel: 'contacto', actionLabel: 'Buzón · Escríbeme', primary: true, mark: { x: 281, y: 144 }, hit: rect(266, 146, 296, 194) },
      { id: 'estanque', x: 318, y: 184, actionLabel: 'Estanque', pond: true, hit: rect(332, 182, 460, 246),
        message: 'Una hoja de cerezo cae al agua y abre un anillo que se aquieta despacio. Aquí hago pausa antes de empezar algo nuevo.' },
      { id: 'grava', x: 170, y: 160, actionLabel: 'Jardín de grava', hit: rect(14, 138, 160, 208),
        message: 'La grava está rastrillada en líneas paralelas alrededor de dos piedras. Mejor la rodeo para no deshacer el dibujo.' },
      { id: 'bonsai', x: 146, y: 128, actionLabel: 'Bonsái junto al taller', hit: rect(126, 78, 162, 122),
        message: 'Un pino pequeño en su maceta. Lo podo poco y seguido; con los proyectos trabajo igual.' },
      { id: 'farol', x: 187, y: 216, actionLabel: 'Farol de piedra', hit: rect(168, 160, 204, 212),
        message: 'La vela del farol marca el camino cuando cae la tarde.' }
    ]
  },
  casa: {
    id: 'casa',
    image: 'casa',
    width: 512,
    height: 287,
    spawn: { x: 254, y: 174, dir: 'up' },
    walk: [
      rect(108, 100, 245, 176), // taller (tatami)
      rect(244, 150, 263, 176), // paso en el tabique
      rect(262, 96, 452, 176), // galería
      rect(238, 176, 270, 190) // umbral hacia el jardín
    ],
    block: [
      rect(100, 30, 122, 108), // librero
      rect(136, 60, 232, 118), // escritorio
      rect(228, 80, 247, 116), // lámpara
      rect(172, 112, 212, 127), // cojín
      rect(278, 60, 318, 142), // vitrina Mantis
      rect(337, 60, 376, 142), // vitrina Noblisse
      rect(390, 60, 434, 142) // vitrina Kairos
    ],
    exits: [{ zone: rect(236, 186, 272, 190), dir: 'down', to: 'jardin' }],
    occluders: [],
    sprites: [],
    noren: { x: 222, y: 196, w: 64, h: 18 },
    stations: [
      { id: 'mesa', x: 160, y: 124, panel: 'taller', tab: 'servicios', actionLabel: 'Mesa de trabajo · Servicios', primary: true, mark: { x: 184, y: 58 }, hit: rect(136, 58, 232, 120) },
      { id: 'libreta', x: 128, y: 112, panel: 'taller', tab: 'proceso', actionLabel: 'Libreta de proceso', primary: true, mark: { x: 105, y: 24 }, hit: rect(88, 26, 124, 110) },
      { id: 'bonsai-interior', x: 116, y: 138, actionLabel: 'Bonsái del taller', hit: rect(72, 106, 108, 162),
        message: 'Dentro también hay un bonsái. Me recuerda que un buen resultado se construye con ajustes pequeños.' },
      { id: 'lampara', x: 236, y: 122, actionLabel: 'Lámpara de papel', hit: rect(228, 78, 248, 118),
        message: 'La lámpara da una luz cálida y baja. Así trabajo de noche sin cansar la vista.' },
      { id: 'galeria', x: 327, y: 108, panel: 'galeria', family: 'todos', actionLabel: 'Pared de proyectos', primary: true, mark: { x: 346, y: 24 }, hit: rect(300, 26, 394, 60) },
      { id: 'caso-mantis', x: 299, y: 148, panel: 'caso', projectKey: 'mantis', actionLabel: 'Vitrina · Mantis', primary: true, mark: { x: 299, y: 62 }, hit: rect(278, 62, 320, 144) },
      { id: 'caso-noblisse', x: 355, y: 148, panel: 'caso', projectKey: 'noblisse', actionLabel: 'Vitrina · House of Noblisse', primary: true, mark: { x: 355, y: 58 }, hit: rect(334, 60, 378, 144) },
      { id: 'caso-kairos', x: 411, y: 148, panel: 'caso', projectKey: 'kairos', actionLabel: 'Vitrina · Kairos World', primary: true, mark: { x: 412, y: 62 }, hit: rect(390, 62, 434, 144) },
      { id: 'salida', x: 254, y: 182, actionLabel: 'Salir al jardín', action: 'exit', primary: true, mark: { x: 254, y: 200 }, hit: rect(222, 182, 286, 232) }
    ]
  }
};

for (const scene of Object.values(SCENES)) {
  scene.cols = Math.ceil(scene.width / CELL);
  scene.rows = Math.ceil(scene.height / CELL);
  scene.isWalk = (x, y) => {
    if (x < 0 || y < 0 || x >= scene.width || y >= scene.height) return false;
    let ok = false;
    for (const shape of scene.walk) {
      if (Array.isArray(shape) ? inPoly(shape, x, y) : inRect(shape, x, y)) { ok = true; break; }
    }
    if (!ok) return false;
    for (const b of scene.block) if (inRect(b, x, y)) return false;
    return true;
  };
  const grid = new Uint8Array(scene.cols * scene.rows);
  for (let r = 0; r < scene.rows; r++) {
    for (let c = 0; c < scene.cols; c++) grid[r * scene.cols + c] = scene.isWalk(c * CELL + CELL / 2, r * CELL + CELL / 2) ? 1 : 0;
  }
  scene.grid = grid;
  for (const st of scene.stations) st.scene = scene.id;
}

const ALL_STATIONS = [...SCENES.jardin.stations, ...SCENES.casa.stations];

function canStandIn(scene, x, y) {
  return scene.isWalk(x - 4, y - 2) && scene.isWalk(x + 4, y - 2) && scene.isWalk(x - 4, y + 1) && scene.isWalk(x + 4, y + 1);
}

function bfs(scene, sx, sy) {
  const { cols, rows, grid } = scene;
  const start = Math.floor(sy / CELL) * cols + Math.floor(sx / CELL);
  const before = new Map([[start, null]]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i];
    const c = cell % cols;
    const r = (cell - c) / cols;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
      const n = nr * cols + nc;
      if (!grid[n] || before.has(n)) continue;
      const cx = nc * CELL + CELL / 2;
      const cy = nr * CELL + CELL / 2;
      if (!canStandIn(scene, cx, cy)) continue;
      before.set(n, cell);
      queue.push(n);
    }
  }
  return { queue, before };
}

const cellCenter = (scene, cell) => ({ x: (cell % scene.cols) * CELL + CELL / 2, y: Math.floor(cell / scene.cols) * CELL + CELL / 2 });

// ——— Dibujo ———
function drawHero(ctx, art, x, y, dir, frame, breathe) {
  const sx = frame * HERO_W;
  const sy = DIRS[dir] * HERO_H;
  const dx = Math.round(x - HERO_W / 2);
  const dy = Math.round(y - HERO_H + 1);
  // Sombra de contacto: oscurece el suelo, no cubre al personaje.
  ctx.fillStyle = 'rgba(12, 8, 6, 0.38)';
  ctx.fillRect(dx + 5, dy + HERO_H - 3, 12, 3);
  ctx.fillRect(dx + 7, dy + HERO_H - 4, 8, 1);
  ctx.fillRect(dx + 7, dy + HERO_H, 8, 1);
  if (breathe) {
    // Respiración: la parte alta baja un píxel y el torso cubre la costura.
    ctx.drawImage(art.heroe, sx, sy + 22, HERO_W, HERO_H - 22, dx, dy + 22, HERO_W, HERO_H - 22);
    ctx.drawImage(art.heroe, sx, sy, HERO_W, 23, dx, dy + 1, HERO_W, 23);
  } else {
    ctx.drawImage(art.heroe, sx, sy, HERO_W, HERO_H, dx, dy, HERO_W, HERO_H);
  }
}

function drawGlow(ctx, x, y, r, alpha, color = '255, 178, 92') {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${color}, ${alpha})`);
  g.addColorStop(1, `rgba(${color}, 0)`);
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalCompositeOperation = 'source-over';
}

function drawRing(ctx, ring) {
  const k = ring.age / ring.life;
  const rx = Math.round(2 + k * 11);
  const ry = Math.max(1, Math.round(rx * 0.42));
  ctx.globalAlpha = (1 - k) * 0.7;
  ctx.fillStyle = '#cfe9e4';
  // Anillo en píxeles: puntos sobre la elipse, sin antialias.
  const steps = 10 + rx * 3;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    ctx.fillRect(Math.round(ring.x + Math.cos(a) * rx), Math.round(ring.y + Math.sin(a) * ry), 1, 1);
  }
  ctx.globalAlpha = 1;
}

const PETAL_COLORS = ['#f2b6c6', '#e98aa6', '#ffd6df'];

// ——— Póster estático (sin JavaScript y vista previa) ———
export async function drawStudioPoster(canvas, scale = 1) {
  const art = await preloadWorldArt();
  const scene = SCENES.jardin;
  canvas.width = scene.width * scale;
  canvas.height = scene.height * scale;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.drawImage(art.jardin, 0, 0);
  ctx.drawImage(art.buzon, 272, 150);
  drawHero(ctx, art, scene.spawn.x, scene.spawn.y + 10, 'up', 0, false);
  for (const o of scene.occluders) ctx.drawImage(art.frente, o.sx, o.sy, o.sw, o.sh, o.sx, o.sy, o.sw, o.sh);
  drawGlow(ctx, scene.lantern.x, scene.lantern.y, scene.lantern.r, 0.22);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return canvas;
}

// ——— Motor ———
export function createStudioWorld({ canvas, onProximityChange, onZoneChange, onInteract, onSceneChange, onActivity, reducedMotion }) {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return null;
  const frame = canvas.parentElement;
  let art = null;
  let scene = SCENES.jardin;
  const position = { x: scene.spawn.x, y: scene.spawn.y };
  let direction = scene.spawn.dir;
  const view = { x: 0, y: 0, width: 320, height: 200, scale: 1, touch: false };
  const keys = new Set();
  const joystick = { x: 0, y: 0, active: false };
  let near = null, reportedNear, reportedTouch, zone = null;
  let route = [], destination = null, pendingStation = null;
  let panelOpen = false, suspended = true, inView = true;
  let raf = null, last = null, clock = 0, stride = 0, moving = false;
  let fade = null; // { t, to, spawn, swapped }
  const petals = [];
  const rings = [];
  let petalTimer = 0;

  preloadWorldArt().then(images => {
    art = images;
    if (!suspended) paint();
  }).catch(() => {});

  function clearInput() {
    keys.clear();
    joystick.x = 0;
    joystick.y = 0;
    joystick.active = false;
  }
  function cancelRoute() {
    route = [];
    destination = null;
    pendingStation = null;
  }

  const canStand = (x, y) => canStandIn(scene, x, y);

  function face(dx, dy) {
    if (!dx && !dy) return;
    direction = Math.abs(dx) > Math.abs(dy) * 1.05 ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
  }

  function move(dx, dy, slide) {
    const sx = position.x;
    const sy = position.y;
    if (dx && canStand(position.x + dx, position.y)) position.x += dx;
    if (dy && canStand(position.x, position.y + dy)) position.y += dy;
    if (slide && position.x === sx && position.y === sy) {
      // Deslizamiento en esquinas: prueba desplazamientos laterales cortos.
      const mag = Math.hypot(dx, dy);
      outer: for (let probe = 1; probe <= 5; probe++) {
        for (const sign of [1, -1]) {
          const ox = dy ? sign * probe : 0;
          const oy = dx ? sign * probe : 0;
          if (canStand(sx + ox + dx, sy + oy + dy)) {
            const k = Math.min(1, mag / probe);
            const nx = sx + ox * k;
            const ny = sy + oy * k;
            if (canStand(nx, ny)) { position.x = nx; position.y = ny; }
            break outer;
          }
        }
      }
    }
    face(dx, dy);
    const moved = Math.hypot(position.x - sx, position.y - sy);
    stride += moved;
    return moved;
  }

  function stationDistance(st) {
    return st.scene === scene.id ? Math.hypot(position.x - st.x, (position.y - st.y) * 1.3) : Infinity;
  }
  function proximity() {
    let best = null;
    let bestD = NEAR;
    for (const st of scene.stations) {
      const d = stationDistance(st);
      if (d <= bestD) { bestD = d; best = st; }
    }
    return best;
  }

  function zoneOf() {
    if (scene.id === 'jardin') return 'jardin';
    return position.x < 248 ? 'taller' : 'galeria';
  }

  function updateContext() {
    near = fade ? null : proximity();
    const z = zoneOf();
    if (z !== zone) {
      zone = z;
      onZoneChange?.(zone);
    }
    if (near !== reportedNear || view.touch !== reportedTouch) {
      reportedNear = near;
      reportedTouch = view.touch;
      onProximityChange?.(near ? { station: near, touch: view.touch } : null);
    }
  }

  function startTransition(to, spawn) {
    cancelRoute();
    clearInput();
    if (reducedMotion) {
      switchScene(to, spawn);
      return;
    }
    fade = { t: 0, to, spawn, swapped: false };
  }

  function switchScene(to, spawn) {
    scene = SCENES[to];
    const s = spawn || scene.spawn;
    position.x = s.x;
    position.y = s.y;
    direction = s.dir;
    petals.length = 0;
    rings.length = 0;
    near = null;
    resize();
    computeCamera();
    onSceneChange?.(scene.id);
    updateContext();
  }

  function useStation(st) {
    if (!st || panelOpen || suspended || fade) return false;
    cancelRoute();
    clearInput();
    if (st.action === 'enter') { startTransition('casa'); return true; }
    if (st.action === 'exit') { startTransition('jardin', SCENES.jardin.fromHouse); return true; }
    if (st.pond) dropPetalOnPond(true);
    onActivity?.('interact');
    onInteract?.(st, {});
    return true;
  }

  function checkExits(dx, dy) {
    for (const exit of scene.exits) {
      const pushing = exit.dir === 'up' ? dy < 0 : dy > 0;
      if (pushing && inRect(exit.zone, position.x, position.y)) {
        if (exit.to === 'casa') startTransition('casa');
        else startTransition('jardin', SCENES.jardin.fromHouse);
        return true;
      }
    }
    return false;
  }

  function plot(point, station, interact) {
    if (suspended || panelOpen || fade) return false;
    cancelRoute();
    const { queue, before } = bfs(scene, position.x, position.y);
    const candidates = station ? queue.filter(cell => {
      const c = cellCenter(scene, cell);
      return Math.hypot(c.x - station.x, (c.y - station.y) * 1.3) <= NEAR - 4;
    }) : queue;
    if (!candidates.length) return false;
    const target = station || point;
    let goal = candidates[0];
    let best = Infinity;
    for (const cell of candidates) {
      const c = cellCenter(scene, cell);
      const d = Math.hypot(c.x - target.x, c.y - target.y);
      if (d < best) { best = d; goal = cell; }
    }
    const path = [];
    for (let cell = goal; cell !== null; cell = before.get(cell)) path.unshift(cellCenter(scene, cell));
    path.shift();
    route = path;
    destination = route.at(-1) || null;
    pendingStation = interact ? station : null;
    if (!route.length && pendingStation) useStation(pendingStation);
    return true;
  }

  function walkStep(dt) {
    const kx = Number(keys.has('right')) - Number(keys.has('left'));
    const ky = Number(keys.has('down')) - Number(keys.has('up'));
    let dx = kx + joystick.x;
    let dy = ky + joystick.y;
    const speed = keys.has('shift') ? 92 : 62;
    if (dx || dy) {
      if (route.length) cancelRoute();
      const len = Math.hypot(dx, dy);
      // El joystick conserva la magnitud analógica; el teclado se normaliza en diagonales.
      const k = len > 1 ? 1 / len : 1;
      const moved = move(dx * k * speed * dt, dy * k * speed * dt, !dx || !dy);
      if (!moved) checkExits(dx, dy);
      else if (scene.exits.some(e => inRect(e.zone, position.x, position.y))) checkExits(dx, dy);
      return moved;
    }
    if (!route.length) return 0;
    let remaining = speed * dt;
    let total = 0;
    while (remaining > 0.01 && route.length) {
      const next = route[0];
      const rx = next.x - position.x;
      const ry = next.y - position.y;
      const dist = Math.hypot(rx, ry);
      if (dist < 0.1) { route.shift(); continue; }
      const step = Math.min(dist, remaining);
      const moved = move((rx / dist) * step, (ry / dist) * step, false);
      total += moved;
      remaining -= step;
      if (moved < 0.01) { cancelRoute(); break; }
      if (Math.hypot(next.x - position.x, next.y - position.y) < 0.1) route.shift();
    }
    if (!route.length) {
      const st = pendingStation;
      destination = null;
      pendingStation = null;
      if (st) {
        // Mirar hacia la estación al llegar.
        face(st.x - position.x, st.y - position.y - 6);
        if (stationDistance(st) <= NEAR) useStation(st);
      }
    }
    return total;
  }

  // ——— Ambiente ———
  function spawnPetal() {
    if (!scene.canopies) return;
    const c = scene.canopies[Math.floor(Math.random() * scene.canopies.length)];
    const x = c.x0 + Math.random() * (c.x1 - c.x0);
    const y = c.y0 + Math.random() * (c.y1 - c.y0);
    petals.push({
      x, y,
      vx: 4 + Math.random() * 5,
      vy: 7 + Math.random() * 5,
      phase: Math.random() * Math.PI * 2,
      land: y + 28 + Math.random() * 60,
      color: PETAL_COLORS[Math.floor(Math.random() * PETAL_COLORS.length)],
      rest: 0
    });
  }
  function inPond(x, y) {
    const p = scene.pond;
    return p && ((x - p.cx) / p.rx) ** 2 + ((y - p.cy) / p.ry) ** 2 <= 1;
  }
  function dropPetalOnPond(withRing) {
    const p = scene.pond;
    if (!p) return;
    const x = p.cx - 20 + Math.random() * 30;
    const y = p.cy - 6 + Math.random() * 12;
    if (withRing) rings.push({ x, y, age: 0, life: reducedMotion ? 1 : 2.4 });
  }

  function stepAmbient(dt) {
    if (reducedMotion) return;
    if (scene.canopies) {
      petalTimer -= dt;
      if (petalTimer <= 0 && petals.length < 14) {
        spawnPetal();
        petalTimer = 0.5 + Math.random() * 0.9;
      }
    }
    for (let i = petals.length - 1; i >= 0; i--) {
      const p = petals[i];
      if (p.rest > 0) {
        p.rest -= dt;
        if (p.rest <= 0) petals.splice(i, 1);
        continue;
      }
      p.phase += dt * 3;
      p.x += (p.vx + Math.sin(p.phase) * 6) * dt;
      p.y += p.vy * dt;
      if (p.y >= p.land) {
        if (inPond(p.x, p.y)) {
          rings.push({ x: p.x, y: p.y, age: 0, life: 2.2 });
          p.rest = 1.6;
        } else {
          p.rest = 2.5;
        }
      }
      if (p.x > scene.width + 4) petals.splice(i, 1);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      rings[i].age += dt;
      if (rings[i].age >= rings[i].life) rings.splice(i, 1);
    }
  }

  // ——— Cámara ———
  function computeCamera() {
    const W = scene.width;
    const H = scene.height;
    // La vista siempre cabe dentro de la escena (modo «cubrir»): nunca hay franjas vacías.
    view.x = Math.round(Math.max(0, Math.min(W - view.width, position.x - view.width / 2)));
    view.y = Math.round(Math.max(0, Math.min(H - view.height, position.y - 22 - view.height * 0.55)));
  }

  function resize() {
    const cssW = frame.clientWidth;
    const cssH = frame.clientHeight;
    if (!cssW || !cssH) return;
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const devW = Math.round(cssW * dpr);
    const devH = Math.round(cssH * dpr);
    const mode = frame.dataset.mode || 'desktop';
    view.touch = mode !== 'desktop';
    // Pantalla completa en cualquier proporción: la escena cubre todo el visor (como background-size: cover).
    // En escritorio apaisado se ve el jardín completo de alto (tejado y puente); en celular vertical
    // la cámara sigue a Hector a lo ancho. El lienzo trabaja en píxeles del mundo y el navegador lo
    // amplía con vecino más cercano, así los bordes siguen nítidos.
    const s = Math.max(1, devW / scene.width, devH / scene.height);
    const w = Math.min(scene.width, Math.ceil(devW / s));
    const h = Math.min(scene.height, Math.ceil(devH / s));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    view.width = w;
    view.height = h;
    view.scale = s / dpr;
    ctx.imageSmoothingEnabled = false;
    computeCamera();
    if (!suspended) paint();
  }

  // ——— Pintado ———
  function paint() {
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = VOID;
    ctx.fillRect(0, 0, view.width, view.height);
    if (!art) return;
    ctx.setTransform(1, 0, 0, 1, -view.x, -view.y);
    ctx.drawImage(art[scene.image], 0, 0);
    const t = clock / 1000;

    if (scene.noren) {
      // La cortina de la entrada se mece de vez en cuando.
      const n = scene.noren;
      const sway = reducedMotion ? 0 : Math.round(Math.sin(t * 1.3) * Math.max(0, Math.sin(t * 0.37)) * 1.4);
      if (sway) {
        ctx.drawImage(art.casa, n.x, n.y + n.h / 2, n.w, n.h / 2, n.x + sway, n.y + n.h / 2, n.w, n.h / 2);
      }
    }
    if (scene.pond && !reducedMotion) {
      // Brillo del agua: reflejo de la ventana encendida sobre el estanque.
      ctx.fillStyle = 'rgba(255, 214, 150, 0.55)';
      for (let i = 0; i < 6; i++) {
        const k = (Math.sin(t * 1.7 + i * 1.9) + 1) / 2;
        if (k < 0.55) continue;
        ctx.fillRect(Math.round(scene.pond.cx - 34 + i * 11 + Math.sin(t + i) * 2), Math.round(scene.pond.cy - 10 + (i % 3) * 7), 3 + (i % 2), 1);
      }
    }
    for (const ring of rings) drawRing(ctx, ring);

    // Profundidad: objetos y héroe ordenados por su base.
    const layers = [];
    for (const sp of scene.sprites) layers.push({ base: sp.base, draw: () => ctx.drawImage(art[sp.image], sp.x, sp.y) });
    for (const o of scene.occluders) layers.push({ base: o.base, draw: () => ctx.drawImage(art.frente, o.sx, o.sy, o.sw, o.sh, o.sx, o.sy, o.sw, o.sh) });
    const step = moving && !reducedMotion ? WALK_CYCLE[Math.floor(stride / 6) % 4] : 0;
    const breathe = !moving && !reducedMotion && Math.floor(clock / 900) % 2 === 1;
    layers.push({ base: position.y + 0.5, draw: () => drawHero(ctx, art, position.x, position.y, direction, step, breathe) });
    layers.sort((a, b) => a.base - b.base);
    if (destination && !reducedMotion) {
      ctx.fillStyle = 'rgba(255, 226, 170, 0.75)';
      ctx.fillRect(Math.round(destination.x) - 2, Math.round(destination.y), 5, 1);
      ctx.fillRect(Math.round(destination.x), Math.round(destination.y) - 2, 1, 5);
    }
    for (const layer of layers) layer.draw();

    for (const p of petals) {
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 1);
      if (Math.sin(p.phase) > 0) ctx.fillRect(Math.round(p.x) + 1, Math.round(p.y) - 1, 1, 1);
    }

    if (scene.lantern) {
      const flicker = reducedMotion ? 0 : Math.sin(t * 7.3) * 0.02 + Math.sin(t * 2.1) * 0.03;
      drawGlow(ctx, scene.lantern.x, scene.lantern.y, scene.lantern.r, 0.2 + flicker);
    }

    // Destellos sobre lo que se puede usar: se ven siempre, así nadie tiene que adivinar.
    for (const st of scene.stations) {
      if (!st.primary || st === near || !st.mark) continue;
      const phase = reducedMotion ? 0 : (t * 2.2 + st.mark.x * 0.05);
      const bob = reducedMotion ? 0 : Math.round(Math.sin(phase) * 1.5);
      const glow = reducedMotion ? 1 : 0.65 + 0.35 * Math.sin(phase * 1.3);
      const x = Math.round(st.mark.x);
      const y = Math.round(st.mark.y + bob);
      ctx.globalAlpha = glow;
      ctx.fillStyle = '#2b1a10';
      ctx.fillRect(x - 1, y - 4, 3, 9);
      ctx.fillRect(x - 4, y - 1, 9, 3);
      ctx.fillStyle = '#ffd88a';
      ctx.fillRect(x, y - 3, 1, 7);
      ctx.fillRect(x - 3, y, 7, 1);
      ctx.fillStyle = '#fff6dc';
      ctx.fillRect(x, y, 1, 1);
      ctx.globalAlpha = 1;
    }

    if (near) {
      // Indicador de estación: rombo flotante sobre el punto de interacción.
      const bob = reducedMotion ? 0 : Math.round(Math.sin(t * 4) * 1);
      const x = Math.round(near.mark ? near.mark.x : near.x);
      const y = Math.round(near.mark ? near.mark.y + bob : near.y - 30 + bob);
      ctx.fillStyle = '#2b1a10';
      ctx.fillRect(x - 3, y - 1, 7, 3);
      ctx.fillRect(x - 1, y - 3, 3, 7);
      ctx.fillStyle = '#ffe2a8';
      ctx.fillRect(x - 2, y, 5, 1);
      ctx.fillRect(x, y - 2, 1, 5);
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (fade) {
      const k = fade.t < 0.28 ? fade.t / 0.28 : Math.max(0, 1 - (fade.t - 0.28) / 0.28);
      ctx.fillStyle = `rgba(10, 8, 6, ${Math.min(1, k)})`;
      ctx.fillRect(0, 0, view.width, view.height);
    }
  }

  function tick(now) {
    const raw = last === null ? 0 : (now - last) / 1000;
    last = now;
    const dt = raw > 0.1 || raw < 0 ? 0 : raw;
    if (!panelOpen) clock += dt * 1000;
    if (fade) {
      fade.t += dt;
      if (!fade.swapped && fade.t >= 0.28) {
        fade.swapped = true;
        switchScene(fade.to, fade.spawn);
      }
      if (fade.t >= 0.56) {
        fade = null;
        updateContext();
      }
      moving = false;
    } else if (!panelOpen) {
      let moved = 0;
      let rem = dt;
      while (rem > 0) {
        const slice = Math.min(1 / 60, rem);
        moved += walkStep(slice);
        rem -= slice;
        if (fade) break;
      }
      const wasMoving = moving;
      moving = moved > 0.001;
      if (moving && !wasMoving) onActivity?.('move');
      updateContext();
    } else {
      moving = false;
    }
    if (!panelOpen) stepAmbient(dt);
    computeCamera();
    paint();
  }

  const canRun = () => !suspended && inView && !document.hidden;
  function loop(now) {
    raf = null;
    if (!canRun()) return;
    tick(now);
    raf = requestAnimationFrame(loop);
  }
  function schedule() {
    if (raf === null && canRun()) raf = requestAnimationFrame(loop);
  }
  function stop() {
    if (raf !== null) cancelAnimationFrame(raf);
    raf = null;
    last = null;
  }
  function visibility() {
    last = null;
    clearInput();
    if (canRun()) schedule();
    else stop();
  }
  const blur = () => clearInput();

  const observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; visibility(); });
  observer.observe(frame);
  const sizeObserver = new ResizeObserver(resize);
  sizeObserver.observe(frame);
  window.addEventListener('resize', resize);
  window.addEventListener('blur', blur);
  document.addEventListener('visibilitychange', visibility);

  resize();

  if (reducedMotion) {
    // Pétalos quietos para que el cuadro conserve el gesto sin animación.
    for (let i = 0; i < 6; i++) petals.push({ x: 300 + i * 22, y: 150 + (i % 3) * 18, vx: 0, vy: 0, phase: i, land: 9999, color: PETAL_COLORS[i % 3], rest: 0 });
  }

  return {
    setKey(key, pressed) { if (pressed) keys.add(key); else keys.delete(key); },
    clearInput,
    cancelRoute,
    setJoystick(x, y, active = (x !== 0 || y !== 0)) {
      joystick.x = x;
      joystick.y = y;
      joystick.active = Boolean(active);
      if (joystick.active) cancelRoute();
    },
    isEvening() { return true; },
    toggleLighting() { return true; },
    getScene() { return scene.id; },
    setPanelOpen(open) {
      panelOpen = open;
      last = null;
      clearInput();
      if (open) cancelRoute();
    },
    interactCurrent() { return useStation(proximity()); },
    goToStation(id, interact = true) {
      const st = ALL_STATIONS.find(s => s.id === id);
      if (!st) return false;
      if (st.scene !== scene.id) {
        switchScene(st.scene, st.scene === 'jardin' ? SCENES.jardin.fromHouse : null);
      }
      return plot(null, st, interact);
    },
    returnToEntrance() {
      cancelRoute();
      clearInput();
      fade = null;
      switchScene('jardin');
      if (!suspended) paint();
    },
    setReducedMotion(value) {
      reducedMotion = value;
      if (value) {
        rings.length = 0;
        if (fade) { switchScene(fade.to, fade.spawn); fade = null; }
      } else {
        petals.length = 0;
      }
      if (!suspended) paint();
    },
    handlePointerSelect(clientX, clientY) {
      if (panelOpen || suspended || fade) return false;
      const b = canvas.getBoundingClientRect();
      if (!b.width || !b.height) return false;
      const x = ((clientX - b.left) * view.width) / b.width + view.x;
      const y = ((clientY - b.top) * view.height) / b.height + view.y;
      if (x < 0 || y < 0 || x >= scene.width || y >= scene.height) return false;
      // Tocar un objeto camina hasta él y lo abre; tocar el suelo solo camina.
      let st = null;
      let bestArea = Infinity;
      for (const s of scene.stations) {
        const r = s.hit;
        if (r && x >= r.x0 - 4 && x <= r.x1 + 4 && y >= r.y0 - 4 && y <= r.y1 + 4) {
          const area = (r.x1 - r.x0) * (r.y1 - r.y0);
          if (area < bestArea) { bestArea = area; st = s; }
        }
      }
      if (!st) {
        let best = 18;
        for (const s of scene.stations) {
          const d = Math.hypot(s.x - x, (s.y - 12 - y) * 0.8);
          if (d < best) { best = d; st = s; }
        }
      }
      onActivity?.('tap');
      if (st && stationDistance(st) <= NEAR) return useStation(st);
      return plot({ x, y }, st, true);
    },
    // Convierte coordenadas del mundo a coordenadas de pantalla (para las pistas del tutorial).
    project(x, y) {
      const b = canvas.getBoundingClientRect();
      if (!b.width || !view.width) return null;
      const k = b.width / view.width;
      return { x: b.left + (x - view.x) * k, y: b.top + (y - view.y) * k, scale: k };
    },
    pointOf(id) {
      const st = scene.stations.find(s => s.id === id);
      if (!st) return null;
      return st.mark ? { x: st.mark.x, y: st.mark.y } : { x: st.x, y: st.y };
    },
    heroPoint() { return { x: position.x, y: position.y }; },
    debugState() {
      return { scene: scene.id, x: Math.round(position.x), y: Math.round(position.y), dir: direction, near: near?.id || null, view: { ...view }, fading: Boolean(fade) };
    },
    suspend() { suspended = true; cancelRoute(); clearInput(); stop(); },
    resume() {
      suspended = false;
      last = null;
      reportedNear = undefined;
      resize();
      updateContext();
      paint();
      schedule();
    },
    destroy() {
      suspended = true;
      stop();
      observer.disconnect();
      sizeObserver.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', visibility);
    }
  };
}

export const WORLD_SIZE = { width: SCENES.jardin.width, height: SCENES.jardin.height };
export const STATION_IDS = ALL_STATIONS.map(s => s.id);
