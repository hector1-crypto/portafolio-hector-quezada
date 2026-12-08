// Estudio de Héctor. Cada coordenada de dibujo corresponde a un píxel entero del mundo.
const TILE = 16;
const WIDTH = 320;
const HEIGHT = 208;
const ROOFLINE = 48;
const PAD_X = 160;
const PAD_TOP = 80;
const PAD_BOTTOM = 160;
const FULL_W = WIDTH + PAD_X * 2;
const FULL_H = HEIGHT + PAD_TOP + PAD_BOTTOM;
const COLS = WIDTH / TILE;
const ROWS = HEIGHT / TILE;

const INK = ['#092320', '#103D38', '#1F564F', '#387268'];
const PAPER = ['#C5CEC0', '#DFE5D8', '#F4F6EE', '#FFFEF8'];
const LIME = ['#8AA63A', '#B8D45E', '#DCEF88', '#F1F9C5'];
const WOOD = ['#7D5A38', '#A87D51', '#CFA676', '#E6C69C'];
const CLAY = ['#7D412C', '#A85B40', '#CE7D5E', '#E8A489'];
const LEAF = ['#2F4F2D', '#497344', '#68965E', '#8BB87C'];
const WATER = ['#4A857E', '#6BA8A0', '#93CCC4', '#D6F2EC'];
const SKY = ['#294551', '#407284', '#75AEC2', '#BCE4E9'];
const SAKURA = ['#65364C', '#A34F70', '#D87C9D', '#F2ADC5', '#FFD9E1', '#FFF0D8'];
const CEDAR = ['#553927', '#84563A', '#AD7752', '#DFA777'];
const SLATE = ['#263F3D', '#43625F', '#68847A', '#9BAA90'];
const AMBER = ['#B5652A', '#E5953E', '#FFC86B', '#FFF6D1'];

const ENTRANCE = { x: 158, y: 202 };
const STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const NEAR = 1.3 * TILE;

