// Shared look: palette, radial ground fog, searchlight and the water shader. Port these to src/render/.
import * as THREE from 'three'
export const C = (h) => new THREE.Color(h)
// Ground ids are the ones in public/world/chunks: 1 field, 2 village trees, 3 forest, 4 tea, 5 grass, 6 sand and stones, 7 town, 8 haor bed, 9 swamp forest
export const BIOME = {
  1: '#9cab78',
  2: '#86996c',
  3: '#5f7c58',
  4: '#74805a',
  5: '#97a580',
  6: '#ddd8c9',
  7: '#b4aea2',
  8: '#a5ab82',
  9: '#66775a',
}
/** Water by place. clear: how far you see the bed, 0 to 1. */
export const WATER = {
  river: ['#8a9a86', 0.15],
  surma: ['#8d9379', 0.05],
  hill: ['#78b0aa', 0.85],
  lalakhal: ['#2f9490', 0.35],
  swamp: ['#5f7b6c', 0.3],
  haor: ['#78a3b2', 0.25],
  quarry: ['#3f8ea6', 0.4],
  lake: ['#6f9488', 0.3],
}
export const MOOD = {
  day: {
    sky: '#e3ebe8',
    ground: '#aeb3a4',
    sun: '#fff8ec',
    sunI: 2.2,
    hemiI: 2.05,
    dir: [-0.55, 1, 0.28],
    fog: '#cfdcd8',
    tint: [1, 1, 1],
    night: 0,
  },
  dawn: {
    sky: '#e4e6e2',
    ground: '#8d968e',
    sun: '#fdebd6',
    sunI: 2.1,
    hemiI: 1.75,
    dir: [-0.9, 0.62, 0.1],
    fog: '#dcdfdc',
    tint: [0.99, 0.992, 0.965],
    night: 0,
  },
  fogm: {
    sky: '#dfe5e3',
    ground: '#a4aca6',
    sun: '#f3f1ea',
    sunI: 1.0,
    hemiI: 2.35,
    dir: [-0.5, 1, 0.3],
    fog: '#d4dcda',
    tint: [0.98, 1, 1],
    night: 0,
  },
  dusk: {
    sky: '#d8d8d8',
    ground: '#757a76',
    sun: '#f8dcc0',
    sunI: 1.95,
    hemiI: 1.5,
    dir: [-0.95, 0.5, 0.35],
    fog: '#cbc9c6',
    tint: [0.985, 0.965, 0.945],
    night: 0.1,
  },
  night: {
    sky: '#5b7788',
    ground: '#223036',
    sun: '#a9c4d8',
    sunI: 1.15,
    hemiI: 1.2,
    dir: [0.5, 1, 0.35],
    fog: '#101d24',
    tint: [0.62, 0.78, 0.9],
    night: 1,
  },
  storm: {
    sky: '#8fa3aa',
    ground: '#4a585c',
    sun: '#d7e0e2',
    sunI: 1.9,
    hemiI: 1.25,
    dir: [-0.75, 0.7, -0.35],
    fog: '#6f8389',
    tint: [0.86, 0.95, 0.98],
    night: 0.25,
  },
}
export const U = {
  uTime: { value: 0 },
  uFocus: { value: new THREE.Vector3() },
  uFog: { value: new THREE.Vector2(400, 900) },
  uFogC: { value: C('#cfdcd8') },
  uFogA: { value: 1 },
  uSL: { value: new THREE.Vector4(0, 0, 0, 0) },
  uSLr: { value: 6 },
  uTint: { value: new THREE.Vector3(1, 1, 1) },
}
const FOG_GLSL = `uniform vec3 uFocus; uniform vec2 uFog; uniform vec3 uFogC; uniform float uFogA; uniform vec4 uSL; uniform float uSLr; uniform vec3 uTint; varying vec3 vW;
float fh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float fn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(fh(i),fh(i+vec2(1,0)),f.x),mix(fh(i+vec2(0,1)),fh(i+vec2(1,1)),f.x),f.y); }
vec3 grade(vec3 c){ c*=uTint; float d=distance(vW.xz,uSL.xy); float l=uSL.w*(1.-smoothstep(uSLr*.86,uSLr,d)); c=mix(c,c*3.2+vec3(.045,.06,.06),l); float wisp=(fn(vW.xz*.035)+fn(vW.xz*.09+4.)*.5-.75)*(uFog.y-uFog.x)*.75; float f=smoothstep(uFog.x,uFog.y,length(vW.xz-uFocus.xz)+wisp)*uFogA; return mix(c,uFogC,f); }`
export function grade(mat) {
  // radial ground fog + searchlight for any built-in material
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
      vec4 w_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n w_=instanceMatrix*w_;\n#endif\n vW=(modelMatrix*w_).xyz;`,
      )
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FOG_GLSL)
      .replace(
        '#include <opaque_fragment>',
        '#include <opaque_fragment>\n gl_FragColor.rgb=grade(gl_FragColor.rgb);',
      )
  }
  return mat
}
export const propMat = grade(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))

