// Draws the journey between two worlds (see vortex.js) on one canvas of the size of the screen, with plain WebGL. It runs in a worker of its own (flightwork.js),
// so that it stays smooth while the page is busy building a world, and it needs little memory: the wall of the whirl is one small picture, rolled out flat.
// Every place on the screen looks up how far out it is (in rounds: each Q times larger than the one before) and at what angle, so the whirl is endless and sharp everywhere.
export const COLS = 5, ROWS = 4, W = 288, H = 352, OPEN = 1150; // the sheet of the one who flies; ms: how long the light takes to open
const Q = 1.5, OUT = .62, HOME = -.16, LAP = 560, SLOW = 1300, TAU = Math.PI * 2, { sin, cos, min, max, floor, PI } = Math;
const INKS = { course: [[1, .26, .66], [1, .80, .42], [.36, .10, .66]], studio: [[.10, .78, .80], [.86, .96, .50], [.13, .20, .52]], arena: [[.62, .34, .86], [1, .74, .34], [.10, .06, .30]] };
const hex = (h) => [h >> 16, h >> 8 & 255, h & 255].map((v) => v / 255);
/** Behind the whirl, from the middle outwards; and the light in front of it: two colours. */
const DEEP = { course: [0xfff8f0, 0xffc2ea, 0xa13fd0, 0x3a1070], studio: [0xfbfff4, 0xa8f5e4, 0x1c8fa8, 0x123064], arena: [0xfffaf0, 0xffdf9c, 0x7b46b4, 0x1c0e4c] }, GLOW = { course: [0xfff0fa, 0xffb0e8], studio: [0xf4fff4, 0x96f4e2], arena: [0xfff8e2, 0xffd68c] };

const NOISE = `precision highp float;const float TAU=6.2831853;`;
/** The wall, rolled out: `q.x` once round, `q.y` one round outwards. Both ends fit together. */
const WALL = `${NOISE}varying vec2 q;uniform vec3 a,b,c;uniform float kind;
  float h2(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
  float vn(vec2 q,vec2 m){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);vec2 e=vec2(1.,0.);return mix(mix(h2(mod(i,m)),h2(mod(i+e.xy,m)),f.x),mix(h2(mod(i+e.yx,m)),h2(mod(i+e.xx,m)),f.x),f.y);}
  float sparks(vec2 q,vec2 m,float share,vec2 k){vec2 i=floor(q),f=fract(q)-.5;float n=h2(mod(i,m)+.5),r=h2(mod(i,m)+9.5);f-=vec2(r-.5,fract(r*7.)-.5)*.5;vec2 d=f*k;return step(1.-share,n)*exp(-dot(d,d))*(.4+.6*fract(n*77.));}
  void main(){float v=q.x,u=q.y;
    if(kind>1.5){float s=sparks(vec2(v*26.,u*2.),vec2(26.,2.),.30,vec2(13.,3.2))+.8*sparks(vec2(v*44.+.5,u*3.),vec2(44.,3.),.22,vec2(11.,3.));gl_FragColor=vec4(mix(vec3(1.,.86,.96),vec3(1.,.93,.70),step(.5,fract(v*13.)))*s,s*.85);return;}
    if(kind>.5){ // rings of light, one behind the other, with rays between them
      float n=vn(vec2(v*9.,u*2.),vec2(9.,2.))*.65+vn(vec2(v*24.,u*4.),vec2(24.,4.))*.35,f=fract(u+.05*sin(v*TAU*3.)+(n-.5)*.10),d=min(f,1.-f),ray=pow(vn(vec2(v*34.,0.),vec2(34.,1.)),2.);
      vec3 k=c*(.55+1.1*n)+a*(.16+.55*pow(n,3.))+a*ray*.30+b*(exp(-pow(d/.030,2.))*(.75+.5*n)+exp(-d*9.)*.36)*(.55+.6*n);
      k+=vec3(1.,.96,.88)*(sparks(vec2(v*60.,u*6.),vec2(60.,6.),.16,vec2(7.,7.))+1.1*sparks(vec2(v*30.,u*3.),vec2(30.,3.),.12,vec2(9.,9.)));gl_FragColor=vec4(min(k,vec3(1.)),1.);return;}
    float w=vn(vec2(v*10.,u*2.),vec2(10.,2.))*.6+vn(vec2(v*22.,u*4.),vec2(22.,4.))*.3+vn(vec2(v*46.,u*8.),vec2(46.,8.))*.1; // soft clouds that make the arms uneven
    float ph=v*5.+u*1.+.13*sin((v*3.+u)*TAU)+.09*sin((v*4.-u)*TAU+1.)+.05*sin((v*9.+u)*TAU+2.),f=fract(ph),fold=.5+.5*sin((v*5.-u*1.)*TAU+w*5.);
    float band=smoothstep(.0,.16,f)*(1.-smoothstep(.42,.66,f)),line=exp(-pow((f-.76)/.050,2.)),thin=exp(-pow((f-.90)/.022,2.)),gloss=exp(-pow((f-.20)/.055,2.));
    vec3 k=mix(c*(.55+.8*w),a*(.55+.75*fold*w+.25*fold),band);k=mix(k,b*(.80+.45*w),line*(.45+.5*w));k=mix(k,b,thin*.45);k+=mix(a,vec3(1.),.6)*gloss*(.10+.34*w*fold);
    k+=mix(a,b,.4)*pow(vn(vec2(v*16.+3.,u*2.),vec2(16.,2.)),4.)*.8;k+=vec3(1.,.95,.9)*(sparks(vec2(v*70.,u*7.),vec2(70.,7.),.10,vec2(6.,6.))*.9+sparks(vec2(v*38.,u*4.),vec2(38.,4.),.10,vec2(9.,3.))*.9);
    gl_FragColor=vec4(min(k,vec3(1.)),1.);}`;
