// Reads the text in a photo, in a worker so the app stays responsive. Two small models do the
// work on the phone: one finds the lines of text, the other reads each of them. Both are from
// PaddleOCR and run on ONNX Runtime. See reader/README.md. js/scan.js talks to this file.

import * as ort from '../reader/ort.wasm.min.mjs';

const at = new URL('../reader/', import.meta.url).href;
const FILES = { wasm: ['ort-wasm-simd-threaded.wasm', 11210254], find: ['find.onnx', 2429873], read: ['read.onnx', 7830888] };
const ALL = Object.values(FILES).reduce((n, [, size]) => n + size, 0);

let finder;
let reader;
let letters;

// Loads a file and reports progress. After the first time it comes from the app's own copy.
async function load([name, size], progress) {
  const response = await fetch(at + name);
  if (!response.ok) throw new Error(`Could not load ${name}`);
  const bytes = new Uint8Array(size);
  let got = 0;
  const stream = response.body.getReader();
  for (;;) {
    const { done, value } = await stream.read();
    if (done) break;
    if (got + value.length > size) throw new Error(`${name} is not the file expected`);
    bytes.set(value, got);
    got += value.length;
    progress(value.length);
  }
  if (got !== size) throw new Error(`${name} did not load fully`);
  return bytes;
}

let ready = null;
function start() {
  ready ||= (async () => {
    let sofar = 0;
    const progress = (n) => { sofar += n; postMessage({ step: 'load', done: sofar / ALL }); };
    const [wasm, find, read, text] = await Promise.all([
      load(FILES.wasm, progress), load(FILES.find, progress), load(FILES.read, progress),
      fetch(`${at}letters.txt`).then((r) => { if (!r.ok) throw new Error('Could not load letters.txt'); return r.text(); }),
    ]);
    ort.env.wasm.wasmPaths = at;
    ort.env.wasm.wasmBinary = wasm.buffer;
    ort.env.wasm.numThreads = 1; // more needs headers that GitHub Pages can't send
    ort.env.logLevel = 'error';
    letters = ['', ...text.replace(/\r/g, '').replace(/\n$/, '').split('\n'), ' '];
    finder = await ort.InferenceSession.create(find);
    reader = await ort.InferenceSession.create(read);
  })();
  ready.catch(() => { ready = null; }); // so a failed download can be tried again
  return ready;
}

// ---- finding lines ----

const MEAN = [0.485, 0.456, 0.406];
const SPREAD = [0.229, 0.224, 0.225];

function draw(source, width, height) {
  const canvas = new OffscreenCanvas(width, height);
  const c = canvas.getContext('2d', { willReadFrequently: true });
  c.imageSmoothingQuality = 'high';
  c.drawImage(source, 0, 0, width, height);
  return c.getImageData(0, 0, width, height);
}

async function findLines(picture, longest) {
  const scale = Math.min(1, longest / Math.max(picture.width, picture.height));
  const w = Math.max(32, Math.round(picture.width * scale / 32) * 32);
  const h = Math.max(32, Math.round(picture.height * scale / 32) * 32);
  const { data } = draw(picture, w, h);
  const input = new Float32Array(3 * w * h);
  for (let i = 0; i < w * h; i++) {
    // The model was trained on pictures with blue first.
    for (let c = 0; c < 3; c++) input[c * w * h + i] = (data[i * 4 + 2 - c] / 255 - MEAN[c]) / SPREAD[c];
  }
  const out = await finder.run({ [finder.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, h, w]) });
  return boxes(out[finder.outputNames[0]].data, w, h).map((b) => scaleBox(b, picture.width / w, picture.height / h));
}

const scaleBox = (b, x, y) => ({ ...b, points: b.points.map(([px, py]) => [px * x, py * y]) });

