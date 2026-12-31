// The berries exactly as in the reference videos: cut out frame by frame (tools/berrycut.py), one full turn that loops.
// All eight share one small film, colours above and mattes below, that the graphics chip lays on cards facing the player.
import * as THREE from 'three';
import url from './assets/berries.mp4';

const PX = .00234, W = 320 * PX, H = 380 * PX, UP = 55 * PX; // a window of the film, and how far its middle lies above that of the berry
export function makeFilm() {
  const v = document.createElement('video'); v.muted = v.defaultMuted = v.loop = v.playsInline = true; v.preload = 'auto'; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1; v.src = url;
  v.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none;z-index:-1'; document.body.append(v);
  const map = new THREE.VideoTexture(v); map.colorSpace = THREE.NoColorSpace; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter;
  let wanted = true, asked = false; const play = () => { if (!wanted || asked || !v.paused || document.hidden) return; asked = true; v.play().catch(() => {}).finally(() => { asked = false; }); };
  // A phone that saves power only starts films at a touch
  for (const e of ['pointerup', 'touchend', 'click']) addEventListener(e, play, { capture: true, passive: true }); document.addEventListener('visibilitychange', () => (document.hidden ? v.pause() : play())); play();
  let had = false; const ready = () => had ||= v.readyState >= 2 && v.videoWidth > 0; // for good: while it starts over it has no new picture for a moment, but the last one stays
  const card = new THREE.PlaneGeometry(W, H).translate(0, UP, 0); card.boundingSphere = new THREE.Sphere(new THREE.Vector3(), .75); let next = 0;
  return {
    video: v,
    /** Casts the shadow only. */
    ghost: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
    ready: new Promise((ok) => { if (v.readyState >= 2) ok(); else for (const e of ['loadeddata', 'error']) v.addEventListener(e, ok, { once: true }); }),
    berry(i) {
      const m = new THREE.Mesh(card, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: map }, at: { value: new THREE.Vector2(i % 4 / 4, i < 4 ? .75 : .5) }, lean: { value: 0 }, zest: { value: i === 1 ? 1 : 0 } },
        vertexShader: 'uniform float lean;varying vec2 u;void main(){u=uv;float s=length(modelMatrix[0].xyz),a=sin(lean),b=cos(lean);vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=mat2(b,a,-a,b)*position.xy*s;gl_Position=projectionMatrix*p;}',
        // `zest`: the orange one is a dull brown in the film; its fruit is made bright orange, light and shade stay, the leaves too
        fragmentShader: `uniform sampler2D map;uniform vec2 at;uniform float zest;varying vec2 u;void main(){vec2 q=at+clamp(u,.006,.994)*.25;float a=smoothstep(.03,.97,texture2D(map,q-vec2(0.,.5)).g);if(a<.01)discard;vec3 c=texture2D(map,q).rgb;float k=c.r/.80,w=smoothstep(.42,.60,c.b);
          vec3 o=mix(vec3(1.,.43,.015)*pow(k,1.15),vec3(1.,.86,.66),w);gl_FragColor=vec4(mix(c,min(o,1.),zest*smoothstep(.02,.12,c.r-c.g)),a);}` }));
      m.renderOrder = 2.5; m.visible = false; return m;
    },
    /** Every frame in the grey world: keeps it running. Is there a picture? */
    run() { wanted = true; if (v.paused && performance.now() > next) { next = performance.now() + 1000; play(); } return ready(); },
    /** No berry near: it waits, and the last picture stays. */
    still() { wanted = false; if (!v.paused) v.pause(); return ready(); },
    rest() { wanted = false; v.pause(); },
  };
}