const FULL = 'attribute vec2 p;varying vec2 q;void main(){q=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
/** `px`: the size of the picture; `mid`: where the end of the whirl is, `R`: its radius there, both in points of the picture. `far`, `near`: rounds and turn of the two clouds of sparks. */
const POLAR = `${NOISE}varying vec2 q;uniform vec2 px,mid;uniform float R,all;const float L=${Math.log(Q).toFixed(6)};vec2 e;float r,u0,an;
  void place(){e=q*px-mid;r=length(e)/R;u0=log(max(r,1e-4))/L;an=atan(e.y,e.x);}
  vec4 dust(sampler2D t,vec2 k){return texture2D(t,vec2((an-k.y-${OUT.toFixed(2)}*(u0-k.x))/TAU,u0-k.x))*smoothstep(.05,.16,r);}`;
const BACK = `${POLAR}uniform sampler2D wall,sand;uniform vec3 deep[4],glow[2];uniform vec4 way;uniform vec2 far,shine;uniform float dusk,M,m;
  void main(){place();float g=length(e)/M; vec3 d=mix(mix(mix(deep[0],deep[1],smoothstep(.027,.072,g)),deep[2],smoothstep(.072,.18,g)),deep[3],smoothstep(.18,.315,g)); vec4 o=vec4(d,1.)*dusk;
    float x=smoothstep(.055,.125,r/way.w); vec4 w=vec4(texture2D(wall,vec2((an-way.y-way.z*(u0-way.x))/TAU,u0-way.x)).rgb,1.)*x; o=w+o*(1.-x); vec4 f=dust(sand,far); o=f+o*(1.-f.a);
    float l=length(e)/(m*.48*shine.x),h=l<.4?mix(1.,.55,smoothstep(.1,.4,l)):l<.68?mix(.55,.16,(l-.4)/.28):.16*max(0.,(1.-l)/.32); vec3 k=mix(vec3(1.),mix(glow[0],glow[1],smoothstep(.2,.42,l)),smoothstep(.1,.2,l)); h*=shine.y; o=vec4(k*h,h)+o*(1.-h);
    gl_FragColor=o*all;}`;
const FRONT = `${POLAR}uniform sampler2D sand;uniform vec2 near;void main(){place();gl_FragColor=dust(sand,near)*.9*all;}`;
const FLYER_V = 'attribute vec2 p;varying vec2 c;uniform mat3 m;void main(){c=p*1.12;gl_Position=vec4((m*vec3(c,1.)).xy,0.,1.);}';
const FLYER = `precision highp float;varying vec2 c;uniform sampler2D sheet;uniform vec2 cell;uniform float all;void main(){vec4 t=vec4(0.);if(abs(c.x)<.995&&abs(c.y)<.995)t=texture2D(sheet,(cell+vec2(c.x,-c.y)*.5+.5)/vec2(${COLS}.,${ROWS}.));
  float s=.42*max(0.,1.-length(c)/1.12);gl_FragColor=(t+vec4(vec3(.157,.024,.275)*s,s)*(1.-t.a))*all;}`;

