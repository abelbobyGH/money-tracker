// Locks a backup with a password: PBKDF2 turns the password into a key, and AES-GCM encrypts
// the text with it. Both are built into the browser. Nobody can open the file without the password.

const ROUNDS = 600000; // makes guessing slow; kept in the file so it can be raised later

const encode = (bytes) => {
  let text = '';
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
};
const decode = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

// The same letters can be typed in more than one way, and keyboards add stray spaces.
export const tidyPassword = (password) => password.normalize('NFC').trim();

async function keyFor(password, salt, rounds) {
  const typed = await crypto.subtle.importKey('raw', new TextEncoder().encode(tidyPassword(password)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, typed, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function lock(text, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFor(password, salt, ROUNDS), new TextEncoder().encode(text));
  return { rounds: ROUNDS, salt: encode(salt), iv: encode(iv), data: encode(new Uint8Array(data)) };
}

// The limit on rounds keeps a tampered file from freezing the phone.
export const isLock = (raw) => !!raw && typeof raw === 'object' && Number.isInteger(raw.rounds) && raw.rounds > 0 && raw.rounds <= 5000000
  && ['salt', 'iv', 'data'].every((key) => typeof raw[key] === 'string' && raw[key]);

// The text, or null if the password is wrong or the file has been changed.
export async function unlock({ rounds, salt, iv, data }, password) {
  try {
    const key = await keyFor(password, decode(salt), rounds);
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(iv) }, key, decode(data)));
  } catch {
    return null;
  }
}