function surface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function hexToAbgr(hex) {
  const clean = hex.charCodeAt(0) === 35 ? hex.slice(1) : hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const a = clean.length >= 8 ? parseInt(clean.slice(6, 8), 16) : 255;
  return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

function rgbaToAbgr(r, g, b, a) {
  return (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;
}

function painter(ctx, ox = 0, oy = 0) {
  function rect(color, x, y, w, h = 1) {
    ctx.fillStyle = color;
    ctx.fillRect(ox + x, oy + y, w, h);
  }
  function pixels(rows, colors, x = 0, y = 0) {
    for (let dy = 0; dy < rows.length; dy++) {
      const row = rows[dy];
      for (let dx = 0; dx < row.length; dx++) {
        const c = colors[row[dx]];
        if (c) rect(c, x + dx, y + dy, 1, 1);
      }
    }
  }
  return { rect, pixels };
}

const LETTERS = {
  H: ['101', '101', '111', '101', '101'], P: ['110', '101', '110', '100', '100'], Q: ['111', '101', '101', '111', '001'],
  T: ['111', '010', '010', '010', '010'], A: ['010', '101', '111', '101', '101'],
  L: ['100', '100', '100', '100', '111'], E: ['111', '100', '110', '100', '111'],
  R: ['110', '101', '110', '101', '101'], G: ['111', '100', '101', '101', '111'],
  I: ['111', '010', '010', '010', '111'], O: ['111', '101', '101', '101', '111'],
  C: ['111', '100', '100', '100', '111'], S: ['111', '100', '111', '001', '111'],
  1: ['010', '110', '010', '010', '111'], 2: ['110', '001', '010', '100', '111'],
  3: ['110', '001', '010', '001', '110'], 4: ['101', '101', '111', '001', '001'],
  '!': ['1', '1', '1', '0', '1']
};

function letters(p, word, x, y, color) {
  const map = { 1: color };
  for (let i = 0; i < word.length; i++) {
    const glyph = LETTERS[word[i]];
    if (glyph) p.pixels(glyph, map, x + i * 4, y);
  }
}

function volume(p, x, y, w, h, depth, ramp, outline = INK[0]) {
  const { rect } = p;
  rect(outline, x, y, w, h);
  rect(ramp[2], x + 1, y + 1, w - 2, depth);
  rect(ramp[3], x + 2, y + 1, w - 4);
  rect(ramp[1], x + 1, y + depth + 1, w - 2, h - depth - 2);
  rect(ramp[0], x + 1, y + h - 2, w - 2);
}

function tile(p, kind, variant, frame) {
  const { rect } = p;
  if (kind === 'grass') {
    rect(LEAF[2], 0, 0, TILE, TILE);
    for (let i = 0; i < 8; i++) {
      const x = (i * 11 + variant * 7) % 16;
      const y = (i * 7 + variant * 3) % 16;
      rect(i % 3 ? LEAF[1] : LEAF[3], x, y, i % 3 ? 2 : 1);
    }
    if (variant === 3 || variant === 5) {
      const x = variant === 3 ? 5 : 11;
      rect(LEAF[1], x, 7, 1, 5);
      rect(LEAF[3], x - 2, 10, 2);
      rect(variant === 3 ? PAPER[3] : LIME[2], x - 1, 6, 3);
      rect(frame % 2 ? LIME[3] : LIME[1], x, 5, 1, 2);
    }
  } else if (kind === 'water') {
    rect(variant % 2 ? WATER[0] : '#3D7771', 0, 0, TILE, TILE);
    rect(WATER[1], (variant + frame * 2) % 9, 5, 6);
    rect(WATER[2], (variant * 3 + frame * 2) % 11, 12, 4);
    if (variant % 3 === 0) rect(WATER[3], 2 + frame * 3, 5, 2);
  } else if (kind === 'wood') {
    rect(WOOD[2], 0, 0, TILE, TILE);
    for (let y = 0; y < TILE; y += 4) {
      rect(WOOD[1], 0, y, TILE);
      rect(WOOD[3], 0, y + 1, TILE);
      const seam = (variant * 4 + y * 3) % 16;
      rect(WOOD[1], seam, y + 1, 1, 3);
      rect('#BB9163', (seam + 6) % 12, y + 2, 3);
    }
  } else {
    const ceramic = kind === 'ceramic';
    rect(ceramic ? '#96AFA0' : LEAF[1], 0, 0, TILE, TILE);
    rect(variant % 2 ? PAPER[1] : '#D5DECF', 1, 0, 14, 15);
    rect(PAPER[2], 2, 0, 12);
    rect(PAPER[0], 1, 14, 14);
    rect(PAPER[0], 14, 1, 1, 13);
    rect(PAPER[2], 3 + variant, 5 + variant, 2);
  }
}

function trim(p, x, y, w, depth) {
  volume(p, x, y, w, depth + 5, depth, INK);
  for (let i = 4; i < w - 4; i += 8) p.rect(INK[1], x + i, y + 3, 5);
}

function frameArt(p, x, y, kind, w = 19, h = 13) {
  const { rect } = p;
  const background = [INK[1], SKY[1], '#285B65', '#E7BEA3'][kind];
  rect(INK[0], x, y, w, h);
  rect(kind === 3 ? CLAY[2] : PAPER[1], x + 1, y + 1, w - 2, h - 2);
  rect(background, x + 2, y + 2, w - 4, h - 4);
  if (kind === 0) {
    rect(INK[3], x + 3, y + h - 4, w - 6);
    for (const [i, height, rise, color] of [[0, 4, 0, LIME[2]], [1, 3, 1, CLAY[3]], [2, 5, 2, LIME[1]], [3, 4, 3, LIME[2]]]) {
      rect(color, x + 4 + i * 3, y + h - 3 - height - rise, 1, height);
      rect(color, x + 3 + i * 3, y + h - 2 - height - rise, 3, height - 2);
    }
  } else if (kind === 1) {
    rect(SKY[2], x + 3, y + 3, w - 6, h - 7);
    rect(PAPER[3], x + 4, y + 6, w - 8, 1);
    rect(PAPER[2], x + 6, y + 5, w - 12, 1);
    rect(PAPER[3], x + 8, y + 4, w - 16, 1);
    for (let dx = 5; dx < w - 4; dx += 4) rect(PAPER[2], x + dx, y + 7, 2, h - 10);
    rect(PAPER[3], x + 4, y + h - 3, w - 8);
  } else if (kind === 2) {
    rect(WATER[1], x + 3, y + h - 6, w - 6, 3);
    rect(LEAF[1], x + 4, y + h - 6, w - 8, 2);
    rect(LEAF[3], x + 6, y + h - 7, w - 12, 2);
    rect(SKY[3], x + 8, y + h - 10, 3, 2);
    rect(SKY[2], x + 8, y + h - 8, 3, 3);
    rect(PAPER[2], x + w - 6, y + 3, 2);
  } else {
    rect(CLAY[1], x + 4, y + 4, 6, 5);
    rect(PAPER[2], x + 5, y + 5, 4, 3);
    rect(INK[2], x + 12, y + 4, 4);
    rect(INK[3], x + 12, y + 6, 3);
    rect(CLAY[0], x + 12, y + 8, 5);
  }
}

// Foco discreto con soporte visible, capucha metálica y núcleo brillante al atardecer.
function spotlightFixture(p, cx, y, lit) {
  const { rect } = p;
  rect(INK[0], cx - 1, y, 3, 2);
  rect(SLATE[2], cx, y, 1, 1);
  rect(INK[0], cx - 3, y + 1, 7, 2);
  rect(lit ? '#D89B5B' : SLATE[2], cx - 2, y + 1, 5, 1);
  if (lit) {
    rect(AMBER[2], cx - 2, y + 2, 5, 1);
    rect(AMBER[3], cx - 1, y + 2, 3, 1);
    rect('#FFFFFF', cx, y + 2, 1, 1);
  } else {
    rect(PAPER[2], cx - 1, y + 2, 3, 1);
  }
}

function shoji(p, x, y, evening = false) {
  const { rect } = p;
  volume(p, x, y, 22, 15, 1, CEDAR);
  if (evening) {
    rect(AMBER[0], x + 2, y + 2, 18, 10);
    rect(AMBER[1], x + 2, y + 3, 18, 9);
    rect(AMBER[2], x + 3, y + 3, 16, 7);
    rect(AMBER[3], x + 5, y + 4, 12, 5);
  } else {
    rect('#EFC793', x + 2, y + 2, 18, 10);
    rect('#FAE6C1', x + 3, y + 3, 17, 8);
  }
  for (const dx of [7, 11, 15]) rect(evening ? CEDAR[1] : CEDAR[2], x + dx, y + 2, 1, 10);
  for (const dy of [5, 8]) rect(evening ? CEDAR[1] : CEDAR[2], x + 2, y + dy, 18);
  rect(evening ? AMBER[2] : CEDAR[3], x + 1, y + 13, 20);
}

function blossom(p, x, y, bright) {
  const { rect } = p;
  rect(bright ? SAKURA[4] : SAKURA[3], x - 1, y, 3);
  rect(bright ? SAKURA[5] : SAKURA[4], x, y - 1, 1, 3);
  rect(SAKURA[2], x + 1, y + 1, 1);
}

// Cada árbol tiene su propia estructura de ramas y claros entre las flores.
function cherry(p, frame, type = 1) {
  const forms = [
    { limbs: [[12,39,18,30,5],[18,30,14,22,4],[14,22,7,16,3],[16,26,26,18,3],[26,18,36,16,2],[17,27,20,10,3]], flowers: [[7,15,7,4],[19,9,9,6],[28,17,7,4],[36,14,5,3]] },
    { limbs: [[28,39,23,30,4],[23,30,24,18,4],[24,18,16,10,3],[24,23,33,14,2],[22,29,11,24,2]], flowers: [[15,8,9,5],[29,12,8,4],[34,16,5,3],[10,23,7,3]] },
    { limbs: [[18,39,20,31,3],[20,31,17,21,2],[17,21,21,13,2],[19,29,28,23,2],[17,23,11,19,1]], flowers: [[20,12,6,4],[11,18,4,3],[28,21,5,3]] },
    { limbs: [[9,39,15,32,6],[15,32,13,23,5],[13,23,7,13,3],[14,28,22,20,4],[22,20,35,18,3],[35,18,39,13,2],[20,21,22,12,2]], flowers: [[7,12,7,5],[21,11,7,4],[30,18,7,3],[37,12,5,4]] }
  ];
  const tree = forms[type - 1];
  for (const [x, y, u, v, w] of tree.limbs) {
    const steps = Math.max(Math.abs(x - u), Math.abs(y - v));
    for (let i = 0; i <= steps; i++) {
      const bx = Math.round(x + (u - x) * i / steps);
      const by = Math.round(y + (v - y) * i / steps);
      p.rect('#513c40', bx, by, w);
      if (w > 2) p.rect('#a07b65', bx, by, 1);
    }
  }
  for (const [x, y, w, h] of tree.flowers) {
    for (let i = -h; i <= h; i++) {
      const half = Math.max(1, Math.round(w * Math.sqrt(1 - (i / h) ** 2)));
      p.rect(i > h / 2 ? SAKURA[1] : SAKURA[2], x - half, y + i, half * 2);
      if (i < 2) p.rect(i < -h / 2 ? SAKURA[4] : SAKURA[3], x - half, y + i, Math.max(1, half + 3));
    }
    p.rect(SAKURA[4], x - 3, y - 2, 3);
  }
  p.rect(SAKURA[3], 29 + frame, 28 + frame, 2);
}

function bonsai(p, variant) {
  const { rect } = p;
  volume(p, 1, 14, 20, 6, 2, variant ? CLAY : SKY);
  rect(PAPER[2], 5, 19, 3); rect(PAPER[2], 15, 19, 3);
  rect(CEDAR[0], 8, 11, 4, 5); rect(WOOD[1], 9, 12, 2, 3);
  rect(CEDAR[0], 10, 8, 5, 4); rect(WOOD[1], 11, 9, 3, 2);
  rect(CEDAR[0], 13, 6, 3, 4);
  for (const [x, y, w] of [[1, 8, 9], [9, 2, 11], [11, 7, 10]]) {
    rect(LEAF[0], x, y + 1, w, 4);
    rect(LEAF[1], x + 1, y, w - 2, 4);
    rect(LEAF[2], x + 2, y + 1, w - 5, 2);
    rect(LEAF[3], x + 3, y, 3);
  }
}

// Farol japonés de baja altura con poste, zócalo, tejadillo y núcleo cálido reconocible.
function lantern(p, x, y, lit = false) {
  const { rect } = p;
  // Base de piedra y poste visible
  rect(INK[0], x + 2, y + 14, 5, 3);
  rect(SLATE[2], x + 3, y + 15, 3, 1);
  rect(INK[0], x + 3, y + 8, 3, 7);
  rect(WOOD[2], x + 4, y + 9, 1, 6);
  // Caja del farol y tejadillo
  volume(p, x, y + 2, 9, 7, 1, CLAY);
  rect(INK[0], x + 1, y + 1, 7, 2);
  rect(lit ? '#D98555' : CLAY[2], x + 2, y + 1, 5, 1);
  rect(INK[0], x + 3, y, 3, 1);
  if (lit) {
    rect(AMBER[1], x + 2, y + 4, 5, 4);
    rect(AMBER[2], x + 2, y + 4, 5, 3);
    rect(AMBER[3], x + 3, y + 4, 3, 3);
    rect('#FFFFFF', x + 4, y + 5, 1, 1);
    rect(CEDAR[0], x + 4, y + 3, 1, 1);
    rect(CEDAR[0], x + 4, y + 7, 1, 1);
  } else {
    rect(PAPER[2], x + 2, y + 4, 5, 3);
    rect(CLAY[2], x + 4, y + 3, 1, 5);
  }
}

function pot(p, x, y) {
  const { rect } = p;
  rect(LEAF[0], x + 2, y + 2, 8, 6);
  rect(LEAF[2], x + 3, y, 5, 6);
  rect(LEAF[3], x + 4, y, 2, 4);
  rect(LEAF[3], x + 7, y + 2, 3);
  volume(p, x, y + 6, 12, 7, 2, CLAY);
}

// Mesa de trabajo con brazo de lámpara articulado (soporte visible + núcleo + alcance en tablero).
function workbench(p, lit = false) {
  const { rect } = p;
  rect(lit ? '#C89456' : '#AF855D', 2, 23, 42, 7);
  rect(INK[0], 3, 19, 4, 10); rect(INK[0], 39, 19, 4, 10);
  rect(WOOD[2], 4, 20, 2, 8); rect(WOOD[2], 40, 20, 2, 8);
  volume(p, 0, 11, 46, 13, 7, WOOD);
  if (lit) {
    rect('#F2CA8A', 2, 12, 42, 5);
    rect('#FFE3AC', 24, 12, 16, 4);
  }
  rect(WOOD[3], 8, 20, 9); rect(WOOD[3], 29, 20, 7);
  rect(WOOD[0], 4, 22, 38);
  for (const x of [8, 26]) {
    rect(WOOD[1], x, 20, 13, 3);
    rect(WOOD[3], x + 1, 20, 11);
    rect(INK[1], x + 5, 21, 4);
  }
  rect('#5D42324D', 7, 14, 18, 2);
  frameArt(p, 5, 2, 0, 20, 13);
  rect(INK[0], 11, 15, 9, 2);
  rect(PAPER[1], 8, 17, 15, 2);
  rect(INK[2], 10, 17, 11);
  rect(PAPER[3], 28, 14, 8, 4); rect(SKY[2], 29, 15, 5);
  rect(PAPER[3], 27, 16, 8, 3); rect(PAPER[0], 29, 17, 4);
  // Foco discreto de escritorio con brazo y capucha metálica sobre la mesa
  rect(INK[0], 34, 4, 2, 9);
  rect(SLATE[2], 35, 5, 1, 7);
  rect(INK[0], 29, 2, 7, 2);
  rect(INK[0], 27, 3, 6, 2);
  rect(lit ? '#E29E5A' : SLATE[2], 28, 3, 4, 1);
  if (lit) {
    rect(AMBER[2], 28, 4, 4, 1);
    rect(AMBER[3], 29, 4, 2, 1);
    rect('#FFFFFF', 29, 4, 1, 1);
  }
  volume(p, 38, 12, 6, 6, 1, CLAY);
  rect(PAPER[3], 40, 13, 2); rect(CLAY[2], 44, 14, 2);
}

function journal(p, lit = false) {
  const { rect } = p;
  volume(p, 0, 2, 38, 17, 2, INK);
  for (let i = 0; i < 4; i++) {
    const x = 3 + i * 9;
    rect([PAPER[2], '#F3D2A3', LIME[2], CLAY[3]][i], x, 6, 6, 8);
    letters(p, String(i + 1), x + 1, 7, INK[1]);
    rect(lit ? AMBER[2] : WOOD[3], x, 15, 7);
  }
  volume(p, 0, 18, 38, 6, 2, WOOD);
  for (let i = 0; i < 8; i++) rect([LIME[0], CLAY[2], SKY[2], PAPER[1]][i % 4], 3 + i * 4, 18, 2, 3);
  spotlightFixture(p, 19, 0, lit);
}

// Vitrina con foco discreto superior (soporte + capucha + núcleo + baño cálido en el cuadro).
function display(p, kind, lit = false) {
  const { rect } = p;
  rect(lit ? '#B8AE92' : '#9BAF9E', 1, 21, 27, 5);
  const ramp = kind === 1 ? SKY : kind === 2 ? INK : WOOD;
  volume(p, 0, 10, 26, 15, 7, ramp);
  if (lit) {
    rect(kind === 1 ? '#93C8D6' : kind === 2 ? '#2B6E64' : '#ECCB9C', 2, 11, 22, 4);
  }
  frameArt(p, 3, 2, kind, 20, 13);
  spotlightFixture(p, 13, 0, lit);
  rect(INK[0], 8, 16, 10, 2);
  rect(lit ? AMBER[3] : LIME[3], 10, 19, 6, 3);
  rect(INK[3], 11, 20, 4);
}

function consoleDesk(p, lit = false) {
  const { rect } = p;
  volume(p, 0, 7, 24, 13, 8, INK);
  rect(INK[0], 3, 2, 18, 11);
  rect(lit ? '#5BB7AE' : WATER[1], 4, 3, 16, 8);
  rect(LIME[2], 5, 4, 5);
  for (let i = 0; i < 3; i++) rect(PAPER[2], 6, 6 + i * 2, 11 - i * 2);
  spotlightFixture(p, 12, 0, lit);
  rect(CLAY[3], 17, 13, 3); rect(LIME[1], 6, 15, 3);
}

function mailbox(p, frame) {
  const { rect } = p;
  rect(LEAF[1], 2, 25, 22, 4);
  rect(INK[0], 8, 12, 5, 15); rect(WOOD[2], 9, 12, 2, 13);
  volume(p, 1, 5, 21, 14, 5, CLAY);
  rect(CLAY[0], 2, 5, 2, 3); rect(CLAY[3], 4, 5, 13);
  rect(INK[0], 7, 11, 13, 4); rect(PAPER[3], 9, 10, 8, 5);
  rect(PAPER[0], 10, 11, 6); rect(CLAY[2], 12, 12, 2);
  rect(LIME[0], 21, frame ? 1 : 5, 1, frame ? 10 : 6);
  rect(frame ? LIME[3] : LIME[2], 21, frame ? 1 : 5, 4, 3);
}

function plaque(p) {
  const { rect } = p;
  rect(LEAF[1], 3, 20, 26, 3);
  rect(INK[0], 3, 14, 4, 8); rect(INK[0], 23, 14, 4, 8);
  rect(WOOD[2], 4, 15, 2, 6); rect(WOOD[2], 24, 15, 2, 6);
  volume(p, 0, 1, 30, 16, 2, INK);
  rect(LIME[0], 6, 7, 2); rect(LIME[0], 21, 7, 2);
  letters(p, 'HQ', 11, 6, LIME[3]);
  rect(INK[3], 8, 13, 14);
}

function coffee(p, frame, lit = false) {
  const { rect } = p;
  rect(LEAF[1], 1, 23, 36, 4);
  volume(p, 0, 14, 9, 10, 4, CLAY);
  volume(p, 30, 14, 9, 10, 4, CLAY);
  rect(INK[0], 12, 16, 3, 9); rect(INK[0], 24, 16, 3, 9);
  volume(p, 7, 8, 25, 13, 7, WOOD);
  if (lit) rect('#F5CE91', 9, 9, 21, 5);
  rect(PAPER[3], 18, 11, 10, 5); rect(PAPER[0], 23, 11, 1, 5);
  rect(INK[3], 19, 12, 2); rect(INK[3], 25, 13, 2);
  rect(CLAY[1], 10, 11, 4, 3); rect(PAPER[3], 10, 11, 3);
  rect(frame % 2 ? PAPER[2] : PAPER[0], 11, 8, 2);
  // Pequeño farolillo de mesa con soporte cerámico y núcleo encendido en la tarde
  rect(INK[0], 14, 7, 4, 5);
  rect(CLAY[2], 15, 10, 2, 1);
  if (lit) {
    rect(AMBER[2], 15, 8, 2, 2);
    rect('#FFFFFF', 15, 8, 1, 1);
  } else {
    rect(PAPER[2], 15, 8, 2, 2);
  }
}

// Estanque con farol bajo de piedra en la orilla noroeste y reflejos cortos alineados con la fuente.
function pond(p, frame = 0, lit = false) {
  const { rect } = p;
  rect(LEAF[1], 2, 13, 50, 15); rect(LEAF[1], 8, 8, 40, 24);
  rect(INK[3], 1, 12, 51, 13); rect(INK[3], 7, 7, 39, 23);
  rect(lit ? '#245258' : WATER[0], 4, 13, 45, 10);
  rect(lit ? '#316A6F' : WATER[1], 9, 10, 36, 16);
  if (lit) {
    // Reflejos cortos en el agua alineados directamente bajo el farol del borde (x = 12..17)
    const shift = frame % 2;
    rect(AMBER[3], 13, 12, 3, 1);
    rect(AMBER[2], 12 + shift, 14, 4, 1);
    rect(AMBER[2], 13, 16, 3, 1);
    rect(AMBER[1], 14 - shift, 18, 2, 1);
    // Segundo reflejo corto cobrizo de la luz rasante de poniente
    rect('#E89A62', 24 + shift, 15, 3, 1);
    rect('#D68252', 27, 22, 3, 1);
  } else {
    rect(WATER[2], 11, 14, 9);
    rect(WATER[2], 29, 23, 10);
  }
  for (const [x, y, w] of [[2, 12, 6], [19, 6, 8], [31, 7, 5], [43, 8, 5], [48, 14, 5], [44, 23, 6], [37, 26, 6], [24, 28, 9], [14, 26, 6], [5, 23, 8], [0, 18, 6]]) {
    rect(INK[3], x, y, w, 4); rect(PAPER[0], x + 1, y, w - 2, 3); rect(PAPER[2], x + 2, y, w - 4);
  }
  lily(p, 18, 19, false);
  lily(p, 33, 13, true);
  // Farol de piedra de baja altura (yukimi-dōrō) sobre la orilla norte-oeste del estanque
  rect(INK[0], 10, 7, 9, 4);
  rect(SLATE[2], 11, 8, 7, 2);
  rect(INK[0], 11, 2, 7, 6);
  rect(INK[0], 9, 1, 11, 2);
  rect(lit ? '#D99668' : SLATE[3], 10, 1, 9, 1);
  rect(SLATE[2], 13, 0, 3, 1);
  if (lit) {
    rect(AMBER[2], 12, 3, 5, 4);
    rect(AMBER[3], 13, 4, 3, 2);
    rect('#FFFFFF', 14, 4, 1, 1);
  } else {
    rect(PAPER[2], 12, 3, 5, 4);
  }
}

function lily(p, x, y, flower) {
  const { rect } = p;
  rect(LEAF[0], x + 1, y, 7, 5);
  rect(LEAF[2], x + 2, y, 5, 4);
  rect(LEAF[3], x, y + 1, 4, 2);
  rect(WATER[1], x + 5, y + 1, 3);
  if (flower) {
    rect(CLAY[3], x + 1, y - 2, 5, 2);
    rect(PAPER[3], x + 2, y - 3, 3, 2);
    rect(LIME[2], x + 3, y - 2, 1);
  }
}

function sofa(p) {
  const { rect } = p;
  rect('#AC815B', 2, 16, 35, 6);
  volume(p, 0, 0, 38, 20, 8, CLAY);
  rect(CLAY[0], 4, 8, 30, 7);
  rect(CLAY[2], 5, 9, 14, 5); rect(CLAY[2], 20, 9, 13, 5);
  rect(CLAY[3], 6, 9, 11); rect(CLAY[3], 21, 9, 11);
  volume(p, 0, 8, 5, 10, 3, CLAY); volume(p, 33, 8, 5, 10, 3, CLAY);
  p.pixels(['..c...c..', '.crcccc..', '.crlrrcr.', 'cclrrlcrr', '.ccccccc.'], { c: CLAY[0], r: WOOD[3], l: PAPER[3] }, 15, 8);
}

function floorLamp(p, lit = false) {
  const { rect } = p;
  rect(INK[0], 6, 6, 3, 21);
  rect(WOOD[2], 7, 7, 1, 19);
  rect(INK[0], 3, 24, 9, 3); rect(INK[3], 4, 24, 7);
  rect(INK[0], 2, 1, 11, 5); rect(INK[0], 0, 5, 15, 5);
  if (lit) {
    rect(AMBER[2], 3, 2, 9, 4);
    rect(AMBER[3], 1, 6, 13, 3);
    rect('#FFFFFF', 5, 6, 5, 2);
    rect(AMBER[1], 4, 8, 7);
  } else {
    rect(LIME[1], 3, 2, 9, 4);
    rect(LIME[3], 1, 6, 13, 3);
    rect(WOOD[2], 4, 8, 7);
  }
}

function calloutBadge(p, keyChar) {
  volume(p, 0, 0, 15, 12, 1, [LIME[0], LIME[2], LIME[3], '#FFFFFF']);
  p.rect(INK[0], 5, 11, 5, 2);
  p.rect(LIME[2], 6, 11, 3, 1);
  p.rect(INK[0], 7, 13, 1, 1);
  letters(p, keyChar, 6, 3, INK[0]);
}

function object(id, x, y, w, h, base, cells, draw, interaction = {}) {
  return { id, x, y, w, h, base, cells, draw, ...interaction };
}

const OBJECTS = [
  object('proceso', 43, 17, 38, 24, 40, [[3, 2], [4, 2]], (p, _f, lit) => journal(p, lit),
    { litVariant: true, panel: 'taller', tab: 'proceso', actionLabel: 'Bitácora de proceso' }),
  object('servicios', 83, 41, 46, 31, 68, [[5, 4], [6, 4], [7, 4]], (p, _f, lit) => workbench(p, lit),
    { litVariant: true, panel: 'taller', tab: 'servicios', actionLabel: 'Mesa de trabajo' }),
  object('gato', 23, 75, 38, 22, 94, [[1, 5], [2, 5], [3, 5]], sofa,
    { actionLabel: 'Gato del taller', message: 'El gato abre un ojo, comprueba que el sofá sigue tibio con el sol de la tarde y vuelve a dormir.' }),
  object('lampara', 122, 71, 15, 28, 97, [[8, 5]], (p, _f, lit) => floorLamp(p, lit),
    { litVariant: true, panel: 'toggle-light', actionLabel: 'Lámpara del taller' }),
  object('galeria', 213, 34, 24, 20, 54, [[13, 2], [14, 2], [14, 3]], (p, _f, lit) => consoleDesk(p, lit),
    { litVariant: true, panel: 'galeria', family: 'todos', actionLabel: 'Pared de proyectos' }),
  ...[[181, 53, 'mantis', 'Mantis'], [214, 76, 'noblisse', 'House of Noblisse'], [267, 57, 'kairos', 'Kairos World']].map(
    ([x, y, key, name], index) => object('caso-' + key, x, y, 28, 26, y + 24,
      [[Math.floor((x + 13) / TILE), Math.floor((y + 21) / TILE)]], (p, _f, lit) => display(p, index, lit),
      { litVariant: true, panel: 'caso', projectKey: key, actionLabel: name })
  ),
  object('cerezo-oeste', 0, 102, 42, 42, 142, [[1, 8]], (p, f) => cherry(p, f, 1), { animated: true }),
  object('cerezo-este', 277, 105, 42, 42, 146, [[18, 8], [18, 9]], (p, f) => cherry(p, f, 2), { animated: true }),
  object('cerezo-del-puente', 96, 111, 42, 42, 151, [[7, 9]], (p, f) => cherry(p, f, 3), { animated: true }),
  object('cerezo-de-la-ribera', 244, 125, 42, 42, 164, [[15, 10]], (p, f) => cherry(p, f, 4), { animated: true }),
  ...[[22, 49, 0], [270, 83, 1], [69, 109, 0]].map(
    ([x, y, variant]) => object('', x, y, 22, 21, y + 19, [], p => bonsai(p, variant))
  ),
  object('mesa-patio', 51, 127, 39, 28, 152, [[3, 9], [4, 9], [5, 9]], (p, f, lit) => coffee(p, f, lit),
    { animated: true, litVariant: true, actionLabel: 'Mesa del patio', message: 'Hay café recién hecho, un farolillo encendido y una libreta abierta para las ideas que llegan al patio.' }),
  object('estanque', 252, 140, 53, 32, 168, [[16, 9], [17, 9], [16, 10], [17, 10], [18, 10]], (p, f, lit) => pond(p, f, lit),
    { animated: true, litVariant: true, anchorX: 262, anchorY: 158, actionLabel: 'Estanque', message: 'El farol de piedra deja reflejos cortos sobre el agua tranquila, donde flotan dos nenúfares.' }),
  object('placa', 101, 149, 30, 23, 169, [[6, 10], [7, 10]], plaque,
    { actionLabel: 'Placa HQ', message: 'HQ · Estudio de Héctor Quezada. Cruza el pórtico encendido para recorrer el taller y la galería.' }),
  object('contacto', 186, 127, 25, 29, 153, [[12, 9]], mailbox,
    { flag: true, panel: 'contacto', actionLabel: 'Buzón de correspondencia', anchorX: 195 }),
  ...[[133, 34], [292, 89], [91, 110], [273, 110]].map(
    ([x, y]) => object('', x, y, 12, 13, y + 13, [], p => pot(p, 0, 0))
  ),
  // Faroles de baja altura flanqueando el puente, el acceso al pórtico y el sendero del buzón
  ...[[136, 126], [175, 126], [213, 136], [138, 167], [173, 167], [138, 186], [173, 186]].map(
    ([x, y]) => object('', x, y, 9, 17, y + 16, [], (p, _f, lit) => lantern(p, 0, 0, lit), { litVariant: true })
  )
];

const SORTED_OBJECTS = [...OBJECTS].sort((a, b) => a.base - b.base);
const STATIONS = OBJECTS.filter(o => o.actionLabel);
const GARDEN_CHERRY = OBJECTS.find(o => o.id === 'cerezo-oeste');
const anchor = o => o.anchorX ?? o.x + Math.floor(o.w / 2);

function drawLintel(p, evening = false) {
  const { rect } = p;
  rect(INK[0], 139, 98, 42, 5);
  rect(evening ? '#9B6348' : SLATE[1], 141, 98, 38, 2);
  rect(evening ? '#E5A368' : CEDAR[2], 141, 101, 38, 2);
  // Noren corto, con abertura central iluminada desde el interior en la tarde.
  for (const x of [146, 155, 166]) {
    rect(SAKURA[0], x, 103, 8, 5);
    rect(evening ? '#E4899E' : SAKURA[2], x + 1, 103, 6, 4);
    rect(evening ? '#FFCAD2' : SAKURA[3], x + 2, 104, 3);
  }
}

function drawArchitecture(p, evening = false) {
  const { rect } = p;
  rect('#537247', 11, 13, 298, 23);
  rect(CEDAR[0], 15, 12, 290, 22);
  rect(evening ? '#C79B74' : '#D3B58F', 18, 17, 284, 14);
  rect(evening ? '#DFB68A' : '#ECD1AA', 18, 18, 284, 9);
  rect(CEDAR[1], 18, 31, 284, 2);
  for (let x = 19; x < 299; x += 11) rect(evening ? '#F1CE9E' : '#FAE4C5', x, 18, 8);
  // Sombra fría bajo el alero superior
  if (evening) rect('#192B475C', 16, 13, 288, 5);

  trim(p, 15, 19, 5, 89);
  trim(p, 300, 19, 5, 89);
  rect(INK[3], 15, 34, 1, 70); rect(INK[3], 303, 34, 1, 70);
  rect('#89A082', 20, 34, 117, 2); rect('#89A082', 177, 34, 123, 2);

  shoji(p, 21, 18, evening);
  shoji(p, 111, 18, evening);
  shoji(p, 275, 16, evening);

  for (const [x, kind] of [[179, 0], [202, 1], [225, 2], [248, 3]]) frameArt(p, x, 16, kind);
  for (const x of [186, 209, 232, 255]) spotlightFixture(p, x + 3, 12, evening);

  trim(p, 143, 16, 5, 65);
  trim(p, 172, 16, 5, 65);
  rect(CEDAR[0], 147, 17, 25, 15);
  rect(SLATE[0], 149, 18, 21, 11);
  letters(p, 'HQ', 156, 21, evening ? AMBER[3] : LIME[2]);

  // Tapete tejido, veta y flecos.
  rect(WOOD[1], 45, 66, 78, 22);
  rect(INK[3], 46, 66, 76, 21);
  rect(PAPER[0], 49, 68, 70, 17);
  rect(PAPER[1], 51, 70, 66, 13);
  for (let x = 53; x < 116; x += 5) {
    rect(PAPER[3], x, 73, 2); rect(LEAF[2], x, 78, 2); rect(PAPER[3], x + 1, 81, 2);
  }
  for (let y = 68; y < 86; y += 2) {
    rect(PAPER[2], 44, y, 4); rect(PAPER[2], 120, y, 4);
  }

  for (const [x, width, name] of [[15, 129, 'TALLER'], [176, 129, 'GALERIA']]) {
    rect(LEAF[1], x + 2, 119, width, 5);
    volume(p, x, 106, width, 15, 4, CEDAR);
    rect(evening ? '#E7A972' : CEDAR[3], x + 4, 111, width - 8);
    rect(CEDAR[2], x + 5, 113, width - 10, 2);
    rect(INK[0], x + 25, 107, name.length * 4 + 9, 13);
    rect(SLATE[0], x + 26, 108, name.length * 4 + 7, 11);
    letters(p, name, x + 30, 111, evening ? '#FFFDF2' : PAPER[2]);
    for (let i = 58; i < width - 5; i += 7) rect(CEDAR[1], x + i, 115, 4);
  }

  // Pórtico abierto con pilares y umbral cálido.
  rect(INK[0], 140, 103, 6, 18); rect(INK[0], 174, 103, 6, 18);
  rect(PAPER[0], 141, 105, 4, 13); rect(PAPER[0], 175, 105, 4, 13);
  rect(evening ? '#FFE9BF' : PAPER[2], 142, 105, 2, 12);
  rect(evening ? '#FFE9BF' : PAPER[2], 176, 105, 2, 12);
  rect(evening ? AMBER[3] : PAPER[3], 146, 111, 28);
  rect(PAPER[0], 146, 116, 28);
  rect(INK[3], 146, 114, 28);
  drawLintel(p, evening);

  for (const x of [15, 282]) {
    for (let i = 0; i < 4; i++) {
      rect(LEAF[1], x + i * 5, 127, 6, 5);
      rect(LEAF[3], x + i * 5, 128, 3);
    }
  }

  for (const [x, y] of [[18,153],[45,171],[107,126],[120,145],[132,165],[182,137],[220,165],[235,154],[246,175],[294,139],[307,169],[113,193],[191,195]]) {
    blossom(p, x, y, true);
    rect(SAKURA[3], x + 4, y + 2, 1);
  }

  // Engawa: la plataforma se prolonga más allá de ambos muros del corte.
  for (const [x, w] of [[4, 139], [177, 139]]) {
    rect(evening ? '#22364A' : '#456444', x + 2, 121, w, 9);
    for (let y = 119; y < 127; y++) rect(y % 3 === 0 ? CEDAR[1] : (evening ? '#D99E6B' : CEDAR[3]), x, y, w);
    for (let k = 4; k < w; k += 18) rect(CEDAR[2], x + k, 119, 1, 7);
    for (const k of [5, w - 10]) {
      rect(CEDAR[0], x + k, 108, 5, 17); rect(CEDAR[2], x + k + 1, 109, 2, 15);
      rect('#8F9986', x + k - 1, 125, 7, 2);
    }
  }
  // Galería abierta: tablones longitudinales y sombra fría bajo el alero frontal.
  for (const [x, w] of [[6, 137], [178, 135]]) {
    rect('#523e34', x, 119, w, 8);
    for (let i = 0; i < 3; i++) rect(i === 0 ? '#be9064' : (evening ? '#E5AE77' : '#daa97a'), x, 119 + 2 * i, w);
    for (let i = 6; i < w - 3; i += 23) rect('#926743', x + i, 120, 1, 4);
    rect(evening ? '#17294788' : '#43392e55', x + 3, 127, w, 4);
  }

  // Grava rastrillada alrededor de tres piedras de distinto tamaño.
  for (let y = 0; y < 17; y++) {
    const half = Math.round(36 * Math.sqrt(1 - ((y - 8) / 9) ** 2));
    for (let x = -half; x <= half; x++) {
      const ring = Math.floor(Math.hypot(x + 7, (y - 8) * 1.8));
      rect(ring % 5 === 0 ? '#A4AD95' : ring % 5 === 1 ? '#E2E1C9' : '#CAD0B6', 60 + x, 155 + y, 1);
    }
  }
  for (const [x, y, w, h] of [[45, 156, 13, 8], [61, 162, 9, 5], [73, 158, 6, 4]]) {
    for (let i = 0; i < h; i++) {
      const cut = Math.max(0, 3 - i);
      rect(i < h / 2 ? '#879586' : '#596E62', x + cut, y + i, w - cut * 2);
    }
    rect(evening ? '#E4BE96' : '#AAB49E', x + 3, y + 1, 4);
  }

  // Pasos de piedra con valores claros y bien separados del césped.
  for (let i = 0; i < 7; i++) {
    const x = 148 + (i % 2) * 8, y = 122 + 7 * i;
    rect(evening ? '#365249' : '#678363', 144, y, 32, 7);
    rect(evening ? '#5A6768' : '#758078', x + 1, y + 3, 15, 3);
    rect(evening ? '#DCD8C0' : '#C6CAB4', x, y + 1, 15, 3);
    rect(evening ? '#F6EFD8' : '#DFE1CD', x + 2, y, 11);
  }

  // Riberas, canal, reflejos cortos de los faroles y puente.
  rect(LEAF[0], -PAD_X, 174, FULL_W, 2);
  rect(WATER[1], -PAD_X, 176, FULL_W, 1);
  rect(WATER[1], -PAD_X, 190, FULL_W, 1);
  rect(LEAF[0], -PAD_X, 192, FULL_W, 2);
  for (let x = -PAD_X + 3; x < WIDTH + PAD_X; x += 9) {
    rect(WATER[2], x, 177, 4);
    rect(LEAF[3], x, 194, 4);
  }
  if (evening) {
    // Reflejos cortos en el agua del canal alineados con los faroles del puente
    for (const lx of [139, 175]) {
      rect(AMBER[3], lx, 178, 3, 1);
      rect(AMBER[2], lx - 1, 181, 4, 1);
      rect(AMBER[2], lx, 185, 3, 1);
      rect(AMBER[1], lx + 1, 188, 2, 1);
    }
  }
  lily(p, 62, 183, true); lily(p, 96, 184, false);
  lily(p, 217, 182, true); lily(p, 267, 185, false);

  rect(INK[0], 140, 171, 40, 28);
  rect(WOOD[0], 141, 172, 38, 26);
  for (let y = 173; y < 197; y += 4) {
    rect(evening ? '#DDA975' : WOOD[2], 143, y, 34, 3);
    rect(evening ? '#F5CE9B' : WOOD[3], 145, y, 30);
    rect(INK[1], 145, y + 1, 1); rect(INK[1], 174, y + 1, 1);
  }
  rect(WOOD[1], 141, 173, 2, 24); rect(WOOD[1], 177, 173, 2, 24);

  // Continuación limpia de piedras de entrada al sur del puente para el encuadre móvil.
  for (let i = 0; i < 3; i++) {
    const sx = 150 + (i % 2) * 5, sy = 201 + i * 8;
    rect(evening ? '#5A6768' : '#758078', sx + 1, sy + 3, 14, 2);
    rect(evening ? '#DFDBC4' : '#C6CAB4', sx, sy + 1, 14, 2);
    rect(evening ? '#F6EFD8' : '#DFE1CD', sx + 2, sy, 10, 1);
  }
}

function avatar(p, direction, frame, evening = false) {
  const { rect, pixels } = p;
  const hair = '#3A2334';
  const hairLight = evening ? '#C67468' : '#845266';
  const skin = '#F4C4A4';
  const side = direction === 'left' || direction === 'right';
  const feet = frame === 1 ? [17, 20] : frame === 2 ? [20, 17] : [19, 19];
  rect('#12222E8C', 3, 21, 10, 2); rect('#12222E70', 1, 22, 14, 1);
  for (const [index, x] of [5, 9].entries()) {
    rect(INK[0], x, 17, 3, feet[index] - 15);
    rect(PAPER[3], x + 1, 18, 1, feet[index] - 17);
    rect(SAKURA[2], x + 1, feet[index] + 1, 2);
  }
  const colors = {
    '#': INK[0], r: hair, h: hairLight, c: SAKURA[2], m: evening ? '#FFE3C8' : SAKURA[4], s: skin,
    w: '#FFFFFF', t: INK[2], g: INK[3], y: evening ? AMBER[2] : LIME[2]
  };
  pixels([
    '...######...', '..#wwwwww#..', '.#mwwwwwwm#.', '.#ctwtwtwc#.',
    '.#cttttttc#.', '..#gtyttg#..', '..#ggttgg#..', '...######...'
  ], colors, 2, 10);
  const face = direction === 'up' ? [
    '.....####.....', '...##rrrr##...', '..#hhrrrrrr#..', '..#hrrhrrrr#..',
    '.##hrrrrrrr##.', '#m#hrrrrrrr#m#', '#r#rrrrrrrr#r#', '#r#rhrrrrhr#r#',
    '.##rrrrrrrr##.', '..##rrrrrr##..', '....######....'
  ] : side ? [
    '.....####.....', '...##rrrr##...', '..#hhrrrrrr#..', '..#hrrrrrr#s#.',
    '.##hrrrrrss##.', '#m#rrrrrss#s#.', '#r#rrrrsssssc#', '#r#rrrsssss##.',
    '.##rrrssss#...', '..###sss##....', '.....###......'
  ] : [
    '.....####.....', '...##rrrr##...', '..#hhrrhrrr#..', '..#hrrsrrsr#..',
    '.##hrssssrr##.', '#m#rssssssr#m#', '#r#rs#ss#sr#r#', '#r#scsssscs#r#',
    '.##ssscssss##.', '..###ssss###..', '.....####.....'
  ];
  pixels(direction === 'left' ? face.map(row => Array.from(row).reverse().join('')) : face, colors, 1, 0);
}

// Precálculo directo en Uint32Array para ambos tejados (día y tarde con reflejos cobrizos y sombra fría bajo el alero).
function createRoofSurface(evening) {
  const w = WIDTH;
  const h = ROOFLINE + 26;
  const canvas = surface(w, h);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const buf = new Uint32Array(img.data.buffer);

  const pal = evening ? {
    westBase: hexToAbgr('#C95F53'),
    eastShade: hexToAbgr('#6E2E3E'),
    courseDark: hexToAbgr('#582536'),
    ribShadow: hexToAbgr('#7D3441'),
    ribCopper: hexToAbgr('#F29A67'),
    westRimCopper: hexToAbgr('#FFB980'),
    eaveLip: hexToAbgr('#3D2231'),
    eaveShadow: hexToAbgr('#1C2A44'),
    rafterCopper: hexToAbgr('#C9895B'),
    ridgeBase: hexToAbgr('#5E2B37'),
    ridgeCap: hexToAbgr('#FFC28E'),
    dropShadow: rgbaToAbgr(18, 34, 62, 108)
  } : {
    westBase: hexToAbgr('#B95550'),
    eastShade: hexToAbgr('#873B43'),
    courseDark: hexToAbgr('#813A40'),
    ribShadow: hexToAbgr('#953F42'),
    ribCopper: hexToAbgr('#DB7462'),
    westRimCopper: hexToAbgr('#E6856E'),
    eaveLip: hexToAbgr('#623238'),
    eaveShadow: hexToAbgr('#553B32'),
    rafterCopper: hexToAbgr('#AC7954'),
    ridgeBase: hexToAbgr('#71383B'),
    ridgeCap: hexToAbgr('#EF9B79'),
    dropShadow: rgbaToAbgr(75, 48, 52, 59)
  };

  function put(x, y, col) {
    if (x >= 0 && x < w && y >= 0 && y < h) buf[y * w + x] = col;
  }
  function hline(x, y, len, col) {
    const yy = y;
    if (yy < 0 || yy >= h) return;
    const x0 = Math.max(0, x);
    const x1 = Math.min(w, x + len);
    const rowOff = yy * w;
    for (let xi = x0; xi < x1; xi++) buf[rowOff + xi] = col;
  }

  function paintRoof(left, right, ridge, eave) {
    const depth = eave - ridge;
    const hip = Math.round(depth * 0.95);
    const mid = (left + right) / 2;
    for (let y = ridge; y <= eave; y++) {
      const t = (y - ridge) / depth;
      const inset = Math.round((1 - t) * hip);
      const xStart = left + inset;
      const xEnd = right - inset;
      const course = (y - ridge) % 6;
      for (let x = xStart; x <= xEnd; x++) {
        const edge = Math.min(x - left, right - x);
        const lift = Math.max(0, 4 - Math.floor(edge / 4));
        const side = edge < hip + Math.round(t * 7);
        const westSlope = side && x < mid;
        const eastSlope = side && x > mid;
        const rib = (x + Math.round((x - mid) * t * 0.055)) % 6;

        let color;
        if (evening && (x - xStart <= 2)) {
          color = pal.westRimCopper;
        } else if (course === 5) {
          color = pal.courseDark;
        } else if (rib === 0) {
          color = pal.ribShadow;
        } else if (rib === 1 && !eastSlope) {
          color = westSlope && evening ? pal.westRimCopper : pal.ribCopper;
        } else {
          color = eastSlope ? pal.eastShade : pal.westBase;
        }

        const py = ROOFLINE + y - lift;
        put(x, py, color);
        if (y === eave) {
          put(x, py + 1, pal.eaveLip);
          put(x, py + 2, pal.eaveLip);
          put(x, py + 3, pal.eaveShadow);
          put(x, py + 4, pal.eaveShadow);
          put(x, py + 5, pal.eaveShadow);
          if (x % 8 < 3) {
            put(x, py + 4, pal.rafterCopper);
            put(x, py + 5, pal.rafterCopper);
          }
        }
      }
    }
    const rx = left + hip - 4;
    const rw = right - left - 2 * hip + 9;
    for (let dy = 0; dy < 4; dy++) hline(rx, ROOFLINE + ridge - 3 + dy, rw, pal.ridgeBase);
    for (let dy = 0; dy < 2; dy++) hline(rx - 1, ROOFLINE + ridge - 4 + dy, rw + 2, pal.ridgeCap);
  }

  paintRoof(167, 315, -20, 13);
  paintRoof(4, 188, -39, 12);
  for (const [x, len] of [[17, 162], [185, 115]]) {
    for (let dy = 0; dy < 4; dy++) hline(x, ROOFLINE + 19 + dy, len, pal.dropShadow);
  }
  ctx.putImageData(img, 0, 0);
  return { canvas, pixels: buf, width: w, height: h };
}

function createAtlas() {
  const image = surface(512, 320);
  const ctx = image.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  let x = 0, y = 0, rowHeight = 0;
  function add(w, h, draw) {
    if (x + w > image.width) { x = 0; y += rowHeight; rowHeight = 0; }
    if (y + h > image.height) throw new Error('El atlas del estudio excede su tamaño.');
    const entry = { x, y, w, h };
    draw(painter(ctx, x, y));
    x += w;
    rowHeight = Math.max(rowHeight, h);
    return entry;
  }
  const kinds = ['grass', 'water', 'wood', 'ceramic', 'path'];
  const tiles = Object.fromEntries(kinds.map(kind => [kind, Array.from({ length: 6 }, (_, variant) =>
    Array.from({ length: kind === 'water' ? 3 : kind === 'grass' ? 2 : 1 },
      (_, frame) => add(TILE, TILE, p => tile(p, kind, variant, frame))))]));

  const spritesDay = Object.fromEntries(['down', 'up', 'left', 'right'].map(dir =>
    [dir, [0, 1, 2].map(frame => add(16, 24, p => avatar(p, dir, frame, false)))]));
  const spritesEvening = Object.fromEntries(['down', 'up', 'left', 'right'].map(dir =>
    [dir, [0, 1, 2].map(frame => add(16, 24, p => avatar(p, dir, frame, true)))]));

  const badges = {
    A: add(15, 14, p => calloutBadge(p, 'A')),
    E: add(15, 14, p => calloutBadge(p, 'E'))
  };

  const objectsDay = new Map();
  const objectsEvening = new Map();
  for (const o of OBJECTS) {
    const frames = o.animated || o.flag ? [0, 1] : [0];
    const dayEntries = frames.map(frame => add(o.w, o.h, p => o.draw(p, frame, false)));
    objectsDay.set(o, dayEntries);
    if (o.litVariant) {
      objectsEvening.set(o, frames.map(frame => add(o.w, o.h, p => o.draw(p, frame, true))));
    } else {
      objectsEvening.set(o, dayEntries);
    }
  }
  return { image, tiles, spritesDay, spritesEvening, badges, objectsDay, objectsEvening };
}

function stamp(ctx, atlas, entry, x, y) {
  ctx.drawImage(atlas.image, entry.x, entry.y, entry.w, entry.h, x, y, entry.w, entry.h);
}

function tileKindAt(col, row) {
  if (row === 11) return 'water';
  if (col >= 0 && col < COLS && row >= 0 && row < ROWS) {
    if (row >= 1 && row <= 6 && col >= 1 && col <= 18) {
      return col < 9 ? 'wood' : col > 10 ? 'ceramic' : 'path';
    }
    if (row >= 7 && (col === 9 || col === 10)) return 'path';
    if (row === 9 && col >= 3 && col <= 14 && col !== 12) return 'path';
    return 'grass';
  }
  if (row >= ROWS && (col === 9 || col === 10) && row <= ROWS + 1) return 'path';
  return 'grass';
}

function tileVariantAt(col, row) {
  if (col >= 0 && col < COLS && row >= 0 && row < ROWS) {
    return (col * 13 + row * 17 + col * row * 3 + Math.floor(col / 3)) % 6;
  }
  return Math.abs(col * TILE * 13 + row * TILE * 7) % 6;
}

// Capas estáticas acolchadas (día y tarde) que incluyen ambos tejados y márgenes exteriores para pintar el fondo en 1 drawImage.
function createBackdrops(atlas) {
  const minCol = -PAD_X / TILE;
  const maxCol = (WIDTH + PAD_X) / TILE;
  const minRow = -PAD_TOP / TILE;
  const maxRow = (HEIGHT + PAD_BOTTOM) / TILE;

  const baseTiles = surface(FULL_W, FULL_H);
  const bctx = baseTiles.getContext('2d', { alpha: false });
  bctx.imageSmoothingEnabled = false;

  for (let row = minRow; row < maxRow; row++) {
    for (let col = minCol; col < maxCol; col++) {
      const kind = tileKindAt(col, row);
      const variant = tileVariantAt(col, row);
      const frames = atlas.tiles[kind][variant];
      stamp(bctx, atlas, frames[0], col * TILE + PAD_X, row * TILE + PAD_TOP);
    }
  }

  function buildModeBackdrop(evening) {
    const canvas = surface(FULL_W, FULL_H);
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(baseTiles, 0, 0);
    drawArchitecture(painter(ctx, PAD_X, PAD_TOP), evening);
    const roofs = createRoofSurface(evening);
    ctx.drawImage(roofs.canvas, PAD_X, PAD_TOP - ROOFLINE);
    const cherrySprites = atlas.objectsDay.get(GARDEN_CHERRY);
    for (const [cx, cy] of [[-46, 27], [-39, 126], [324, 45], [318, 132]]) {
      stamp(ctx, atlas, cherrySprites[0], PAD_X + cx, PAD_TOP + cy);
    }
    return { canvas, roofs };
  }

  // Tiras ligeras de animación para el canal de agua (cuadros 1 y 2) sin redibujar el mapa entero.
  function buildRiverStrips(evening) {
    return [1, 2].map(waterFrame => {
      const strip = surface(FULL_W, TILE);
      const ctx = strip.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      for (let col = minCol; col < maxCol; col++) {
        const variant = tileVariantAt(col, 11);
        const frames = atlas.tiles.water[variant];
        stamp(ctx, atlas, frames[waterFrame % frames.length], col * TILE + PAD_X, 0);
      }
      const p = painter(ctx, PAD_X, -176);
      p.rect(WATER[1], -PAD_X, 176, FULL_W, 1);
      p.rect(WATER[1], -PAD_X, 190, FULL_W, 1);
      for (let x = -PAD_X + 3; x < WIDTH + PAD_X; x += 9) p.rect(WATER[2], x, 177, 4);
      if (evening) {
        for (const lx of [139, 175]) {
          const shift = waterFrame % 2;
          p.rect(AMBER[3], lx, 178, 3, 1);
          p.rect(AMBER[2], lx - 1 + shift, 181, 4, 1);
          p.rect(AMBER[2], lx, 185, 3, 1);
          p.rect(AMBER[1], lx + 1 - shift, 188, 2, 1);
        }
      }
      lily(p, 62, 183, true); lily(p, 96, 184, false);
      lily(p, 217, 182, true); lily(p, 267, 185, false);
      // Conservar el puente sobre el canal
      p.rect(INK[0], 140, 176, 40, 16);
      p.rect(WOOD[0], 141, 176, 38, 16);
      for (let y = 173; y < 193; y += 4) {
        p.rect(evening ? '#DDA975' : WOOD[2], 143, y, 34, 3);
        p.rect(evening ? '#F5CE9B' : WOOD[3], 145, y, 30);
        p.rect(INK[1], 145, y + 1, 1); p.rect(INK[1], 174, y + 1, 1);
      }
      p.rect(WOOD[1], 141, 176, 2, 16); p.rect(WOOD[1], 177, 176, 2, 16);
      return strip;
    });
  }

  const dayPack = buildModeBackdrop(false);
  const eveningPack = buildModeBackdrop(true);
  return {
    day: dayPack.canvas,
    evening: eveningPack.canvas,
    roofsEvening: eveningPack.roofs,
    riverDay: buildRiverStrips(false),
    riverEvening: buildRiverStrips(true)
  };
}

// Matriz Bayer 4x4 normalizada (0..15) para tramado pixel-art limpio y estable sin anillos duros.
const BAYER4 = new Uint8Array([
   0,  8,  2, 10,
  12,  4, 14,  6,
   3, 11,  1,  9,
  15,  7, 13,  5
]);

// Máscara de iluminación de atardecer precalculada en un solo pase Uint32Array (< 1,5 ms, cero fillRects).
// Compone luz rasante cálida desde poniente, sombra fría bajo aleros y al este, acumulación suave de focos y corredor de entrada.
function createEveningOverlay(roofData) {
  const layer = surface(FULL_W, FULL_H);
  const ctx = layer.getContext('2d');
  const img = ctx.createImageData(FULL_W, FULL_H);
  const buf = new Uint32Array(img.data.buffer);

  const roofW = roofData.width;
  const roofH = roofData.height;
  const roofPixels = roofData.pixels;

  // Fuentes locales [wx, wy, rx, ry, intensity]: cada una anclada a su soporte visible y núcleo brillante.
  const rawLights = [
    // Shōji ámbar interiores + focos de bitácora, mesa de trabajo y lámpara de pie
    [32, 28, 28, 24, 0.72],
    [62, 27, 25, 21, 0.66],
    [122, 28, 28, 24, 0.72],
    [108, 53, 34, 26, 0.88],
    [129, 80, 36, 29, 0.92],
    // Focos discretos de galería y vitrinas (alcance local contenido que se funde sin anillos)
    [189, 22, 20, 17, 0.56],
    [212, 22, 20, 17, 0.56],
    [235, 22, 20, 17, 0.56],
    [258, 22, 20, 17, 0.56],
    [286, 26, 27, 23, 0.70],
    [225, 45, 26, 21, 0.72],
    [195, 66, 27, 22, 0.76],
    [228, 89, 27, 22, 0.76],
    [281, 70, 27, 22, 0.76],
    // Corredor de entrada (contraste principal): umbral del pórtico, faroles bajos y puente
    [160, 94, 28, 26, 0.80],
    [160, 114, 31, 26, 1.04],
    [140, 134, 24, 22, 0.84],
    [180, 134, 24, 22, 0.84],
    [160, 152, 27, 26, 0.78],
    [142, 174, 25, 22, 0.98],
    [177, 174, 25, 22, 0.98],
    [142, 192, 25, 23, 1.00],
    [177, 192, 25, 23, 1.00],
    [160, 206, 26, 21, 0.84],
    // Farolillo de mesa del patio, farol del buzón y farol de piedra del estanque
    [66, 136, 24, 19, 0.74],
    [208, 144, 26, 21, 0.82],
    [266, 148, 24, 19, 0.76]
  ];

  // Acumular cada foco únicamente dentro de su caja delimitadora local (~59 mil sumas en vez de 5,3 millones)
  const lightField = new Float32Array(FULL_W * FULL_H);
  for (let i = 0; i < rawLights.length; i++) {
    const [lx, ly, rx, ry, s] = rawLights[i];
    const irx2 = 1 / (rx * rx);
    const iry2 = 1 / (ry * ry);
    const x0 = Math.max(0, Math.ceil(lx - rx + PAD_X));
    const x1 = Math.min(FULL_W - 1, Math.floor(lx + rx + PAD_X));
    const y0 = Math.max(0, Math.ceil(ly - ry + PAD_TOP));
    const y1 = Math.min(FULL_H - 1, Math.floor(ly + ry + PAD_TOP));
    for (let py = y0; py <= y1; py++) {
      const dy = (py - PAD_TOP) - ly;
      const dy2 = dy * dy * iry2;
      const rowOff = py * FULL_W;
      for (let px = x0; px <= x1; px++) {
        const dx = (px - PAD_X) - lx;
        const d2 = dx * dx * irx2 + dy2;
        if (d2 < 1) {
          const t = 1 - d2;
          lightField[rowOff + px] += s * t * t;
        }
      }
    }
  }

  // Escalera cromática continua de atardecer: núcleo ámbar -> luz templada -> neutro -> penumbra azul -> sombra fría de alero
  const RAMP = new Uint32Array([
    rgbaToAbgr(11, 22, 48, 146),  // 0: sombra fría profunda (este / bajo aleros)
    rgbaToAbgr(14, 25, 54, 122),  // 1: penumbra fría exterior
    rgbaToAbgr(17, 29, 58, 96),   // 2: tarde fresca media
    rgbaToAbgr(22, 34, 62, 68),   // 3: penumbra suave interior / poniente
    rgbaToAbgr(32, 36, 58, 40),   // 4: transición templada
    0,                            // 5: superficie iluminada limpia
    rgbaToAbgr(244, 172, 86, 28), // 6: halo cálido suave
    rgbaToAbgr(255, 206, 118, 48) // 7: núcleo cálido cercano a la fuente
  ]);

  for (let py = 0; py < FULL_H; py++) {
    const wy = py - PAD_TOP;
    const rowOff = py * FULL_W;
    const bayerRow = (py & 3) << 2;
    const ryRoof = wy + ROOFLINE;
    const checkRoofRow = ryRoof >= 0 && ryRoof < roofH;
    const underTopEave = wy >= 13 && wy <= 19;
    const underFrontEave = wy >= 121 && wy <= 129;
    const inInterior = wy >= 16 && wy <= 105;

    for (let px = 0; px < FULL_W; px++) {
      const wx = px - PAD_X;

      // Rótulos TALLER, GALERIA y placa HQ permanecen 100 % limpios y legibles
      if (
        (wy >= 107 && wy <= 119 && ((wx >= 40 && wx <= 76) || (wx >= 201 && wx <= 241))) ||
        (wy >= 151 && wy <= 165 && wx >= 103 && wx <= 129)
      ) {
        buf[rowOff + px] = 0;
        continue;
      }

      // Respetar la silueta exacta pixel-perfect de ambos tejados (sin costuras en el césped alrededor)
      if (checkRoofRow && wx >= 0 && wx < roofW) {
        const roofPx = roofPixels[ryRoof * roofW + wx];
        if ((roofPx >>> 24) > 180 && wy < 14) {
          buf[rowOff + px] = 0;
          continue;
        }
      }

      const light = lightField[rowOff + px];

      // Luz ambiente base: luz rasante cálida desde el oeste (izquierda) enfriándose hacia el este (derecha)
      const westWarmth = Math.max(0, Math.min(1, 1 - (wx + 36) / 390));
      let level = (inInterior ? 2.45 : 1.35) + westWarmth * (inInterior ? 0.65 : 1.35);

      // Sombra fría marcada bajo el alero y el engawa
      const eaveShadow =
        (underTopEave && wx >= 15 && wx <= 304) ||
        (underFrontEave && ((wx >= 6 && wx <= 141) || (wx >= 178 && wx <= 313)));
      if (eaveShadow) level -= 1.35;

      // Sombra proyectada hacia el este por los muros laterales de la casa
      if (wx > 304 && wx <= 320 && wy >= 20 && wy <= 124) level -= 0.85;

      // Sumar aportación de fuentes locales
      level += light * 4.35;

      // Cuantizar con matriz Bayer 4x4 sobre la rampa de 8 niveles
      const clamped = Math.max(0, Math.min(7, level));
      const baseIdx = Math.floor(clamped);
      const frac = clamped - baseIdx;
      const threshold = (BAYER4[bayerRow + (px & 3)] + 0.5) / 16;
      const finalIdx = baseIdx + (frac > threshold && baseIdx < 7 ? 1 : 0);

      // Toque cobrizo rasante en el jardín occidental difuminado con matriz Bayer sin corte vertical
      if (finalIdx === 3 && !inInterior && wy > 120 && westWarmth > 0.54 + threshold * 0.34) {
        buf[rowOff + px] = rgbaToAbgr(214, 118, 66, 24);
      } else {
        buf[rowOff + px] = RAMP[finalIdx];
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  return layer;
}

function createCollisionMap() {
  const blocked = new Set(OBJECTS.flatMap(o => o.cells.map(([x, y]) => y * COLS + x)));
  return Array.from({ length: COLS * ROWS }, (_, index) => {
    const col = index % COLS;
    const row = Math.floor(index / COLS);
    const passage = col === 9 || col === 10;
    return col > 0 && col < COLS - 1 && row >= 2 && !blocked.has(index) &&
      ((row !== 7 && row !== 11) || passage) &&
      !(row < 5 && (col === 8 || col === 11));
  });
}

const WALKABLE = createCollisionMap();
const cellIndex = (x, y) => Math.floor(y / TILE) * COLS + Math.floor(x / TILE);
const center = index => ({ x: (index % COLS) * TILE + 8, y: Math.floor(index / COLS) * TILE + 8 });
const hypot2 = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const stationDistance = (pos, o) => Math.hypot(pos.x - anchor(o), pos.y - (o.anchorY ?? o.base));

function search(start) {
  const queue = [start];
  const before = new Map([[start, null]]);
  for (let i = 0; i < queue.length; i++) {
    const index = queue[i];
    const x = index % COLS;
    const y = Math.floor(index / COLS);
    for (const [dx, dy] of STEPS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) continue;
      const next = ny * COLS + nx;
      if (!WALKABLE[next] || before.has(next)) continue;
      before.set(next, index);
      queue.push(next);
    }
  }
  return { queue, before };
}

function drawScene(ctx, art, view, position, dir, step, time, near, evening, target) {
  const { atlas, backdrops, eveningOverlay } = art;
  const f = Math.floor(time / 540) % 6;
  const ox = -view.x;
  const oy = -view.y;

  // 1. Respaldo de color exterior + capa base estática acolchada (incluye suelo, arquitectura, ambos tejados y amplios márgenes)
  if (ox - PAD_X > 0 || oy - PAD_TOP > 0 || ox - PAD_X + FULL_W < view.width || oy - PAD_TOP + FULL_H < view.height) {
    ctx.fillStyle = evening ? '#2B4A4A' : LEAF[2];
    ctx.fillRect(0, 0, view.width, view.height);
  }
  ctx.drawImage(evening ? backdrops.evening : backdrops.day, ox - PAD_X, oy - PAD_TOP);

  // 2. Animación discreta del canal cuando el movimiento está permitido
  const waterFrame = f % 3;
  if (waterFrame > 0) {
    const strips = evening ? backdrops.riverEvening : backdrops.riverDay;
    ctx.drawImage(strips[waterFrame - 1], ox - PAD_X, oy + 176);
  }

  // 3. Indicador de destino elegido al tocar el mapa
  if (target) {
    const tx = ox + Math.round(target.x);
    const ty = oy + Math.round(target.y);
    ctx.fillStyle = evening ? AMBER[3] : LIME[3];
    ctx.fillRect(tx - 4, ty - 4, 3, 1);
    ctx.fillRect(tx - 4, ty - 4, 1, 3);
    ctx.fillRect(tx + 2, ty + 3, 3, 1);
    ctx.fillRect(tx + 4, ty + 1, 1, 3);
  }

  // 4. Objetos preordenados por profundidad y personaje sin clonar ni ordenar arreglos por cuadro
  const objectsMap = evening ? atlas.objectsEvening : atlas.objectsDay;
  const spritesMap = evening ? atlas.spritesEvening : atlas.spritesDay;
  const playerBase = position.y;
  const px = ox + Math.round(position.x) - 8;
  const py = oy + Math.round(position.y) - 23;
  let playerDrawn = false;

  for (let i = 0; i < SORTED_OBJECTS.length; i++) {
    const o = SORTED_OBJECTS[i];
    if (!playerDrawn && playerBase < o.base) {
      stamp(ctx, atlas, spritesMap[dir][step], px, py);
      playerDrawn = true;
    }
    const entries = objectsMap.get(o);
    const index = o.flag ? Number(near === o) : f % entries.length;
    if (o.w >= 20) {
      const inset = Math.max(3, Math.floor(o.w / 7));
      ctx.fillStyle = evening ? '#0F1B3345' : '#23352C28';
      ctx.fillRect(ox + o.x + inset + (evening ? 3 : 2), oy + o.base + 1, o.w - inset * 2, 3);
      ctx.fillStyle = evening ? '#0F1B3360' : '#23352C3B';
      ctx.fillRect(ox + o.x + inset, oy + o.base, o.w - inset * 2, 2);
    }
    stamp(ctx, atlas, entries[index], ox + o.x, oy + o.y);
  }
  if (!playerDrawn) {
    stamp(ctx, atlas, spritesMap[dir][step], px, py);
  }

  // El dintel pasa por delante del personaje al atravesar el umbral.
  if (position.y >= 103 && position.y < 124) {
    drawLintel(painter(ctx, ox, oy), evening);
  }

  // 5. Máscara de iluminación de tarde en 1 drawImage, manteniendo valores nítidos en la niña y el destino activo
  if (evening) {
    ctx.drawImage(eveningOverlay, ox - PAD_X, oy - PAD_TOP);
    // Reafirmar a la niña sobre la penumbra para separar con nitidez sus valores del césped y los pasos de piedra
    stamp(ctx, atlas, spritesMap[dir][step], px, py);
    if (position.y >= 103 && position.y < 124) {
      drawLintel(painter(ctx, ox, oy), true);
    }
  }

  // 6. Contraste máximo reservado para el destino interactivo activo y su botón disponible según dispositivo
  if (near) {
    const nx = ox + near.x;
    const ny = oy + near.y;
    const nb = oy + near.base;
    if (evening) {
      ctx.fillStyle = '#FFE79E26';
      ctx.fillRect(nx - 2, ny - 2, near.w + 4, (near.base - near.y) + 5);
    }
    ctx.fillStyle = evening ? AMBER[3] : LIME[2];
    ctx.fillRect(nx, ny - 1, 5, 1);
    ctx.fillRect(nx, ny - 1, 1, 4);
    ctx.fillRect(nx + near.w - 5, ny - 1, 5, 1);
    ctx.fillRect(nx + near.w - 1, ny - 1, 1, 4);
    ctx.fillRect(nx, nb + 1, 5, 1);
    ctx.fillRect(nx + near.w - 5, nb + 1, 5, 1);

    const badge = view.touch ? atlas.badges.A : atlas.badges.E;
    const bx = ox + anchor(near) - 7;
    const by = ny - 16;
    stamp(ctx, atlas, badge, bx, by);
  }
}

let cachedArt = null;
function getArt() {
  if (!cachedArt) {
    const atlas = createAtlas();
    const backdrops = createBackdrops(atlas);
    const eveningOverlay = createEveningOverlay(backdrops.roofsEvening);
    cachedArt = { atlas, backdrops, eveningOverlay };
  }
  return cachedArt;
}

// Mismo mapa, encuadre inicial, personaje e instante de tarde para la primera partida, el póster y la tarjeta social.
export function drawStudioPoster(canvas) {
  canvas.width = WIDTH;
  canvas.height = HEIGHT + ROOFLINE;
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = false;
  drawScene(
    ctx,
    getArt(),
    { x: 0, y: -ROOFLINE, width: WIDTH, height: HEIGHT + ROOFLINE, touch: false },
    ENTRANCE,
    'up',
    0,
    0,
    null,
    true,
    null
  );
}

export function createStudioWorld({ canvas, onProximityChange, onZoneChange, onInteract, reducedMotion }) {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return null;
  const art = getArt();
  const frame = canvas.parentElement;
  const position = { ...ENTRANCE };
  const view = { x: 0, y: 0, width: WIDTH, height: HEIGHT, touch: false, scale: 1 };
  const keys = new Set();
  const joystick = { x: 0, y: 0, active: false };
  let direction = 'up', zone = null, near = null, reportedNear = undefined, reportedTouch = undefined;
  let route = [], destination = null, pendingStation = null;
  let evening = true, panelOpen = false, suspended = true, inView = true;
  let raf = null, last = null, clock = 0, stride = 0, paintNeeded = true, drawnFrame = -1;

  function clearInput() {
    keys.clear();
    joystick.x = 0;
    joystick.y = 0;
    joystick.active = false;
  }

  function cancelRoute() {
    if (route.length || pendingStation || destination) {
      route = [];
      pendingStation = null;
      destination = null;
      paintNeeded = true;
    }
  }

  function canStand(x, y) {
    return (
      WALKABLE[cellIndex(x - 4, y - 3)] &&
      WALKABLE[cellIndex(x + 4, y - 3)] &&
      WALKABLE[cellIndex(x - 4, y + 2)] &&
      WALKABLE[cellIndex(x + 4, y + 2)]
    );
  }

  // Movimiento independiente de la frecuencia de pantalla (30/60/120 Hz), con deslizamiento proporcional en esquinas.
  function move(dx, dy, nudge) {
    const startX = position.x;
    const startY = position.y;
    if (dx && canStand(position.x + dx, position.y)) position.x += dx;
    if (dy && canStand(position.x, position.y + dy)) position.y += dy;

    if (nudge && position.x === startX && position.y === startY) {
      const stepMag = Math.hypot(dx, dy);
      for (const sign of [1, -1]) {
        for (let probe = 1; probe <= 4; probe++) {
          const testX = startX + (dy ? sign * probe : 0);
          const testY = startY + (dx ? sign * probe : 0);
          if (!canStand(testX + dx, testY + dy)) continue;
          const slide = Math.min(probe, stepMag);
          const nx = startX + (dy ? sign * slide : dx);
          const ny = startY + (dx ? sign * slide : dy);
          if (canStand(nx, ny)) {
            position.x = nx;
            position.y = ny;
          }
          probe = 99;
          break;
        }
        if (position.x !== startX || position.y !== startY) break;
      }
    }

    const advanced = hypot2(position.x, position.y, startX, startY);
    if (advanced > 0) {
      stride += advanced;
      paintNeeded = true;
    }
    if (dx || dy) {
      const face = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
      if (face !== direction) {
        direction = face;
        paintNeeded = true;
      }
    }
    return advanced;
  }

  function computeCamera() {
    const mode = frame.dataset.mode || 'desktop';
    const touch = mode !== 'desktop';
    if (touch !== view.touch) {
      view.touch = touch;
      paintNeeded = true;
    }

    if (!touch) {
      // En escritorio siempre se ven ambos tejados completos y el puente en el primer encuadre.
      const worldTop = -ROOFLINE - 6;
      const worldSpanY = HEIGHT + ROOFLINE + 14;
      if (view.width >= WIDTH) {
        view.x = Math.round((WIDTH - view.width) / 2);
      } else {
        view.x = Math.round(Math.max(-8, Math.min(WIDTH + 8 - view.width, position.x - view.width / 2)));
      }
      if (view.height >= worldSpanY) {
        view.y = Math.round(worldTop - (view.height - worldSpanY) / 2);
      } else {
        view.y = Math.round(Math.max(worldTop, Math.min(HEIGHT + 8 - view.height, position.y - view.height * 0.56)));
      }
      return;
    }

    // En móvil y tablet: reserva inferior para alejar el joystick de la niña y de los destinos seleccionables,
    // dejando amplio espacio visual por delante de la niña para ver el camino desde el puente.
    const controlsReserveCss = mode === 'tablet' ? 156 : 152;
    const bottomReserveWorld = Math.ceil(controlsReserveCss / (view.scale || 2));
    const usableH = Math.max(96, view.height - bottomReserveWorld);
    const anchorScreenY = Math.round(usableH * 0.67);

    const sideMargin = mode === 'tablet' ? 24 : 8;
    const totalSpanX = WIDTH + sideMargin * 2;
    if (view.width >= totalSpanX) {
      view.x = Math.round((WIDTH - view.width) / 2);
    } else {
      view.x = Math.round(Math.max(-sideMargin, Math.min(WIDTH + sideMargin - view.width, position.x - view.width / 2)));
    }

    const minY = -ROOFLINE - 6;
    const maxY = Math.max(minY, HEIGHT + Math.min(PAD_BOTTOM - 4, bottomReserveWorld + 12) - view.height);
    view.y = Math.round(Math.max(minY, Math.min(maxY, position.y - anchorScreenY)));
  }

  function resize() {
    const available = frame.clientWidth;
    const availableHeight = frame.clientHeight;
    if (!available || !availableHeight) return;
    const mode = frame.dataset.mode || 'desktop';

    let scale;
    if (mode === 'desktop') {
      const targetWidth = WIDTH + 16;
      const targetHeight = HEIGHT + ROOFLINE + 18;
      scale = Math.max(1, Math.floor(Math.min(available / targetWidth, availableHeight / targetHeight)));
    } else if (mode === 'tablet') {
      scale = Math.max(2, Math.min(3, Math.floor(Math.min(available / 248, availableHeight / 248))));
    } else {
      // Escala entera nítida 3x en celulares de 360–430 px (2x solo en pantallas muy estrechas o apaisadas bajas)
      scale = available >= 340 && availableHeight >= 540 ? Math.max(2, Math.min(3, Math.round(available / 138))) : 2;
    }

    const width = Math.ceil(available / scale);
    const height = Math.ceil(availableHeight / scale);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    canvas.style.width = width * scale + 'px';
    canvas.style.height = height * scale + 'px';
    view.width = width;
    view.height = height;
    view.scale = scale;
    ctx.imageSmoothingEnabled = false;
    computeCamera();
    paintNeeded = true;
    if (!suspended) render(performance.now(), true);
  }

  function proximity() {
    let closest = null;
    let bestDist = NEAR;
    for (let i = 0; i < STATIONS.length; i++) {
      const o = STATIONS[i];
      const d = stationDistance(position, o);
      if (d <= bestDist) {
        bestDist = d;
        closest = o;
      }
    }
    return closest;
  }

  function updateContext() {
    const next = proximity();
    if (next !== near) {
      near = next;
      paintNeeded = true;
    }
    const nowZone = position.y >= 110 ? 'patio' : position.x < 160 ? 'taller' : 'galeria';
    if (nowZone !== zone) {
      zone = nowZone;
      onZoneChange?.(zone);
    }
    computeCamera();
    // Solo notificar al DOM cuando cambia realmente la estación cercana o el modo táctil/teclado
    if (near !== reportedNear || view.touch !== reportedTouch) {
      reportedNear = near;
      reportedTouch = view.touch;
      onProximityChange?.(near ? { station: near, touch: view.touch } : null);
    }
  }

  function useStation(o) {
    if (!o || panelOpen || suspended) return false;
    cancelRoute();
    clearInput();
    const extra = o.panel === 'toggle-light' ? { evening: toggleLighting() } : undefined;
    onInteract?.(o, extra);
    return true;
  }

  function plot(point, station, interact) {
    if (suspended || panelOpen) return false;
    cancelRoute();
    const start = cellIndex(
      Math.max(TILE, Math.min(WIDTH - TILE - 1, position.x)),
      Math.max(TILE * 2, Math.min(HEIGHT - 1, position.y))
    );
    const { queue, before } = search(start);
    const reachable = station ? queue.filter(cell => stationDistance(center(cell), station) <= NEAR) : queue;
    if (!reachable.length) return false;
    let goal = reachable[0];
    if (!station) {
      let best = hypot2(center(goal).x, center(goal).y, point.x, point.y);
      for (let i = 1; i < reachable.length; i++) {
        const c = center(reachable[i]);
        const d = hypot2(c.x, c.y, point.x, point.y);
        if (d < best) {
          best = d;
          goal = reachable[i];
        }
      }
    }
    for (let cell = goal; cell !== null; cell = before.get(cell)) route.unshift(center(cell));
    if (route.length && hypot2(position.x, position.y, route[0].x, route[0].y) < 0.5) route.shift();
    if (!station && point && cellIndex(point.x, point.y) === goal && canStand(point.x, point.y)) route.push(point);
    destination = route.at(-1) || null;
    pendingStation = interact ? station : null;
    paintNeeded = true;
    if (!route.length && pendingStation) useStation(pendingStation);
    return true;
  }

  function walkStep(dt) {
    if (joystick.active && route.length) cancelRoute();
    const dx = Number(keys.has('right')) - Number(keys.has('left')) + joystick.x;
    const dy = Number(keys.has('down')) - Number(keys.has('up')) + joystick.y;
    const speed = keys.has('shift') ? 86 : 57;
    const travel = dt * speed;

    if (dx || dy) {
      if (route.length) cancelRoute();
      const length = Math.max(1, Math.hypot(dx, dy));
      return move(dx * travel / length, dy * travel / length, !dx || !dy);
    }

    if (joystick.active || !route.length || travel <= 0) return 0;

    // Consumir todo el desplazamiento físico del cuadro a través de waypoints intermedios
    let remaining = travel;
    let totalMoved = 0;
    while (remaining > 0.001 && route.length) {
      const next = route[0];
      const rx = next.x - position.x;
      const ry = next.y - position.y;
      const dist = Math.hypot(rx, ry);
      if (dist < 0.08) {
        route.shift();
        continue;
      }
      const stepDist = Math.min(dist, remaining);
      const moved = move(rx * (stepDist / dist), ry * (stepDist / dist), false);
      totalMoved += moved;
      remaining -= stepDist;
      if (hypot2(next.x, next.y, position.x, position.y) < 0.08) {
        route.shift();
      } else if (moved < 0.001) {
        cancelRoute();
        break;
      }
    }

    if (!route.length) {
      const station = pendingStation;
      cancelRoute();
      if (station && stationDistance(position, station) <= NEAR) useStation(station);
    }
    return totalMoved;
  }

  function walk(dt) {
    if (dt <= 0) return 0;
    // Subdividir intervalos largos (p. ej. pantallas de 30 Hz) para conservar colisiones exactas y velocidad física constante
    const maxStep = 1 / 60;
    let rem = dt;
    let total = 0;
    while (rem > 0) {
      const slice = Math.min(maxStep, rem);
      total += walkStep(slice);
      rem -= slice;
    }
    return total;
  }

  let lastMoving = false;
  function render(now, onlyPaint = false) {
    const rawDt = last === null || onlyPaint ? 0 : (now - last) / 1000;
    // Si la pestaña se pausó o hubo un salto largo (> 120 ms), descartar el salto para no teletransportar a la niña
    const dt = rawDt > 0.12 || rawDt < 0 ? 0 : rawDt;
    if (!onlyPaint) last = now;
    if (!reducedMotion && !panelOpen) clock += dt * 1000;
    const moving = onlyPaint ? lastMoving : !panelOpen && walk(dt) > 0;
    if (moving !== lastMoving) paintNeeded = true;
    lastMoving = moving;
    if (!panelOpen && (paintNeeded || onlyPaint)) updateContext();
    const currentFrame = reducedMotion ? 0 : Math.floor(clock / 540);
    if (paintNeeded || drawnFrame !== currentFrame) {
      const step = moving && !reducedMotion ? [0, 1, 0, 2][Math.floor(stride / 5) % 4] : 0;
      drawScene(ctx, art, view, position, direction, step, clock, near, evening, destination);
      drawnFrame = currentFrame;
      paintNeeded = false;
    }
  }

  function canRun() {
    return !suspended && inView && !document.hidden;
  }
  function loop(time) {
    raf = null;
    if (!canRun()) return;
    render(time);
    schedule();
  }
  function schedule() {
    if (raf === null && canRun()) raf = requestAnimationFrame(loop);
  }
  function stop() {
    if (raf !== null) cancelAnimationFrame(raf);
    raf = null;
    last = null;
    clearInput();
  }
  function visibility() {
    last = null;
    if (canRun()) schedule();
    else stop();
  }

  const observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; visibility(); });
  observer.observe(frame);
  const sizeObserver = new ResizeObserver(resize);
  sizeObserver.observe(frame);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', visibility);

  function toggleLighting() {
    evening = !evening;
    paintNeeded = true;
    if (!suspended) render(performance.now(), true);
    return evening;
  }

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
    isEvening() { return evening; },
    setPanelOpen(open) {
      panelOpen = open;
      last = null;
      clearInput();
      if (open) cancelRoute();
    },
    interactCurrent() { return useStation(proximity()); },
    goToStation(id, interact = true) {
      const o = STATIONS.find(station => station.id === id);
      return o ? plot(null, o, interact) : false;
    },
    returnToEntrance() {
      cancelRoute();
      clearInput();
      Object.assign(position, ENTRANCE);
      direction = 'up';
      near = null;
      paintNeeded = true;
      updateContext();
      if (!suspended) render(performance.now(), true);
    },
    toggleLighting,
    setReducedMotion(value) {
      reducedMotion = value;
      if (value) clock = 0;
      paintNeeded = true;
      if (!suspended) render(performance.now(), true);
    },
    handlePointerSelect(clientX, clientY) {
      if (panelOpen || suspended) return false;
      const bounds = canvas.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return false;
      const x = Math.floor((clientX - bounds.left) * view.width / bounds.width) + view.x;
      const y = Math.floor((clientY - bounds.top) * view.height / bounds.height) + view.y;
      if (x < 0 || x >= WIDTH || y < 0 || y >= HEIGHT) return false;
      const station = STATIONS.filter(o => x >= o.x - 3 && x < o.x + o.w + 3 && y >= o.y - 4 && y < o.y + o.h + 3)
        .sort((a, b) => b.base - a.base)[0];
      return plot({ x, y }, station, true);
    },
    suspend() { suspended = true; cancelRoute(); stop(); },
    resume() {
      suspended = false;
      last = null;
      reportedNear = undefined;
      resize();
      updateContext();
      render(performance.now(), true);
      schedule();
    },
    destroy() {
      suspended = true;
      stop();
      observer.disconnect();
      sizeObserver.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', visibility);
    }
  };
}
