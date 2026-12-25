import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const DEPTH = /* glsl */ `uniform sampler2D tDepth; uniform vec2 uClip; uniform vec2 uTan;
  float eye(vec2 uv) { float d = texture2D(tDepth, uv).r; return uClip.x * uClip.y / (uClip.y - d * (uClip.y - uClip.x)); }
  vec3 place(vec2 uv) { float z = eye(uv); return vec3((uv * 2.0 - 1.0) * uTan * z, -z); }
  vec2 onScreen(vec3 p) { return p.xy / (uTan * -p.z) * 0.5 + 0.5; }
  float dither() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }`;
const NOISE = /* glsl */ `float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;
/** How far out of focus a depth is: negative in front, positive behind, 0 within the sharp band. */
const FOCUS = /* glsl */ `uniform float uFocus, uBlur; float blurOf(float z) { float d = (z - uFocus) / uFocus;
  #ifdef FINE
    return sign(d) * clamp(abs(d) * 2.2 - 0.85, 0.0, 1.0) * uBlur;
  #else
    return sign(d) * clamp(abs(d) * 1.5 - 0.95, 0.0, 1.0) * uBlur;
  #endif
  }`;
const quad = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false }));

/** `plain` has no contact shadows, `fine` adds soft focus, `ultra` adds real bokeh, shafts of light, reflections and short shadows. */
export type Tier = 'plain' | 'basic' | 'fine' | 'ultra';
export interface Air { dusk: number; focus: number; haze: THREE.Color; thick: number; gloom: number; time: number }

/**
 * Render, contact shadows, haze that settles in the distance and in hollows, glow, soft focus away from the middle, colour.
 * One depth buffer feeds all of it.
 */
export class Post {
  private scene: THREE.WebGLRenderTarget; private shade: THREE.WebGLRenderTarget; private mixed: THREE.WebGLRenderTarget; private soft = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })); private bloom: UnrealBloomPass;
  private past = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })); private steady: FullScreenQuad; private copy: FullScreenQuad; private before = { value: new THREE.Matrix4() }; private fresh = { value: 1 };
  private clip = { value: new THREE.Vector2(2, 700) }; private tan = { value: new THREE.Vector2(1, 1) }; private px = { value: new THREE.Vector2(1, 1) }; private half = { value: new THREE.Vector2(1, 1) };
  readonly light = { value: 1 }; readonly colour = { value: 1 }; soften = 1;
  private focus = { value: 80 }; private blur = { value: 1 }; private dusk = { value: 0 }; private time = { value: 0 }; private gloom = { value: 0 }; private thick = { value: 0 }; private cam: { value: THREE.Matrix4 }; private sunDir = { value: new THREE.Vector3(0, 1, 0) }; private sunBox = { value: new THREE.Matrix4() }; private sunMap = { value: null as THREE.Texture | null };
  private ao: FullScreenQuad; private mix: FullScreenQuad; private near: FullScreenQuad; private bokeh: FullScreenQuad; private grade: FullScreenQuad; private tier: Tier = 'basic';
  private r: THREE.WebGLRenderer; private s: THREE.Scene; private c: THREE.PerspectiveCamera; private sun: THREE.DirectionalLight;
  constructor(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, sun: THREE.DirectionalLight) {
    this.r = r; this.s = scene; this.c = camera; this.sun = sun; this.cam = { value: camera.matrixWorld }; const half = { type: THREE.HalfFloatType };
    this.scene = new THREE.WebGLRenderTarget(4, 4, { ...half, samples: 4 }); this.scene.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.shade = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.mixed = new THREE.WebGLRenderTarget(4, 4, { ...half, depthBuffer: false });
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.5, 1.0);
    const depth = { tDepth: { value: this.scene.depthTexture }, uClip: this.clip, uTan: this.tan }, light = { uCam: this.cam, uSunDir: this.sunDir, uTime: this.time, uDusk: this.dusk };
    // Half size: red keeps contact shade, green short shadows, blue the light that hangs in the air.
    this.ao = quad(/* glsl */ `varying vec2 vUv; uniform vec2 uHalf, uPx; uniform mat4 uCam, uSunBox; uniform vec3 uSunDir; uniform float uTime; ${DEPTH} ${NOISE}
      #ifdef ULTRA
        uniform sampler2DShadow tSun;
        float lit(vec3 w) { vec3 q = (uSunBox * vec4(w, 1.0)).xyz; if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0 || q.z > 1.0) return 1.0; return texture(tSun, vec3(q.xy, q.z - 0.002)); }
        #define TAPS 20
      #else
        #define TAPS 12
      #endif
      // This picture is half as large, so its pixels lie on the border between two of the depth buffer. Always reading the middle of one keeps rows alike; otherwise they show as stripes.
      vec3 spot(vec2 uv) { return place((floor(uv / uPx + 0.01) + 0.5) * uPx); }
      void main() {
        vec3 p = spot(vUv), a = spot(vUv + vec2(uHalf.x, 0.0)) - p, a2 = p - spot(vUv - vec2(uHalf.x, 0.0)), b = spot(vUv + vec2(0.0, uHalf.y)) - p, b2 = p - spot(vUv - vec2(0.0, uHalf.y));
        vec3 n = normalize(cross(abs(a.z) < abs(a2.z) ? a : a2, abs(b.z) < abs(b2.z) ? b : b2));
        float spin = dither() * 6.283, hide = 0.0, contact = 1.0, air = 0.0;
        for (int i = 0; i < TAPS; i++) {
          // Every other tap looks close by, for corners and feet; the rest look farther, for walls and trees.
          float t = (float(i) + 0.5) / float(TAPS), ang = spin + float(i) * 2.399963, R = i % 2 == 0 ? 2.6 : 0.95; vec2 uv = vUv + vec2(cos(ang), sin(ang)) * t * R / (uTan * 2.0 * -p.z);
          vec3 v = spot(uv) - p; float d = length(v); hide += max(0.0, dot(n, v / max(d, 0.001)) - 0.12) * smoothstep(R * 1.6, 0.0, d);
        }
        float o = clamp(1.0 - hide / float(TAPS) * 2.3, 0.0, 1.0);
        #ifdef ULTRA
          float j = dither(); vec3 s = (transpose(mat3(uCam)) * uSunDir);
          // A short walk towards the sun finds the gaps that the shadow map is too coarse for.
          if (dot(n, s) > 0.05 && -p.z < 260.0) for (int i = 0; i < 10; i++) { vec3 q = p + n * 0.06 + s * (float(i) + j) * 0.11 * max(1.0, -p.z / 90.0); float d = -q.z - eye(onScreen(q)); if (d > 0.05 && d < 0.7) { contact = float(i) / 14.0; break; } }
          // Light in the low mist, cut by the shadows of trees and towers.
          vec3 eyeAt = uCam[3].xyz, w = (uCam * vec4(p, 1.0)).xyz, ray = w - eyeAt; float top = 11.0, from = clamp((eyeAt.y - top) / max(0.001, -ray.y), 0.0, 1.0); if (ray.y > -0.001) from = 0.2; vec3 st = eyeAt + ray * from, run = w - st; float len = length(run); run *= min(1.0, 70.0 / max(len, 0.001)); len = min(len, 70.0);
          for (int i = 0; i < 14; i++) { vec3 q = st + run * (float(i) + j) / 14.0; float thick = exp(-max(0.0, q.y) * 0.2) * (0.35 + 1.1 * noise(q.xz * 0.06 + vec2(uTime * 0.05, q.y * 0.1))); air += lit(q) * thick; }
          air = 1.0 - exp(-air / 14.0 * len * 0.03);
        #endif
        gl_FragColor = vec4(o, contact, air, 1.0);
      }`, { ...depth, ...light, uHalf: this.half, uPx: this.px, uSunBox: this.sunBox, tSun: this.sunMap });
    this.mix = quad(/* glsl */ `varying vec2 vUv; uniform sampler2D tColor, tShade; uniform vec2 uHalf; uniform vec3 uHaze, uSunDir; uniform float uThick, uFar, uTime, uDusk, uGloom; uniform mat4 uCam; ${DEPTH} ${NOISE}
      vec3 skyAt(float h) { vec3 a = mix(vec3(0.92, 0.78, 0.60), vec3(0.60, 0.38, 0.44), uDusk), b = mix(vec3(0.40, 0.55, 0.74), vec3(0.24, 0.18, 0.38), uDusk); return mix(mix(a, b, smoothstep(0.1, 0.8, h)), vec3(0.42, 0.45, 0.52), uGloom * 0.6); }
      void main() {
        vec4 raw = texture2D(tColor, vUv); vec3 c = raw.rgb, p = place(vUv), s = vec3(0.0); float z = -p.z, w = 0.0;
        #ifdef PLAIN
          s = vec3(1.0, 1.0, 0.0);
        #else
          for (int x = -1; x <= 2; x++) for (int y = -1; y <= 2; y++) { vec2 uv = vUv + (vec2(x, y) - 0.5) * uHalf; float k = exp(-abs(eye(uv) - z) * 0.9); s += texture2D(tShade, uv).rgb * k; w += k; } s /= max(w, 0.001); if (w < 0.001) s = vec3(1.0, 1.0, 0.0);
        #endif
        vec3 q = (uCam * vec4(p, 1.0)).xyz;
        #ifdef ULTRA
          // Water leaves its mark in alpha. It mirrors what stands on the bank, and the sky where nothing does.
          float wet = 1.0 - clamp(raw.a, 0.0, 1.0);
          if (wet > 0.02) {
            vec2 f = q.xz * vec2(0.9, 1.3); float t = uTime * 0.7, e = 0.35; vec2 g = vec2(noise(f + vec2(e, t)) - noise(f - vec2(e, -t)), noise(f + vec2(t, e)) - noise(f + vec2(t, -e))) + 0.5 * vec2(noise(f * 2.7 + vec2(e, -t)) - noise(f * 2.7 - vec2(e, t)), noise(f * 2.7 + vec2(-t, e)) - noise(f * 2.7 - vec2(t, e)));
            vec3 up = normalize(vec3(g.x * 0.075, 1.0, g.y * 0.075)), look = normalize(q - uCam[3].xyz), out3 = reflect(look, up); out3.y = max(out3.y, 0.05); vec3 dir = transpose(mat3(uCam)) * out3, mirror = skyAt(out3.y); float shown = 0.0; float step1 = 0.35 + z * 0.002, far = step1 * dither(), hit = 0.0; vec2 at = vUv;
            for (int i = 0; i < 26; i++) { far += step1; step1 *= 1.12; vec3 m = p + dir * far; at = onScreen(m); if (at.x < 0.0 || at.y < 0.0 || at.x > 1.0 || at.y > 1.0) break; float d = -m.z - eye(at); if (d > 0.0 && d < step1 * 2.4 + 0.4) { hit = 1.0; break; } }
            if (hit > 0.5) { vec4 seen = texture2D(tColor, at); vec2 rim = smoothstep(vec2(0.0), vec2(0.08), at) * smoothstep(vec2(0.0), vec2(0.08), 1.0 - at); shown = rim.x * rim.y * clamp(seen.a, 0.0, 1.0); mirror = mix(mirror, seen.rgb, shown); }
            float grazing = pow(1.0 - clamp(dot(-look, up), 0.0, 1.0), 2.5); // The bank shows clearly, the pale sky only a little, so that the river stays blue.
            c = mix(c, mirror * mix(0.5, 0.42, uDusk), wet * clamp(0.3 + grazing * 0.9, 0.0, 0.8) * mix(0.25, 1.0, shown));
            vec3 h = normalize(uSunDir - look); vec3 fine = normalize(vec3(g.x * 0.5, 1.0, g.y * 0.5)); c += vec3(1.0, 0.80, 0.55) * pow(max(0.0, dot(h, fine)), 220.0) * wet * 2.2 * (1.0 - uGloom) * s.g;
          }
          c *= mix(vec3(0.60, 0.62, 0.72), vec3(1.0), mix(s.g, 1.0, wet));
        #endif
        c *= mix(vec3(0.30, 0.28, 0.40), vec3(1.0), s.r);
        float low = exp(-max(0.0, q.y + 1.0) * 0.22), away = smoothstep(uFar * 0.95, uFar * 2.8, z);
        float haze = clamp(away * (0.1 + low * 0.14) + uThick * (0.12 + 0.4 * low) * smoothstep(uFar * 0.7, uFar * 1.5, z) + uThick * low * 0.1, 0.0, 0.9); if (z > uClip.y * 0.97) haze = uThick * 0.6;
        c = mix(c, uHaze, haze);
        #ifdef ULTRA
          vec3 warm = mix(vec3(1.0, 0.82, 0.58), vec3(0.98, 0.60, 0.50), uDusk); if (z < uClip.y * 0.97) c = c * (1.0 - s.b * 0.1) + warm * s.b * (0.12 + uThick * 0.25) * (1.0 - uGloom * 0.45);
        #endif
        gl_FragColor = vec4(c, clamp(raw.a - 1.0, 0.0, 1.0));
      }`, { ...depth, ...light, tColor: { value: this.scene.texture }, tShade: { value: this.shade.texture }, uHalf: this.half, uHaze: { value: new THREE.Color() }, uThick: this.thick, uGloom: this.gloom, uFar: { value: 100 } });
    // Blends every frame with the ones before, moved to where the camera sees them now. Thin edges stop flickering while the view moves.
    // What does not fit its surroundings any more (somebody walked away) is pulled back to the colours around it, so nobody leaves a trail.
    this.steady = quad(/* glsl */ `varying vec2 vUv; uniform sampler2D tColor, tPast; uniform vec2 uPx; uniform mat4 uCam, uBefore; uniform float uFresh; ${DEPTH}
      vec3 tame(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b))); } vec3 wild(vec3 c) { return c / max(0.001, 1.0 - max(c.r, max(c.g, c.b))); }
      vec3 old(vec2 uv) { // Catmull-Rom in five taps: the picture stays sharp although it is resampled every frame.
        vec2 q = uv / uPx, m = floor(q - 0.5) + 0.5, f = q - m, a = f * (-0.5 + f * (1.0 - 0.5 * f)), b = 1.0 + f * f * (-2.5 + 1.5 * f), c = f * (0.5 + f * (2.0 - 1.5 * f)), d = f * f * (-0.5 + 0.5 * f), g = b + c; vec2 p0 = (m - 1.0) * uPx, p1 = (m + c / g) * uPx, p2 = (m + 2.0) * uPx;
        vec4 s = vec4(tame(texture2D(tPast, vec2(p1.x, p0.y)).rgb), 1.0) * g.x * a.y + vec4(tame(texture2D(tPast, vec2(p0.x, p1.y)).rgb), 1.0) * a.x * g.y + vec4(tame(texture2D(tPast, p1).rgb), 1.0) * g.x * g.y + vec4(tame(texture2D(tPast, vec2(p2.x, p1.y)).rgb), 1.0) * d.x * g.y + vec4(tame(texture2D(tPast, vec2(p1.x, p2.y)).rgb), 1.0) * g.x * d.y; return max(s.rgb / s.a, vec3(0.0)); }
      void main() {
        // The nearest surface around decides about the movement, so that outlines move with their owner.
        vec2 at = vUv; float z = eye(vUv); vec3 m1 = vec3(0.0), m2 = vec3(0.0), now = vec3(0.0); float alive = 0.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { vec2 uv = vUv + vec2(x, y) * uPx; vec4 raw = texture2D(tColor, uv); alive = max(alive, raw.a); vec3 c = tame(raw.rgb); m1 += c; m2 += c * c; if (x == 0 && y == 0) now = c; float d = eye(uv); if (d < z) { z = d; at = uv; } }
        vec4 was = uBefore * (uCam * vec4(place(at), 1.0)); vec2 uv = vUv + (was.xy / was.w * 0.5 + 0.5 - at); m1 /= 9.0; vec3 dev = sqrt(max(vec3(0.0), m2 / 9.0 - m1 * m1)) * 1.25 + 0.003;
        float k = max(uFresh, alive * 0.8); if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) k = 1.0; vec3 past = clamp(old(uv), m1 - dev, m1 + dev); gl_FragColor = vec4(wild(min(mix(past, now, k), vec3(0.995))), 1.0);
      }`, { ...depth, tColor: { value: this.mixed.texture }, tPast: { value: this.past[0].texture }, uPx: this.px, uCam: this.cam, uBefore: this.before, uFresh: this.fresh });
    this.copy = quad('varying vec2 vUv; uniform sampler2D tColor; void main() { gl_FragColor = texture2D(tColor, vUv); }', { tColor: { value: null } });
    // Ultra: colour and blur at half size, then a disc of taps. What is sharp never bleeds into what is soft.
    this.near = quad(/* glsl */ `varying vec2 vUv; uniform sampler2D tColor; uniform vec2 uPx; ${DEPTH} ${FOCUS}
      void main() { vec3 c = vec3(0.0); float b = 0.0; for (int i = 0; i < 4; i++) { vec2 uv = vUv + (vec2(i % 2, i / 2) - 0.5) * uPx; c += min(texture2D(tColor, uv).rgb, vec3(6.0)); float q = blurOf(eye(uv)); if (abs(q) > abs(b) || i == 0) b = q; } gl_FragColor = vec4(c * 0.25, b); }`, { ...depth, tColor: { value: this.mixed.texture }, uPx: this.px, uFocus: this.focus, uBlur: this.blur });
    this.bokeh = quad(/* glsl */ `varying vec2 vUv; uniform sampler2D tSoft; uniform vec2 uHalf;
      void main() {
        vec4 me = texture2D(tSoft, vUv); float size = 0.0032 / uHalf.y, own = abs(me.a) * size; vec3 sum = me.rgb; float w = 1.0, cover = 0.0;
        for (int i = 0; i < 44; i++) {
          float r = sqrt((float(i) + 0.5) / 44.0) * size, a = float(i) * 2.399963; vec4 s = texture2D(tSoft, vUv + vec2(cos(a), sin(a)) * r * uHalf); float his = abs(s.a) * size; if (s.a > me.a) his = min(his, own + 0.5);
          float k = smoothstep(r - 1.2, r + 0.6, his) / (1.0 + his * 0.12), glint = 1.0 + 1.6 * smoothstep(0.9, 2.2, max(s.r, max(s.g, s.b))); sum += s.rgb * k * glint; w += k * glint; if (s.a < 0.0) cover += k;
        }
        gl_FragColor = vec4(sum / w, max(smoothstep(0.03, 0.3, abs(me.a)), clamp(cover / 12.0, 0.0, 1.0)));
      }`, { tSoft: { value: this.soft[0].texture }, uHalf: this.half });
    this.grade = quad(/* glsl */ `varying vec2 vUv; uniform sampler2D tColor, tSoft; uniform vec2 uPx; uniform float uDusk, uGloom, uTime, uLight, uColour; ${DEPTH} ${FOCUS}
      void main() {
        vec3 c = texture2D(tColor, vUv).rgb; vec2 mid = vUv - 0.5;
        #ifdef FINE
          // Out of focus far behind and close in front of what the camera looks at.
          float z = eye(vUv), off = abs(blurOf(z));
          if (off > 0.02) { vec3 s = c; float w = 1.0; for (int i = 0; i < 16; i++) { float a = float(i) * 2.399963, r = sqrt((float(i) + 0.5) / 16.0) * off; vec2 uv = vUv + vec2(cos(a), sin(a)) * r * uPx * 7.0; float k = eye(uv) < z - uFocus * 0.12 ? 0.25 : 1.0; s += texture2D(tColor, uv).rgb * k; w += k; } c = s / w; }
        #endif
        // Smooths stair-steps along edges; nothing is sharpened, the shapes are crisp enough.
        vec3 nw = texture2D(tColor, vUv + vec2(-1.0, -1.0) * uPx).rgb, ne = texture2D(tColor, vUv + vec2(1.0, -1.0) * uPx).rgb, sw = texture2D(tColor, vUv + vec2(-1.0, 1.0) * uPx).rgb, se = texture2D(tColor, vUv + vec2(1.0, 1.0) * uPx).rgb; const vec3 L = vec3(0.3, 0.59, 0.11);
        float a = sqrt(dot(nw, L)), b = sqrt(dot(ne, L)), d = sqrt(dot(sw, L)), e = sqrt(dot(se, L)), m = sqrt(dot(c, L)), lo = min(m, min(min(a, b), min(d, e))), hi = max(m, max(max(a, b), max(d, e)));
        if (hi - lo > 0.04) { vec2 dir = vec2(-((a + b) - (d + e)), (a + d) - (b + e)); dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + max((a + b + d + e) * 0.03, 0.008)), -5.0, 5.0) * uPx; c = mix(c, 0.5 * (texture2D(tColor, vUv - dir * 0.1667).rgb + texture2D(tColor, vUv + dir * 0.1667).rgb), 0.85); c = mix(c, (nw + ne + sw + se) * 0.25, 0.16); }
        #ifdef ULTRA
          // A trace of colour fringe in the corners, as through old glass, and the soft layer on top.
          vec2 fringe = mid * dot(mid, mid) * 0.0045; c.r = mix(c.r, texture2D(tColor, vUv + fringe).r, 0.9); c.b = mix(c.b, texture2D(tColor, vUv - fringe).b, 0.9); vec4 soft = texture2D(tSoft, vUv); c = mix(c, soft.rgb, soft.a);
        #endif
        // Filmic curve with a firm toe.
        c *= (0.98 - uGloom * 0.05) * uLight; c = pow(c, vec3(1.14)); c = (c * (2.36 * c + 0.05)) / (c * (2.28 * c + 0.54) + 0.13); c = clamp(c, 0.0, 1.0);
        // Muted greens and blues, while firelight, gold and skin keep their warmth.
        float l = dot(c, vec3(0.3, 0.59, 0.11)), green = clamp((c.g - max(c.r, c.b)) * 5.0, 0.0, 1.0), warm = smoothstep(0.02, 0.3, c.r - c.b); c = mix(vec3(l), c, ((0.93 - uGloom * 0.1) - green * 0.05 + warm * 0.1) * uColour); c.r += green * l * 0.05; c.b -= green * l * 0.02;
        // Cold shade against warm light.
        vec3 shade = mix(vec3(0.88, 0.98, 1.12), vec3(0.92, 0.90, 1.18), uDusk), light = mix(vec3(1.09, 1.01, 0.87), vec3(1.10, 0.97, 0.90), uDusk); c *= mix(mix(shade, vec3(0.97, 1.0, 1.05), uGloom * 0.5), light, smoothstep(0.04, 0.55, l));
        c = clamp(c, 0.0, 1.0); c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); c = mix(c, c * c * (3.0 - 2.0 * c), 0.3);
        c *= 1.0 - smoothstep(0.12, 0.85, dot(mid, mid) * 1.7) * 0.19;
        // A still dither hides banding. Moving grain made the picture tingle.
        float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5; c += grain / 255.0; gl_FragColor = vec4(c, 1.0);
      }`, { ...depth, tColor: { value: this.mixed.texture }, tSoft: { value: this.soft[1].texture }, uPx: this.px, uDusk: this.dusk, uFocus: this.focus, uBlur: this.blur, uGloom: this.gloom, uTime: this.time, uLight: this.light, uColour: this.colour });
  }
  size(w: number, h: number, ratio: number, tier: Tier) {
    const W = Math.max(2, Math.floor(w * ratio)), H = Math.max(2, Math.floor(h * ratio)), top = tier === 'ultra'; this.scene.setSize(W, H); this.mixed.setSize(W, H); for (const t of this.past) t.setSize(W, H); this.fresh.value = 1; this.shade.setSize(W >> 1, H >> 1); for (const t of this.soft) t.setSize(top ? W >> 1 : 4, top ? H >> 1 : 4); this.bloom.setSize(W / 2, H / 2); this.px.value.set(1 / W, 1 / H); this.half.value.set(2 / W, 2 / H); this.tier = tier;
    const defs = { ...(top ? { ULTRA: 1 } : tier === 'fine' ? { FINE: 1 } : tier === 'plain' ? { PLAIN: 1 } : {}) }; for (const q of [this.ao, this.mix, this.grade]) { const m = q.material as THREE.ShaderMaterial; m.defines = defs; m.needsUpdate = true; }
  }
  render(o: Air) {
    const c = this.c, t = Math.tan((c.fov * Math.PI) / 360), r = this.r, u = (this.mix.material as THREE.ShaderMaterial).uniforms, top = this.tier === 'ultra';
    this.clip.value.set(c.near, c.far); this.tan.value.set(t * c.aspect, t); u.uHaze.value.copy(o.haze); this.thick.value = o.thick; u.uFar.value = Math.max(75, o.focus); this.dusk.value = o.dusk; this.focus.value = o.focus; this.gloom.value = o.gloom; this.time.value = o.time % 600; this.blur.value = Math.max(0, 1 - Math.max(0, o.focus - 60) / 150) * this.soften;
    r.setRenderTarget(this.scene); r.render(this.s, c);
    if (top) { this.sunDir.value.copy(this.sun.position).sub(this.sun.target.position).normalize(); this.sunBox.value.copy(this.sun.shadow.matrix); this.sunMap.value = this.sun.shadow.map?.depthTexture ?? null; }
    if (this.tier !== 'plain') { r.setRenderTarget(this.shade); this.ao.render(r); } r.setRenderTarget(this.mixed); this.mix.render(r);
    const [from, to] = this.past; (this.steady.material as THREE.ShaderMaterial).uniforms.tPast.value = from.texture; r.setRenderTarget(to); this.steady.render(r); (this.copy.material as THREE.ShaderMaterial).uniforms.tColor.value = to.texture; r.setRenderTarget(this.mixed); this.copy.render(r); this.past = [to, from];
    this.before.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); this.fresh.value = 0.1;
    this.bloom.strength = 0.22 + o.dusk * 0.18 + (top ? 0.08 : 0); this.bloom.radius = top ? 0.75 : 0.5; this.bloom.render(r, this.shade, this.mixed, 0, false);
    if (top && this.blur.value > 0.01) { r.setRenderTarget(this.soft[0]); this.near.render(r); r.setRenderTarget(this.soft[1]); this.bokeh.render(r); } else if (top) { r.setRenderTarget(this.soft[1]); r.setClearColor(0, 0); r.clear(); }
    r.setRenderTarget(null); this.grade.render(r);
  }
}
