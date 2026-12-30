// The magic of a jump while the totem pole plays: a neon-pink ring round the figure that grows, sends four fainter ones after it in the time of the echo in the jump's sound, and dissolves into sparkles.
// The second jump in the air has a wider, tilted pair and more sparkles. Everything moves in the shader; two draws for each that is under way.
import * as THREE from 'three';

const LIFE = 1.05, ECHO = [0, .115, .205, .295, .385], STRONG = [1, .55, .42, .30, .22], ROUND = 72, SPARKS = 150;
function ring() {
  const P = [], I = []; for (let e = 0; e < 6; e++) for (let i = 0; i <= ROUND; i++) { const o = P.length / 3; P.push(i / ROUND * Math.PI * 2, -1, e, i / ROUND * Math.PI * 2, 1, e); if (i < ROUND) I.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); } // number 5: the second ring of the double jump
  const g = new THREE.BufferGeometry(), u = { t: { value: 9 }, big: { value: 0 }, px: { value: 800 }, back: { value: new THREE.Vector3() } }; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const shape = `uniform float t,big;
      float grow(float k){k=clamp(k,0.,1.);return 1.-pow(1.-k,2.6);}
      vec3 at(float w,float r,float tilt){return vec3(cos(w)*r,sin(w+.6)*r*tilt+.03*sin(w*5.+t*9.),sin(w)*r);}`, light = { uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
  const band = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...light, side: THREE.DoubleSide,
    vertexShader: `${shape}uniform vec3 back;varying float v,a,w,gone,hot;float late(float e){return e<.5||e>4.5?0.:e<1.5?.115:e<2.5?.205:e<3.5?.295:.385;}float strong(float e){return e<.5?1.:e<1.5?.55:e<2.5?.42:e<3.5?.30:e<4.5?.22:.8*big;}
      void main(){float e=position.z,age=t-late(e),life=mix(.60,.72,big),k=age/life;w=position.x;v=position.y;hot=e<.5||e>4.5?1.:.45;a=k>0.&&k<1.?strong(e)*smoothstep(0.,.07,k)*(1.-k*k):0.;gone=smoothstep(.32,1.,k);
        if(a<.004){gl_Position=vec4(2.,2.,2.,1.);return;}
        float r=.42+grow(k)*mix(.80,1.18,big)*(e>.5&&e<4.5?.82:1.),tilt=e>4.5?-.34:.10+.16*big;vec3 lift=vec3(0.,(e>.5&&e<4.5?-.12*e:0.)+(e>4.5?.12:0.),0.)+back*min(1.,k)*.35;
        vec4 p=modelViewMatrix*vec4(at(w,r,tilt)+lift,1.),q=modelViewMatrix*vec4(at(w+.03,r,tilt)+lift,1.);vec2 d=q.xy-p.xy+1e-5;float l=length(d);d/=l;p.xy+=vec2(-d.y,d.x)*v*mix(.25,1.,smoothstep(.15,.75,l/length(q.xyz-p.xyz)))*mix(.17,.21,big)*(e>.5&&e<4.5?.62:1.)*(1.+.5*k);gl_Position=projectionMatrix*p;}`,
    fragmentShader: `uniform float t,big;varying float v,a,w,gone,hot;float h(float n){return fract(sin(n*12.98)*43758.5);}float vn(float x,float n){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h(mod(i,n)),h(mod(i+1.,n)),f);}
      void main(){float n=vn(w*5.0930,32.)*.55+vn(w*14.3239+3.,90.)*.45,left=smoothstep(gone-.18,gone+.06,n*.86+.02),e=1.-abs(v),soft=e*e*(.5+.35*e),core=exp(-v*v*38.)*hot,q=a*left; // it crumbles away in pieces
        gl_FragColor=vec4((mix(vec3(1.,.12,.62),vec3(1.,.86,.96),core*.9)*(soft+core))*q,min(1.,soft+core)*q*.6);}` }));
  const seed = new Float32Array(SPARKS * 3); for (let i = 0; i < seed.length; i++) seed[i] = Math.random(); const d = new THREE.BufferGeometry(); d.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  const dust = new THREE.Points(d, new THREE.ShaderMaterial({ ...light,
    vertexShader: `${shape}uniform float px;uniform vec3 back;varying float a,hot;
      void main(){float w=position.x*6.28318,born=.10+.34*position.y,k=(t-born)/mix(.45,.62,position.z),e=grow(clamp(k,0.,1.)),r=.42+grow(born/mix(.60,.72,big))*mix(.80,1.18,big)+e*mix(.28,.55,big)*(.3+position.z);hot=position.z;
        float side=fract(position.x*37.)<.4*big?-.34:.10+.16*big;vec3 q=at(w,r,side);q.y+=e*(position.z-.35)*.5-.35*k*k;q+=back*(.35+.65*clamp(k,0.,1.))*(.5+.5*position.y);
        a=k>0.&&k<1.&&position.y<mix(.55,1.,big)+.0?smoothstep(0.,.12,k)*(1.-k)*(.7+.3*sin(t*26.+position.x*70.)):0.;vec4 p=modelViewMatrix*vec4(q,1.);gl_Position=a>.004?projectionMatrix*p:vec4(2.,2.,2.,1.);gl_PointSize=(.08+.17*position.z*position.z)*mix(1.,1.2,big)*(1.-.35*k)*projectionMatrix[1][1]*px/gl_Position.w;}`,
    fragmentShader: `varying float a,hot;void main(){vec2 c=abs(gl_PointCoord*2.-1.);float l=length(c),s=max(0.,1.-(c.x+c.y)*.9-6.*c.x*c.y),m=max(pow(max(0.,1.-l),2.2),s*s*1.6),q=min(1.,m*a*1.5);gl_FragColor=vec4(mix(vec3(1.,.22,.68),vec3(1.,.93,.98),clamp(s+hot*m*.6,0.,1.))*q,q*.6);}` }));
  const group = new THREE.Group(); band.frustumCulled = dust.frustumCulled = false; band.renderOrder = dust.renderOrder = 4; group.add(band, dust); group.visible = false; return { group, u, from: new THREE.Vector3(), t: 9, rate: 1 };
}

export function makeHalo(scene) {
  const pool = [ring(), ring(), ring()]; for (const r of pool) scene.add(r.group); let next = 0, held = false;
  return {
    pool, echo: ECHO, strong: STRONG, warm(on) { held = on; for (const r of pool) r.group.visible = on; }, clear() { for (const r of pool) { r.t = 9; r.group.visible = held; } },
    /** A jump at the feet `p`; `big`: the second one in the air. */
    fire(p, big = false) { const r = pool[next++ % pool.length]; r.t = 0; r.rate = 1; r.from.copy(p); r.u.big.value = big ? 1 : 0; r.group.visible = true; },
    /** What is under way goes out quickly: something bigger comes. */
    hush() { for (const r of pool) r.rate = 4; },
    /** `at`: where he is. The rings stay round him, the sparkles are left behind. */
    update(dt, at, height) { if (held) return; for (const r of pool) if (r.t < LIFE) { r.t += dt * r.rate; r.u.t.value = r.t; r.u.px.value = height / 2; r.group.position.set(at.x, at.y + .72, at.z); r.u.back.value.subVectors(r.from, at).clampLength(0, 1.6); r.group.visible = r.t < LIFE; } else r.group.visible = false; },
  };
}
