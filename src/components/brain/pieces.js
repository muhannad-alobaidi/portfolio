/*
  What the twin brain is made of: a sheet of little signs, drawn here so that
  they stay crisp and cost no download. Half of them are about making things up,
  the other half about making them work; the logos are of tools he uses.

  On the sheet red is the sign itself and green a blur of it, which serves as its
  shadow on the painted half and as its glow on the other.
*/
import * as THREE from 'three';
import {
  docker,
  figma,
  flutter,
  git,
  nodejs,
  reactjs,
  vue,
} from '../../assets';

/* on a 24 x 24 square; `line` is stroked, `fill` filled with its holes left out */
const ring = (x, y, r) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}z`;
const round = (points, radius) =>
  `M${Array.from({ length: points }, (_, i) => {
    const a = (i / points) * Math.PI * 2 - Math.PI / 2;
    const r = radius(i);
    return `${(12 + Math.cos(a) * r).toFixed(2)} ${(12 + Math.sin(a) * r).toFixed(2)}`;
  }).join('L')}z`;

const CREATIVE = [
  {
    fill: 'M9 18.5a3 3 0 1 1-2-2.83V4.500l12-2.500v13.500a3 3 0 1 1-2-2.830V7.300l-8 1.700z',
  },
  {
    fill: 'M12 2v12.300a3.700 3.700 0 1 0 2 3.200V8.500c2 .4 3.200 1.700 3.500 4.200C19.300 8.500 16.500 5.500 14 2z',
  },
  {
    line: 'M9.200 19.600c.3 1.600 2.200 2.200 3.500 1.200 1-.8.9-2 .7-3.200L11.300 5.600C11 3.600 12 2 13.200 2c1 0 1.500 1.300 1.100 3-.6 2.600-3.600 4.200-5.200 6.400-1.700 2.400-1 5.900 2.600 6.200 3 .2 4.600-2 4.200-4.100-.4-2-2.900-2.900-4.300-1.500-1.200 1.200-.6 3 .7 3.300',
    width: 1.7,
  },
  {
    fill: 'M20.800 3.200c.8.8.6 2-.1 2.900l-7.700 8.800-3.500-3.500 8.400-8.200c.8-.8 2-.9 2.900 0zM8.500 12.400l3.200 3.200c.3 3.500-2.700 6.200-8.700 5.800 1.900-1 2-2.500 2.200-4.300.2-2.300 1.500-4.200 3.300-4.700z',
  },
  {
    fill: `M12 2.500C6.500 2.500 2 6.700 2 12s4.300 9.500 9.500 9.500c1.500 0 2.300-1.100 2-2.300-.4-1.700.5-2.900 2.200-2.900H18c2.300 0 4-1.700 4-4.200C22 6.500 17.500 2.500 12 2.500z${ring(6.6, 12, 1.6)}${ring(9, 7.4, 1.6)}${ring(14.4, 6.8, 1.6)}${ring(18, 10.8, 1.6)}`,
    big: true,
  },
  {
    fill: 'M3 21l1.300-5.500L15.800 4a2.400 2.400 0 0 1 3.400 0l.8.8a2.400 2.400 0 0 1 0 3.400L8.500 19.700z',
  },
  {
    fill: `M12 1.500l5.500 9.500L14.500 21h-5L6.500 11z${ring(12, 12.5, 1.5)}${box(11.6, 2, 0.8, 9.2)}`,
    big: true,
  },
  {
    fill: 'M12 2c3.800 4.700 7 8.200 7 12.200a7 7 0 0 1-14 0C5 10.200 8.200 6.700 12 2z',
  },
  {
    fill: 'M12 1c.9 6.400 3.500 9.500 11 11-7.500 1.500-10.100 4.600-11 11-.9-6.400-3.500-9.500-11-11 7.500-1.500 10.100-4.600 11-11z',
  },
  { fill: round(10, i => (i % 2 ? 4.6 : 11)) },
  {
    fill: 'M12 21C4.500 15.500 2 12 2 8.300 2 5.300 4.300 3.200 7 3.200c2 0 3.900 1.200 5 3.100 1.100-1.900 3-3.100 5-3.100 2.700 0 5 2.100 5 5.100 0 3.700-2.500 7.200-10 12.700z',
  },
  {
    fill: 'M11.300 9C9.500 4 4.500 2.500 2 4c-.5 4 1.500 8 6 8.300C5 13 4 16 5.500 19.500c3 1 5.300-1.500 5.800-5.500v4h1.400v-4c.5 4 2.800 6.500 5.800 5.500C20 16 19 13 16 12.300c4.500-.3 6.500-4.300 6-8.300-2.500-1.500-7.500 0-9.300 5z',
    big: true,
  },
  {
    fill: `${[0, 1, 2, 3, 4]
      .map(i => {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        return ring(
          +(12 + Math.cos(a) * 6.3).toFixed(2),
          +(12.4 + Math.sin(a) * 6.3).toFixed(2),
          3.9
        );
      })
      .join('')}`,
    big: true,
  },
  {
    fill: 'M21 3C9.500 3 4 8.500 4 14.500c0 1.600.4 3 1.200 4.200L2.500 21.400l1.300 1.200 2.800-2.800c1.100.6 2.400 1 3.900 1C17.500 20.800 22 14 21 3z',
  },
  {
    fill: 'M20.500 14.800A9.200 9.200 0 0 1 9.200 3.500a9.300 9.300 0 1 0 11.300 11.300z',
  },
  {
    fill: `M1 12S5 4.500 12 4.500 23 12 23 12s-4 7.500-11 7.500S1 12 1 12z${ring(12, 12, 4.8)}${ring(12, 12, 2.4)}`,
  },
  {
    // a film clapper
    fill: 'M2 11h20v9.500a1.500 1.500 0 0 1-1.500 1.500h-17A1.500 1.500 0 0 1 2 20.500zM10 13.500v6l5-3zM1.600 7l4.200-1.100 1.500 3L2.400 10zM8 5.300l4.200-1.100 1.500 3-4.200 1.100zM14.400 3.600l4.200-1.100 1.500 3-4.200 1.100z',
    big: true,
  },
  {
    fill: `M8.500 4L7 6.500H4a2.300 2.300 0 0 0-2.300 2.300V18A2.300 2.300 0 0 0 4 20.300h16a2.300 2.300 0 0 0 2.300-2.300V8.800A2.300 2.300 0 0 0 20 6.500h-3L15.500 4z${ring(12, 13, 4.6)}${ring(12, 13, 2.3)}`,
  },
  {
    fill: `M7 5.800h10c3.200 0 4.800 3.200 5.300 8 .3 3.300-.8 5-2.500 5-2 0-2.800-2.700-4.300-3.800H8.500C7 16.100 6.200 18.800 4.200 18.800c-1.700 0-2.800-1.700-2.500-5 .5-4.800 2.100-8 5.300-8z${box(7, 8.2, 1.7, 5)}${ring(15.3, 11.8, 1.3)}${ring(17.8, 9.3, 1.3)}`,
    big: true,
  },
  {
    fill: 'M3.500 3c5.300 2 11.700 2 17 0 .9 9.500-1.500 16-8.500 18.800C5 19 2.600 12.500 3.500 3zM6.500 9.300c1.100-1.200 3-1.200 4.100 0-1.100 1.100-3 1.100-4.100 0zM13.400 9.300c1.100-1.200 3-1.200 4.100 0-1.100 1.100-3 1.100-4.100 0zM7.500 13.300c2.800 1.600 6.200 1.600 9 0-.6 3.200-2.200 4.700-4.500 4.700s-3.900-1.500-4.500-4.700z',
    big: true,
  },
  {
    fill: `${box(7.6, 10.4, 8.8, 3.2)}${box(4.6, 5.5, 3, 13)}${box(16.4, 5.5, 3, 13)}${box(1.2, 8, 2.5, 8)}${box(20.3, 8, 2.5, 8)}`,
  },
  {
    fill: 'M12 1.500l9 5-9 5-9-5zM2.500 8.300l8.700 4.900v9.600L2.500 17.900zM21.500 8.300v9.600l-8.700 4.900v-9.600z',
  },
  {
    line: 'M12.500 12c0-1 1.600-.8 1.600.8 0 2.200-3.600 2.700-4.300 0-.8-3.300 3-5.300 5.600-3.600 3.400 2.300 2.500 7.600-1.400 9-5 1.600-9.500-2.500-8.600-7.700C6.300 5.500 12.300 3 17.300 5.200',
    width: 2,
  },
  {
    // a light bulb
    fill: `M12 1.5a7.5 7.5 0 0 0-4.3 13.6c.8.6 1.3 1.400 1.300 2.400h6c0-1 .5-1.800 1.300-2.400A7.500 7.500 0 0 0 12 1.500z${box(9, 18.7, 6, 1.6)}${box(10, 21.2, 4, 1.5)}`,
  },
  {
    // headphones
    line: 'M4 15v-3a8 8 0 0 1 16 0v3',
    width: 2.2,
    fill: `${box(2.5, 13.5, 5, 8)}${box(16.5, 13.5, 5, 8)}`,
  },
  {
    // a film reel
    fill: `${ring(12, 12, 10.5)}${ring(12, 12, 1.2)}${[0, 1, 2, 3, 4]
      .map(i => {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        return ring(
          +(12 + Math.cos(a) * 6).toFixed(2),
          +(12 + Math.sin(a) * 6).toFixed(2),
          2.4
        );
      })
      .join('')}`,
  },
  {
    fill: `M10.8 10h2.4v5H20a2 2 0 0 1 2 2v3.5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V17a2 2 0 0 1 2-2h6.8z${ring(12, 5.5, 4.5)}${ring(17.5, 18.7, 1.4)}`,
  },
  { image: figma },
];
const LOGIC = [
  { text: '0' },
  { text: '1' },
  { text: '{' },
  { text: '}' },
  { text: ';' },
  { text: '#' },
  { text: '=' },
  { text: '<' },
  { text: '>' },
  { text: '/' },
  { text: '()' },
  { text: '[]' },
  { text: '=>' },
  { text: '&&' },
  { text: '</>' },
  { text: 'fx' },
  {
    fill: `${box(5, 5, 14, 14)}${box(8, 8, 8, 8)}${box(9.6, 9.6, 4.8, 4.8)}${[
      7, 10.4, 13.8,
    ]
      .flatMap(p => [
        box(p, 1.5, 1.4, 2.6),
        box(p + 1, 19.9, 1.4, 2.6),
        box(1.5, p + 1, 2.6, 1.4),
        box(19.9, p, 2.6, 1.4),
      ])
      .join('')}`,
    big: true,
  },
  {
    fill: `${round(32, i => ((i >> 1) % 2 ? 8 : 11))}${ring(12, 12, 4)}`,
    big: true,
  },
  {
    line: 'M7 7v10M7 13c0-3 10-1 10-5.500',
    dots: [
      [7, 5],
      [7, 19],
      [17, 6],
    ],
    width: 2.2,
  },
  {
    fill: 'M3 5.500C3 3.500 7 2 12 2s9 1.500 9 3.500S17 9 12 9 3 7.500 3 5.500zM3 8.800C5 10.300 8.500 11 12 11s7-.7 9-2.200v3.700c0 2-4 3.500-9 3.500s-9-1.500-9-3.500zM3 15.800C5 17.300 8.500 18 12 18s7-.7 9-2.200v2.700c0 2-4 3.500-9 3.500s-9-1.500-9-3.500z',
  },
  {
    fill: 'M3.500 3h17A1.500 1.500 0 0 1 22 4.500v15a1.500 1.500 0 0 1-1.500 1.500h-17A1.500 1.500 0 0 1 2 19.500v-15A1.500 1.500 0 0 1 3.500 3zM5 8l4 4-4 4 1.500 1.500L12 12 6.500 6.500zM12.500 15.500h6.500v2h-6.500z',
  },
  {
    fill: `M6 10V7.500a6 6 0 0 1 12 0V10h1.500A1.500 1.500 0 0 1 21 11.500v9a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 20.500v-9A1.500 1.500 0 0 1 4.500 10zM8.700 10h6.600V7.500a3.300 3.300 0 0 0-6.600 0z${ring(12, 16, 2)}`,
  },
  {
    line: 'M5 6l7 5 7-6M12 11l-6 8M12 11l7 7M6 19h13',
    dots: [
      [5, 6],
      [12, 11],
      [19, 5],
      [6, 19],
      [19, 18],
    ],
    width: 1.5,
  },
  {
    line: 'M12 1.500l9.300 5.300v10.400L12 22.500l-9.300-5.300V6.800zM12 1.500L6 15h12zM2.700 6.800L6 15l6 7.500 6-7.500 3.300-8.200M2.700 17.200L6 15M21.300 17.200L18 15',
    width: 1.2,
    big: true,
  },
  { fill: 'M5 1.500l14.500 13-6.800.4 3.800 6.800-3 1.600-3.700-7L5 20.500z' },
  {
    fill: 'M7 19.500a5.500 5.500 0 0 1-.6-11A7 7 0 0 1 19.500 10a4.800 4.800 0 0 1-.7 9.500z',
  },
  { image: reactjs },
  { image: vue },
  { image: flutter },
  { image: docker },
  { image: git },
  { image: nodejs },
];

const CELL = 96;
const ACROSS = 8;
const DOWN = 8;
export const SHEET = [ACROSS, DOWN];
const all = [...CREATIVE, ...LOGIC];
const pick = (from, test) =>
  from
    .map((s, i) => [s, i])
    .filter(([s]) => test(s))
    .map(([, i]) => i);
const small = s => !s.big;
export const SIGNS = {
  creative: pick(CREATIVE, small),
  icons: pick(CREATIVE, s => !!s.big),
  logic: pick(LOGIC, small).map(i => i + CREATIVE.length),
  chip: CREATIVE.length + LOGIC.findIndex(s => s.big),
  gear: CREATIVE.length + LOGIC.findIndex(s => s.big) + 1,
  solid: CREATIVE.length + LOGIC.findIndex(s => s.width === 1.2),
};

function draw(g, sign) {
  if (sign.text) {
    const size = { 1: 25, 2: 17, 3: 13 }[sign.text.length];
    g.font = `800 ${size}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
    // by its own box: letters hang differently from one font to the next
    const m = g.measureText(sign.text);
    g.textAlign = 'left';
    g.fillText(
      sign.text,
      12 - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2,
      12 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
    );
    return;
  }
  if (sign.fill) g.fill(new Path2D(sign.fill), 'evenodd');
  if (sign.line) {
    g.lineWidth = sign.width;
    g.lineCap = g.lineJoin = 'round';
    g.stroke(new Path2D(sign.line));
    sign.dots?.forEach(([x, y]) => g.fill(new Path2D(ring(x, y, 2.7))));
  }
}

