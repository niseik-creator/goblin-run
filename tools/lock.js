// Locks the finished page: the game itself is encrypted with the code in the file .kode (which is never committed), and index.html asks for it.
// Without the code the browser has nothing to run. Every build passes through here; without the file there is no build.
import { readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { webcrypto as C, createHash } from 'node:crypto';

const ROUNDS = 600000;
const plain = (s) => s.toLowerCase().replace(/[^a-z0-9æøå]/g, '');
const form = `<form><label for="kode">Skriv koden</label><input id="kode" type="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go"><label class="keep"><input type="checkbox" checked> Husk mig</label><button>Spil</button><small role="alert"></small></form>`;
const style = `<style>
#start:not(.open) b { display: none; } #start.open form { display: none; }
#start form { display: grid; justify-items: center; gap: 12px; margin-top: 28px; font: 600 16px/1.3 ui-rounded, system-ui, sans-serif; color: #f0eae6; }
#start input[type=text] { width: 210px; box-sizing: border-box; padding: 12px 16px; border: 2px solid rgba(255,255,255,.3); border-radius: 16px; background: rgba(0,0,0,.2); color: #fff; font: 600 18px ui-rounded, system-ui, sans-serif; text-align: center; outline: none; -webkit-user-select: text; user-select: text; }
#start input[type=text]:focus { border-color: #e6dfdb; }
#start .keep { display: flex; align-items: center; gap: 9px; padding: 4px 8px; font-size: 15px; } #start .keep input { width: 21px; height: 21px; margin: 0; accent-color: #e6dfdb; }
#start.known form { visibility: hidden; }
#start button { width: 210px; padding: 12px; border: 0; border-radius: 16px; background: #e6dfdb; color: #4a423e; font: 700 17px ui-rounded, system-ui, sans-serif; }
#start small { min-height: 1.3em; font-size: 14px; color: #ffd2c4; }
@media (max-height: 480px) and (orientation: landscape) { #start form { margin: 0; } }
#start form.no input[type=text] { animation: no .35s; } @keyframes no { 25% { transform: translateX(-8px); } 75% { transform: translateX(8px); } }
</style>`;
/** Runs in the page. */
const gate = `(() => {
  const S = document.getElementById('start'), F = S.querySelector('form'), I = F.querySelector('#kode'), M = F.querySelector('.keep input'), W = F.querySelector('small'), at = new URL('FILE', document.baseURI).href, get = () => fetch(at).then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); }); let file = get(), busy = false; file.catch(() => {});
  // The code stays on this device only, and only if the player wants it to
  const NAME = 'goblin-kode', store = { get() { try { return localStorage.getItem(NAME); } catch { return null; } }, set(v) { try { v ? localStorage.setItem(NAME, v) : localStorage.removeItem(NAME); } catch { /* private mode */ } } };
  const open = async (code, known) => {
    if (busy) return; busy = true; W.textContent = ''; F.classList.remove('no'); let data;
    try { data = new Uint8Array(await file); } catch { file = get(); file.catch(() => {}); W.textContent = 'Ingen forbindelse. Prøv igen.'; if (known) I.value = code; S.classList.remove('known'); busy = false; return; }
    try {
      const base = await crypto.subtle.importKey('raw', new TextEncoder().encode((PLAIN)(code)), 'PBKDF2', false, ['deriveKey']), key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: data.slice(0, 16), iterations: ROUNDS }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.slice(16, 28) }, key, data.slice(28));
    } catch { S.classList.remove('known'); if (known) { store.set(null); W.textContent = 'Koden er skiftet. Skriv den nye.'; busy = false; return; } W.textContent = 'Forkert kode. Prøv igen.'; void F.offsetWidth; F.classList.add('no'); I.select(); busy = false; return; }
    if (!known) store.set(M.checked ? code : null); I.blur(); S.classList.add('open');
    const text = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    import(URL.createObjectURL(new Blob([text.replaceAll('import.meta.url', JSON.stringify(at))], { type: 'text/javascript' }))).catch((e) => { console.error(e); S.classList.remove('open'); W.textContent = 'Noget gik galt. Prøv at genindlæse siden.'; });
  };
  F.addEventListener('submit', (e) => { e.preventDefault(); if (I.value.trim()) open(I.value); });
  const q = new URLSearchParams(location.search).get('kode'); const kept = store.get(); if (q) open(q); else if (kept) { S.classList.add('known'); open(kept, true); }
})();`;

export default function lock() {
  return {
    name: 'lock', apply: 'build',
    async closeBundle() {
      if (!existsSync('.kode')) throw new Error('The file .kode with the code is missing');
      const code = plain(readFileSync('.kode', 'utf8')), page = 'dist/index.html'; let html = readFileSync(page, 'utf8'); const m = html.match(/\s*<script type="module"[^>]*src="\.\/(assets\/index-[^"]+\.js)"><\/script>/); if (!m || code.length < 4) throw new Error('lock: nothing to lock');
      const js = readFileSync('dist/' + m[1]), salt = createHash('sha256').update('goblin').update(js).digest().subarray(0, 16), iv = C.getRandomValues(new Uint8Array(12));
      const base = await C.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']), key = await C.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUNDS }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
      const out = Buffer.concat([salt, iv, Buffer.from(await C.subtle.encrypt({ name: 'AES-GCM', iv }, key, gzipSync(js, { level: 9 })))]), file = `assets/game-${createHash('sha256').update(out).digest('hex').slice(0, 10)}.bin`;
      writeFileSync('dist/' + file, out); rmSync('dist/' + m[1]);
      html = html.replace(m[0], () => '\n' + style).replace('<b></b></div>\n', () => `<b></b>${form}</div>\n`).replace('</body>', () => `<script>${gate.replace('FILE', file).replace('PLAIN', plain.toString()).replace('ROUNDS', ROUNDS)}</script>\n</body>`);
      if (!html.includes('<form>') || !html.includes('PBKDF2')) throw new Error('lock: the page has changed'); writeFileSync(page, html); console.log('locked:', file, out.length);
    },
  };
}
