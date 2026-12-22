// levels.js — all level data lives here. Add or edit levels without touching the game code.
//
// Each level has:
//   stage  — index into STAGES
//   boxes  — one array per box, listing the pieces that start (locked) inside it
//              shapes:      "A".."E"
//              factors:     "x+1", "x-2", "2x+3", "x", or a prime number like "2"
//              polynomials: { p: ["x+3", "x-1"] }  → shown expanded (x²+2x−3); students factor it
//   tray   — pieces students can drag in (factor pieces revealed by factoring are added automatically)
//   fracs  — (rational stage only) numerator and sign for each box's fraction

const STAGES = [
  {
    name: 'Shapes',
    goal: 'Make every box hold the same set of shapes, using the fewest shapes you can.',
  },
  {
    name: 'Factors',
    goal: 'Same idea, now with factors. Make every box hold the same factors, using as few as possible.',
  },
  {
    name: 'Factoring',
    goal: 'Some boxes hold a polynomial. Tap it and type its factors, then match the boxes.',
  },
  {
    name: 'Rational expressions',
    goal: 'Each box is a denominator. Build the least common denominator to add the fractions.',
  },
];

const SHAPES = ['A', 'B', 'C', 'D', 'E'];
const FIVE = ['x+1', 'x-1', 'x+2', 'x-2', 'x+3'];

const LEVELS = [
  // ----- Stage 1: shapes (your original levels 1–6) -----
  { stage: 0, tray: SHAPES, boxes: [['A'], []] },
  { stage: 0, tray: SHAPES, boxes: [['A'], ['D']] },
  { stage: 0, tray: SHAPES, boxes: [['B'], ['A', 'D']] },
  { stage: 0, tray: SHAPES, boxes: [['C'], ['E'], ['E']] },
  { stage: 0, tray: SHAPES, boxes: [['A', 'A', 'B'], [], ['B']] },
  { stage: 0, tray: SHAPES, boxes: [['A'], ['A', 'E'], ['B', 'E']] },

  // ----- Stage 2: factors (your original levels 7–12) -----
  { stage: 1, tray: FIVE, boxes: [['x+1'], ['x+1', 'x-2']] },
  { stage: 1, tray: FIVE, boxes: [['x+1', 'x+2'], ['x+1', 'x+3']] },
  { stage: 1, tray: FIVE, boxes: [['x+2'], ['x-1', 'x+3']] },
  { stage: 1, tray: FIVE, boxes: [['x+2', 'x+3'], [], ['x-1']] },
  { stage: 1, tray: FIVE, boxes: [['x-1', 'x+3'], ['x-1'], ['x+1', 'x+3']] },
  { stage: 1, tray: FIVE, boxes: [['x+1', 'x+1', 'x-2'], ['x+2'], ['x+1']] },

  // ----- Stage 3: factor first, then match -----
  { stage: 2, tray: [], boxes: [[{ p: ['x+3', 'x-1'] }], ['x+3']] },
  { stage: 2, tray: [], boxes: [[{ p: ['x+1', 'x-1'] }], [{ p: ['x+1', 'x+2'] }]] },
  { stage: 2, tray: [], boxes: [[{ p: ['x-2', 'x-2'] }], [{ p: ['x-2', 'x+3'] }], ['x+3']] },
  { stage: 2, tray: [], boxes: [[{ p: ['2', 'x-2', 'x+2'] }], [{ p: ['3', 'x+2'] }]] },

  // ----- Stage 4: rational expressions -----
  { stage: 3, tray: [], boxes: [[{ p: ['x+1', 'x-1'] }], ['x+1']],
    fracs: [{ num: '3' }, { num: '2', op: '+' }] },
  { stage: 3, tray: [], boxes: [[{ p: ['x+2', 'x+3'] }], [{ p: ['x-2', 'x+2'] }]],
    fracs: [{ num: 'x' }, { num: '4', op: '+' }] },
  { stage: 3, tray: [], boxes: [[{ p: ['x+1', 'x+1'] }], [{ p: ['x+1', 'x-1'] }], ['x-1']],
    fracs: [{ num: '1' }, { num: '5', op: '+' }, { num: '2', op: '-' }] },
  { stage: 3, tray: [], boxes: [[{ p: ['x', 'x+2'] }], [{ p: ['3', 'x+2'] }]],
    fracs: [{ num: '5' }, { num: '1', op: '+' }] },
];
