// Jardín y casa de Hector Quezada: motor 2D en canvas con el arte v2 (pixel art 512×288).
// Dos escenas (jardín exterior e interior de la casa), zonas de paso, objetos con orden de profundidad,
// koi que nadan y huyen, pétalos y luciérnagas, contador de descubrimientos y cámara de escala entera.
// Todo respeta prefers-reduced-motion: sin partículas, sin nado rápido y sin destellos animados.

const ART_BASE = new URL('./assets/world/', import.meta.url);

// Tamaños de cada objeto (px de escena). Se usan para huellas, zonas de toque y orden de profundidad.
const PROP_SIZE = {
  arcade: [28, 45], 'bonsai-lampara': [30, 27], 'brazo-robotico': [35, 40], buzon: [22, 34], cojin: [18, 13],
  'dock-apple': [17, 18], escritorio: [72, 46], 'hilo-rojo': [18, 13], ikebana: [20, 40], 'impresora-3d': [21, 28],
  'koi-kohaku': [72, 9], 'koi-showa': [72, 9], librero: [33, 50], 'mapa-estelar': [38, 25], 'maqueta-bloques': [34, 30],
  'maqueta-casa': [42, 22], 'mesa-te-esfera': [34, 24], 'monitor-agentes': [40, 28], nenufares: [24, 14], noren: [34, 16],
  'pared-proyectos': [128, 42], pergamino: [14, 30], petalo: [16, 4], 'pizarra-ia': [30, 34], 'servidor-ia': [22, 36],
  'tablet-atlas': [21, 16], 'telar-mantella': [36, 28], tomo: [19, 23],
  'vitrina-mantis': [36, 52], 'vitrina-noblisse': [36, 52], 'vitrina-kairos': [36, 52]
};

const ART_FILES = {
  jardin: 'v2/jardin.png',
  frente: 'v2/jardin-frente.png',
  casa: 'v2/casa.png',
  heroe: 'heroe.png'
};
for (const name of Object.keys(PROP_SIZE)) ART_FILES[name] = 'v2/props/' + name + '.png';

// El tabique entre el tatami y la galería llega al muro del frente. Se abre un paso (shōji corrido)
// copiando la textura del tatami y de la duela de la misma fila, con riel y dintel de madera.
const GAP = { top: 124, bottom: 159, x0: 192, x1: 226 };
function openPartition(img) {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  const w = GAP.x1 - GAP.x0;
  const h = GAP.bottom - GAP.top + 1;
  const src = x.getImageData(GAP.x0 - 16, GAP.top, w + 32, h);
  const out = x.getImageData(GAP.x0, GAP.top, w, h);
  const px = (d, W, i, j) => { const k = (j * W + i) * 4; return [d[k], d[k + 1], d[k + 2]]; };
  const isTatami = ([r, g, b]) => g >= r * 0.8 && g > b + 18 && g > 70;
  const isWood = ([r, g, b]) => r > g * 1.28 && r > 120 && b < r * 0.6;
  for (let j = 0; j < h; j++) {
    const W = w + 32;
    // Último píxel de tatami antes del tabique y primer píxel de duela después.
    let L = -1, R = -1;
    for (let i = 16; i < 16 + w; i++) if (isTatami(px(src.data, W, i, j))) L = i; else if (L >= 0) break;
    for (let i = 16 + w - 1; i >= 16; i--) if (isWood(px(src.data, W, i, j))) R = i; else if (R >= 0) break;
    if (L < 0 || R < 0 || R <= L + 1) continue;
    const mid = Math.round((L + R) / 2);
    for (let i = L + 1; i < R; i++) {
      const from = i < mid ? i - 13 : i + 13;
      const k = (j * W + from) * 4;
      const o = (j * w + (i - 16)) * 4;
      out.data[o] = src.data[k];
      out.data[o + 1] = src.data[k + 1];
      out.data[o + 2] = src.data[k + 2];
      out.data[o + 3] = 255;
    }
    // Riel del shōji: línea oscura donde corre la puerta.
    const o = (j * w + (mid - 16)) * 4;
    out.data[o] = 84; out.data[o + 1] = 40; out.data[o + 2] = 30;
  }
  x.putImageData(out, GAP.x0, GAP.top);
  // Dintel: el borde inferior del panel que queda arriba.
  x.fillStyle = '#2a1622';
  x.fillRect(201, GAP.top - 1, 14, 1);
  x.fillStyle = '#8a4a2a';
  x.fillRect(202, GAP.top - 2, 12, 1);
  return c;
}

// Carga con pocas peticiones a la vez y reintentos: en redes lentas no se satura la conexión.
// Las escenas y el héroe son indispensables; si un objeto falla, el mundo sigue sin él.
const ESSENTIAL = new Set(['jardin', 'casa', 'heroe']);
function loadImage(file, tries = 3) {
  return new Promise((resolve, reject) => {
    const attempt = left => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => {
        if (left > 1) setTimeout(() => attempt(left - 1), 300 * (tries - left + 1));
        else reject(new Error('No se pudo cargar ' + file));
      };
      const url = new URL(file, ART_BASE);
      if (left < tries) url.searchParams.set('reintento', String(tries - left));
      img.src = url.href;
    };
    attempt(tries);
  });
}
async function loadAll(entries, limit = 6) {
  const out = {};
  let next = 0;
  async function worker() {
    while (next < entries.length) {
      const [key, file] = entries[next++];
      try { out[key] = await loadImage(file); } catch (err) {
        if (ESSENTIAL.has(key)) throw err;
        out[key] = null;
      }
    }
  }
  await Promise.all(Array.from({ length: limit }, worker));
  return out;
}