/* The sheet. Logos are pictures, so they turn up a little later. */
export function drawSheet() {
  const canvas = document.createElement('canvas');
  canvas.width = CELL * ACROSS;
  canvas.height = CELL * DOWN;
  const out = canvas.getContext('2d');
  const one = document.createElement('canvas');
  one.width = one.height = CELL;
  const g = one.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.anisotropy = 4;
  texture.flipY = false;

  const place = (index, paint) => {
    const x = (index % ACROSS) * CELL;
    const y = Math.floor(index / ACROSS) * CELL;
    const layer = (color, blur) => {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, CELL, CELL);
      const k = (CELL * 0.72) / 24;
      g.setTransform(k, 0, 0, k, CELL * 0.14, CELL * 0.14);
      g.fillStyle = g.strokeStyle = '#fff';
      paint(g);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = color;
      g.fillRect(0, 0, CELL, CELL);
      out.save();
      out.beginPath();
      out.rect(x, y, CELL, CELL);
      out.clip();
      out.globalCompositeOperation = 'lighter';
      if (blur) {
        // only its shadow falls on the sheet (Safari has no canvas filters)
        out.shadowColor = color;
        out.shadowBlur = blur;
        out.shadowOffsetX = canvas.width * 2;
        out.drawImage(one, x - canvas.width * 2, y);
      } else out.drawImage(one, x, y);
      out.restore();
    };
    layer('#f00', 0);
    layer('#0f0', CELL * 0.13);
  };

  out.fillStyle = '#000';
  out.fillRect(0, 0, canvas.width, canvas.height);
  all.forEach((sign, i) => {
    if (!sign.image) return place(i, c => draw(c, sign));
    const img = new Image();
    img.onload = () => {
      const k = 24 / Math.max(img.width, img.height);
      place(i, c =>
        c.drawImage(
          img,
          12 - (img.width * k) / 2,
          12 - (img.height * k) / 2,
          img.width * k,
          img.height * k
        )
      );
      texture.needsUpdate = true;
    };
    img.src = sign.image;
  });
  return texture;
}

/* a few of them by name, for use on their own (brainState.js) */
const NAMED = {
  pencil: CREATIVE[5],
  nib: CREATIVE[6],
  sparkle: CREATIVE[8],
  heart: CREATIVE[10],
  clapper: CREATIVE[16],
  gamepad: CREATIVE[18],
  dumbbell: CREATIVE[20],
  cube: CREATIVE[21],
  terminal: LOGIC[20],
  graph: LOGIC[22],
  cloud: LOGIC[25],
  lock: LOGIC[21],
  palette: CREATIVE[4],
  phone: {
    fill: `M7.5 1h9A2.5 2.5 0 0 1 19 3.5v17a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 20.5v-17A2.5 2.5 0 0 1 7.5 1z${box(7, 4, 10, 14.5)}${ring(12, 20.8, 1.1)}${box(8.3, 5.6, 3, 3)}${box(12.7, 5.6, 3, 3)}${box(8.3, 10, 3, 3)}${box(12.7, 10, 3, 3)}`,
  },
  joystick: CREATIVE[26],
};
export const drawSign = (g, name) => draw(g, NAMED[name]);
