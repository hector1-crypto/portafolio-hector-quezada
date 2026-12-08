// Estudio de Paola. Cada coordenada de dibujo corresponde a un píxel del mundo.
const TILE = 16;
const WIDTH = 320;
const HEIGHT = 208;
const ROOFLINE = 48;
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
const ROOF = ['#602B32', '#8E3941', '#BD5354', '#E77F69'];
const SLATE = ['#263F3D', '#43625F', '#68847A', '#9BAA90'];
const ENTRANCE = { x: 158, y: 202 };
const STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const NEAR = 1.3 * TILE;

function surface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function painter(ctx, ox = 0, oy = 0) {
  function rect(color, x, y, w, h = 1) {
    ctx.fillStyle = color;
    ctx.fillRect(ox + x, oy + y, w, h);
  }
  function pixels(rows, colors, x = 0, y = 0) {
    rows.forEach((row, dy) => Array.from(row).forEach((code, dx) => {
      if (colors[code]) rect(colors[code], x + dx, y + dy, 1);
    }));
  }
  return { rect, pixels };
}

const LETTERS = {
  P: ['110', '101', '110', '100', '100'], Q: ['111', '101', '101', '111', '001'],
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
  Array.from(word).forEach((letter, index) => {
    if (LETTERS[letter]) p.pixels(LETTERS[letter], { 1: color }, x + index * 4, y);
  });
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

function shoji(p, x, y) {
  const { rect } = p;
  volume(p, x, y, 22, 15, 1, CEDAR);
  rect('#EFC793', x + 2, y + 2, 18, 10);
  rect('#FAE6C1', x + 3, y + 3, 17, 8);
  for (const dx of [7, 11, 15]) rect(CEDAR[2], x + dx, y + 2, 1, 10);
  for (const dy of [5, 8]) rect(CEDAR[2], x + 2, y + dy, 18);
  rect(CEDAR[3], x + 1, y + 13, 20);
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
  const tree = forms[type-1];
  for (const [x,y,u,v,w] of tree.limbs) {
    const steps = Math.max(Math.abs(x-u),Math.abs(y-v));
    for (let i=0;i<=steps;i++) {
      const bx=Math.round(x+(u-x)*i/steps), by=Math.round(y+(v-y)*i/steps);
      p.rect('#513c40',bx,by,w);
      if (w>2) p.rect('#a07b65',bx,by,1);
    }
  }
  for (const [x,y,w,h] of tree.flowers) {
    for (let i=-h;i<=h;i++) {
      const half=Math.max(1,Math.round(w*Math.sqrt(1-(i/h)**2)));
      p.rect(i>h/2 ? SAKURA[1] : SAKURA[2],x-half,y+i,half*2);
      if (i<2) p.rect(i< -h/2 ? SAKURA[4] : SAKURA[3],x-half,y+i,Math.max(1,half+3));
    }
    p.rect(SAKURA[4],x-3,y-2,3);
  }
  p.rect(SAKURA[3],29+frame,28+frame,2);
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

function lantern(p, x, y) {
  const { rect } = p;
  rect(INK[0], x + 3, y + 6, 3, 11);
  rect(WOOD[2], x + 4, y + 8, 1, 8);
  volume(p, x, y + 1, 9, 8, 1, CLAY);
  rect(INK[0], x + 2, y, 5);
  rect(LIME[3], x + 2, y + 4, 5, 3);
  rect(CLAY[3], x + 4, y + 3, 1, 5);
}

function pot(p, x, y) {
  const { rect } = p;
  rect(LEAF[0], x + 2, y + 2, 8, 6);
  rect(LEAF[2], x + 3, y, 5, 6);
  rect(LEAF[3], x + 4, y, 2, 4);
  rect(LEAF[3], x + 7, y + 2, 3);
  volume(p, x, y + 6, 12, 7, 2, CLAY);
}

function workbench(p) {
  const { rect } = p;
  rect('#AF855D', 2, 21, 42, 7);
  rect(INK[0], 3, 17, 4, 10); rect(INK[0], 39, 17, 4, 10);
  rect(WOOD[2], 4, 18, 2, 8); rect(WOOD[2], 40, 18, 2, 8);
  volume(p, 0, 9, 46, 13, 7, WOOD);
  rect(WOOD[3], 8, 18, 9); rect(WOOD[3], 29, 18, 7);
  rect(WOOD[0], 4, 20, 38);
  for (const x of [8, 26]) {
    rect(WOOD[1], x, 18, 13, 3);
    rect(WOOD[3], x + 1, 18, 11);
    rect(INK[1], x + 5, 19, 4);
  }
  rect('#5D42324D', 7, 12, 18, 2);
  frameArt(p, 5, 0, 0, 20, 13);
  rect(INK[0], 11, 13, 9, 2);
  rect(PAPER[1], 8, 15, 15, 2);
  rect(INK[2], 10, 15, 11);
  rect(PAPER[3], 28, 12, 8, 4); rect(SKY[2], 29, 13, 5);
  rect(PAPER[3], 27, 14, 8, 3); rect(PAPER[0], 29, 15, 4);
  volume(p, 37, 10, 6, 6, 1, CLAY);
  rect(PAPER[3], 39, 11, 2); rect(CLAY[2], 43, 12, 2);
}

function journal(p) {
  const { rect } = p;
  volume(p, 0, 0, 38, 17, 2, INK);
  for (let i = 0; i < 4; i++) {
    const x = 3 + i * 9;
    rect([PAPER[2], '#F3D2A3', LIME[2], CLAY[3]][i], x, 4, 6, 8);
    letters(p, String(i + 1), x + 1, 5, INK[1]);
    rect(WOOD[3], x, 13, 7);
  }
  volume(p, 0, 16, 38, 6, 2, WOOD);
  for (let i = 0; i < 8; i++) rect([LIME[0], CLAY[2], SKY[2], PAPER[1]][i % 4], 3 + i * 4, 16, 2, 3);
}

function display(p, kind) {
  const { rect } = p;
  rect('#9BAF9E', 1, 19, 27, 5);
  volume(p, 0, 8, 26, 15, 7, kind === 1 ? SKY : kind === 2 ? INK : WOOD);
  frameArt(p, 3, 0, kind, 20, 13);
  rect(INK[0], 8, 14, 10, 2);
  rect(LIME[3], 10, 17, 6, 3);
  rect(INK[3], 11, 18, 4);
}

function consoleDesk(p) {
  const { rect } = p;
  volume(p, 0, 5, 24, 13, 8, INK);
  rect(INK[0], 3, 0, 18, 11);
  rect(WATER[1], 4, 1, 16, 8);
  rect(LIME[2], 5, 2, 5);
  for (let i = 0; i < 3; i++) rect(PAPER[2], 6, 4 + i * 2, 11 - i * 2);
  rect(CLAY[3], 17, 11, 3); rect(LIME[1], 6, 13, 3);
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
  letters(p, 'PQ', 11, 6, LIME[2]);
  rect(INK[3], 8, 13, 14);
}

function coffee(p, frame) {
  const { rect } = p;
  rect(LEAF[1], 1, 23, 36, 4);
  volume(p, 0, 14, 9, 10, 4, CLAY);
  volume(p, 30, 14, 9, 10, 4, CLAY);
  rect(INK[0], 12, 16, 3, 9); rect(INK[0], 24, 16, 3, 9);
  volume(p, 7, 8, 25, 13, 7, WOOD);
  rect(PAPER[3], 17, 11, 10, 5); rect(PAPER[0], 22, 11, 1, 5);
  rect(INK[3], 18, 12, 2); rect(INK[3], 24, 13, 2);
  rect(CLAY[1], 11, 10, 5, 4); rect(PAPER[3], 11, 10, 4);
  rect(frame % 2 ? PAPER[2] : PAPER[0], 12, 7, 2); rect(PAPER[2], 11 + frame % 2, 4, 1, 2);
}

function pond(p) {
  const { rect } = p;
  rect(LEAF[1], 2, 10, 50, 15); rect(LEAF[1], 8, 5, 40, 24);
  rect(INK[3], 1, 9, 51, 13); rect(INK[3], 7, 4, 39, 23);
  rect(WATER[0], 4, 10, 45, 10); rect(WATER[1], 9, 7, 36, 16);
  rect(WATER[2], 11, 11, 9); rect(WATER[2], 29, 20, 10);
  for (const [x, y, w] of [[2, 9, 6], [10, 4, 7], [20, 3, 8], [31, 4, 5], [43, 5, 5], [48, 11, 5], [44, 20, 6], [37, 23, 6], [24, 25, 9], [14, 23, 6], [5, 20, 8], [0, 15, 6]]) {
    rect(INK[3], x, y, w, 4); rect(PAPER[0], x + 1, y, w - 2, 3); rect(PAPER[2], x + 2, y, w - 4);
  }
  lily(p, 13, 16, false); lily(p, 32, 10, true);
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

function floorLamp(p) {
  const { rect } = p;
  rect(INK[0], 6, 6, 3, 21);
  rect(WOOD[2], 7, 7, 1, 19);
  rect(INK[0], 3, 24, 9, 3); rect(INK[3], 4, 24, 7);
  rect(INK[0], 2, 1, 11, 5); rect(INK[0], 0, 5, 15, 5);
  rect(LIME[1], 3, 2, 9, 4); rect(LIME[3], 1, 6, 13, 3);
  rect(WOOD[2], 4, 8, 7);
}

// Cada mueble guarda su caja de dibujo, su base visual y las baldosas ocupadas.
function object(id, x, y, w, h, base, cells, draw, interaction = {}) {
  return { id, x, y, w, h, base, cells, draw, ...interaction };
}

const OBJECTS = [
  object('proceso', 43, 19, 38, 22, 40, [[3, 2], [4, 2]], journal,
    { panel: 'taller', tab: 'proceso', actionLabel: 'Bitácora de proceso' }),
  object('servicios', 83, 43, 46, 29, 68, [[5, 4], [6, 4], [7, 4]], workbench,
    { panel: 'taller', tab: 'servicios', actionLabel: 'Mesa de trabajo' }),
  object('gato', 23, 75, 38, 22, 94, [[1, 5], [2, 5], [3, 5]], sofa,
    { actionLabel: 'Gato del taller', message: 'El gato abre un ojo, comprueba que el sofá sigue tibio y vuelve a dormir.' }),
  object('lampara', 122, 71, 15, 28, 97, [[8, 5]], floorLamp,
    { panel: 'toggle-light', actionLabel: 'Lámpara del taller' }),
  object('galeria', 213, 36, 24, 18, 54, [[13, 2], [14, 2], [14, 3]], consoleDesk,
    { panel: 'galeria', family: 'todos', actionLabel: 'Pared de proyectos' }),
  ...[[181, 55, 'mantis', 'Mantis'], [214, 78, 'noblisse', 'House of Noblisse'], [267, 59, 'kairos', 'Kairos World']].map(
    ([x, y, key, name], index) => object('caso-' + key, x, y, 28, 24, y + 22,
      [[Math.floor((x + 13) / TILE), Math.floor((y + 19) / TILE)]], p => display(p, index),
      { panel: 'caso', projectKey: key, actionLabel: name })
  ),
  object('cerezo-oeste', 0, 102, 42, 42, 142, [[1, 8]], cherry, { animated: true }),
  object('cerezo-este', 277, 105, 42, 42, 146, [[18, 8], [18, 9]], (p, f) => cherry(p, f, 2), { animated: true }),
  object('cerezo-del-puente', 96, 111, 42, 42, 151, [[7, 9]], (p, f) => cherry(p, f, 3), { animated: true }),
  object('cerezo-de-la-ribera', 244, 125, 42, 42, 164, [[15,10]], (p, f) => cherry(p, f, 4), { animated: true }),
  ...[[22, 49, 0], [270, 83, 1], [69, 109, 0]].map(
    ([x, y, variant]) => object('', x, y, 22, 21, y + 19, [], p => bonsai(p, variant))
  ),
  object('mesa-patio', 51, 127, 39, 28, 152, [[3, 9], [4, 9], [5, 9]], coffee,
    { animated: true, actionLabel: 'Mesa del patio', message: 'Hay café recién hecho y una libreta abierta para las ideas que llegan al patio.' }),
  object('estanque', 252, 143, 53, 29, 168, [[16, 9], [17, 9], [16, 10], [17, 10], [18, 10]], pond,
    { anchorX: 259, anchorY: 157, actionLabel: 'Estanque', message: 'Entre las piedras flotan dos nenúfares. El agua del patio sigue su curso hasta el puente.' }),
  object('placa', 101, 149, 30, 23, 169, [[6, 10], [7, 10]], plaque,
    { actionLabel: 'Placa PQ', message: 'PQ · Estudio de Paola Quezada. Cruza el pórtico para visitar el taller y la galería.' }),
  object('contacto', 186, 127, 25, 29, 153, [[12, 9]], mailbox,
    { flag: true, panel: 'contacto', actionLabel: 'Buzón de correspondencia', anchorX: 195 }),
  ...[[133, 34], [292, 89], [91, 110], [273, 110]].map(
    ([x, y]) => object('', x, y, 12, 13, y + 13, [], p => pot(p, 0, 0))
  ),
  ...[[138, 167], [173, 167], [138, 186], [173, 186]].map(
    ([x, y]) => object('', x, y, 9, 17, y + 16, [], p => lantern(p, 0, 0))
  )
];
const STATIONS = OBJECTS.filter(o => o.actionLabel);
const GARDEN_CHERRY = OBJECTS.find(o => o.id === 'cerezo-oeste');
const anchor = o => o.anchorX ?? o.x + Math.floor(o.w / 2);

function drawLintel(p) {
  const { rect } = p;
  rect(INK[0], 139, 98, 42, 5);
  rect(SLATE[1], 141, 98, 38, 2);
  rect(CEDAR[2], 141, 101, 38, 2);
  // Noren corto, con abertura central sobre el genkan.
  for (const x of [146, 155, 166]) {
    rect(SAKURA[0], x, 103, 8, 5);
    rect(SAKURA[2], x + 1, 103, 6, 4);
    rect(SAKURA[3], x + 2, 104, 3);
  }
}

function drawArchitecture(p) {
  const { rect } = p;
  // Muros seccionados, zoclo y alféizar.
  rect('#537247', 11, 13, 298, 23);
  rect(CEDAR[0], 15, 12, 290, 22);
  rect('#D3B58F', 18, 17, 284, 14);
  rect('#ECD1AA', 18, 18, 284, 9);
  rect(CEDAR[1], 18, 31, 284, 2);
  for (let x = 19; x < 299; x += 11) rect('#FAE4C5', x, 18, 8);
  trim(p, 15, 19, 5, 89);
  trim(p, 300, 19, 5, 89);
  rect(INK[3], 15, 34, 1, 70); rect(INK[3], 303, 34, 1, 70);
  rect('#89A082', 20, 34, 117, 2); rect('#89A082', 177, 34, 123, 2);
  shoji(p, 21, 18); shoji(p, 111, 18); shoji(p, 275, 16);
  for (const [x, kind] of [[179, 0], [202, 1], [225, 2], [248, 3]]) frameArt(p, x, 16, kind);
  for (const x of [186, 209, 232, 255]) {
    rect(INK[0], x, 12, 6, 2); rect(LIME[3], x + 1, 14, 4);
  }
  trim(p, 143, 16, 5, 65);
  trim(p, 172, 16, 5, 65);
  rect(CEDAR[0], 147, 17, 25, 15);
  rect(SLATE[0], 149, 18, 21, 11);
  letters(p, 'PQ', 156, 21, LIME[2]);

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
    rect(CEDAR[3], x + 4, 111, width - 8);
    rect(CEDAR[2], x + 5, 113, width - 10, 2);
    rect(SLATE[0], x + 26, 108, name.length * 4 + 7, 11);
    letters(p, name, x + 30, 111, PAPER[2]);
    for (let i = 58; i < width - 5; i += 7) rect(CEDAR[1], x + i, 115, 4);
  }
  // Pórtico abierto con pilares y umbral.
  rect(INK[0], 140, 103, 6, 18); rect(INK[0], 174, 103, 6, 18);
  rect(PAPER[0], 141, 105, 4, 13); rect(PAPER[0], 175, 105, 4, 13);
  rect(PAPER[2], 142, 105, 2, 12); rect(PAPER[2], 176, 105, 2, 12);
  rect(PAPER[3], 146, 111, 28); rect(PAPER[0], 146, 116, 28);
  rect(INK[3], 146, 114, 28);
  drawLintel(p);
  for (const x of [15, 282]) {
    for (let i = 0; i < 4; i++) { rect(LEAF[1], x + i * 5, 127, 6, 5); rect(LEAF[3], x + i * 5, 128, 3); }
  }

  for (const [x, y] of [[18,153],[45,171],[107,126],[120,145],[132,165],[182,137],[220,165],[235,154],[246,175],[294,139],[307,169],[113,193],[191,195]]) {
    blossom(p, x, y, true);
    rect(SAKURA[3], x + 4, y + 2, 1);
  }

  // Engawa: la plataforma se prolonga más allá de ambos muros del corte.
  for(const [x,w] of [[4,139],[177,139]]) {
    rect('#456444',x+2,121,w,9);
    for(let y=119;y<127;y++) rect(y%3===0?CEDAR[1]:CEDAR[3],x,y,w);
    for(let k=4;k<w;k+=18) rect(CEDAR[2],x+k,119,1,7);
    for(const k of [5,w-10]) {
      rect(CEDAR[0],x+k,108,5,17);rect(CEDAR[2],x+k+1,109,2,15);
      rect('#8F9986',x+k-1,125,7,2);
    }
  }
  // Galería abierta: tablones longitudinales y sombra de la viga frontal.
  for (const [x,w] of [[6,137],[178,135]]) {
    rect('#523e34',x,119,w,8);
    for (let i=0;i<3;i++) rect(i===0?'#be9064':'#daa97a',x,119+2*i,w);
    for (let i=6;i<w-3;i+=23) rect('#926743',x+i,120,1,4);
    rect('#43392e55',x+3,127,w,3);
  }
  // Grava rastrillada alrededor de tres piedras de distinto tamaño.
  for(let y=0;y<17;y++){
    const half=Math.round(36*Math.sqrt(1-((y-8)/9)**2));
    for(let x=-half;x<=half;x++){
      const ring=Math.floor(Math.hypot(x+7,(y-8)*1.8));
      rect(ring%5===0?'#A4AD95':ring%5===1?'#E2E1C9':'#CAD0B6',60+x,155+y,1);
    }
  }
  for(const [x,y,w,h] of [[45,156,13,8],[61,162,9,5],[73,158,6,4]]){
    for(let i=0;i<h;i++){
      const cut=Math.max(0,3-i);
      rect(i<h/2?'#879586':'#596E62',x+cut,y+i,w-cut*2);
    }
    rect('#AAB49E',x+4,y+1,3);
  }
  // Pasos de piedra ligeramente descentrados frente al umbral.
  for(let i=0;i<7;i++){
    const x=148+(i%2)*8,y=122+7*i;
    rect('#678363',144,y,32,7);
    rect('#758078',x+1,y+3,15,3);rect('#C6CAB4',x,y+1,15,3);
    rect('#DFE1CD',x+3,y,10);
  }
  // Riberas, puente y remates de tablón.
  rect(LEAF[0], 0, 174, WIDTH, 2); rect(WATER[1], 0, 176, WIDTH);
  rect(WATER[1], 0, 190, WIDTH); rect(LEAF[0], 0, 192, WIDTH, 2);
  for (let x = 3; x < WIDTH; x += 9) {
    rect(WATER[2], x, 177, 4); rect(LEAF[3], x, 194, 4);
  }
  lily(p, 62, 183, true); lily(p, 96, 184, false);
  lily(p, 217, 182, true); lily(p, 267, 185, false);
  rect(INK[0], 140, 171, 40, 28);
  rect(WOOD[0], 141, 172, 38, 26);
  for (let y = 173; y < 197; y += 4) {
    rect(WOOD[2], 143, y, 34, 3); rect(WOOD[3], 145, y, 30);
    rect(INK[1], 145, y + 1, 1); rect(INK[1], 174, y + 1, 1);
  }
  rect(WOOD[1], 141, 173, 2, 24); rect(WOOD[1], 177, 173, 2, 24);
}

function avatar(p, direction, frame) {
  const { rect, pixels } = p;
  const hair = '#3D2636';
  const hairLight = '#845266';
  const skin = '#F2BF9D';
  const side = direction === 'left' || direction === 'right';
  const feet = frame === 1 ? [17, 20] : frame === 2 ? [20, 17] : [19, 19];
  rect('#28483880', 3, 21, 10, 2); rect('#28483880', 1, 22, 14, 1);
  for (const [index, x] of [5, 9].entries()) {
    rect(INK[0], x, 17, 3, feet[index] - 15);
    rect(PAPER[2], x + 1, 18, 1, feet[index] - 17);
    rect(SAKURA[2], x + 1, feet[index] + 1, 2);
  }
  const colors = { '#': INK[0], r: hair, h: hairLight, c: SAKURA[2], m: SAKURA[4], s: skin,
    w: PAPER[3], t: INK[2], g: INK[3], y: LIME[2] };
  pixels([
    '...######...', '..#wwwwww#..', '.#mwwwwwwm#.', '.#ctwtwtwc#.',
    '.#cttttttc#.', '..#gtyttg#..', '..#ggttgg#..', '...######...'
  ], colors, 2, 10);
  const face = direction === 'up' ? [
    '.....####.....', '...##rrrr##...', '..#rrhrrhrr#..', '..#rrhrrrrr#..',
    '.##rrrrrrrr##.', '#m#rrrrrrrr#m#', '#r#rrrrrrrr#r#', '#r#rhrrrrhr#r#',
    '.##rrrrrrrr##.', '..##rrrrrr##..', '....######....'
  ] : side ? [
    '.....####.....', '...##rrrr##...', '..#rrhrrrrr#..', '..#rrrrrrr#s#.',
    '.##rrrrrrss##.', '#m#rrrrrss#s#.', '#r#rrrrsssssc#', '#r#rrrsssss##.',
    '.##rrrssss#...', '..###sss##....', '.....###......'
  ] : [
    '.....####.....', '...##rrrr##...', '..#rrhrrhrr#..', '..#rrrsrrsr#..',
    '.##rrssssrr##.', '#m#rssssssr#m#', '#r#rs#ss#sr#r#', '#r#scsssscs#r#',
    '.##ssscssss##.', '..###ssss###..', '.....####.....'
  ];
  pixels(direction === 'left' ? face.map(row => Array.from(row).reverse().join('')) : face, colors, 1, 0);
}

function createAtlas() {
  const image = surface(512, 256);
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
  const sprites = Object.fromEntries(['down', 'up', 'left', 'right'].map(dir =>
    [dir, [0, 1, 2].map(frame => add(16, 24, p => avatar(p, dir, frame)))]));
  const objects = new Map(OBJECTS.map(o => [o, (o.animated || o.flag ? [0, 1] : [0]).map(
    frame => add(o.w, o.h, p => o.draw(p, frame)))]));
  return { image, tiles, sprites, objects };
}

function stamp(ctx, atlas, entry, x, y) {
  ctx.drawImage(atlas.image, entry.x, entry.y, entry.w, entry.h, x, y, entry.w, entry.h);
}

function createGround(atlas) {
  const architecture = surface(WIDTH, HEIGHT);
  drawArchitecture(painter(architecture.getContext('2d')));
  return Array.from({ length: 6 }, (_, frame) => {
    const ground = surface(WIDTH, HEIGHT);
    const ctx = ground.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        let kind = 'grass';
        if (row >= 1 && row <= 6 && col >= 1 && col <= 18) {
          kind = col < 9 ? 'wood' : col > 10 ? 'ceramic' : 'path';
        }
        if (row >= 7 && (col === 9 || col === 10)) kind = 'path';
        if (row === 9 && col >= 3 && col <= 14 && col !== 12) kind = 'path';
        if (row === 11) kind = 'water';
        const variant = (col * 13 + row * 17 + col * row * 3 + Math.floor(col / 3)) % 6;
        const frames = atlas.tiles[kind][variant];
        stamp(ctx, atlas, frames[frame % frames.length], col * TILE, row * TILE);
      }
    }
    ctx.drawImage(architecture, 0, 0);
    return ground;
  });
}

