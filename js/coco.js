// What only the Coco theme has: Coco, a liver and tan dachshund who walks along
// the budget bar. The layout is in css/coco.css, and the stickers are in js/mascots.js.

import { state } from './store.js';

export const isCoco = () => state.theme === 'coco';

const [LIVER, DARK, TAN, CREAM, NOSE, GOLD] = ['#5a321e', '#43230f', '#dfa46a', '#fbeedb', '#1f110b', '#fcb643'];

// Each part is [path, color, line width]. Without a width the path is filled.
const farLeg = (x) => [`M${x} 47 h9.500 v14 a4.700 4.700 0 0 1 -9.500 0z`, DARK];
const nearLeg = (x) => [`M${x} 44 h14 v18 h-14z`, LIVER];
const paw = (x, w) => [`M${x} 57 h${w} a5.500 5.500 0 0 1 0 11 h-${w} a5.500 5.500 0 0 1 0 -11z`, TAN];

const LEGS = {
  stand: [
    ['tail', [['M17 37 C10 34 5.500 25 6.500 14.500', LIVER, 6.5]]],
    ['leg-b', [farLeg(32), farLeg(80)]],
    ['leg-a', [nearLeg(18), nearLeg(68), paw(22, 8.5), paw(71.5, 8.5)]],
  ],
  lie: [
    ['tail', [['M17 60 C10 62 5 60 2 55', LIVER, 6.5]]],
    ['leg-a', [paw(22, 16), paw(84, 20)]],
  ],
};
const BODY = ['body', [
  ['M27 27 H78 C88 27 92 36 91.500 44 C91 53 85 57.500 77 57.500 H27 C18.500 57.500 13 51.500 13 42.500 C13 33 18.500 27 27 27z', LIVER],
  ['M79 42 C86 39 92 42 91 48.500 C90 55.500 84 59 78.500 57.500 C75 53 75 45 79 42z', TAN],
  ['M79 40.500 C84 43.500 91 43.500 96.500 40.500', GOLD, 3.4],
  ['M91 43 a3.300 3.300 0 1 0 0.1 0z', GOLD],
]];
const HEAD = ['head', [
  ['M77 34 C76 18 84 8 96 7.500 C106 7.200 112 13 115 18.500 C118 19.500 122 20 122.500 24 C123 30 118 34 112 35.500 C106 37.500 101 39.500 96 41 C88 44 78 42 77 34z', LIVER],
  ['M95.500 40.500 C93.500 33 96 27.500 102 26.500 C108 25.500 113 25 119 25.500 C122 28 118.500 33 112 35.500 C106 37.500 101 39.500 95.500 40.500z', TAN],
  ['M117 18.700 C121 18.200 124 20.700 123.300 23.600 C122.500 26.600 117.500 26.800 115.300 24 C113.800 21.500 114.500 19.200 117 18.700z', NOSE],
  ['M101 12.200 a2.200 2.200 0 1 0 0.1 0z', TAN],
]];
const GLAD = ['eye', [['M98.800 21.300 C99.800 18 103.800 17.800 105.200 20.800', NOSE, 1.9]]];
const OPEN = ['eye', [['M102 16.500 a3.200 3.200 0 1 0 0.1 0z', NOSE], ['M103.100 17.500 a1.100 1.100 0 1 0 0.1 0z', '#ffffff']]];
const SHUT = ['eye', [['M98.800 19.500 C99.800 22.500 103.800 22.700 105.200 19.800', NOSE, 1.9]]];
const SMILE = ['mouth', [['M107.500 30.300 C109.500 33 113.500 32.800 115.500 29.800', NOSE, 1.6]]];
const FROWN = ['mouth', [['M107.500 32.500 C109.500 30.300 113 30.300 115 31.800', NOSE, 1.6]]];
const EAR = ['ear', [['M88 9.500 C79 10 71.500 20 71.500 30 C71.500 38 77.500 42 83 38.500 C89.500 34 93.500 22 92.500 14 C92 10.500 90.500 9.300 88 9.500z', DARK]]];

// `drop` lowers everything but the legs, for lying down.
const POSES = {
  happy: { legs: LEGS.stand, rest: [BODY, HEAD, GLAD, SMILE, EAR], drop: 0 },
  worried: { legs: LEGS.lie, rest: [BODY, HEAD, OPEN, FROWN, EAR], drop: 10 },
  asleep: { legs: LEGS.lie, rest: [BODY, HEAD, SHUT, SMILE, EAR], drop: 10 },
};

const EDGE = 4.6; // the cream outline, drawn first and underneath

export function cocoSvg(mood) {
  const { legs, rest, drop } = POSES[mood];
  const path = (edge) => ([d, color, width]) => {
    const stroke = edge ? CREAM : width ? color : 'none';
    return `<path d="${d}" fill="${width ? 'none' : edge ? CREAM : color}" stroke="${stroke}" stroke-width="${(width || 0) + (edge ? EDGE : 0)}"/>`;
  };
  const layer = (edge) => {
    const group = ([name, parts]) => `<g class="coco-${name}">${parts.map(path(edge)).join('')}</g>`;
    return `${legs.map(group).join('')}<g transform="translate(0 ${drop})">${rest.map(group).join('')}</g>`;
  };
  const extra = mood === 'asleep' ? '<g class="coco-snore" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M108 11 h5 l-5 6 h5"/><path d="M117 3 h6 l-6 7 h6"/></g>'
    : '<path class="coco-dash" fill="none" stroke="currentColor" stroke-width="2.600" d="M-17 34 h10 M-25 43 h16"/>';
  return `<svg class="dog" viewBox="-3 4 129 66" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">${layer(true)}${layer(false)}${extra}</svg>`;
}