let artPromise = null;
export function preloadWorldArt() {
  if (!artPromise) {
    artPromise = loadAll(Object.entries(ART_FILES)).then(art => {
      try { art.casaAbierta = openPartition(art.casa); } catch { art.casaAbierta = art.casa; }
      return art;
    });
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
const STORE_KEY = 'hq-descubiertos-v1';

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

// Objeto colocado en la escena. `wall`: cuelga del muro (sin huella ni sombra).
function prop(img, x, y, opts = {}) {
  const [w, h] = PROP_SIZE[img];
  const base = opts.base ?? (opts.wall ? 86 : y + h);
  const p = { img, x, y, w, h, base, wall: Boolean(opts.wall), anim: opts.anim || null, shadow: !opts.wall && opts.shadow !== false };
  if (!opts.wall && opts.block !== false) {
    const depth = opts.depth ?? Math.min(8, Math.max(4, Math.round(h * 0.2)));
    p.block = opts.block || rect(x + 2, base - depth, x + w - 2, base);
  }
  p.hit = rect(x, y, x + w, base);
  return p;
}

// ——— Escenas ———
// Coordenadas en píxeles del mundo (512×288); la posición del héroe es el punto de apoyo de los pies.
const JARDIN_PROPS = [
  prop('buzon', 294, 148),
  prop('noren', 237, 84, { wall: true, base: 84 }),
  prop('nenufares', 394, 196, { wall: true, base: 0 })
];

const CASA_PROPS = {
  // Taller (tatami, izquierda)
  escritorio: prop('escritorio', 68, 48, { depth: 8 }),
  monitor: prop('monitor-agentes', 146, 44, { wall: true }),
  pergamino: prop('pergamino', 189, 46, { wall: true }),
  cojin: prop('cojin', 95, 97, { depth: 6 }),
  librero: prop('librero', 54, 78, { depth: 7 }),
  brazo: prop('brazo-robotico', 166, 80, { depth: 8 }),
  bonsai: prop('bonsai-lampara', 50, 130, { depth: 6 }),
  telar: prop('telar-mantella', 82, 129, { depth: 7 }),
  hilo: prop('hilo-rojo', 120, 144, { depth: 6 }),
  pizarra: prop('pizarra-ia', 140, 123, { depth: 6 }),
  ikebana: prop('ikebana', 176, 117, { depth: 6 }),
  tomo: prop('tomo', 112, 105, { block: false, anim: 'tomo' }),
  // Galería (duela, derecha)
  pared: prop('pared-proyectos', 220, 44, { wall: true }),
  mapa: prop('mapa-estelar', 354, 44, { wall: true }),
  tablet: prop('tablet-atlas', 214, 84, { depth: 6 }),
  impresora: prop('impresora-3d', 397, 70, { depth: 6, anim: 'printer' }),
  arcade: prop('arcade', 420, 53, { depth: 6, anim: 'arcade' }),
  mantis: prop('vitrina-mantis', 244, 86, { depth: 8 }),
  noblisse: prop('vitrina-noblisse', 300, 86, { depth: 8 }),
  kairos: prop('vitrina-kairos', 342, 86, { depth: 8 }),
  bloques: prop('maqueta-bloques', 412, 94, { depth: 7 }),
  maqueta: prop('maqueta-casa', 212, 136, { depth: 7 }),
  mesaTe: prop('mesa-te-esfera', 380, 134, { depth: 7 }),
  servidor: prop('servidor-ia', 418, 122, { depth: 6, anim: 'server' }),
  dock: prop('dock-apple', 442, 140, { depth: 6 }),
  noren: prop('noren', 243, 168, { wall: true, base: 160 })
};

const P = CASA_PROPS;
const hitOf = p => p.hit;
const markOf = (p, dy = -4) => ({ x: Math.round(p.x + p.w / 2), y: p.y + dy });

const SCENES = {
  jardin: {
    id: 'jardin',
    image: 'jardin',
    width: 512,
    height: 288,
    spawn: { x: 254, y: 256, dir: 'up' },
    fromHouse: { x: 254, y: 123, dir: 'down' },
    walk: [
      rect(70, 116, 436, 127), // engawa
      rect(228, 124, 280, 143), // escalones
      [[150, 140], [374, 140], [374, 156], [360, 160], [352, 172], [350, 212], [318, 214], [312, 236], [150, 236]], // pasto y sendero
      rect(56, 138, 152, 148), // pasto entre la engawa y la grava
      rect(370, 138, 444, 156), // pasto bajo el cerezo grande
      rect(228, 228, 282, 287) // puente y piedra de abajo
    ],
    block: [
      rect(162, 110, 194, 128), // bonsái de la engawa
      rect(410, 108, 436, 128), // barril
      rect(161, 203, 190, 220), // farol de piedra
      rect(182, 186, 204, 208), // arbusto junto al farol
      rect(138, 212, 174, 238), // azaleas de la izquierda
      rect(320, 214, 354, 240), // azaleas de la derecha
      rect(326, 194, 343, 207), // tronco del cerezo joven
      rect(208, 218, 228, 242), // poste izquierdo del puente
      rect(282, 218, 300, 242) // poste derecho del puente
    ],
    exits: [{ zone: rect(238, 114, 270, 121), dir: 'up', to: 'casa' }],
    // Capa frontal (jardin-frente.png): copas, farol y barandales tapan al héroe según su base.
    occluders: [
      { sx: 0, sy: 0, sw: 232, sh: 106, base: 999 }, // copa de arriba a la izquierda
      { sx: 380, sy: 28, sw: 132, sh: 148, base: 999 }, // copa del cerezo grande
      { sx: 300, sy: 144, sw: 76, sh: 48, base: 206 }, // copa del cerezo joven
      { sx: 154, sy: 156, sw: 42, sh: 42, base: 219 }, // farol
      { sx: 206, sy: 218, sw: 22, sh: 70, base: 999 }, // barandal izquierdo
      { sx: 280, sy: 218, sw: 22, sh: 70, base: 999 } // barandal derecho
    ],
    props: JARDIN_PROPS,
    pond: { cx: 414, cy: 190, rx: 34, ry: 14 },
    shimmer: { x: 380, y: 178, w: 70, h: 30 },
    lights: [{ x: 175, y: 179, r: 26, a: 0.2 }, { x: 254, y: 104, r: 30, a: 0.12 }],
    fireflies: [{ x: 176, y: 176, rx: 26, ry: 16 }, { x: 120, y: 134, rx: 40, ry: 10 }, { x: 330, y: 150, rx: 30, ry: 14 }],
    canopies: [rect(10, 6, 220, 40), rect(396, 48, 508, 160), rect(306, 148, 370, 182)],
    noren: JARDIN_PROPS[1],
    stations: [
      { id: 'entrada', x: 254, y: 121, actionLabel: 'Entrar a la casa', action: 'enter', primary: true, mark: { x: 254, y: 76 }, hit: rect(240, 98, 270, 130) },
      { id: 'noren', x: 228, y: 122, actionLabel: 'Noren de la entrada', hit: rect(236, 82, 272, 98), discover: true,
        message: 'El noren de la entrada lleva mis iniciales: H y Q. Cuando está colgado, la casa está abierta.' },
      { id: 'buzon', x: 304, y: 193, panel: 'contacto', actionLabel: 'Buzón · Escríbeme', primary: true, discover: true, mark: { x: 305, y: 141 }, hit: rect(292, 146, 318, 184) },
      { id: 'estanque', x: 376, y: 152, actionLabel: 'Estanque', pond: true, discover: true, hit: rect(356, 160, 470, 214),
        message: 'Una hoja de cerezo cae al agua y abre un anillo que se aquieta despacio. Aquí hago pausa antes de empezar algo nuevo.' },
      { id: 'nenufares', x: 346, y: 210, actionLabel: 'Nenúfares', pond: true, discover: true, hit: rect(392, 194, 420, 212),
        message: 'Los nenúfares flotan sin prisa. Si me acerco despacio, los koi se asoman debajo de las hojas.' },
      { id: 'grava', x: 158, y: 190, actionLabel: 'Jardín de grava', discover: true, hit: rect(8, 148, 152, 232),
        message: 'La grava está rastrillada en líneas paralelas alrededor de dos piedras. Mejor la rodeo para no deshacer el dibujo.' },
      { id: 'bonsai', x: 204, y: 123, actionLabel: 'Bonsái de la engawa', discover: true, hit: rect(162, 86, 194, 128),
        message: 'Un pino pequeño en su maceta, sobre la engawa. Lo podo poco y seguido; con los proyectos trabajo igual.' },
      { id: 'farol', x: 202, y: 222, actionLabel: 'Farol de piedra', discover: true, hit: rect(156, 156, 194, 220),
        message: 'La vela del farol marca el camino cuando cae la tarde.' }
    ]
  },
  casa: {
    id: 'casa',
    image: 'casaAbierta',
    width: 512,
    height: 288,
    spawn: { x: 260, y: 188, dir: 'up' },
    walk: [
      // El borde junto al tabique deja medio sprite de margen para que Hector no se monte sobre el shōji.
      [[66, 92], [191, 92], [191, 128], [202, 128], [202, 157], [50, 157]], // taller (tatami)
      [[225, 92], [446, 92], [460, 157], [212, 157], [212, 128], [225, 128]], // galería (duela)
      rect(194, 128, 222, 157), // paso abierto en el tabique
      rect(242, 150, 278, 199) // puerta y umbral
    ],
    block: [],
    exits: [{ zone: rect(240, 191, 280, 199), dir: 'down', to: 'jardin' }],
    occluders: [],
    props: Object.values(CASA_PROPS),
    lights: [{ x: 176, y: 236, r: 22, a: 0.18 }, { x: 482, y: 199, r: 22, a: 0.18 }, { x: 260, y: 184, r: 26, a: 0.12 }],
    fireflies: [{ x: 60, y: 200, rx: 30, ry: 20 }, { x: 470, y: 120, rx: 22, ry: 30 }, { x: 330, y: 230, rx: 40, ry: 12 }],
    canopies: [rect(10, 4, 220, 52), rect(470, 70, 508, 140)],
    noren: CASA_PROPS.noren,
    stations: [
      { id: 'mesa', x: 124, y: 113, panel: 'taller', tab: 'servicios', actionLabel: 'Escritorio · Servicios', primary: true, discover: true, mark: markOf(P.escritorio, -5), hit: hitOf(P.escritorio) },
      { id: 'libreta', x: 96, y: 124, panel: 'taller', tab: 'proceso', actionLabel: 'Librero · Proceso', primary: true, discover: true, mark: markOf(P.librero, -5), hit: hitOf(P.librero) },
      { id: 'galeria', x: 290, y: 112, panel: 'galeria', family: 'todos', actionLabel: 'Pared de proyectos', primary: true, discover: true, mark: { x: 284, y: 38 }, hit: hitOf(P.pared) },
      { id: 'caso-mantis', x: 262, y: 148, panel: 'caso', projectKey: 'mantis', actionLabel: 'Vitrina · Mantis', primary: true, discover: true, mark: markOf(P.mantis, -5), hit: hitOf(P.mantis) },
      { id: 'caso-noblisse', x: 318, y: 148, panel: 'caso', projectKey: 'noblisse', actionLabel: 'Vitrina · House of Noblisse', primary: true, discover: true, mark: markOf(P.noblisse, -5), hit: hitOf(P.noblisse) },
      { id: 'caso-kairos', x: 360, y: 148, panel: 'caso', projectKey: 'kairos', actionLabel: 'Vitrina · Kairos World', primary: true, discover: true, mark: markOf(P.kairos, -5), hit: hitOf(P.kairos) },
      { id: 'salida', x: 260, y: 190, actionLabel: 'Salir al jardín', action: 'exit', primary: true, mark: { x: 260, y: 210 }, hit: rect(240, 164, 282, 224) },
      { id: 'pergamino', x: 196, y: 100, actionLabel: 'Pergamino 創', discover: true, hit: hitOf(P.pergamino),
        message: '創 (sō) significa crear. Es lo que hago: código, juegos, apps, 3D y robots.' },
      { id: 'monitor-agentes', x: 166, y: 102, actionLabel: 'Monitor de agentes · VISION', discover: true, hit: hitOf(P.monitor), href: './vision.html',
        message: 'VISION: el trabajo de varios agentes locales, a la vista en un mismo plano.' },
      { id: 'brazo', x: 152, y: 118, actionLabel: 'Brazo robótico · D1', discover: true, hit: hitOf(P.brazo), href: './stark-d1.html',
        message: 'D1: programé su cinemática directa e inversa en Python para Blender.' },
      { id: 'cojin', x: 86, y: 114, actionLabel: 'Cojín', discover: true, hit: hitOf(P.cojin),
        message: 'Un zabutón frente al escritorio. Buen lugar para pensar un problema antes de escribir código.' },
      { id: 'tomo', x: 121, y: 134, actionLabel: 'TOMO', discover: true, hit: hitOf(P.tomo), href: './tomo.html', follows: P.tomo,
        message: 'TOMO: el concepto de un robot cuadrúpedo con brazo retráctil y carcasa pensada para imprimirse en 3D.' },
      { id: 'ikebana', x: 186, y: 142, actionLabel: 'Ikebana', discover: true, hit: hitOf(P.ikebana),
        message: 'Un ikebana con una rama de cerezo. Pocas piezas, cada una en su lugar.' },
      { id: 'telar', x: 100, y: 142, actionLabel: 'Telar · Mantella', discover: true, hit: hitOf(P.telar), href: './mantella.html',
        message: 'Mantella: marca y configurador 3D de mesa para textiles mexicanos.' },
      { id: 'hilo-rojo', x: 129, y: 142, actionLabel: 'Hilo rojo · HILOS', discover: true, hit: hitOf(P.hilo), href: './threads.html',
        message: 'Como el hilo rojo del destino: en HILOS los vínculos se tejen o se cortan como hebras de luz.' },
      { id: 'pizarra', x: 155, y: 142, actionLabel: 'Pizarra · Aurora', discover: true, hit: hitOf(P.pizarra), href: './aurora.html',
        message: 'Aurora: entrené un Transformer pequeño desde cero, con pruebas verificables.' },
      { id: 'bonsai-lampara', x: 66, y: 142, actionLabel: 'Bonsái y lámpara', discover: true, hit: hitOf(P.bonsai),
        message: 'Un bonsái junto a una lámpara de papel. La luz cálida y baja ayuda a trabajar de noche sin cansar la vista.' },
      { id: 'tablet-atlas', x: 226, y: 108, actionLabel: 'Tableta · Atlas', discover: true, hit: hitOf(P.tablet), href: './atlas.html',
        message: 'Atlas: un launcher para tablet, un núcleo UEFI experimental y un portal web.' },
      { id: 'mapa-estelar', x: 373, y: 102, actionLabel: 'Mapa estelar · Proyect X', discover: true, hit: hitOf(P.mapa), href: './proyect-x.html',
        message: 'Proyect X: 46 mundos, ocho naves con interior y un atlas orbital en 3D.' },
      { id: 'impresora', x: 404, y: 106, actionLabel: 'Impresora 3D · Lachio', discover: true, hit: hitOf(P.impresora), href: './lachio.html',
        message: 'Lachio: modelé la botella, diseñé la etiqueta e iluminé el estudio en 3D.' },
      { id: 'servidor', x: 429, y: 148, actionLabel: 'Servidor · Orion AI', discover: true, hit: hitOf(P.servidor), href: './orion.html',
        message: 'Orion AI: IA que corre en la propia computadora, sin mandar tus documentos a internet.' },
      { id: 'maqueta-bloques', x: 400, y: 122, actionLabel: 'Maqueta de bloques · Central del Brainrot', discover: true, hit: hitOf(P.bloques), href: './central-brainrot.html',
        message: 'Central del Brainrot: una nave gastronómica multijugador en Roblox.' },
      { id: 'maqueta-casa', x: 232, y: 141, actionLabel: 'Maqueta · First Light', discover: true, hit: hitOf(P.maqueta), href: './first-light.html',
        message: 'First Light: app de servicios creativos y modelado arquitectónico.' },
      { id: 'mesa-te', x: 397, y: 148, actionLabel: 'Mesa de té · Decoherence', discover: true, hit: hitOf(P.mesaTe), href: './decoherence.html',
        message: 'Un laboratorio 3D para ver cómo un qubit pierde coherencia en la esfera de Bloch.' },
      { id: 'dock-apple', x: 450, y: 148, actionLabel: 'Dock · PASS y ZERV', discover: true, hit: hitOf(P.dock), href: './pass.html',
        message: 'PASS y ZERV: apps para el ecosistema Apple, de reservas a servicios a domicilio.' },
      { id: 'arcade', x: 434, y: 106, actionLabel: 'Arcade · ASCII Royale', discover: true, hit: hitOf(P.arcade), href: './ascii-royale.html',
        message: 'ASCII Royale: una batalla de magos hecha solo con letras. Se puede jugar en su página.' }
    ]
  }
};

for (const scene of Object.values(SCENES)) {
  for (const p of scene.props) if (p.block) scene.block.push(p.block);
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
  for (const st of scene.stations) {
    st.scene = scene.id;
    st.home = { x: st.x, y: st.y };
  }
}

const ALL_STATIONS = [...SCENES.jardin.stations, ...SCENES.casa.stations];
const DISCOVERABLE = ALL_STATIONS.filter(s => s.discover).map(s => s.id);

function canStandIn(scene, x, y) {
  return scene.isWalk(x - 4, y - 2) && scene.isWalk(x + 4, y - 2) && scene.isWalk(x - 4, y + 1) && scene.isWalk(x + 4, y + 1);
}

const cellOk = (scene, cell) => {
  if (!scene.grid[cell]) return false;
  const c = cell % scene.cols;
  return canStandIn(scene, c * CELL + CELL / 2, ((cell - c) / scene.cols) * CELL + CELL / 2);
};

function bfs(scene, sx, sy) {
  const { cols, rows, grid } = scene;
  let start = Math.floor(sy / CELL) * cols + Math.floor(sx / CELL);
  // Si Hector quedó en un rincón cuya celda no es válida (llegó con teclado o palanca),
  // la búsqueda empieza en la celda válida más cercana, a una o dos celdas.
  let startValid = cellOk(scene, start);
  if (!startValid) {
    const c0 = start % cols;
    const r0 = (start - c0) / cols;
    let best = Infinity;
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const c = c0 + dc;
        const r = r0 + dr;
        if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
        const cell = r * cols + c;
        if (!cellOk(scene, cell)) continue;
        const d = Math.hypot(c * CELL + CELL / 2 - sx, r * CELL + CELL / 2 - sy);
        if (d < best) { best = d; start = cell; }
      }
    }
  }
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
  return { queue, before, startValid };
}