function createNight() {
  const layer = surface(WIDTH, HEIGHT);
  const ctx = layer.getContext('2d');
  const p = painter(ctx);
  const lights = [[43, 28, 23], [120, 28, 24], [126, 78, 27], [98, 50, 17], [220, 39, 24],
    [284, 23, 22], [142, 172, 20], [177, 172, 22], [142, 190, 21], [177, 190, 22]];
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const glow = Math.min(...lights.map(([lx, ly, radius]) => ((x - lx) ** 2 + (y - ly) ** 2) / radius ** 2));
      const dither = (x + y) % 2;
      if (glow < 0.36) p.rect('#F4C36B28', x, y, 1);
      else if (glow < 0.72 && dither) p.rect('#BD875F42', x, y, 1);
      else p.rect(dither && glow < 1.2 ? '#151E3C71' : '#151E3CA4', x, y, 1);
    }
  }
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
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const stationDistance = (position, o) => Math.hypot(position.x - anchor(o), position.y - (o.anchorY ?? o.base));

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
  const { atlas, grounds } = art;
  const f = Math.floor(time / 540) % 6;
  const ox = -view.x, oy = -view.y;
  const extraSides = view.x < 0 || view.x + view.width > WIDTH;
  if (extraSides || view.y < 0 || view.y + view.height > HEIGHT) {
    for (let y = Math.floor(view.y / TILE) * TILE; y < view.y + view.height; y += TILE) {
      for (let x = Math.floor(view.x / TILE) * TILE; x < view.x + view.width; x += TILE) {
        if (x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT) continue;
        const kind = y === 176 ? 'water' : y >= HEIGHT && x >= 144 && x < 176 ? 'path' : 'grass';
        const frames = atlas.tiles[kind][Math.abs(x * 13 + y * 7) % 6];
        stamp(ctx, atlas, frames[f % frames.length], x + ox, y + oy);
        if (kind === 'water') {
          ctx.fillStyle = WATER[1]; ctx.fillRect(x + ox, y + oy, TILE, 1);
          ctx.fillStyle = LEAF[0]; ctx.fillRect(x + ox, y + oy + 15, TILE, 1);
        }
      }
    }
  }
  ctx.drawImage(grounds[f], ox, oy);
  const p = painter(ctx, ox, oy);
  ctx.drawImage(art.roofs, ox, oy - ROOFLINE);
  if (extraSides) {
    const sprites = atlas.objects.get(GARDEN_CHERRY);
    for (const [x, y] of [[-46, 27], [-39, 126], [324, 45], [318, 132]]) {
      stamp(ctx, atlas, sprites[f % sprites.length], ox + x, oy + y);
    }
  }
  if (target) {
    const tx = Math.round(target.x), ty = Math.round(target.y);
    p.rect(LIME[3], tx - 4, ty - 4, 3); p.rect(LIME[3], tx - 4, ty - 4, 1, 3);
    p.rect(LIME[3], tx + 2, ty + 3, 3); p.rect(LIME[3], tx + 4, ty + 1, 1, 3);
  }
  const layers = [...OBJECTS, { base: position.y }];
  layers.sort((a, b) => a.base - b.base);
  for (const o of layers) {
    if (!o.draw) {
      stamp(ctx, atlas, atlas.sprites[dir][step], ox + Math.round(position.x) - 8, oy + Math.round(position.y) - 23);
      continue;
    }
    const entries = atlas.objects.get(o);
    const index = o.flag ? Number(near === o) : f % entries.length;
    if (o.w >= 20) {
      const inset = Math.max(3, Math.floor(o.w / 7));
      p.rect('#23352C28', o.x + inset + 2, o.base + 1, o.w - inset * 2, 3);
      p.rect('#23352C3B', o.x + inset, o.base, o.w - inset * 2, 2);
    }
    stamp(ctx, atlas, entries[index], ox + o.x, oy + o.y);
  }
  // El dintel pasa por delante del personaje al atravesar el umbral.
  if (position.y >= 103 && position.y < 124) drawLintel(p);
  if (evening) {
    if (ox > 0) p.rect('#151E3CA4', -ox, -oy, ox, view.height);
    if (ox + WIDTH < view.width) p.rect('#151E3CA4', WIDTH, -oy, view.width - ox - WIDTH, view.height);
    const left = Math.max(0, view.x);
    const litWidth = Math.min(WIDTH, view.x + view.width) - left;
    if (oy > 0) p.rect('#151E3CA4', left, -oy, litWidth, oy);
    if (oy + HEIGHT < view.height) p.rect('#151E3CA4', left, HEIGHT, litWidth, view.height - oy - HEIGHT);
    ctx.drawImage(art.night, ox, oy);
  }
  if (near) {
    const x = anchor(near), y = near.y;
    p.rect(LIME[2], near.x, near.y - 1, 4);
    p.rect(LIME[2], near.x + near.w - 4, near.y - 1, 4);
    p.rect(LIME[2], near.x, near.base + 1, 4);
    p.rect(LIME[2], near.x + near.w - 4, near.base + 1, 4);
    volume(p, x - 6, y - 14, 13, 11, 1, [LIME[0], LIME[2], LIME[3], LIME[3]]);
    p.rect(INK[0], x - 2, y - 3, 5); p.rect(LIME[2], x - 1, y - 3, 3); p.rect(INK[0], x, y - 2, 1);
    letters(p, view.touch ? 'A' : 'E', x - 1, y - 11, INK[0]);
  }
}

