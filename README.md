# LCD Lab

A browser game that teaches students how to find the **least common denominator (LCD) of rational expressions**, building up from colored shapes to adding real fractions.

Every level shows two or three boxes with some pieces already locked inside. Students add pieces until **every box holds the same set, using as few pieces as possible**. That smallest matching set is the LCD.

## The four stages

| Levels | Stage | What students do |
|---|---|---|
| 1–6 | Shapes | Match boxes of colored shapes. No algebra yet. |
| 7–12 | Factors | The same puzzle, with factor tiles such as (x+1) and (x−2). Repeated factors show as exponents, e.g. (x+1)². |
| 13–16 | Factoring | Some boxes hold a polynomial. Students tap it and type its factors. A correct answer splits the polynomial into colored factor tiles. |
| 17–20 | Rational expressions | Each box is a denominator in a sum of fractions. Once the LCD is built, the game shows the full worked addition, step by step. |

When a level is cleared, each box shows what it was missing (for example "× (x−1)"). That is the factor students multiply that fraction by when they rewrite it over the LCD.

### Worked steps (levels 17–20)

1. Given
2. Factor the denominators
3. Multiply each fraction by what its denominator was missing from the LCD
4. Combine as one fraction
5. Expand any squared factors (only when needed)
6. Distribute
7. Combine like terms

Each factor keeps its tile color through every step, so students can follow where it came from.

## Features

- **Drag or tap:** drag pieces from the tray into a box, or tap a piece and then tap a box. Tap or drag out a piece you added to take it back.
- **Hints as you play:** for example "Box 2 has more (x+1) than it needs."
- **Factoring checker:** accepts any correct order and exponents like `(x-2)^2`. A wrong answer gets feedback such as "those multiply to x²+4x+3". After two misses, a hint appears.
- **Shapes and colors:** each piece type has its own color, and in stage 1 also its own shape, for students with color blindness.
- **Light and dark mode:** a toggle in the header, remembered per browser.
- **Works on phones, tablets and Chromebooks:** mouse, touch and pen are all supported, and the boxes stay side by side on small screens.
- **Teacher conveniences:** a level menu, progress saved in the browser, and direct links to a level such as `index.html#level-13`.

## Running it

There is no build step. It is plain HTML, CSS and JavaScript.

- **Locally:** open `index.html` in a browser, or serve the folder with a local server such as VS Code's Live Server.
- **p5.js web editor:** upload all the files below to the top level of the sketch, next to `index.html`.
- **GitHub Pages:** enable Pages for the repo and point it at the folder that contains `index.html`.

An internet connection is required: KaTeX (math display) and MathLive (math input) load from a CDN. If MathLive can't load, the factoring popup falls back to a plain text box, which is still graded.

## Files

| File | Purpose |
|---|---|
| `index.html` | Page layout and popups. Loads the libraries and scripts. |
| `style.css` | All styling, including light and dark themes. |
| `levels.js` | Every level's data. Edit this file to add or change levels. |
| `algebra.js` | A small polynomial toolkit: parsing, multiplying and checking factorizations. |
| `game.js` | Rendering, dragging, game rules and the worked steps. |
| `favicon.svg`, `favicon-32.png` | Browser-tab icon (SVG, with a PNG fallback). |
| `apple-touch-icon.png` | Icon for "Add to Home Screen" on iPhone and iPad. |
| `icon-192.png`, `icon-512.png`, `manifest.webmanifest` | App icon and settings, so Chromebooks and Android can install the game like an app. |

## Adding or editing levels

All level data lives in `levels.js`. Each level lists the pieces that start locked in each box:

```js
// Factor pieces: "x+1", "x-2", "2x+3", "x", or a prime number like "2"
{ stage: 1, tray: FIVE, boxes: [['x+1'], ['x+1', 'x-2']] },

// A polynomial students must factor first, given by its factors (shown expanded as x²+2x−3)
{ stage: 2, tray: [], boxes: [[{ p: ['x+3', 'x-1'] }], ['x+3']] },

// Rational expressions: a numerator and sign for each box's fraction
{ stage: 3, tray: [], boxes: [[{ p: ['x+1', 'x-1'] }], ['x+1']],
  fracs: [{ num: '3' }, { num: '2', op: '+' }] },
```

- `stage` picks the stage (0 = Shapes, 1 = Factors, 2 = Factoring, 3 = Rational expressions).
- `tray` lists the pieces students can drag in. Factor tiles revealed by factoring are added to the tray automatically.
- Write factors with a positive `x` term, e.g. `x-2` rather than `2-x`. Numbers should be primes, so 6 is written as `'2', '3'`.

## How answers are checked

`algebra.js` parses the student's answer, either typed or from MathLive, and multiplies it out. It then compares the result with the target polynomial coefficient by coefficient. An answer is accepted only if:

- the product matches the polynomial,
- every factor is linear with no common factor left (so `(2x-4)` is flagged), and
- each factor is written with a positive `x` term (so `(2-x)` is flagged).

## Libraries

- [KaTeX](https://katex.org/) 0.16.22: math rendering
- [MathLive](https://cortexjs.io/mathlive/) 0.111.4: math input with an on-screen keyboard
- [Lexend](https://fonts.google.com/specimen/Lexend) from Google Fonts