const cellCenter = (scene, cell) => ({ x: (cell % scene.cols) * CELL + CELL / 2, y: Math.floor(cell / scene.cols) * CELL + CELL / 2 });

// ——— Dibujo ———
function drawHero(ctx, art, x, y, dir, frame, breathe, shadow = true) {
  const sx = frame * HERO_W;
  const sy = DIRS[dir] * HERO_H;
  const dx = Math.round(x - HERO_W / 2);
  const dy = Math.round(y - HERO_H + 1);
  if (shadow) {
    // Sombra de contacto: oscurece el suelo, no cubre al personaje.
    ctx.fillStyle = 'rgba(12, 8, 6, 0.38)';
    ctx.fillRect(dx + 5, dy + HERO_H - 3, 12, 3);
    ctx.fillRect(dx + 7, dy + HERO_H - 4, 8, 1);
    ctx.fillRect(dx + 7, dy + HERO_H, 8, 1);
  }
  if (breathe) {
    // Respiración: la parte alta baja un píxel y el torso cubre la costura.
    ctx.drawImage(art.heroe, sx, sy + 22, HERO_W, HERO_H - 22, dx, dy + 22, HERO_W, HERO_H - 22);
    ctx.drawImage(art.heroe, sx, sy, HERO_W, 23, dx, dy + 1, HERO_W, 23);
  } else {
    ctx.drawImage(art.heroe, sx, sy, HERO_W, HERO_H, dx, dy, HERO_W, HERO_H);
  }
}

