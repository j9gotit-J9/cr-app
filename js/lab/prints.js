// Official card-art fingerprints for the cards in a match: from the data update (data.prints) when present,
// otherwise straight from Supercell's picture server if the browser is allowed to read the pixels.
import { unpackPrint, printFromImage } from './hands.js';

const CACHE = 'cr-cardprints-v1';
const readCache = () => { try { return JSON.parse(localStorage.getItem(CACHE)) || {}; } catch { return {}; } };
const writeCache = (o) => { try { localStorage.setItem(CACHE, JSON.stringify(o)); } catch { /* full or private mode */ } };

function fromUrl(url) {
  return new Promise((res) => {
    const img = new Image(); img.crossOrigin = 'anonymous';
    const t = setTimeout(() => res(null), 6000);
    img.onload = () => { clearTimeout(t); try { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const x = c.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height); res(printFromImage(d.data, c.width, c.height)); } catch { res(null); } };   // a refused (tainted) image throws here
    img.onerror = () => { clearTimeout(t); res(null); };
    img.src = url;
  });
}

/** -> { prints: { name: [fingerprint, ...] }, source: { name: 'update' | 'live' | 'none' } } */
export async function printsFor(names, data) {
  const out = {}, src = {}, cache = readCache(); let dirty = false;
  const { packPrint } = await import('./hands.js');
  for (const n of names) {
    const packed = data?.prints?.[n];
    if (packed && Object.keys(packed).length) { out[n] = Object.values(packed).map(unpackPrint); src[n] = 'update'; continue; }
    const ic = data?.icons?.[n] || {}, list = [];
    for (const k of ['m', 'e', 'h']) {
      const url = ic[k]; if (!url) continue;
      if (cache[url]) { list.push(unpackPrint(cache[url])); continue; }
      const fp = typeof document !== 'undefined' ? await fromUrl(url) : null;
      if (fp) { list.push(fp); cache[url] = packPrint(fp); dirty = true; }
    }
    if (list.length) { out[n] = list; src[n] = 'live'; } else src[n] = 'none';
  }
  if (dirty) writeCache(cache);
  return { prints: out, source: src };
}
