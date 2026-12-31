/*
  What the bots draw on the home screen, the work itself, and while the
  workstation is loading. Each drawing is a pile
  of flat parts, [distance to the viewer, colour, how to paint it], on a sheet of
  1230 x 615 (SHEET in forms.js). It sways once it stands, and the distances
  between the parts give it depth.
*/
import { TINT } from './nano';

const { swarm: CYAN, shell: WHITE, glow: GLOW, amber: AMBER, joint: GREY } = TINT;

const pill = (g, x, y, w, h, r = h / 2) => {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};
const frame = (g, x, y, w, h, r, line) => {
  g.lineWidth = line;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.stroke();
};
const dot = (g, x, y, r) => {
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
};
const path = (g, line, ...points) => {
  g.lineWidth = line;
  g.beginPath();
  points.forEach(p => g.lineTo(...p));
  g.stroke();
};

/* a browser with a page of code in it, and a tag that came out of it */
const web = [
  [0, CYAN, g => {
    frame(g, 262, 60, 640, 480, 30, 15);
    path(g, 9, [262, 132], [902, 132]);
  }],
  [0.04, AMBER, g => dot(g, 306, 97, 13)],
  [0.04, WHITE, g => {
    dot(g, 344, 97, 13);
    pill(g, 430, 86, 430, 22);
  }],
  [0.04, GLOW, g => dot(g, 382, 97, 13)],
  [0.14, CYAN, g => {
    pill(g, 310, 176, 120, 22);
    pill(g, 350, 276, 90, 22);
    pill(g, 390, 326, 150, 22);
    pill(g, 310, 476, 90, 22);
  }],
  [0.14, WHITE, g => {
    pill(g, 446, 176, 210, 22);
    pill(g, 350, 226, 250, 22);
    pill(g, 456, 276, 130, 22);
    pill(g, 350, 426, 170, 22);
  }],
  [0.14, AMBER, g => {
    pill(g, 672, 176, 90, 22);
    pill(g, 390, 376, 110, 22);
  }],
  [0.95, GLOW, g => {
    g.lineCap = g.lineJoin = 'round';
    path(g, 34, [720, 300], [640, 380], [720, 460]);
    path(g, 34, [842, 270], [782, 490]);
    path(g, 34, [904, 300], [984, 380], [904, 460]);
  }],
];

/* a phone, its app, and two things the app has to say */
const app = [
  [-0.22, GREY, g => frame(g, 486, 26, 258, 563, 48, 14)],
  [0, CYAN, g => {
    frame(g, 486, 26, 258, 563, 48, 17);
    pill(g, 580, 52, 70, 14);
  }],
  [0.08, WHITE, g => {
    pill(g, 522, 96, 110, 20);
    pill(g, 522, 128, 70, 13);
    // tiles
    pill(g, 522, 366, 86, 70, 16);
    pill(g, 622, 452, 86, 52, 16);
  }],
  [0.08, AMBER, g => {
    dot(g, 688, 112, 18);
    pill(g, 622, 366, 86, 70, 16);
  }],
  [0.16, GLOW, g => {
    // the day's ring, three quarters done
    g.lineCap = 'round';
    g.lineWidth = 24;
    g.beginPath();
    g.arc(615, 250, 66, -Math.PI / 2, Math.PI);
    g.stroke();
  }],
  [0.08, CYAN, g => {
    pill(g, 522, 452, 86, 52, 16);
    [540, 590, 640, 690].forEach(x => dot(g, x, 547, 10));
    pill(g, 592, 238, 46, 24);
  }],
  [0.75, CYAN, g => {
    frame(g, 236, 150, 206, 122, 28, 13);
    frame(g, 788, 316, 226, 122, 28, 13);
  }],
  [0.85, GLOW, g => {
    g.lineCap = g.lineJoin = 'round';
    path(g, 20, [282, 212], [308, 238], [350, 186]);
  }],
  [0.85, WHITE, g => {
    pill(g, 376, 190, 36, 14);
    pill(g, 376, 218, 36, 14);
    pill(g, 878, 356, 100, 16);
    pill(g, 878, 386, 64, 16);
  }],
  [0.85, AMBER, g => {
    // a heart
    g.beginPath();
    g.moveTo(834, 408);
    g.bezierCurveTo(786, 372, 806, 336, 834, 358);
    g.bezierCurveTo(862, 336, 882, 372, 834, 408);
    g.fill();
  }],
];

/* the full stack: a site and an app, and the database they both talk to */
const drum = (g, y) => {
  g.beginPath();
  g.ellipse(615, y, 112, 32, 0, Math.PI, 0, true);
  g.lineTo(727, y + 70);
  g.ellipse(615, y + 70, 112, 32, 0, 0, Math.PI);
  g.closePath();
  g.fill();
};
const stack = [
  [0, CYAN, g => {
    frame(g, 66, 176, 318, 236, 24, 14);
    path(g, 8, [66, 228], [384, 228]);
    frame(g, 906, 130, 172, 336, 34, 14);
  }],
  [0.08, WHITE, g => {
    pill(g, 100, 258, 116, 120, 14);
    pill(g, 238, 258, 112, 18);
    pill(g, 238, 292, 80, 18);
    pill(g, 936, 176, 112, 74, 14);
    pill(g, 936, 270, 112, 16);
    pill(g, 936, 302, 76, 16);
  }],
  [0.08, AMBER, g => {
    dot(g, 104, 203, 10);
    pill(g, 238, 348, 90, 30, 15);
    pill(g, 936, 396, 112, 32, 16);
  }],
  [0.3, CYAN, g => [150, 262, 374].forEach(y => drum(g, y))],
  [0.3, GLOW, g => {
    g.beginPath();
    g.ellipse(615, 134, 112, 32, 0, 0, 7);
    g.fill();
  }],
  [0.62, AMBER, g => [214, 326, 438].forEach(y => dot(g, 680, y, 10))],
  [0.62, WHITE, g => [214, 326, 438].forEach(y => pill(g, 550, y - 7, 70, 14))],
  // what goes back and forth
  [0.15, GLOW, g => {
    [410, 440, 470].forEach(x => dot(g, x, 294, 8));
    [786, 820, 854].forEach(x => dot(g, x, 294, 8));
  }],
];

/* his desk, for as long as the real one is on its way */
const wait = [
  [0, CYAN, g => {
    frame(g, 385, 70, 460, 290, 26, 15);
    g.lineCap = 'round';
    path(g, 16, [250, 500], [980, 500]);
    path(g, 13, [310, 508], [310, 590]);
    path(g, 13, [920, 508], [920, 590]);
  }],
  [-0.1, GREY, g => {
    pill(g, 594, 366, 42, 88, 4);
    pill(g, 530, 448, 170, 18);
  }],
  [0.1, WHITE, g => {
    pill(g, 430, 122, 150, 20);
    pill(g, 470, 168, 210, 20);
    pill(g, 470, 260, 120, 20);
  }],
  [0.1, GLOW, g => {
    pill(g, 600, 122, 90, 20);
    pill(g, 470, 214, 90, 20);
    pill(g, 430, 306, 60, 20);
  }],
  [0.1, AMBER, g => pill(g, 580, 214, 150, 20)],
  // a mug
  [0.35, AMBER, g => {
    pill(g, 800, 418, 66, 70, 12);
    g.lineWidth = 11;
    g.beginPath();
    g.arc(868, 450, 20, -Math.PI / 2, Math.PI / 2);
    g.stroke();
  }],
];

export const DRAWINGS = { web, app, stack, wait };