function drawShadow(ctx, p) {
  // Sombra de contacto de los muebles: dos filas oscuras bajo la base, sin antialias.
  ctx.fillStyle = 'rgba(26, 10, 20, 0.32)';
  ctx.fillRect(p.x + 2, p.base - 1, p.w - 4, 2);
  ctx.fillRect(p.x + 4, p.base + 1, p.w - 8, 1);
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
  const rx = Math.round(2 + k * (ring.size || 11));
  const ry = Math.max(1, Math.round(rx * 0.42));
  ctx.globalAlpha = (1 - k) * 0.7;
  ctx.fillStyle = '#cff5ee';
  // Anillo en píxeles: puntos sobre la elipse, sin antialias.
  const steps = 10 + rx * 3;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    ctx.fillRect(Math.round(ring.x + Math.cos(a) * rx), Math.round(ring.y + Math.sin(a) * ry), 1, 1);
  }
  ctx.globalAlpha = 1;
}

function drawNoren(ctx, art, n, sway) {
  if (!art.noren) return;
  if (!sway) { ctx.drawImage(art.noren, n.x, n.y); return; }
  // Los paños se mecen: la franja de arriba queda fija y la de abajo se desplaza un píxel.
  ctx.drawImage(art.noren, 0, 0, n.w, 7, n.x, n.y, n.w, 7);
  ctx.drawImage(art.noren, 0, 7, n.w, n.h - 7, n.x + sway, n.y + 7, n.w, n.h - 7);
}