// Turns the map of "is this text?" into tilted boxes around each piece of text.
function boxes(map, w, h) {
  const seen = new Uint8Array(w * h);
  const found = [];
  const stack = new Int32Array(w * h);
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || map[s] < 0.3) continue;
    let top = 0;
    let sum = 0;
    let n = 0;
    const edge = new Map(); // the first and last dot in each row are enough for the outline
    stack[top++] = s;
    seen[s] = 1;
    while (top) {
      const p = stack[--top];
      const x = p % w;
      const y = (p - x) / w;
      sum += map[p];
      n++;
      const e = edge.get(y);
      if (!e) edge.set(y, [x, x]);
      else { if (x < e[0]) e[0] = x; if (x > e[1]) e[1] = x; }
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const q = p + dy * w + dx;
          if (x + dx < 0 || x + dx >= w || y + dy < 0 || y + dy >= h || seen[q] || map[q] < 0.3) continue;
          seen[q] = 1;
          stack[top++] = q;
        }
      }
    }
    if (n < 12 || sum / n < 0.55) continue;
    const dots = [...edge].flatMap(([y, [a, b]]) => [[a, y], [b + 1, y], [a, y + 1], [b + 1, y + 1]]);
    const box = tightest(hull(dots));
    if (Math.min(box.width, box.height) < 3) continue;
    // The model marks only the middle of each line, so the box is grown back to the full letters.
    const grow = (box.width * box.height * 1.6) / (2 * (box.width + box.height));
    found.push(corners({ ...box, width: box.width + 2 * grow, height: box.height + 2 * grow }));
  }
  return found;
}

function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => {
    const out = [];
    for (const q of list) {
      while (out.length > 1 && turn(out.at(-2), out.at(-1), q) <= 0) out.pop();
      out.push(q);
    }
    return out.slice(0, -1);
  };
  return [...half(p), ...half(p.reverse())];
}

// The smallest tilted rectangle around an outline.
function tightest(points) {
  let best = null;
  for (let i = 0; i < points.length; i++) {
    const [a, b] = [points[i], points[(i + 1) % points.length]];
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const [x, y] of points) {
      const u = x * cos + y * sin;
      const v = -x * sin + y * cos;
      x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v);
    }
    const area = (x1 - x0) * (y1 - y0);
    if (!best || area < best.area) {
      const [u, v] = [(x0 + x1) / 2, (y0 + y1) / 2];
      best = { area, angle, width: x1 - x0, height: y1 - y0, x: u * cos - v * sin, y: u * sin + v * cos };
    }
  }
  return best;
}

// The four corners from the top left, clockwise, with the angle kept within 45 degrees of level.
function corners({ x, y, width, height, angle }) {
  let [w, h, a] = [width, height, angle];
  while (a > Math.PI / 4) { a -= Math.PI / 2; [w, h] = [h, w]; }
  while (a <= -Math.PI / 4) { a += Math.PI / 2; [w, h] = [h, w]; }
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  const at2 = (u, v) => [x + u * cos - v * sin, y + u * sin + v * cos];
  return { points: [at2(-w / 2, -h / 2), at2(w / 2, -h / 2), at2(w / 2, h / 2), at2(-w / 2, h / 2)] };
}

// ---- reading lines ----

const HIGH = 48;
const average = (marks) => marks.reduce((n, [, sure]) => n + sure, 0) / Math.max(1, marks.length);

