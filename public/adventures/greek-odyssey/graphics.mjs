// Realistic lighting: physical sky, image-based lighting, soft shadows and post-processing (ambient occlusion + bloom).
import * as THREE from "/games/math-army/vendor/build/three.module.js";
import { Sky } from "./addons/objects/Sky.js";
import { EffectComposer } from "./addons/postprocessing/EffectComposer.js";
import { RenderPass } from "./addons/postprocessing/RenderPass.js";
import { GTAOPass } from "./addons/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "./addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "./addons/postprocessing/OutputPass.js";

// Late-morning Mediterranean sun: high enough for bright light, low enough for long, readable shadows.
export const SUN_OFFSET = new THREE.Vector3(55, 50, 32);
const HAZE = "#c8d6df";

export function setupGraphics(renderer, scene, camera, sun) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.52;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const sky = new Sky();
  sky.scale.setScalar(1000);
  const u = sky.material.uniforms;
  u.turbidity.value = 6;
  u.rayleigh.value = 1.6;
  u.mieCoefficient.value = 0.004;
  u.mieDirectionalG.value = 0.82;
  u.sunPosition.value.copy(SUN_OFFSET).normalize();
  scene.add(sky);

  // Bake the sky into an environment map so every surface gets soft sky light and reflections.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = new Sky();
  envSky.scale.setScalar(100);
  for (const k of Object.keys(u)) envSky.material.uniforms[k].value = u[k].value;
  envScene.add(envSky);
  // A warm ground disc so the lower hemisphere bounces sunlit earth instead of sky colour.
  const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 32), new THREE.MeshBasicMaterial({ color: "#8f8358", side: THREE.DoubleSide }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -2;
  envScene.add(ground);
  const envRT = pmrem.fromScene(envScene, 0.02);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.85;
  pmrem.dispose();

  scene.background = null;
  scene.fog = new THREE.FogExp2(HAZE, 0.0034);
  sun.color.set("#fff0d8");
  sun.intensity = 3.0;

  let high = true;
  let composer = null, gtao = null, bloom = null;
  const size = new THREE.Vector2();

  function buildComposer() {
    renderer.getDrawingBufferSize(size);
    const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, target);
    composer.addPass(new RenderPass(scene, camera));
    gtao = new GTAOPass(scene, camera, size.x, size.y);
    gtao.blendIntensity = 0.85;
    gtao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.6, thickness: 1.2, scale: 1, samples: 12 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    composer.addPass(gtao);
    bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.12, 0.4, 1.0);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  return {
    sky,
    get high() { return high; },
    setQuality(on) {
      high = on;
      sun.shadow.mapSize.setScalar(on ? 4096 : 2048);
      sun.shadow.radius = on ? 3 : 1;
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, on ? 1.75 : 1.25));
      if (on && !composer) buildComposer();
      this.resize(window.innerWidth, window.innerHeight);
    },
    resize(w, h) {
      renderer.setSize(w, h, false);
      if (composer) {
        composer.setPixelRatio(renderer.getPixelRatio());
        composer.setSize(w, h);
      }
    },
    follow(x, y, z) {
      sky.position.copy(camera.position);
      sun.position.set(x + SUN_OFFSET.x, y + SUN_OFFSET.y, z + SUN_OFFSET.z);
      sun.target.position.set(x, y, z);
    },
    render() {
      if (high && composer) composer.render();
      else renderer.render(scene, camera);
    },
  };
}