// Póster estático (sin JavaScript y vista previa): jardín, buzón, noren, nenúfares y la capa frontal.
// public/assets/studio-poster.webp se genera con esta función (WebP sin pérdida de 512×288).
export async function drawStudioPoster(canvas, scale = 1) {
  const art = await preloadWorldArt();
  const scene = SCENES.jardin;
  canvas.width = scene.width * scale;
  canvas.height = scene.height * scale;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.drawImage(art.jardin, 0, 0);
  // Sin sombras translúcidas ni personaje: cada mezcla y cada tono del sprite de Hector suman colores,
  // y con más de 256 el WebP sin pérdida pierde la paleta indexada y pesa el triple.
  for (const p of scene.props) if (art[p.img]) ctx.drawImage(art[p.img], p.x, p.y);
  if (art.frente) for (const o of scene.occluders) ctx.drawImage(art.frente, o.sx, o.sy, o.sw, o.sh, o.sx, o.sy, o.sw, o.sh);
  // Sin halos de luz: el arte ya trae el brillo del farol y así el póster conserva su paleta (WebP sin pérdida ligero).
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return canvas;
}

function readFound() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
    return new Set(Array.isArray(raw) ? raw.filter(id => DISCOVERABLE.includes(id)) : []);
  } catch { return new Set(); }
}