// The model was hardly shown the rupee sign, and reads it as a 2, a 7 or another sign. It is
// unsure when it does, while a real digit next to clear ones is never in doubt.
function rupee(marks) {
  const [[first, sure] = [], ...rest] = marks;
  const amount = /^\s?[1-9][\d,]*(\.\d\d)?$/.test(rest.map(([m]) => m).join(''));
  if (!amount || !/[27]|[^\d\p{L}\s(.-]/u.test(first)) return marks;
  return /\d/.test(first) && (sure > 0.85 || average(rest) < 0.93) ? marks : [['₹', sure], ...rest];
}
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// Cuts a tilted box out of the picture and lays it level, as numbers for the model.
function level(picture, { points: [a, b, , d] }) {
  const w = far(a, b);
  const h = far(a, d);
  const wide = Math.max(16, Math.min(2000, Math.round(HIGH * w / h)));
  const canvas = new OffscreenCanvas(wide, HIGH);
  const c = canvas.getContext('2d', { willReadFrequently: true });
  c.imageSmoothingQuality = 'high';
  const [ux, uy, vx, vy] = [(b[0] - a[0]) / wide, (b[1] - a[1]) / wide, (d[0] - a[0]) / HIGH, (d[1] - a[1]) / HIGH];
  const det = ux * vy - uy * vx;
  c.setTransform(vy / det, -uy / det, -vx / det, ux / det, (vx * a[1] - vy * a[0]) / det, (uy * a[0] - ux * a[1]) / det);
  c.drawImage(picture, 0, 0);
  return { wide, data: c.getImageData(0, 0, wide, HIGH).data };
}

async function readLines(picture, found, progress) {
  const order = found.map((box, i) => ({ i, ...level(picture, box) })).sort((a, b) => a.wide - b.wide);
  const out = new Array(found.length);
  for (let from = 0; from < order.length;) {
    // Lines of about the same length are read together, which is quicker.
    let to = from + 1;
    while (to < order.length && to - from < 6 && order[to].wide < order[from].wide * 1.25 + 24) to++;
    const some = order.slice(from, to);
    const wide = Math.max(...some.map((x) => x.wide), 48);
    const size = 3 * HIGH * wide;
    const input = new Float32Array(size * some.length);
    some.forEach((x, n) => {
      for (let y = 0; y < HIGH; y++) {
        for (let px = 0; px < x.wide; px++) {
          for (let c = 0; c < 3; c++) input[n * size + (c * HIGH + y) * wide + px] = x.data[(y * x.wide + px) * 4 + 2 - c] / 127.5 - 1;
        }
      }
    });
    const result = (await reader.run({ [reader.inputNames[0]]: new ort.Tensor('float32', input, [some.length, 3, HIGH, wide]) }))[reader.outputNames[0]];
    const [, steps, kinds] = result.dims;
    some.forEach((x, n) => {
      const marks = [];
      let before = 0;
      for (let t = 0; t < steps; t++) {
        const row = (n * steps + t) * kinds;
        let best = 0;
        for (let k = 1; k < kinds; k++) if (result.data[row + k] > result.data[row + best]) best = k;
        if (best && best !== before) marks.push([letters[best] ?? '', result.data[row + best]]);
        before = best;
      }
      out[x.i] = { text: rupee(marks).map(([m]) => m).join('').trim(), sure: average(marks) };
    });
    from = to;
    progress(to / order.length);
  }
  return out;
}

// ---- putting it together ----

const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];

function turned(picture, quarter) {
  const flip = quarter % 2;
  const canvas = new OffscreenCanvas(flip ? picture.height : picture.width, flip ? picture.width : picture.height);
  const c = canvas.getContext('2d');
  c.translate(canvas.width / 2, canvas.height / 2);
  c.rotate(quarter * Math.PI / 2);
  c.drawImage(picture, -picture.width / 2, -picture.height / 2);
  return canvas;
}

// How much lines of text slope at any point of the photo. It changes across a photo taken at an
// angle, or of a bill that curls, so it is fitted to the longer pieces: slope = a + b*x + c*y.
function slopeOf(pieces, size) {
  let long = pieces.filter((p) => p.w > p.h * 2.2).map((p) => ({
    x: p.x / size, y: p.y / size, slope: (p.points[1][1] - p.points[0][1]) / (p.points[1][0] - p.points[0][0]), weight: (p.w / p.h) ** 2,
  }));
  if (!long.length) return () => 0;
  const flat = middle(long.map((p) => p.slope));
  long = long.filter((p) => Math.abs(p.slope - flat) < 0.12);
  let at = () => flat;
  for (let round = 0; round < 3 && long.length > 7; round++) {
    // Least squares, with a little pull towards one slope for the whole photo.
    const m = [[1e-6, 0, 0, 0], [0, 1.5, 0, 0], [0, 0, 1.5, 0]];
    for (const p of long) {
      const v = [1, p.x - 0.5, p.y - 0.5];
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) m[i][j] += p.weight * v[i] * v[j];
        m[i][3] += p.weight * v[i] * (p.slope - flat);
      }
    }
    for (let i = 0; i < 3; i++) {
      for (let k = 0; k < 3; k++) {
        if (k === i) continue;
        const f = m[k][i] / m[i][i];
        for (let j = i; j < 4; j++) m[k][j] -= f * m[i][j];
      }
    }
    const [a, b, c] = m.map((row, i) => row[3] / row[i]);
    at = (x, y) => flat + a + b * (x / size - 0.5) + c * (y / size - 0.5);
    const off = long.map((p) => Math.abs(p.slope - at(p.x * size, p.y * size)));
    const limit = Math.max(0.008, 2.5 * middle(off));
    long = long.filter((_, i) => off[i] <= limit);
  }
  return at;
}