const mix = (a, b, t) => a + (b - a) * t;
/** The usual curve through (0,0) and (1,1) with two handles. */
const bezier = (a, b, c, d) => (x) => { let lo = 0, hi = 1, t = x; for (let i = 0; i < 18; i++) { t = (lo + hi) / 2; const X = 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * c + t ** 3; if (X < x) lo = t; else hi = t; } return 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * d + t ** 3; };
const line = (t) => t, wave = bezier(.42, 0, .58, 1);
/** Rows of [when, ease, ...values]: what holds at `t`. The ease belongs to the way to the next row. */
const between = (rows, t) => { if (t <= rows[0][0]) return rows[0].slice(2); for (let i = 1; i < rows.length; i++) if (t < rows[i][0]) { const a = rows[i - 1], b = rows[i], k = (a[1] || line)((t - a[0]) / (b[0] - a[0])); return a.slice(2).map((v, j) => mix(v, b[j + 2], k)); } return rows.at(-1).slice(2); };
// The one who flies: [when, ease, how far down (share of the height), size, turn (degrees), how solid]
const COME = [[0, null, .75, 2.5, 0, 0], [.35, bezier(.2, .7, .3, 1), .30, 1.6, 0, 1], [1, null, 0, 1, 0, 1]], DEPTH = [[0, null, -.04, .10, -200, 0], [.15, bezier(.3, .5, .3, 1), -.03, .16, -150, 1], [1, null, 0, 1, 0, 1]]; // out of the depth, turning once
const INTO = [[0, null, 0, 1, 0, 1], [.16, bezier(.5, 0, .8, .6), .02, 1.06, 0, 1], [.50, null, -.01, .24, 0, 1], [.60, null, -.01, .12, 0, 0]], OVER = [[0, null, 0, 1, 0, 1], [.14, bezier(.5, 0, .8, .6), -.01, .94, 0, 1], [.42, null, -.46, 2.6, 0, 1], [.52, null, -.95, 3.6, 0, 0]]; // over our heads
const LIGHT = [[0, null, 1, 1], [.22, bezier(0, 0, .58, 1), 1.7, 1], [.70, null, 3.4, 0]], TURN = 1350;