// Faldón a cuatro aguas. Las limatesas separan las caras iluminada y lateral.
function roof(p, left, right, ridge, eave) {
  const depth=eave-ridge, hip=Math.round(depth*.95);
  for (let y=ridge;y<=eave;y++) {
    const t=(y-ridge)/depth, inset=Math.round((1-t)*hip);
    for (let x=left+inset;x<=right-inset;x++) {
      const edge=Math.min(x-left,right-x);
      const lift=Math.max(0,4-Math.floor(edge/4));
      const side=edge<hip+Math.round(t*7);
      const course=(y-ridge)%6, rib=(x+Math.round((x-(left+right)/2)*t*.055))%6;
      const base=side && x>(left+right)/2 ? '#873b43' : '#b95550';
      const color=course===5 ? '#813a40' : rib===0 ? '#953f42' : rib===1 ? '#db7462' : base;
      p.rect(color,x,y-lift,1);
      if (y===eave) {
        p.rect('#623238',x,y-lift+1,1,2);
        p.rect('#553b32',x,y-lift+3,1,3);
        if (x%8<3) p.rect('#ac7954',x,y-lift+4,1,2);
      }
    }
  }
  p.rect('#71383b',left+hip-4,ridge-3,right-left-2*hip+9,4);
  p.rect('#ef9b79',left+hip-5,ridge-4,right-left-2*hip+11,2);
}

