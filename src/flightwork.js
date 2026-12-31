// The journey between two worlds, drawn beside the page (see flight.js).
import { makeFlight } from './flight.js';
let flight = null; const frame = self.requestAnimationFrame ? (f) => self.requestAnimationFrame(f) : (f) => setTimeout(f, 16), unframe = self.cancelAnimationFrame ? (n) => self.cancelAnimationFrame(n) : clearTimeout;
onmessage = ({ data: [what, x] }) => { if (what === 'canvas') { flight = makeFlight(x, frame, unframe); postMessage(flight ? 'yes' : 'no'); return; } flight?.[what](x); if (what === 'open') postMessage('open'); };