// ——— Motor ———
export function createStudioWorld({ canvas, onProximityChange, onZoneChange, onInteract, onSceneChange, onActivity, onDiscover, reducedMotion }) {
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
  let panelOpen = false, suspended = true, inView = true, debug = false;
  let raf = null, last = null, clock = 0, stride = 0, moving = false;
  let fade = null; // { t, to, spawn, swapped }
  const petals = [];
  const rings = [];
  let petalTimer = 0;
  const found = readFound();

  // Koi: dos peces que nadan hacia puntos al azar del estanque, huyen si Hector se acerca y regresan.
  const koi = [
    { img: 'koi-kohaku', x: 400, y: 186, a: 0.3, v: 9, tx: 430, ty: 192, phase: 0, flip: false, flee: 0, bubble: 3 },
    { img: 'koi-showa', x: 428, y: 196, a: 2.6, v: 8, tx: 392, ty: 184, phase: 2, flip: true, flee: 0, bubble: 6 }
  ];
  // TOMO camina un poco sobre el tatami, se detiene y da saltitos.
  const tomo = { p: CASA_PROPS.tomo, x: CASA_PROPS.tomo.x, dir: 1, wait: 1.5, hop: 0, min: 98, max: 144 };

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

  // Mirar hacia el objeto: arriba si está detrás (muro, vitrinas), abajo si está delante (fila del frente)
  // y de lado si Hector quedó junto a él.
  function faceStation(st) {
    const h = st.hit;
    if (!h) { face(st.x - position.x, st.y - position.y - 6); return; }
    if (position.x >= h.x0 - 3 && position.x <= h.x1 + 3) face(0, position.y > h.y1 - 3 ? -1 : 1);
    else face((h.x0 + h.x1) / 2 - position.x, 0);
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
    return position.x < 207 ? 'taller' : 'galeria';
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

  function discover(st) {
    if (!st.discover || found.has(st.id)) return;
    found.add(st.id);
    try { localStorage.setItem(STORE_KEY, JSON.stringify([...found])); } catch {}
    onDiscover?.({ id: st.id, label: st.actionLabel, count: found.size, total: DISCOVERABLE.length, complete: found.size === DISCOVERABLE.length });
  }

  function useStation(st) {
    if (!st || panelOpen || suspended || fade) return false;
    cancelRoute();
    clearInput();
    if (st.action === 'enter') { startTransition('casa'); return true; }
    if (st.action === 'exit') { startTransition('jardin', SCENES.jardin.fromHouse); return true; }
    if (st.pond) dropPetalOnPond(true);
    if (st.id === 'tomo') tomo.hop = 0.6;
    if (!moving) faceStation(st);
    onActivity?.('interact');
    onInteract?.(st, {});
    discover(st);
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
    const { queue, before, startValid } = bfs(scene, position.x, position.y);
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
    // Desde una celda válida se sale directo hacia la siguiente; desde un rincón, primero a la celda válida.
    if (startValid || Math.hypot(path[0].x - position.x, path[0].y - position.y) < 0.5) path.shift();
    stuckSteps = 0;
    route = path;
    destination = route.at(-1) || null;
    pendingStation = interact ? station : null;
    if (!route.length && pendingStation) useStation(pendingStation);
    return true;
  }

  // Destrabar un paso de ruta: un empujón corto (hasta 3 px) hacia una posición válida que acerque
  // a la siguiente celda; si la celda siguiente está a un paso, se llega a ella directamente.
  let stuckSteps = 0;
  function unstick(next) {
    const d0 = Math.hypot(next.x - position.x, next.y - position.y);
    if (d0 <= CELL * 1.5 && canStand(next.x, next.y)) {
      stride += d0;
      position.x = next.x;
      position.y = next.y;
      return true;
    }
    let best = null;
    let bestD = d0 + 0.75;
    for (const r of [0.5, 1, 1.5, 2, 3]) {
      for (const [ox, oy] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = position.x + ox * r;
        const ny = position.y + oy * r;
        if (!canStand(nx, ny)) continue;
        const d = Math.hypot(next.x - nx, next.y - ny);
        if (d < bestD) { bestD = d; best = { x: nx, y: ny }; }
      }
      if (best) break;
    }
    if (!best) return false;
    stride += Math.hypot(best.x - position.x, best.y - position.y);
    position.x = best.x;
    position.y = best.y;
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
      if (moved < 0.01) {
        // Atorado en la esquina de un escalón o del tabique: se intenta destrabar antes de rendirse.
        if (++stuckSteps <= 8 && unstick(next)) { face(rx, ry); continue; }
        cancelRoute();
        break;
      }
      stuckSteps = 0;
      if (Math.hypot(next.x - position.x, next.y - position.y) < 0.1) route.shift();
    }
    if (!route.length) {
      const st = pendingStation;
      destination = null;
      pendingStation = null;
      if (st) {
        // Mirar hacia la estación al llegar.
        faceStation(st);
        if (stationDistance(st) <= NEAR) useStation(st);
      }
    }
    return total;
  }

  // ——— Ambiente ———
  function spawnPetal() {
    const c = scene.canopies[Math.floor(Math.random() * scene.canopies.length)];
    const x = c.x0 + Math.random() * (c.x1 - c.x0);
    const y = c.y0 + Math.random() * (c.y1 - c.y0);
    petals.push({ x, y, vx: 4 + Math.random() * 5, vy: 8 + Math.random() * 6, phase: Math.random() * 4, land: y + 30 + Math.random() * 70, rest: 0 });
  }
  function inPond(x, y) {
    const p = scene.pond;
    return p && ((x - p.cx) / (p.rx + 10)) ** 2 + ((y - p.cy) / (p.ry + 8)) ** 2 <= 1;
  }
  function dropPetalOnPond(withRing) {
    const p = scene.pond;
    if (!p || !withRing || reducedMotion) return;
    rings.push({ x: p.cx - 18 + Math.random() * 36, y: p.cy - 6 + Math.random() * 12, age: 0, life: 2.4 });
  }

  function randomPondPoint(k = 1) {
    const p = SCENES.jardin.pond;
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * k;
    return { x: p.cx + Math.cos(a) * p.rx * r, y: p.cy + Math.sin(a) * p.ry * r };
  }

  function stepKoi(dt) {
    const p = SCENES.jardin.pond;
    const heroNear = scene.id === 'jardin' ? position : null;
    for (const f of koi) {
      const hd = heroNear ? Math.hypot(f.x - heroNear.x, (f.y - (heroNear.y - 6)) * 1.4) : Infinity;
      if (hd < 62 && f.flee <= 0) {
        // Huye: elige el punto del estanque más lejano a Hector.
        const ax = f.x - heroNear.x;
        const ay = f.y - heroNear.y;
        const len = Math.hypot(ax, ay) || 1;
        f.tx = p.cx + (ax / len) * p.rx * 0.9;
        f.ty = p.cy + (ay / len) * p.ry * 0.9;
        f.flee = 2.2;
        if (!reducedMotion) rings.push({ x: Math.round(f.x), y: Math.round(f.y), age: 0, life: 1.4, size: 7 });
      }
      if (f.flee > 0) f.flee -= dt;
      const fast = f.flee > 0 && !reducedMotion;
      const speed = reducedMotion ? 4 : fast ? 30 : f.v;
      const dx = f.tx - f.x;
      const dy = f.ty - f.y;
      if (Math.hypot(dx, dy) < 4) {
        const n = randomPondPoint(0.95);
        f.tx = n.x;
        f.ty = n.y;
      }
      const want = Math.atan2(dy, dx);
      let diff = want - f.a;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turn = (fast ? 4.5 : 1.6) * dt;
      f.a += Math.max(-turn, Math.min(turn, diff));
      let nx = f.x + Math.cos(f.a) * speed * dt;
      let ny = f.y + Math.sin(f.a) * speed * dt * 0.7;
      // Se queda dentro de la elipse del estanque.
      const ex = (nx - p.cx) / p.rx;
      const ey = (ny - p.cy) / p.ry;
      const e = ex * ex + ey * ey;
      if (e > 1) {
        const s = 1 / Math.sqrt(e);
        nx = p.cx + (nx - p.cx) * s;
        ny = p.cy + (ny - p.cy) * s;
        const n = randomPondPoint(0.6);
        f.tx = n.x;
        f.ty = n.y;
      }
      f.x = nx;
      f.y = ny;
      const c = Math.cos(f.a);
      if (c < -0.25) f.flip = true;
      else if (c > 0.25) f.flip = false;
      f.phase += dt * (reducedMotion ? 1.5 : 3 + speed * 0.18);
      if (!reducedMotion && scene.id === 'jardin') {
        f.bubble -= dt;
        if (f.bubble <= 0) {
          // De vez en cuando sube a la superficie y deja una onda.
          f.bubble = 5 + Math.random() * 6;
          rings.push({ x: Math.round(f.x + (f.flip ? -8 : 8)), y: Math.round(f.y), age: 0, life: 1.8, size: 6 });
        }
      }
    }
  }

  function stepTomo(dt) {
    if (reducedMotion) return;
    const p = tomo.p;
    const st = SCENES.casa.stations.find(s => s.id === 'tomo');
    const heroClose = scene.id === 'casa' && Math.hypot(position.x - (tomo.x + 9), position.y - p.base) < 34;
    if (tomo.hop > 0) tomo.hop -= dt;
    if (heroClose) {
      // Se detiene, mira a Hector y da saltitos.
      tomo.dir = position.x < tomo.x + 9 ? -1 : 1;
      if (tomo.hop <= 0 && Math.random() < dt * 0.8) tomo.hop = 0.6;
    } else if (tomo.wait > 0) {
      tomo.wait -= dt;
      if (tomo.wait <= 0 && Math.random() < 0.5) tomo.dir *= -1;
      if (tomo.hop <= 0 && Math.random() < dt * 0.25) tomo.hop = 0.6;
    } else {
      tomo.x += tomo.dir * 7 * dt;
      if (tomo.x <= tomo.min || tomo.x >= tomo.max || Math.random() < dt * 0.15) {
        tomo.x = Math.max(tomo.min, Math.min(tomo.max, tomo.x));
        tomo.wait = 1.4 + Math.random() * 2.4;
      }
    }
    p.x = Math.round(tomo.x);
    p.hit.x0 = p.x;
    p.hit.x1 = p.x + p.w;
    if (st) st.x = p.x + 9;
  }

  function stepAmbient(dt) {
    stepKoi(dt);
    stepTomo(dt);
    if (reducedMotion) return;
    petalTimer -= dt;
    if (petalTimer <= 0 && petals.length < 12) {
      spawnPetal();
      petalTimer = 0.6 + Math.random() * 1.1;
    }
    for (let i = petals.length - 1; i >= 0; i--) {
      const p = petals[i];
      if (p.rest > 0) {
        p.rest -= dt;
        if (p.rest <= 0) petals.splice(i, 1);
        continue;
      }
      p.phase += dt * 5;
      p.x += (p.vx + Math.sin(p.phase * 0.7) * 6) * dt;
      p.y += p.vy * dt;
      if (p.y >= p.land) {
        if (inPond(p.x, p.y)) {
          rings.push({ x: Math.round(p.x), y: Math.round(p.y), age: 0, life: 2.2 });
          p.rest = 1.4;
        } else {
          p.rest = 2.4;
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
    // El lienzo trabaja en píxeles del mundo y el navegador lo amplía con vecino más cercano.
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
  const visible = (x, y, w, h) => x + w >= view.x && x <= view.x + view.width && y + h >= view.y && y <= view.y + view.height;

  function drawProp(p, t) {
    const img = art[p.img];
    if (!img || !visible(p.x, p.y - 3, p.w, p.h + 6)) return;
    if (p.anim === 'tomo') {
      const hop = tomo.hop > 0 && !reducedMotion ? Math.round(Math.sin((0.6 - tomo.hop) / 0.6 * Math.PI * 2) * 2) : 0;
      const y = p.y - Math.max(0, hop);
      ctx.fillStyle = 'rgba(26, 10, 20, 0.32)';
      ctx.fillRect(p.x + 3, p.base - 1, p.w - 6, 2);
      if (tomo.dir < 0) {
        ctx.save();
        ctx.translate(p.x + p.w, y);
        ctx.scale(-1, 1);
        ctx.drawImage(img, 0, 0);
        ctx.restore();
      } else {
        ctx.drawImage(img, p.x, y);
      }
      return;
    }
    if (p.shadow) drawShadow(ctx, p);
    ctx.drawImage(img, p.x, p.y);
    if (reducedMotion) return;
    if (p.anim === 'arcade') {
      // Pantalla y marquesina que parpadean como en un salón de arcade.
      const k = (Math.sin(t * 5.3) + 1) / 2;
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(${Math.floor(t * 1.5) % 2 ? '90, 200, 255' : '255, 110, 190'}, ${0.12 + k * 0.22})`;
      ctx.fillRect(p.x + 6, p.y + 13, 14, 10);
      if (Math.floor(t * 2.4) % 3 !== 0) {
        ctx.fillStyle = 'rgba(255, 200, 120, 0.35)';
        ctx.fillRect(p.x + 4, p.y + 6, 16, 3);
      }
      ctx.globalCompositeOperation = 'source-over';
    } else if (p.anim === 'printer') {
      // La pieza recién impresa brilla y la boquilla va y viene.
      const k = (Math.sin(t * 2.6) + 1) / 2;
      drawGlow(ctx, p.x + 9, p.y + 17, 7, 0.12 + k * 0.18, '150, 255, 140');
      ctx.fillStyle = '#ffd27a';
      ctx.fillRect(p.x + 7 + Math.round(Math.sin(t * 3) * 3), p.y + 11, 2, 1);
    } else if (p.anim === 'server') {
      ctx.fillStyle = Math.floor(t * 3) % 2 ? '#8ef0ff' : '#c08bff';
      ctx.fillRect(p.x + 8 + (Math.floor(t * 4) % 3) * 2, p.y + 21, 1, 1);
    }
  }

  function drawKoi(f) {
    if (!art[f.img] || !visible(f.x - 10, f.y - 5, 20, 10)) return;
    const fr = Math.floor(f.phase) % 4;
    const x = Math.round(f.x - 9);
    const y = Math.round(f.y - 4);
    if (f.flip) {
      ctx.save();
      ctx.translate(x + 18, y);
      ctx.scale(-1, 1);
      ctx.drawImage(art[f.img], fr * 18, 0, 18, 9, 0, 0, 18, 9);
      ctx.restore();
    } else {
      ctx.drawImage(art[f.img], fr * 18, 0, 18, 9, x, y, 18, 9);
    }
  }

  function drawFireflies(t) {
    if (reducedMotion || !scene.fireflies) return;
    for (let i = 0; i < scene.fireflies.length; i++) {
      const f = scene.fireflies[i];
      for (let j = 0; j < 2; j++) {
        const s = i * 2.1 + j * 3.7;
        const x = Math.round(f.x + Math.sin(t * 0.43 + s) * f.rx);
        const y = Math.round(f.y + Math.cos(t * 0.31 + s * 1.3) * f.ry);
        const k = Math.sin(t * 1.9 + s * 2);
        if (k < -0.2 || !visible(x - 2, y - 2, 4, 4)) continue;
        ctx.fillStyle = `rgba(255, 226, 120, ${0.18 + k * 0.18})`;
        ctx.fillRect(x - 1, y - 1, 3, 3);
        ctx.fillStyle = '#fff6b8';
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  function drawMark(x, y, glow) {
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

  function drawDebug() {
    ctx.globalAlpha = 0.28;
    for (let r = 0; r < scene.rows; r++) {
      for (let c = 0; c < scene.cols; c++) {
        const cx = c * CELL + CELL / 2;
        const cy = r * CELL + CELL / 2;
        if (!scene.grid[r * scene.cols + c]) continue;
        ctx.fillStyle = canStand(cx, cy) ? '#00ff66' : '#ffee00';
        ctx.fillRect(c * CELL, r * CELL, CELL - 1, CELL - 1);
      }
    }
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#ff2040';
    for (const b of scene.block) ctx.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
    ctx.globalAlpha = 1;
    for (const st of scene.stations) {
      ctx.strokeStyle = '#30a0ff';
      if (st.hit) ctx.strokeRect(st.hit.x0 + 0.5, st.hit.y0 + 0.5, st.hit.x1 - st.hit.x0, st.hit.y1 - st.hit.y0);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(st.x - 1, st.y - 1, 3, 3);
    }
  }

  function paint() {
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = VOID;
    ctx.fillRect(0, 0, view.width, view.height);
    if (!art) return;
    ctx.setTransform(1, 0, 0, 1, -view.x, -view.y);
    ctx.drawImage(art[scene.image] || art.casa, 0, 0);
    const t = clock / 1000;

    if (scene.shimmer && !reducedMotion) {
      // Brillo del agua: reflejo del atardecer sobre el estanque.
      const s = scene.shimmer;
      ctx.fillStyle = 'rgba(255, 214, 150, 0.5)';
      for (let i = 0; i < 6; i++) {
        const k = (Math.sin(t * 1.7 + i * 1.9) + 1) / 2;
        if (k < 0.55) continue;
        ctx.fillRect(Math.round(s.x + i * 11 + Math.sin(t + i) * 2), Math.round(s.y + (i % 3) * 9), 3 + (i % 2), 1);
      }
    }
    if (scene.id === 'jardin') for (const f of koi) drawKoi(f);
    for (const ring of rings) drawRing(ctx, ring);

    // Profundidad: objetos, capa frontal y héroe ordenados por su base.
    const layers = [];
    for (const p of scene.props) {
      if (p.img === 'noren') layers.push({ base: p.base, draw: () => drawNoren(ctx, art, p, reducedMotion ? 0 : Math.round(Math.sin(t * 1.3) * Math.max(0, Math.sin(t * 0.37)) * 1.4)) });
      else if (p.img === 'nenufares') layers.push({ base: p.base, draw: () => art.nenufares && ctx.drawImage(art.nenufares, p.x, p.y + (reducedMotion ? 0 : Math.round(Math.sin(t * 0.8)))) });
      else layers.push({ base: p.base, draw: () => drawProp(p, t) });
    }
    if (art.frente) for (const o of scene.occluders) layers.push({ base: o.base, draw: () => ctx.drawImage(art.frente, o.sx, o.sy, o.sw, o.sh, o.sx, o.sy, o.sw, o.sh) });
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

    if (art.petalo) for (const p of petals) {
      const fr = reducedMotion ? 0 : Math.floor(p.phase) % 4;
      ctx.drawImage(art.petalo, fr * 4, 0, 4, 4, Math.round(p.x), Math.round(p.y), 4, 4);
    }

    for (const l of scene.lights) {
      const flicker = reducedMotion ? 0 : Math.sin(t * 7.3 + l.x) * 0.02 + Math.sin(t * 2.1 + l.y) * 0.03;
      drawGlow(ctx, l.x, l.y, l.r, l.a + flicker);
    }
    drawFireflies(t);

    // Destellos: las estaciones principales brillan siempre; lo que aún no descubres titila suave.
    // Un destello que caería sobre el sprite de Hector no se dibuja (el objeto lo tapa o él está delante).
    const overHero = (x, y, r) => x + r > position.x - HERO_W / 2 && x - r < position.x + HERO_W / 2 && y + r > position.y - HERO_H && y - r < position.y + 1;
    for (const st of scene.stations) {
      if (st === near) continue;
      if (st.primary && st.mark) {
        if (overHero(st.mark.x, st.mark.y, 5)) continue;
        const phase = reducedMotion ? 0 : (t * 2.2 + st.mark.x * 0.05);
        const bob = reducedMotion ? 0 : Math.round(Math.sin(phase) * 1.5);
        drawMark(Math.round(st.mark.x), Math.round(st.mark.y + bob), reducedMotion ? 1 : 0.65 + 0.35 * Math.sin(phase * 1.3));
      } else if (st.discover && !found.has(st.id) && st.hit) {
        const k = reducedMotion ? 1 : Math.sin(t * 2.6 + st.hit.x0 * 0.37);
        if (k < 0.2) continue;
        const x = Math.round((st.hit.x0 + st.hit.x1) / 2);
        const y = Math.round(st.hit.y0 - 3);
        if (overHero(x, y, 3)) continue;
        ctx.globalAlpha = reducedMotion ? 0.9 : 0.35 + k * 0.6;
        ctx.fillStyle = '#2b1a10';
        ctx.fillRect(x - 1, y - 2, 3, 5);
        ctx.fillRect(x - 2, y - 1, 5, 3);
        ctx.fillStyle = '#fff1c4';
        ctx.fillRect(x, y - 1, 1, 3);
        ctx.fillRect(x - 1, y, 3, 1);
        ctx.globalAlpha = 1;
      }
    }

    if (near) {
      // Indicador de estación: rombo flotante sobre el punto de interacción.
      const bob = reducedMotion ? 0 : Math.round(Math.sin(t * 4) * 1);
      const m = near.mark || (near.hit ? { x: (near.hit.x0 + near.hit.x1) / 2, y: near.hit.y0 - 5 } : { x: near.x, y: near.y - 50 });
      const x = Math.round(m.x);
      // Si el rombo cae sobre Hector, sube por encima de su cabeza.
      const y = Math.round((overHero(m.x, m.y, 4) ? Math.min(m.y, position.y - HERO_H - 5) : m.y) + bob);
      ctx.fillStyle = '#2b1a10';
      ctx.fillRect(x - 3, y - 1, 7, 3);
      ctx.fillRect(x - 1, y - 3, 3, 7);
      ctx.fillStyle = '#ffe2a8';
      ctx.fillRect(x - 2, y, 5, 1);
      ctx.fillRect(x, y - 2, 1, 5);
    }

    if (debug) drawDebug();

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
        petals.length = 0;
        if (fade) { switchScene(fade.to, fade.spawn); fade = null; }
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
      // Primero cuenta el destello (lo que brilla): unos 22 px de pantalla alrededor de cada uno.
      let st = null;
      const markRadius = Math.min(10, Math.max(5, (22 * view.width) / b.width));
      let bestMark = markRadius;
      for (const s of scene.stations) {
        const derived = s.hit ? { x: (s.hit.x0 + s.hit.x1) / 2, y: s.hit.y0 - 3 } : null;
        const m = s.primary && s.mark ? s.mark
          : s.discover && !found.has(s.id) ? derived
          : s === near ? (s.mark || derived) : null;
        if (!m) continue;
        const d = Math.hypot(m.x - x, m.y - y);
        if (d < bestMark) { bestMark = d; st = s; }
      }
      let bestArea = st ? -1 : Infinity;
      for (const s of st ? [] : scene.stations) {
        const r = s.hit;
        if (r && x >= r.x0 - 3 && x <= r.x1 + 3 && y >= r.y0 - 3 && y <= r.y1 + 3) {
          const area = (r.x1 - r.x0) * (r.y1 - r.y0);
          if (area < bestArea) { bestArea = area; st = s; }
        }
      }
      if (!st) {
        let best = 14;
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
    pondRect() { const p = scene.pond; return p ? { x0: p.cx - p.rx, y0: p.cy - p.ry, x1: p.cx + p.rx, y1: p.cy + p.ry } : null; },
    discovery() { return { found: [...found], count: found.size, total: DISCOVERABLE.length, ids: [...DISCOVERABLE] }; },
    resetDiscovery() {
      found.clear();
      try { localStorage.removeItem(STORE_KEY); } catch {}
      return { count: 0, total: DISCOVERABLE.length };
    },
    setDebug(on) { debug = Boolean(on); if (!suspended) paint(); },
    stations(sceneId = scene.id) {
      return SCENES[sceneId].stations.map(s => ({ id: s.id, x: s.x, y: s.y, label: s.actionLabel, href: s.href || null, primary: Boolean(s.primary), discover: Boolean(s.discover), stand: canStandIn(SCENES[sceneId], s.x, s.y) }));
    },
    debugState() {
      return {
        scene: scene.id, x: Math.round(position.x), y: Math.round(position.y), dir: direction, near: near?.id || null,
        view: { ...view }, fading: Boolean(fade), panelOpen, route: route.length,
        koi: koi.map(f => ({ x: Math.round(f.x), y: Math.round(f.y), flee: f.flee > 0 })),
        tomo: Math.round(tomo.x), petals: petals.length, rings: rings.length,
        discovered: found.size, total: DISCOVERABLE.length, props: scene.props.length
      };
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
export const DISCOVERABLE_IDS = DISCOVERABLE;