function drawRoofscape(p) {
  roof(p,167,315,-20,13);
  roof(p,4,188,-39,12);
  for (const [x,w] of [[17,162],[185,115]]) p.rect('#4b30343b',x,19,w,4);
}

function createArt() {
  const atlas = createAtlas();
  const roofs = surface(WIDTH, ROOFLINE+26);
  drawRoofscape(painter(roofs.getContext('2d'),0,ROOFLINE));
  return { atlas, roofs, grounds: createGround(atlas), night: createNight() };
}

// Mismo mapa, encuadre inicial y personaje para el póster y la tarjeta social.
export function drawStudioPoster(canvas) {
  canvas.width = WIDTH;
  canvas.height = HEIGHT + ROOFLINE;
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = false;
  drawScene(ctx, createArt(), { x: 0, y: -ROOFLINE, width: WIDTH, height: HEIGHT + ROOFLINE }, ENTRANCE, 'up', 0, 0, null, false, null);
}

export function createStudioWorld({ canvas, onProximityChange, onZoneChange, onInteract, reducedMotion }) {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return null;
  const art = createArt();
  const frame = canvas.parentElement;
  const position = { ...ENTRANCE };
  const view = { x: 0, y: 0, width: WIDTH, height: HEIGHT };
  const keys = new Set();
  const joystick = { x: 0, y: 0 };
  let direction = 'up', zone, near;
  let route = [], destination = null, pendingStation = null;
  let evening = false, panelOpen = false, suspended = true, inView = true;
  let raf = null, last = null, clock = 0, stride = 0, paintNeeded = true, drawnFrame = -1;

  function clearInput() {
    keys.clear();
    joystick.x = 0;
    joystick.y = 0;
  }

  function cancelRoute() {
    route = [];
    pendingStation = null;
    destination = null;
    paintNeeded = true;
  }

  function canStand(x, y) {
    return [-4, 4].every(dx => [-3, 2].every(dy => WALKABLE[cellIndex(x + dx, y + dy)]));
  }

  function move(dx, dy, nudge) {
    const { x, y } = position;
    if (dx && canStand(x + dx, y)) position.x += dx;
    if (dy && canStand(position.x, y + dy)) position.y += dy;
    if (nudge && position.x === x && position.y === y) {
      for (const offset of [1, -1, 2, -2, 3, -3, 4, -4]) {
        const nx = x + (dy ? offset : 0), ny = y + (dx ? offset : 0);
        if (!canStand(nx, ny) || !canStand(nx + dx, ny + dy)) continue;
        position.x = nx + dx;
        position.y = ny + dy;
        break;
      }
    }
    const advanced = distance(position, { x, y });
    if (advanced) { stride += advanced; paintNeeded = true; }
    if (dx || dy) {
      const face = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
      if (face !== direction) { direction = face; paintNeeded = true; }
    }
    return advanced;
  }

  function resize() {
    const available = frame.clientWidth;
    const availableHeight = frame.clientHeight;
    if (!available || !availableHeight) return;
    const mode = frame.dataset.mode;
    const targetWidth = mode === 'mobile' ? 150 : mode === 'tablet' ? 280 : WIDTH;
    const targetHeight = mode === 'desktop' ? HEIGHT + ROOFLINE : mode === 'tablet' ? 252 : HEIGHT;
    const widthRatio = available / targetWidth;
    const heightRatio = availableHeight / targetHeight;
    const scale = Math.max(1, mode === 'desktop'
      ? Math.floor(Math.min(widthRatio, heightRatio))
      : Math.round(mode === 'mobile' ? widthRatio : Math.max(widthRatio, heightRatio)));
    const width = Math.ceil(available / scale);
    const height = Math.ceil(availableHeight / scale);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    canvas.style.width = width * scale + 'px';
    canvas.style.height = height * scale + 'px';
    view.width = width;
    view.height = height;
    ctx.imageSmoothingEnabled = false;
    paintNeeded = true;
    if (!suspended) render(performance.now(), true);
  }

  function proximity() {
    return STATIONS.reduce((closest, o) => {
      const d = stationDistance(position, o);
      return d <= NEAR && (!closest || d < stationDistance(position, closest)) ? o : closest;
    }, null);
  }

  function cameraPosition(position, size, limit, trailing = 0) {
    if (size > limit + trailing) return Math.round((limit - size) / 2);
    return Math.round(Math.max(0, Math.min(limit + trailing - size, position - size / 2)));
  }

  function updateContext() {
    const next = proximity();
    if (next !== near) paintNeeded = true;
    near = next;
    const now = position.y >= 110 ? 'patio' : position.x < 160 ? 'taller' : 'galeria';
    if (now !== zone) { zone = now; onZoneChange?.(zone); }
    const touch = frame.dataset.mode !== 'desktop';
    view.touch = touch;
    view.x = cameraPosition(position.x, view.width, WIDTH);
    view.y = cameraPosition(position.y + ROOFLINE, view.height, HEIGHT + ROOFLINE, touch ? 30 : 0) - ROOFLINE;
    if (!near) { onProximityChange?.(null); return; }
    const scale = canvas.clientWidth / view.width;
    onProximityChange?.({
      station: near, screenX: canvas.offsetLeft + (anchor(near) - view.x) * scale,
      screenY: canvas.offsetTop + (near.y - view.y - 3) * scale
    });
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
    const start = cellIndex(position.x, position.y);
    const { queue, before } = search(start);
    const reachable = station ? queue.filter(cell => stationDistance(center(cell), station) <= NEAR) : queue;
    if (!reachable.length) return false;
    let goal = reachable[0];
    if (!station) {
      for (const cell of reachable) {
        if (distance(center(cell), point) < distance(center(goal), point)) goal = cell;
      }
    }
    for (let cell = goal; cell !== null; cell = before.get(cell)) route.unshift(center(cell));
    // Centrar antes de girar mantiene los pies dentro de las baldosas libres.
    if (distance(position, route[0]) < 0.5) route.shift();
    if (!station && cellIndex(point.x, point.y) === goal && canStand(point.x, point.y)) route.push(point);
    destination = route.at(-1);
    pendingStation = interact ? station : null;
    if (!route.length && pendingStation) useStation(pendingStation);
    return true;
  }

  function walk(dt) {
    let dx = Number(keys.has('right')) - Number(keys.has('left')) + joystick.x;
    let dy = Number(keys.has('down')) - Number(keys.has('up')) + joystick.y;
    const travel = dt * (keys.has('shift') ? 86 : 57);
    if (dx || dy) {
      if (route.length) cancelRoute();
      const length = Math.max(1, Math.hypot(dx, dy));
      return move(dx * travel / length, dy * travel / length, !dx || !dy);
    }
    if (!route.length || !travel) return 0;
    const next = route[0];
    dx = next.x - position.x;
    dy = next.y - position.y;
    const length = Math.hypot(dx, dy);
    const fraction = length ? Math.min(1, travel / length) : 0;
    const moved = move(dx * fraction, dy * fraction, false);
    if (distance(next, position) < 0.08) route.shift();
    else if (!moved) cancelRoute();
    if (!route.length) {
      const station = pendingStation;
      cancelRoute();
      if (station && stationDistance(position, station) <= NEAR) useStation(station);
    }
    return moved;
  }

  let lastMoving = false;
  function render(now, onlyPaint = false) {
    const dt = last === null || onlyPaint ? 0 : Math.max(0, Math.min((now - last) / 1000, 0.04));
    if (!onlyPaint) last = now;
    if (!reducedMotion && !panelOpen) clock += dt * 1000;
    const moving = onlyPaint ? lastMoving : !panelOpen && walk(dt) > 0;
    if (moving !== lastMoving) paintNeeded = true;
    lastMoving = moving;
    // Durante un panel se conserva el encuadre y la posición de los pies.
    if (!panelOpen && (paintNeeded || onlyPaint)) updateContext();
    const currentFrame = Math.floor(clock / 540);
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
    return evening;
  }

  resize();
  return {
    setKey(key, pressed) { if (pressed) keys.add(key); else keys.delete(key); },
    clearInput,
    setJoystick(x, y) { joystick.x = x; joystick.y = y; },
    setPanelOpen(open) { panelOpen = open; clearInput(); if (open) cancelRoute(); },
    interactCurrent() { return useStation(proximity()); },
    goToStation(id, interact = true) {
      const o = STATIONS.find(station => station.id === id);
      return o ? plot(null, o, interact) : false;
    },
    returnToEntrance() {
      cancelRoute(); clearInput(); Object.assign(position, ENTRANCE);
      direction = 'up'; near = null; paintNeeded = true;
    },
    toggleLighting,
    setReducedMotion(value) { reducedMotion = value; if (value) clock = 0; paintNeeded = true; },
    handlePointerSelect(clientX, clientY) {
      if (panelOpen || suspended) return false;
      const bounds = canvas.getBoundingClientRect();
      const x = Math.floor((clientX - bounds.left) * view.width / bounds.width) + view.x;
      const y = Math.floor((clientY - bounds.top) * view.height / bounds.height) + view.y;
      if (x < 0 || x >= WIDTH || y < 0 || y >= HEIGHT) return false;
      const station = STATIONS.filter(o => x >= o.x - 2 && x < o.x + o.w + 2 && y >= o.y - 3 && y < o.y + o.h + 2)
        .sort((a, b) => b.base - a.base)[0];
      return plot({ x, y }, station, true);
    },
    suspend() { suspended = true; cancelRoute(); stop(); },
    resume() { suspended = false; resize(); schedule(); },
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
