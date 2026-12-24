import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const DEPTH = /* glsl */ `uniform sampler2D tDepth; uniform vec2 uClip; uniform vec2 uTan;
  float eye(vec2 uv) { float d = texture2D(tDepth, uv).r; return uClip.x * uClip.y / (uClip.y - d * (uClip.y - uClip.x)); }
  vec3 place(vec2 uv) { float z = eye(uv); return vec3((uv * 2.0 - 1.0) * uTan * z, -z); }`;
const quad = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, defines = {}) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false }));

/**
 * Render, contact shadows, haze that settles in the distance and in hollows, glow, soft focus away from the middle, colour.
 * One depth buffer feeds all of it.
 */
export class Post {
  private scene: THREE.WebGLRenderTarget; private shade: THREE.WebGLRenderTarget; private mixed: THREE.WebGLRenderTarget; private bloom: UnrealBloomPass;
  private clip = { value: new THREE.Vector2(2, 700) }; private tan = { value: new THREE.Vector2(1, 1) }; private px = { value: new THREE.Vector2(1, 1) }; private half = { value: new THREE.Vector2(1, 1) };
  private ao: FullScreenQuad; private mix: FullScreenQuad; private grade: FullScreenQuad; fine = false;
  /** Skips contact shadows on slow machines. */
  plain = false;
  private r: THREE.WebGLRenderer; private s: THREE.Scene; private c: THREE.PerspectiveCamera;
  constructor(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    this.r = r; this.s = scene; this.c = camera; const half = { type: THREE.HalfFloatType };
    this.scene = new THREE.WebGLRenderTarget(4, 4, { ...half, samples: 4 }); this.scene.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.shade = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.mixed = new THREE.WebGLRenderTarget(4, 4, { ...half, depthBuffer: false });
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.5, 1.0);
    const depth = { tDepth: { value: this.scene.depthTexture }, uClip: this.clip, uTan: this.tan };
    this.ao = quad(/* glsl */ `varying vec2 vUv; uniform vec2 uHalf; ${DEPTH}
      void main() {
        vec3 p = place(vUv), a = place(vUv + vec2(uHalf.x, 0.0)) - p, a2 = p - place(vUv - vec2(uHalf.x, 0.0)), b = place(vUv + vec2(0.0, uHalf.y)) - p, b2 = p - place(vUv - vec2(0.0, uHalf.y));
        vec3 n = normalize(cross(abs(a.z) < abs(a2.z) ? a : a2, abs(b.z) < abs(b2.z) ? b : b2));
        float spin = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.283, hide = 0.0, R = 2.3;
        for (int i = 0; i < 12; i++) {
          float t = (float(i) + 0.5) / 12.0, ang = spin + float(i) * 2.399963; vec2 uv = vUv + vec2(cos(ang), sin(ang)) * t * R / (uTan * 2.0 * -p.z);
          vec3 v = place(uv) - p; float d = length(v); hide += max(0.0, dot(n, v / max(d, 0.001)) - 0.12) * smoothstep(R * 1.6, 0.2, d);
        }
        float o = clamp(1.0 - hide / 12.0 * 1.9, 0.0, 1.0); gl_FragColor = vec4(o, o, o, 1.0);
      }`, { ...depth, uHalf: this.half });
    this.mix = quad(/* glsl */ `varying vec2 vUv; uniform sampler2D tColor, tShade; uniform vec2 uHalf; uniform vec3 uHaze; uniform float uThick, uFar; uniform mat4 uCam; ${DEPTH}
      void main() {
        vec3 c = texture2D(tColor, vUv).rgb, p = place(vUv); float z = -p.z, o = 0.0, w = 0.0;
        for (int x = -1; x <= 2; x++) for (int y = -1; y <= 2; y++) { vec2 uv = vUv + (vec2(x, y) - 0.5) * uHalf; float k = exp(-abs(eye(uv) - z) * 0.9); o += texture2D(tShade, uv).r * k; w += k; }
        o = o / max(w, 0.001); c *= mix(vec3(0.36, 0.32, 0.44), vec3(1.0), o);
        vec3 q = (uCam * vec4(p, 1.0)).xyz; float low = exp(-max(0.0, q.y + 1.0) * 0.22), away = smoothstep(uFar * 0.95, uFar * 2.8, z);
        float haze = clamp(away * (0.2 + low * 0.22) + uThick * (0.12 + 0.4 * low) * smoothstep(uFar * 0.7, uFar * 1.5, z) + uThick * low * 0.1, 0.0, 0.9); if (z > 590.0) haze = uThick * 0.6;
        gl_FragColor = vec4(mix(c, uHaze, haze), 1.0);
      }`, { ...depth, tColor: { value: this.scene.texture }, tShade: { value: this.shade.texture }, uHalf: this.half, uHaze: { value: new THREE.Color() }, uThick: { value: 0 }, uFar: { value: 100 }, uCam: { value: camera.matrixWorld } });
    this.grade = quad(/* glsl */ `varying vec2 vUv; uniform sampler2D tColor; uniform vec2 uPx; uniform float uDusk, uFocus, uBlur, uGloom; ${DEPTH}
      void main() {
        vec3 c = texture2D(tColor, vUv).rgb;
        #ifdef FINE
          // Out of focus far behind and close in front of what the camera looks at.
          float z = eye(vUv), off = clamp(abs(z - uFocus) / uFocus * 2.6 - 0.62, 0.0, 1.0) * uBlur;
          if (off > 0.02) { vec3 s = c; float w = 1.0; for (int i = 0; i < 16; i++) { float a = float(i) * 2.399963, r = sqrt((float(i) + 0.5) / 16.0) * off; vec2 uv = vUv + vec2(cos(a), sin(a)) * r * uPx * 7.0; float k = eye(uv) < z - uFocus * 0.12 ? 0.25 : 1.0; s += texture2D(tColor, uv).rgb * k; w += k; } c = s / w; }
        #else
          float off = 0.0;
        #endif
        // Smooths stair-steps along edges; nothing is sharpened, the shapes are crisp enough.
        vec3 nw = texture2D(tColor, vUv + vec2(-1.0, -1.0) * uPx).rgb, ne = texture2D(tColor, vUv + vec2(1.0, -1.0) * uPx).rgb, sw = texture2D(tColor, vUv + vec2(-1.0, 1.0) * uPx).rgb, se = texture2D(tColor, vUv + vec2(1.0, 1.0) * uPx).rgb; const vec3 L = vec3(0.3, 0.59, 0.11);
        float a = sqrt(dot(nw, L)), b = sqrt(dot(ne, L)), d = sqrt(dot(sw, L)), e = sqrt(dot(se, L)), m = sqrt(dot(c, L)), lo = min(m, min(min(a, b), min(d, e))), hi = max(m, max(max(a, b), max(d, e)));
        if (hi - lo > 0.04) { vec2 dir = vec2(-((a + b) - (d + e)), (a + d) - (b + e)); dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + max((a + b + d + e) * 0.03, 0.008)), -5.0, 5.0) * uPx; c = mix(c, 0.5 * (texture2D(tColor, vUv - dir * 0.1667).rgb + texture2D(tColor, vUv + dir * 0.1667).rgb), 0.85); c = mix(c, (nw + ne + sw + se) * 0.25, 0.16); }
        // Filmic shoulder, then livelier colour: dull tones gain most, so skin and gold stay calm.
        c *= 1.1 - uGloom * 0.05; c = pow(c, vec3(1.05)); c = (c * (2.36 * c + 0.06)) / (c * (2.28 * c + 0.52) + 0.13);
        float l = dot(c, vec3(0.3, 0.59, 0.11)), most = max(c.r, max(c.g, c.b)), least = min(c.r, min(c.g, c.b)); c = mix(vec3(l), c, 1.0 + (0.12 - uGloom * 0.1) * (1.0 - (most - least)));
        vec3 shade = mix(vec3(0.90, 0.98, 1.14), vec3(0.95, 0.92, 1.16), uDusk), light = mix(vec3(1.08, 1.015, 0.90), vec3(1.09, 0.98, 0.93), uDusk); c *= mix(shade, light, smoothstep(0.02, 0.5, l));
        vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.42;
        c = clamp(c, 0.0, 1.0); c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; gl_FragColor = vec4(c, 1.0);
      }`, { ...depth, tColor: { value: this.mixed.texture }, uPx: this.px, uDusk: { value: 0 }, uFocus: { value: 80 }, uBlur: { value: 1 }, uGloom: { value: 0 } });
  }
  size(w: number, h: number, ratio: number) {
    const W = Math.max(2, Math.floor(w * ratio)), H = Math.max(2, Math.floor(h * ratio)); this.scene.setSize(W, H); this.mixed.setSize(W, H); this.shade.setSize(W >> 1, H >> 1); this.bloom.setSize(W / 2, H / 2); this.px.value.set(1 / W, 1 / H); this.half.value.set(2 / W, 2 / H);
    const m = this.grade.material as THREE.ShaderMaterial; m.defines = this.fine ? { FINE: 1 } : {}; m.needsUpdate = true;
  }
  render(o: { dusk: number; focus: number; haze: THREE.Color; thick: number; gloom: number }) {
    const c = this.c, t = Math.tan((c.fov * Math.PI) / 360), r = this.r, u = (this.mix.material as THREE.ShaderMaterial).uniforms, g = (this.grade.material as THREE.ShaderMaterial).uniforms;
    this.clip.value.set(c.near, c.far); this.tan.value.set(t * c.aspect, t); u.uHaze.value.copy(o.haze); u.uThick.value = o.thick; u.uFar.value = Math.max(75, o.focus); g.uDusk.value = o.dusk; g.uFocus.value = o.focus; g.uGloom.value = o.gloom; g.uBlur.value = Math.max(0, 1 - Math.max(0, o.focus - 60) / 130);
    r.setRenderTarget(this.scene); r.render(this.s, c); r.setRenderTarget(this.shade); if (this.plain) { r.setClearColor('#ffffff', 1); r.clear(); } else this.ao.render(r); r.setRenderTarget(this.mixed); this.mix.render(r);
    this.bloom.strength = 0.2 + o.dusk * 0.16; this.bloom.render(r, this.shade, this.mixed, 0, false); r.setRenderTarget(null); this.grade.render(r);
  }
}
