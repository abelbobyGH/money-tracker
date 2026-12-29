// Hands a photo of a bill to js/reader.js, which reads it on the phone in the background.

let worker = null;
let giveUp = null;
let turn = 0; // goes up when a photo is stopped or another one starts

export function stopReading() {
  turn += 1;
  worker?.terminate(); // frees the memory the models take, too
  worker = null;
  giveUp?.(null);
  giveUp = null;
}

// A copy of the photo to look at while checking the items.
function preview(bitmap) {
  const scale = Math.min(1, 1100 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas;
}

// Resolves with the bill's lines of text, or null if stopped. `onStep` hears how far along
// it is: 'load' (only slow the first time), 'find' or 'read'. `onPicture` gets the preview.
export async function readPhoto(file, { onStep, onPicture }) {
  stopReading();
  const mine = turn;
  if (!('OffscreenCanvas' in window)) throw new Error('This browser is too old to read pictures. Paste or type the text instead.');
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('That file could not be opened as a picture.');
  }
  if (mine !== turn) { bitmap.close(); return null; } // stopped while it was opening
  onPicture(preview(bitmap));
  return new Promise((resolve, reject) => {
    giveUp = resolve;
    const fail = (message) => { giveUp = null; stopReading(); reject(new Error(message)); };
    try {
      worker = new Worker(new URL('reader.js', import.meta.url), { type: 'module' });
    } catch {
      fail('This browser is too old to read pictures. Paste or type the text instead.');
      return;
    }
    worker.onerror = () => fail('The bill reader could not load. Check your internet connection and try again.');
    worker.onmessage = ({ data }) => {
      if (data.step === 'done') { giveUp = null; stopReading(); resolve(data.rows); }
      else if (data.step === 'failed') {
        fail(data.loaded ? 'The picture could not be read. Try again, or paste or type the text instead.'
          : 'The bill reader could not load. Check your internet connection and try again.');
      } else onStep(data);
    };
    worker.postMessage(bitmap, [bitmap]);
  });
}