// ---- waves: one definition, used by GLSL and by JS for buoyancy
export const WAVES = [
  // dirX, dirZ, length m, steepness share
  [0.86, 0.51, 46, 0.5],
  [0.62, 0.78, 27, 0.28],
  [0.98, -0.17, 15, 0.14],
  [0.3, 0.95, 8.5, 0.08],
]
export function wave(x, z, t, amp) {
  // returns [dx, y, dz]
  let X = 0,
    Y = 0,
    Z = 0
  for (const [dx, dz, L, a] of WAVES) {
    const k = (2 * Math.PI) / L,
      w = Math.sqrt(9.81 * k),
      p = k * (dx * x + dz * z) - w * t,
      A = amp * a
    X += dx * A * 0.7 * Math.cos(p)
    Z += dz * A * 0.7 * Math.cos(p)
    Y += A * Math.sin(p)
  }
  return [X, Y, Z]
}
export function heightAt(x, z, t, amp) {
  let px = x,
    pz = z,
    w
  for (let i = 0; i < 3; i++) {
    w = wave(px, pz, t, amp)
    px = x - w[0]
    pz = z - w[2]
  }
  return wave(px, pz, t, amp)[1]
}
const G_WAVES = WAVES.map(
  ([x, z, L, a]) => `g(vec2(${x.toFixed(3)},${z.toFixed(3)}),${L.toFixed(2)},${a.toFixed(3)},p,o,n);`,
).join('\n')
export function waterMaterial({
  sdf,
  tint,
  origin,
  size,
  amp,
  sun,
  sunC,
  hemi,
  foamC = '#f4f7f2',
  clear = 0,
}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      ...U,
      uS: { value: sdf },
      uT: { value: tint },
      uO: { value: origin },
      uSize: { value: size },
      uAmp: { value: amp },
      uSun: { value: sun },
      uSunC: { value: sunC },
      uHemi: { value: hemi },
      uFoam: { value: C(foamC) },
      uRain: { value: 0 },
      uClear: { value: clear },
    },
    vertexShader: `uniform float uTime,uAmp,uSize; uniform vec2 uO; uniform sampler2D uS; varying vec3 vW,vN; varying float vH;
    void g(vec2 d,float L,float a,vec2 p,inout vec3 o,inout vec3 n){ float k=6.28318/L,w=sqrt(9.81*k),f=k*dot(d,p)-w*uTime,A=uAmp*a; o+=vec3(d.x*A*.7*cos(f),A*sin(f),d.y*A*.7*cos(f)); n+=vec3(-d.x*k*A*cos(f),0.,-d.y*k*A*cos(f)); }
    void main(){ vec4 w=modelMatrix*vec4(position,1.); vec2 p=w.xz; vec3 o=vec3(0.),n=vec3(0.,1.,0.); ${G_WAVES}
      float s=texture2D(uS,(p-uO)/uSize).r; float m=smoothstep(0.,40.,s); w.xyz+=o*m; n=normalize(mix(vec3(0.,1.,0.),n,m)); vW=w.xyz; vN=n; vH=o.y*m; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform sampler2D uS,uT; uniform vec2 uO; uniform float uSize,uTime,uAmp,uRain,uClear; uniform vec3 uSun,uSunC,uHemi,uFoam; varying vec3 vN; varying float vH; ${FOG_GLSL}
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    float fb(vec2 p){ return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15; }
    void main(){ vec2 uv=(vW.xz-uO)/uSize; float s=texture2D(uS,uv).r; vec4 T=texture2D(uT,uv); vec3 base=T.rgb; vec2 fl=normalize(T.aa*0.+vec2(.8,.6));
      float deep=smoothstep(2.,46.,s); vec3 c=mix(base*1.18+.035,base*.86,deep);
      // calm surface: long soft facets, quantised so it sits with the low poly land
      float a=fb(vW.xz*.045+vec2(uTime*.02,0.)); c*=.955+.09*floor(a*5.)/5.;
      vec3 n=normalize(vN+vec3(vn(vW.xz*.35+uTime*.25)-.5,0.,vn(vW.xz*.35+9.-uTime*.2)-.5)*.10);
      float sea=smoothstep(.5,1.6,uAmp), hN=vH/max(uAmp,.001); n=normalize(mix(n,normalize(vec3(n.x*2.6,n.y,n.z*2.6)),sea)); c=mix(c,mix(c*.62,c*1.42+vec3(.02,.05,.05),smoothstep(-.75,.85,hN)),sea);
      float d=max(dot(n,normalize(uSun)),0.); c*=uHemi*.62+uSunC*d*mix(.40,.62,sea);
      // glints
      float gl=smoothstep(.80,.86,vn(vec2((vW.x-vW.z)*.16,(vW.x+vW.z)*1.05)+uTime*.12))*smoothstep(.55,.7,fb(vW.xz*.028+3.))*(1.-smoothstep(.5,1.2,uAmp)); c+=gl*.035*uSunC;
      // shoreline foam: two broken lines that breathe
      float wob=(fb(vW.xz*.22)-.5)*2.6+sin(uTime*.8+vW.x*.05)*.35; float f1=smoothstep(.38,.0,abs(s-.8+wob*.22))*smoothstep(.22,.5,vn(vW.xz*.16+11.)); float f2=smoothstep(.28,.0,abs(s-3.4+wob))*step(.46,vn(vW.xz*.30+5.)); float foam=max(f1*.42,f2*.24);
      // open water crests
      vec2 wd=vec2(dot(vW.xz,vec2(.86,.51)),dot(vW.xz,vec2(-.51,.86)));
      float cr=smoothstep(.50,.86,hN+(fb(vec2(wd.x*.34,wd.y*.13)+uTime*.1)-.5)*.75)*step(.40,vn(vec2(wd.x*1.1,wd.y*.32)))*sea;
      float streak=smoothstep(.78,.84,vn(vec2(wd.x*.13,wd.y*2.1)+uTime*.05))*smoothstep(.48,.66,fb(vW.xz*.04))*smoothstep(.9,2.2,uAmp)*.11;
      foam=max(foam,max(cr*.85,streak)); c=mix(c,uFoam*(uHemi*.55+.42),foam*.82);
      float al=1.-uClear*(1.-smoothstep(1.,26.,s))*.72; al=max(al,foam*.9); c=grade(c); gl_FragColor=vec4(c,al); 
      #include <colorspace_fragment>
    }`,
  })
}
