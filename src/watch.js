// Notices when the phone has closed the page from under the player (it does that when memory is short, and then loads it again). The game then goes on in the world one was in or on
// the way to, in a lighter version. What happened is kept for whoever looks for it: the address with #log shows it.
const KEY = 'sofie-run', LOG = 'sofie-log', read = (s, k) => { try { return JSON.parse(s.getItem(k)); } catch { return null; } }, write = (s, k, v) => { try { s.setItem(k, JSON.stringify(v)); } catch { /* private mode: it simply cannot remember */ } };
const last = read(sessionStorage, KEY), now = Date.now(), fell = !!last?.open, again = fell && now - last.fell < 90e3 ? last.times + 1 : 1; // `open` is taken away whenever one leaves by oneself
const run = { open: true, mode: 'arena', doing: 'start', trips: 0, fell: fell ? now : last?.fell || 0, times: fell ? again : last?.times || 0, light: fell || !!last?.light };
if (fell) { const log = read(localStorage, LOG) || []; log.push({ at: new Date(now).toISOString(), mode: last.mode, doing: last.doing, trips: last.trips, light: !!last.light, screen: `${innerWidth}x${innerHeight}@${devicePixelRatio}`, on: navigator.userAgent }); write(localStorage, LOG, log.slice(-8)); }
const keep = (open = !document.hidden) => write(sessionStorage, KEY, { ...run, open }); keep();
addEventListener('pagehide', () => keep(false)); addEventListener('pageshow', () => keep()); document.addEventListener('visibilitychange', () => keep());
if (location.hash === '#log') { const e = document.createElement('pre'); e.style.cssText = 'position:fixed;inset:0;z-index:99;margin:0;padding:16px;overflow:auto;background:#1c0e4c;color:#fff;font:13px/1.5 ui-monospace,monospace;white-space:pre-wrap;user-select:text'; e.textContent = JSON.stringify(read(localStorage, LOG) || [], null, 1); document.body.append(e); }
export const watch = {
  /** Where to go on after a fall; null after an ordinary start, or when it keeps falling there. */ resume: fell && again < 3 ? last.mode : null,
  /** Has it fallen in this visit? Then everything is drawn a little simpler. */ light: run.light,
  /** Told before and after every journey. */
  at(mode, doing) { if (doing === 'journey') run.trips++; Object.assign(run, { mode, doing }); keep(); },
};