// Groups pieces of text into the bill's lines, each from left to right.
function intoRows(found, size) {
  const pieces = found.map((p) => ({ ...p, x: p.points.reduce((n, q) => n + q[0], 0) / 4, y: p.points.reduce((n, q) => n + q[1], 0) / 4 }));
  const slope = slopeOf(pieces, size);
  // Every piece slides along its line to the middle of the photo, where lines can be compared.
  for (const p of pieces) {
    let [x, y] = [p.x, p.y];
    const step = (size / 2 - p.x) / 12;
    for (let i = 0; i < 12; i++) { y += step * slope(x + step / 2, y); x += step; }
    p.line = y;
  }
  pieces.sort((a, b) => a.line - b.line);
  const rows = [];
  for (const p of pieces) {
    // The nearest line above that has room for this piece beside what is on it.
    let best = null;
    for (const row of rows.slice(-3)) {
      const off = Math.abs(p.line - row.reduce((n, q) => n + q.line, 0) / row.length) / Math.min(p.h, ...row.map((q) => q.h));
      const room = row.every((q) => Math.min(q.x + q.w / 2, p.x + p.w / 2) - Math.max(q.x - q.w / 2, p.x - p.w / 2) < p.h * 0.8);
      if (off < 0.55 && room && (!best || off < best.off)) best = { row, off };
    }
    if (best) best.row.push(p);
    else rows.push([p]);
  }
  return rows.map((row) => row.sort((a, b) => a.x - b.x).map((p) => p.text));
}

async function readPicture(bitmap) {
  const most = 2600;
  const scale = Math.min(1, most / Math.max(bitmap.width, bitmap.height));
  let picture = new OffscreenCanvas(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
  const c = picture.getContext('2d');
  c.imageSmoothingQuality = 'high';
  c.drawImage(bitmap, 0, 0, picture.width, picture.height);
  bitmap.close();

  postMessage({ step: 'find' });
  let found = await findLines(picture, 1280);
  // A photo taken sideways: its lines run up and down.
  const tall = found.filter(({ points: [a, b, , d] }) => far(a, d) > far(a, b) * 1.6).length;
  if (found.length > 3 && tall > found.length / 2) {
    picture = turned(picture, 1);
    found = await findLines(picture, 1280);
  }
  let read = await readLines(picture, found, (done) => postMessage({ step: 'read', done }));
  const sure = (list) => list.reduce((n, x) => n + x.sure, 0) / Math.max(1, list.length);
  if (found.length > 3 && sure(read) < 0.75) {
    const other = turned(picture, 2); // upside down
    const found2 = await findLines(other, 1280);
    const read2 = await readLines(other, found2, (done) => postMessage({ step: 'read', done }));
    if (sure(read2) > sure(read) + 0.05) [found, read] = [found2, read2];
  }
  const pieces = found.map((box, i) => ({ ...box, ...read[i], w: far(box.points[0], box.points[1]), h: far(box.points[0], box.points[3]) }))
    .filter((p) => p.text && p.sure > 0.5);
  return intoRows(pieces, picture.width);
}

onmessage = async ({ data }) => {
  try {
    await start();
    postMessage({ step: 'done', rows: await readPicture(data) });
  } catch (error) {
    postMessage({ step: 'failed', loaded: !!reader, message: String(error?.message || error) });
  }
};
