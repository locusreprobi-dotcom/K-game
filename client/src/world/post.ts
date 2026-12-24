import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

/** Glow around lights, gentle film contrast, warm highlights over cool shadows and a soft frame. */
const GRADE = {
  uniforms: { tDiffuse: { value: null }, uDusk: { value: 0 }, uPx: { value: new THREE.Vector2(1, 1) } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uDusk; uniform vec2 uPx;
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      // A touch of sharpening keeps the facets crisp.
      vec3 n = (texture2D(tDiffuse, vUv + vec2(uPx.x, 0.0)).rgb + texture2D(tDiffuse, vUv - vec2(uPx.x, 0.0)).rgb + texture2D(tDiffuse, vUv + vec2(0.0, uPx.y)).rgb + texture2D(tDiffuse, vUv - vec2(0.0, uPx.y)).rgb) * 0.25;
      c = max(vec3(0.0), c + clamp(c - n, -0.08, 0.08) * 0.35);
      float l = dot(c, vec3(0.3, 0.59, 0.11));
      c = mix(c, 1.0 - exp(-c * 1.25), smoothstep(0.45, 1.3, l));
      c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, mix(1.04, 1.02, uDusk));
      vec3 shade = mix(vec3(0.93, 0.99, 1.10), vec3(0.95, 0.94, 1.12), uDusk), light = mix(vec3(1.06, 1.01, 0.92), vec3(1.05, 0.99, 0.96), uDusk);
      c *= mix(shade, light, smoothstep(0.03, 0.5, l));
      vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.34;
      c = clamp(c, 0.0, 1.0); c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.16);
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export class Post {
  private composer: EffectComposer; private bloom: UnrealBloomPass; private grade: ShaderPass;
  constructor(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.6, 0.92); this.grade = new ShaderPass(GRADE);
    this.composer.addPass(new RenderPass(scene, camera)); this.composer.addPass(this.bloom); this.composer.addPass(this.grade);
  }
  size(w: number, h: number, ratio: number) { this.composer.setPixelRatio(ratio); this.composer.setSize(w, h); this.bloom.setSize((w * ratio) / 2, (h * ratio) / 2); (this.grade.uniforms.uPx.value as THREE.Vector2).set(1 / (w * ratio), 1 / (h * ratio)); }
  render(dusk: number) { this.grade.uniforms.uDusk.value = dusk; this.bloom.strength = 0.34 + dusk * 0.22; this.composer.render(); }
}