export function makeFlight(canvas, frame, unframe) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl) return null;
  const make = (v, f) => { const p = gl.createProgram(), U = {}; for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) console.warn('flight', gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); return { p, at: (n) => (n in U ? U[n] : U[n] = gl.getUniformLocation(p, n)) }; };
  const wall = make(FULL, WALL), back = make(FULL, BACK), front = make(FULL, FRONT), flyer = make(FLYER_V, FLYER);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const texture = (unit, wrap) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const walls = texture(0, gl.REPEAT), sand = texture(1, gl.REPEAT); texture(2, gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); let painted = null, dusty = false;
  const paint = (unit, tex, w, h, inks, kind) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.useProgram(wall.p); ['a', 'b', 'c'].forEach((n, i) => gl.uniform3fv(wall.at(n), inks[i])); gl.uniform1f(wall.at('kind'), kind); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f);
  };
  const prepare = (land) => { if (painted === land) return; painted = land; paint(0, walls, 2048, 256, INKS[land], land === 'arena' ? 1 : 0); if (!dusty) { dusty = true; paint(1, sand, 1024, 128, INKS[land], 2); } };
  let on = null, job = 0;
  function draw(now) {
    const { t0, home, still, w, h, k: dpr, land } = on, t = max(0, now - t0), out = on.t1 ? min(1, (now - on.t1) / (still ? 500 : OPEN)) : 0, T = on.t1 ? on.t1 - t0 : t, big = max(w, h), small = min(w, h), way = home ? HOME : OUT, pace = home ? -SLOW : LAP;
    const rush = .28 * out + .72 * out ** 3, go = (s, n) => (still ? 0 : T / (pace * s)) + (out && !still ? n * rush : 0), sway = still ? 0 : T / 5200 * TAU, a = still ? 0 : 4 * sin(sway + 1) * PI / 180, sx = still ? 0 : .032 * sin(sway) * small, sy = still ? 0 : .024 * sin(sway * 2 + 1) * small;
    const mid = [w / 2 + sx, h * .54 - sy], R = big / 2 + small * .31, K = 7.6, k = go(1, K), kf = go(.62, K * 1.2), kn = go(.40, K * 1.4), all = still ? min(1, t / 340) * (1 - out) : min(1, t / 340) * min(1, (1 - out) / .18);
    // The rounds never end, so only what is left of a whole one counts. `turn`: how the picture turns while it grows
    const turned = (n, was, twist, late) => { const x = was + n, whole = floor(x); return [x - whole, a + was * twist + n * late - whole * twist]; }, go0 = still ? 0 : T / pace;
    const [wx, wy] = turned(k - go0, go0, way, home ? HOME : OUT * .55), [fx, fy] = turned(0, kf, OUT, 0), [nx, ny] = turned(0, kn, OUT, 0);
    if (canvas.width !== on.W || canvas.height !== on.H) { canvas.width = on.W; canvas.height = on.H; } gl.viewport(0, 0, on.W, on.H); gl.disable(gl.BLEND);
    const P = (p) => { gl.useProgram(p.p); gl.uniform1f(p.at('all'), all); if (p === flyer) return; gl.uniform2f(p.at('px'), w, h); gl.uniform2f(p.at('mid'), ...mid); gl.uniform1f(p.at('R'), R); gl.uniform1i(p.at('sand'), 1); };
    P(back); gl.uniform1i(back.at('wall'), 0); gl.uniform3fv(back.at('deep'), DEEP[land].flatMap(hex)); gl.uniform3fv(back.at('glow'), GLOW[land].flatMap(hex)); gl.uniform4f(back.at('way'), wx, wy, way, still ? 1 : Q ** (.5 + K * rush)); gl.uniform2f(back.at('far'), fx, fy); gl.uniform1f(back.at('dusk'), max(0, 1 - out / .3)); gl.uniform1f(back.at('M'), big); gl.uniform1f(back.at('m'), small);
    const [ls, la] = out && !still ? between(LIGHT, out) : [still ? 1 : 1.01 - .09 * cos(t / 760 * PI), 1]; gl.uniform2f(back.at('shine'), ls, la); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    { // the one who flies: his own way, inside it the loop, inside that a little rocking
      const [dy, size, deg, solid] = still ? [0, 1, 0, 1] : out ? between(home ? OVER : INTO, out) : between(home ? DEPTH : COME, min(1, t / (home ? 1250 : 950))), wide = home ? min(.80 * w, .54 * h) : min(.72 * w, .48 * h), high = wide * H / W;
      const l = still ? 0 : min(1, max(0, (t - (home ? 1000 : 760)) / TURN)), g = TAU * l * l * (3 - 2 * l) * (home ? -1 : 1), r = sin(PI * l) ** .8 || 0, RR = (home ? .17 : .21) * small * r, z = still ? 0 : t / 2500 % 1, q = floor(z * 4), e = wave(z * 4 - q), rock = [0, -.016, 0, .016, 0], lean = [-5, 1, 6, 1, -5];
      // A loop: once round along the wall of the whirl, wider in the middle of it, always with the feet outwards. All angles clockwise here, and y downwards
      const M = (x, y, s, d) => { const c = cos(d) * s, n = sin(d) * s; return [c, n, -n, c, x, y]; }, mul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
      const A = mul(mul(mul(M(w / 2 + sx, h * .46 + sy, 1, -a), M(0, high * (home ? .10 : .25) + dy * h, size, deg * PI / 180)), M(-sin(g) * RR, (cos(g) - 1) * RR * 1.25, 1 - .20 * r, g)), still ? M(0, 0, 1, 0) : M(0, mix(rock[q], rock[q + 1], e) * high, 1, mix(lean[q], lean[q + 1], e) * PI / 180)), X = 2 / w, Y = 2 / h;
      P(flyer); gl.uniform1f(flyer.at('all'), all * solid); gl.uniform1i(flyer.at('sheet'), 2); const n = still ? 0 : floor(t / 1250 * COLS * ROWS) % (COLS * ROWS); gl.uniform2f(flyer.at('cell'), n % COLS, floor(n / COLS));
      gl.uniformMatrix3fv(flyer.at('m'), false, [A[0] * wide / 2 * X, -A[1] * wide / 2 * Y, 0, -A[2] * high / 2 * X, A[3] * high / 2 * Y, 0, A[4] * X - 1, 1 - A[5] * Y, 1]); if (solid > 0) gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    P(front); gl.uniform2f(front.at('near'), nx, ny); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  const loop = () => { if (!on) return; draw(performance.now()); job = frame(loop); };
  return {
    prepare,
    /** The pictures of the one who flies, their colours already mixed with how solid they are. */
    sheet(px) { gl.activeTexture(gl.TEXTURE2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W * COLS, H * ROWS, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); },
    /** `w`, `h`: the size of the screen; `k`: points of the picture for each of its own. */
    open({ land, still, w, h, k }) { prepare(land); unframe(job); on = { land, still, home: land === 'arena', w, h, k, W: Math.round(w * k), H: Math.round(h * k), t0: performance.now(), t1: 0 }; loop(); },
    leave() { if (on) on.t1 = performance.now(); },
    /** Gives the picture back: nothing but the small ones is kept. */
    stop() { on = null; unframe(job); canvas.width = canvas.height = 1; },
  };
}
