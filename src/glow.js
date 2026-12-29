// Soft light around bright things, a little extra colour and darker corners. Only used on the candy course.
import * as THREE from 'three';

export function makeGlow(renderer) {
  // The scene is drawn with the same encoding as on screen, so nothing changes colour by passing through here
  // Nobody reads its depth, so it is not copied along with the colours
  const scene = new THREE.WebGLRenderTarget(4, 4, { samples: 4, resolveDepthBuffer: false }); scene.isXRRenderTarget = true; scene.texture.colorSpace = THREE.SRGBColorSpace; scene.texture.internalFormat = 'RGBA8';
  const a = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }), b = a.clone(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pass = (uniforms, body) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 u;${body}` });
  const bright = pass({ s: { value: scene.texture }, p: { value: new THREE.Vector2() } }, `uniform sampler2D s;uniform vec2 p;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec3 q=texture2D(s,u+p*(vec2(mod(float(i),2.),floor(float(i)*.5))*2.-1.)).rgb;float m=max(q.r,max(q.g,q.b));c+=q*smoothstep(.72,1.,m);}gl_FragColor=vec4(c*.25,1.);}`);
  const blur = pass({ s: { value: null }, d: { value: new THREE.Vector2() } }, 'uniform sampler2D s;uniform vec2 d;void main(){vec3 c=texture2D(s,u).rgb*.227;c+=(texture2D(s,u+d*1.385).rgb+texture2D(s,u-d*1.385).rgb)*.316;c+=(texture2D(s,u+d*3.23).rgb+texture2D(s,u-d*3.23).rgb)*.0703;gl_FragColor=vec4(c,1.);}');
  const final = pass({ s: { value: scene.texture }, g: { value: a.texture }, on: { value: 1 } }, `uniform float on;uniform sampler2D s,g;void main(){vec4 q0=texture2D(s,u);if(on<.5){gl_FragColor=vec4(q0.rgb,1.);return;}vec3 c=q0.rgb,w=texture2D(g,u).rgb;c=1.-(1.-c)*(1.-w*.42);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.1);
    vec2 q=u-.5;c*=1.-.22*smoothstep(.25,.7,dot(q,q)*1.6);gl_FragColor=vec4(c,1.);}`);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bright), holder = new THREE.Scene(), size = new THREE.Vector2(); quad.frustumCulled = false; holder.add(quad);
  const draw = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(holder, cam); };
  return (world, camera, soft = true) => {
    renderer.getDrawingBufferSize(size); const w = size.x, h = size.y, W = Math.ceil(w / 4), H = Math.ceil(h / 4);
    if (scene.width !== w || scene.height !== h) { scene.setSize(w, h); a.setSize(W, H); b.setSize(W, H); }
    renderer.setRenderTarget(scene); renderer.render(world, camera); const info = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
    final.uniforms.on.value = soft ? 1 : 0; if (!soft) { draw(final, null); return info; }
    bright.uniforms.p.value.set(1 / w, 1 / h); draw(bright, a);
    for (const k of [1, 2.4]) { blur.uniforms.s.value = a.texture; blur.uniforms.d.value.set(k / W, 0); draw(blur, b); blur.uniforms.s.value = b.texture; blur.uniforms.d.value.set(0, k / H); draw(blur, a); }
    draw(final, null); return info;
  };
}
