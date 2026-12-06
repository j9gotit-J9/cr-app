// Browser-side decryption of data/analytics.enc (format CRA3).
// Layout: "CRA3" | salt16 | iv12 | tag16 | ciphertext. WebCrypto wants ciphertext+tag together.
// WHY PBKDF2: browsers have no scrypt; PBKDF2-SHA256 is built into WebCrypto.
// The same file is used by the Node tests, so what is tested is what the phone runs.
const ITER = 600000;

export async function decryptAnalytics(bytes, passphrase) {
  const buf = new Uint8Array(bytes);
  const magic = new TextDecoder().decode(buf.subarray(0, 4));
  if (magic !== 'CRA3') throw new Error('Unsupported data format: ' + magic);
  const salt = buf.subarray(4, 20), iv = buf.subarray(20, 32), tag = buf.subarray(32, 48), body = buf.subarray(48);
  const subtle = globalThis.crypto.subtle;
  const base = await subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  const key = await subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const joined = new Uint8Array(body.length + tag.length);
  joined.set(body, 0); joined.set(tag, body.length);
  let plain;
  try { plain = await subtle.decrypt({ name: 'AES-GCM', iv }, key, joined); }
  catch { throw new Error('Wrong password'); }
  const stream = new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'));
  return JSON.parse(await new Response(stream).text());
}
