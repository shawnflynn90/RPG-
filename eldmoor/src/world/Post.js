// Post-processing by quality level.
//  Low:    plain rendering.
//  Medium: soft bloom on bright lights and sky, film-like grading and a gentle vignette.
//  High:   all of that plus ground-truth ambient occlusion (contact shadows in corners, under eaves, between trees).
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uVignette: { value: 0.28 }, uSat: { value: 1.08 }, uContrast: { value: 1.06 }, uWarm: { value: 0.02 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uVignette, uSat, uContrast, uWarm; varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb = mix(vec3(l), c.rgb, uSat);
      c.rgb = (c.rgb - 0.5) * uContrast + 0.5;
      c.rgb += vec3(uWarm, uWarm * 0.4, -uWarm);
      vec2 d = vUv - 0.5;
      c.rgb *= 1.0 - uVignette * smoothstep(0.25, 0.85, dot(d, d) * 2.2);
      gl_FragColor = vec4(clamp(c.rgb, 0.0, 1.0), c.a);
    }`,
};

export class Post {
  constructor(renderer, scene, camera) {
    this.renderer = renderer; this.scene = scene; this.camera = camera;
    this.level = -1;
    this.composer = null;
  }

  setQuality(q, w, h) {
    if (q === this.level && this.composer) { this.composer.setSize(w, h); return; }
    this.level = q;
    this.composer?.dispose?.();
    this.composer = null;
    if (q === 0) return;
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    const c = new EffectComposer(this.renderer, rt);
    c.setPixelRatio(this.renderer.getPixelRatio());
    c.setSize(w, h);
    c.addPass(new RenderPass(this.scene, this.camera));
    if (q >= 2) {
      const ao = new GTAOPass(this.scene, this.camera, w, h);
      ao.output = GTAOPass.OUTPUT.Default;
      ao.blendIntensity = 0.8;
      ao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 12 });
      this.ao = ao;
      c.addPass(ao);
    }
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.22, 0.6, 0.92);
    c.addPass(this.bloom);
    c.addPass(new OutputPass());
    this.grade = new ShaderPass(GradeShader);
    c.addPass(this.grade);
    this.composer = c;
  }

  setSize(w, h) { this.composer?.setSize(w, h); }

  // indoors/underground the bloom picks up torches and hearths
  update(inside, night) {
    if (!this.bloom) return;
    this.bloom.strength = inside ? 0.45 : 0.18 + night * 0.35;
    this.bloom.threshold = inside ? 0.75 : 0.92 - night * 0.25;
    if (this.grade) this.grade.uniforms.uVignette.value = inside ? 0.4 : 0.26;
  }

  render(dt) {
    if (this.composer) this.composer.render(dt);
    else this.renderer.render(this.scene, this.camera);
  }
}
