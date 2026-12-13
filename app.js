import * as THREE from 'three';

// ============================================================================
// DOM References
// ============================================================================
const container = document.getElementById('canvas-container');
const iosHapticLabel = document.getElementById('ios-haptic-label');
const gyroBtn = document.getElementById('gyro-permission-btn');
const gyroBtnText = document.getElementById('gyro-btn-text');

// ============================================================================
// Blueprint Physical Scale (150mm body, 240mm total length, 110mm handle, 260mm mallet)
// ============================================================================
const MM = 0.0135; // 150mm => 2.025 Three.js world units

// ============================================================================
// Cross-Platform Haptic Feedback (Android/Tablet 25ms + iOS 17.4+ Switch)
// ============================================================================
function triggerHaptic() {
  let vibrated = false;

  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    try {
      vibrated = Boolean(navigator.vibrate(25));
    } catch {
      vibrated = false;
    }
  }

  // Synchronous <label>.click() inside user gesture triggers iOS 17.4+ Taptic Engine
  if (!vibrated && iosHapticLabel) {
    try {
      iosHapticLabel.click();
    } catch {
      // Ignore on unsupported environments
    }
  }
}

// ============================================================================
// Web Audio API: Procedural Wooden Moktak Sound Synthesizer
// ============================================================================
class MoktakAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.noiseBuffer = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;

      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-12, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.002, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.12, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.92, this.ctx.currentTime);

      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 0.06);
    }

    if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  createNoiseBuffer(ctx, durationSec) {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, 1.5);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    return buffer;
  }

  playStrike(intensity = 1.0) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const jitter = 0.985 + Math.random() * 0.03;
    const vol = Math.min(Math.max(intensity, 0.7), 1.15);

    // 1. Primary hollow wooden cavity resonance (~640 Hz)
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(725 * jitter, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(638 * jitter, now + 0.016);
    bodyOsc.frequency.exponentialRampToValueAtTime(628 * jitter, now + 0.14);

    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(0.54 * vol, now + 0.0025);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(this.masterGain);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.26);

    // 2. Warm lower hollow chamber tone (~320 Hz)
    const lowOsc = ctx.createOscillator();
    const lowFilter = ctx.createBiquadFilter();
    const lowGain = ctx.createGain();
    lowOsc.type = 'triangle';
    lowOsc.frequency.setValueAtTime(348 * jitter, now);
    lowOsc.frequency.exponentialRampToValueAtTime(318 * jitter, now + 0.02);

    lowFilter.type = 'lowpass';
    lowFilter.frequency.setValueAtTime(880, now);

    lowGain.gain.setValueAtTime(0.0001, now);
    lowGain.gain.linearRampToValueAtTime(0.24 * vol, now + 0.003);
    lowGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);

    lowOsc.connect(lowFilter);
    lowFilter.connect(lowGain);
    lowGain.connect(this.masterGain);
    lowOsc.start(now);
    lowOsc.stop(now + 0.17);

    // 3. Characteristic bright woody overtone (~1340 Hz)
    const overtoneOsc = ctx.createOscillator();
    const overtoneGain = ctx.createGain();
    overtoneOsc.type = 'sine';
    overtoneOsc.frequency.setValueAtTime(1450 * jitter, now);
    overtoneOsc.frequency.exponentialRampToValueAtTime(1335 * jitter, now + 0.012);

    overtoneGain.gain.setValueAtTime(0.0001, now);
    overtoneGain.gain.linearRampToValueAtTime(0.28 * vol, now + 0.002);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.098);

    overtoneOsc.connect(overtoneGain);
    overtoneGain.connect(this.masterGain);
    overtoneOsc.start(now);
    overtoneOsc.stop(now + 0.12);

    // 4. Crisp upper wood rim transient harmonic (~2560 Hz)
    const rimOsc = ctx.createOscillator();
    const rimGain = ctx.createGain();
    rimOsc.type = 'sine';
    rimOsc.frequency.setValueAtTime(2580 * jitter, now);

    rimGain.gain.setValueAtTime(0.0001, now);
    rimGain.gain.linearRampToValueAtTime(0.11 * vol, now + 0.0015);
    rimGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);

    rimOsc.connect(rimGain);
    rimGain.connect(this.masterGain);
    rimOsc.start(now);
    rimOsc.stop(now + 0.05);

    // 5. Dry wood-on-wood mallet knock (bandpass filtered noise burst)
    if (this.noiseBuffer) {
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.noiseBuffer;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(1880 * jitter, now);
      bandpass.Q.setValueAtTime(3.2, now);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.0001, now);
      noiseGain.gain.linearRampToValueAtTime(0.45 * vol, now + 0.0015);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);

      noiseSrc.connect(bandpass);
      bandpass.connect(noiseGain);
      noiseGain.connect(this.masterGain);
      noiseSrc.start(now);
      noiseSrc.stop(now + 0.035);
    }
  }
}

const audioEngine = new MoktakAudioEngine();

// ============================================================================
// Procedural PBR Wood Texture Suite (Albedo + Sobel Normal + Roughness + AO)
// Warm reddish-amber apricot/jujube temple wood (살구나무/대추나무)
// ============================================================================
function createWoodPBRTextures(maxAnisotropy) {
  const size = 1024;
  const heightField = new Float32Array(size * size);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d');
  const aImg = aCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');
  const rImg = rCtx.createImageData(size, size);

  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = size;
  aoCanvas.height = size;
  const oCtx = aoCanvas.getContext('2d');
  const oImg = oCtx.createImageData(size, size);

  // Deterministic lightweight hash for fine wood pores & handcrafted variation
  function hash2(x, y) {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  for (let y = 0; y < size; y++) {
    const ny = y / size;
    for (let x = 0; x < size; x++) {
      const nx = x / size;

      // Flowing cathedral / arch growth rings (seamless toroidal frequencies)
      const flowWarp =
        Math.sin(nx * Math.PI * 2 + Math.sin(ny * Math.PI * 2) * 0.9) * 0.14 +
        Math.sin(ny * Math.PI * 4 - nx * Math.PI * 2) * 0.055 +
        Math.sin((nx * 4 + ny * 6) * Math.PI * 2) * 0.018;

      // Elliptical cathedral rings running organically along curvature
      const dx = (nx - 0.5) * 1.15;
      const dy = (ny - 0.5) * 2.15;
      const dist = Math.sqrt(dx * dx + dy * dy) + flowWarp;

      const ringWave = (Math.sin(dist * Math.PI * 28) + 1) * 0.5;
      const ringCrevice = Math.pow(ringWave, 2.8); // Crisp dark latewood rings

      // Fine longitudinal wood fibers
      const fibers =
        (Math.sin(ny * Math.PI * 210 + Math.sin(nx * Math.PI * 4) * 3.8) + 1) * 0.5;

      // Elongated open wood pores (dark micro-vessels along grain)
      const poreCellX = Math.floor(nx * 52);
      const poreCellY = Math.floor(ny * 340);
      const poreRand = hash2(poreCellX, poreCellY);
      const poreLocalX = (nx * 52) - poreCellX;
      const poreMask =
        poreRand > 0.84 && poreLocalX > 0.15 && poreLocalX < 0.85
          ? (poreRand - 0.84) * 5.2
          : 0;

      // Broad warm tonal richness (hand-rubbed temple wood patina)
      const patina =
        (Math.sin(nx * Math.PI * 2 + 0.8) * Math.cos(ny * Math.PI * 2 - 0.4) + 1) * 0.5;

      // Combined surface height (1 = raised smooth earlywood, 0 = recessed grain/pore)
      const depth = THREE.MathUtils.clamp(
        ringCrevice * 0.56 + fibers * 0.13 + poreMask * 0.34,
        0,
        1
      );
      heightField[y * size + x] = 1.0 - depth;

      // Warm reddish-amber apricot/jujube palette matching Image 4 (#cc8549 <-> #5b2e13)
      const tone = THREE.MathUtils.clamp(depth * 0.82 + (1 - patina) * 0.16, 0, 1);
      const r = Math.min(255, Math.max(0, 208 - tone * 104 + patina * 12));
      const g = Math.min(255, Math.max(0, 136 - tone * 82 + patina * 7));
      const b = Math.min(255, Math.max(0, 74 - tone * 52 + patina * 3));

      const idx = (y * size + x) * 4;
      aImg.data[idx] = r;
      aImg.data[idx + 1] = g;
      aImg.data[idx + 2] = b;
      aImg.data[idx + 3] = 255;

      // Roughness map: smoother (~0.76 * 0.45 ≈ 0.34) on satin ridges, rougher (~1.0 * 0.45) in crevices
      const roughVal = Math.floor(THREE.MathUtils.clamp(192 + depth * 63, 180, 255));
      rImg.data[idx] = roughVal;
      rImg.data[idx + 1] = roughVal;
      rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;

      // Subtle AO darkening inside grain crevices and pores
      const aoVal = Math.floor(THREE.MathUtils.clamp(255 - depth * 72, 165, 255));
      oImg.data[idx] = aoVal;
      oImg.data[idx + 1] = aoVal;
      oImg.data[idx + 2] = aoVal;
      oImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  oCtx.putImageData(oImg, 0, 0);

  // Tangent-space Sobel Normal Map from heightField
  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = size;
  normalCanvas.height = size;
  const nCtx = normalCanvas.getContext('2d');
  const nImg = nCtx.createImageData(size, size);
  const strength = 2.6;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const tl = heightField[ym * size + xm];
      const t = heightField[ym * size + x];
      const tr = heightField[ym * size + xp];
      const l = heightField[y * size + xm];
      const r = heightField[y * size + xp];
      const bl = heightField[yp * size + xm];
      const b = heightField[yp * size + x];
      const br = heightField[yp * size + xp];

      const dX = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dY = (bl + 2 * b + br) - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * size + x) * 4;
      nImg.data[idx] = Math.floor((nx * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.floor((ny * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.floor((nz * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const setupTex = (canvas, isColor = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1.2, 1.2);
    tex.anisotropy = Math.min(8, maxAnisotropy);
    return tex;
  };

  return {
    map: setupTex(albedoCanvas, true),
    normalMap: setupTex(normalCanvas, false),
    roughnessMap: setupTex(roughCanvas, false),
    aoMap: setupTex(aoCanvas, false),
  };
}

// ============================================================================
// Procedural Warm Studio Environment Map (PMREMGenerator — No External HDRI)
// ============================================================================
function createWarmStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0d1119);

  // Warm upper-right golden softbox (produces satin lacquer sheen on wood dome)
  const keyPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(7, 5),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffdfa8).multiplyScalar(2.6) })
  );
  keyPanel.position.set(5.2, 5.0, 3.8);
  keyPanel.lookAt(0, 0, 0);
  envScene.add(keyPanel);

  // Soft overhead warm temple skylight
  const topPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe9ca).multiplyScalar(1.1) })
  );
  topPanel.position.set(0, 7.2, 0);
  topPanel.rotation.x = Math.PI / 2;
  envScene.add(topPanel);

  // Cool deep-indigo fill panel on left for atmospheric night contrast
  const leftPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 6),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0x3a4d6b).multiplyScalar(0.95) })
  );
  leftPanel.position.set(-6.5, 1.5, 2.0);
  leftPanel.lookAt(0, 0, 0);
  envScene.add(leftPanel);

  // Subtle amber rim reflector behind
  const rimPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 4),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb566).multiplyScalar(1.8) })
  );
  rimPanel.position.set(-1.5, 2.5, -6.0);
  rimPanel.lookAt(0, 0, 0);
  envScene.add(rimPanel);

  const envRT = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();

  keyPanel.geometry.dispose();
  keyPanel.material.dispose();
  topPanel.geometry.dispose();
  topPanel.material.dispose();
  leftPanel.geometry.dispose();
  leftPanel.material.dispose();
  rimPanel.geometry.dispose();
  rimPanel.material.dispose();

  return envRT.texture;
}

// ============================================================================
// Atmospheric Textures (Incense Smoke Wisp, Soft Golden Particle, Blossom Petal)
// ============================================================================
function createSmokeTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, size, size);

  // Layered soft organic smoke puffs
  const puffs = [
    { x: 0.5, y: 0.52, r: 0.44, a: 0.22 },
    { x: 0.38, y: 0.44, r: 0.3, a: 0.16 },
    { x: 0.62, y: 0.46, r: 0.28, a: 0.15 },
    { x: 0.48, y: 0.32, r: 0.24, a: 0.14 },
    { x: 0.54, y: 0.66, r: 0.26, a: 0.12 },
  ];

  puffs.forEach((p) => {
    const gx = p.x * size;
    const gy = p.y * size;
    const gr = p.r * size;
    const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
    grad.addColorStop(0, `rgba(240, 232, 222, ${p.a})`);
    grad.addColorStop(0.55, `rgba(218, 212, 206, ${(p.a * 0.45).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(200, 200, 210, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  });

  return new THREE.CanvasTexture(canvas);
}

function createGlowDotTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 245, 220, 1)');
  grad.addColorStop(0.32, 'rgba(252, 212, 146, 0.72)');
  grad.addColorStop(0.7, 'rgba(235, 168, 92, 0.18)');
  grad.addColorStop(1, 'rgba(235, 168, 92, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return new THREE.CanvasTexture(canvas);
}

function createPetalTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(size / 2, size / 2);

  // Delicate sakura/cherry-blossom petal silhouette with subtle tip notch
  ctx.beginPath();
  ctx.moveTo(0, 44);
  ctx.bezierCurveTo(-34, 24, -36, -24, -10, -44);
  ctx.quadraticCurveTo(0, -34, 10, -44);
  ctx.bezierCurveTo(36, -24, 34, 24, 0, 44);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, 44, 0, -44);
  grad.addColorStop(0, 'rgba(236, 178, 190, 0.92)');
  grad.addColorStop(0.55, 'rgba(252, 224, 230, 0.95)');
  grad.addColorStop(1, 'rgba(255, 245, 247, 0.96)');

  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================================
// Three.js Scene, Fog, Camera, Renderer & 3-Point Studio Lighting
// ============================================================================
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0b0e14, 0.044);

const camera = new THREE.PerspectiveCamera(
  36,
  container.clientWidth / Math.max(container.clientHeight, 1),
  0.1,
  50
);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(container.clientWidth, container.clientHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

// Bake procedural warm studio environment map for clearcoat & PBR wood sheen
scene.environment = createWarmStudioEnvironment(renderer);

// 3-Point Warm Zen Studio Lighting
const ambientLight = new THREE.AmbientLight(0xd9e1f2, 0.34);
scene.add(ambientLight);

const hemiLight = new THREE.HemisphereLight(0xffe9cc, 0x141b29, 0.56);
scene.add(hemiLight);

// 1. Warm Upper-Right Key SpotLight (creates the signature golden beam & soft shadow)
const keySpotLight = new THREE.SpotLight(0xffe4bd, 38, 18, Math.PI * 0.27, 0.62, 1.5);
keySpotLight.position.set(4.4, 5.8, 3.6);
keySpotLight.castShadow = true;
keySpotLight.shadow.mapSize.set(1024, 1024);
keySpotLight.shadow.bias = -0.001;
keySpotLight.shadow.radius = 5;
scene.add(keySpotLight);
scene.add(keySpotLight.target);

// 2. Soft Natural Directional Fill Light
const dirLight = new THREE.DirectionalLight(0xfff1dc, 1.35);
dirLight.position.set(2.4, 4.8, 4.2);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(1024, 1024);
dirLight.shadow.camera.near = 1.0;
dirLight.shadow.camera.far = 16.0;
dirLight.shadow.camera.left = -3.8;
dirLight.shadow.camera.right = 3.8;
dirLight.shadow.camera.top = 3.8;
dirLight.shadow.camera.bottom = -3.8;
dirLight.shadow.bias = -0.001;
dirLight.shadow.radius = 4;
scene.add(dirLight);

// 3. Subtle Rim / Backlight (separates silhouette cleanly from deep indigo atmosphere)
const rimPointLight = new THREE.PointLight(0xffbe72, 3.6, 14, 1.7);
rimPointLight.position.set(-2.6, 2.2, -3.4);
scene.add(rimPointLight);

const coolBackLight = new THREE.DirectionalLight(0x7c97c4, 0.42);
coolBackLight.position.set(-4.0, -1.0, -3.2);
scene.add(coolBackLight);

// Impact warm glow pulse light positioned near the front acoustic slit
const impactPointLight = new THREE.PointLight(0xffcb82, 0.35, 9, 2.0);
impactPointLight.position.set(0.15, 0.1, 2.1);
scene.add(impactPointLight);

// ============================================================================
// PBR Wood Materials (MeshPhysicalMaterial: roughness 0.45, clearcoat 0.15)
// ============================================================================
const woodPBR = createWoodPBRTextures(renderer.capabilities.getMaxAnisotropy());

const woodMaterial = new THREE.MeshPhysicalMaterial({
  map: woodPBR.map,
  normalMap: woodPBR.normalMap,
  normalScale: new THREE.Vector2(0.55, 0.55),
  roughnessMap: woodPBR.roughnessMap,
  aoMap: woodPBR.aoMap,
  aoMapIntensity: 0.72,
  roughness: 0.45,
  metalness: 0.05,
  clearcoat: 0.15,
  clearcoatRoughness: 0.4,
  envMapIntensity: 1.2,
  emissive: new THREE.Color('#6b3610'),
  emissiveIntensity: 0.03,
});

// Darker carved end-grain wood inside the acoustic slit & circular sound-holes
const cutEdgeWoodMaterial = new THREE.MeshPhysicalMaterial({
  map: woodPBR.map,
  normalMap: woodPBR.normalMap,
  normalScale: new THREE.Vector2(0.65, 0.65),
  roughnessMap: woodPBR.roughnessMap,
  aoMap: woodPBR.aoMap,
  aoMapIntensity: 0.9,
  color: new THREE.Color('#804c27'),
  roughness: 0.62,
  metalness: 0.02,
  clearcoat: 0.04,
  clearcoatRoughness: 0.6,
  envMapIntensity: 0.85,
  emissive: new THREE.Color('#381a08'),
  emissiveIntensity: 0.02,
});

// Deep shaded interior hollow acoustic chamber
const innerCavityMaterial = new THREE.MeshStandardMaterial({
  color: new THREE.Color('#190c05'),
  roughness: 0.92,
  metalness: 0.0,
  envMapIntensity: 0.35,
});

// Hand-oiled apricot wood for the mallet
const malletWoodMaterial = new THREE.MeshPhysicalMaterial({
  map: woodPBR.map,
  normalMap: woodPBR.normalMap,
  normalScale: new THREE.Vector2(0.45, 0.45),
  roughnessMap: woodPBR.roughnessMap,
  aoMap: woodPBR.aoMap,
  aoMapIntensity: 0.6,
  color: new THREE.Color('#ebd2b4'),
  roughness: 0.42,
  metalness: 0.04,
  clearcoat: 0.18,
  clearcoatRoughness: 0.38,
  envMapIntensity: 1.2,
});

// ============================================================================
// Scene Hierarchy: Scene -> moktakRoot -> moktakRig -> moktakGroup
// ============================================================================
const moktakRoot = new THREE.Group();
moktakRoot.position.set(0, -0.14, 0);
scene.add(moktakRoot);

// Elastic impact recoil & zero-gravity mid-air floating rig
const moktakRig = new THREE.Group();
moktakRoot.add(moktakRig);

// Receives gyroscope tilt & drag inspection rotation
const moktakGroup = new THREE.Group();
const BASE_ROT_X = 0.22;
const BASE_ROT_Y = -0.56;
const BASE_ROT_Z = 0.02;
moktakGroup.rotation.set(BASE_ROT_X, BASE_ROT_Y, BASE_ROT_Z);
moktakRig.add(moktakGroup);

// Optical centering offset for body (+75mm) + rear ring handle (-165mm)
const moktakGeometryCenter = new THREE.Group();
moktakGeometryCenter.position.set(0, 0, 32 * MM);
moktakGroup.add(moktakGeometryCenter);

// ============================================================================
// 1. Deformed Pear-Shaped Body Geometry (~150mm diameter, blends into rear ring)
// ============================================================================
function ensureAOChannel(geometry) {
  if (geometry.attributes.uv && !geometry.attributes.uv2) {
    geometry.setAttribute('uv2', geometry.attributes.uv);
  }
}

function createDeformedBodyGeometry() {
  const baseRadius = 75 * MM;
  const geo = new THREE.SphereGeometry(baseRadius, 64, 48);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const nx = x / baseRadius;
    const ny = y / baseRadius;
    const nz = z / baseRadius;

    let rx = 75;
    let ry = 71;
    let rz = 75;

    // Subtle organic bottom contour
    if (ny < 0) {
      ry *= 1 - 0.04 * Math.pow(-ny, 2.4);
    }

    // Rear teardrop taper joining the horizontal ring handle cleanly (ends at -82mm)
    if (nz < 0) {
      const t = -nz;
      rx *= 1 - 0.30 * Math.pow(t, 1.55);
      ry *= 1 - 0.50 * Math.pow(t, 1.45);
      rz = 82;
    }

    pos.setXYZ(i, nx * rx * MM, ny * ry * MM, nz * rz * MM);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  ensureAOChannel(geo);
  return geo;
}

// ============================================================================
// 2. Build BodyMesh with CSG Sound Slit (~9.5mm) + Twin Side Sound-Holes (Ø26mm)
// ============================================================================
async function buildMoktakBodyMesh() {
  const bodyGeo = createDeformedBodyGeometry();

  try {
    const { Brush, Evaluator, SUBTRACTION } = await import('three-bvh-csg');

    const evaluator = new Evaluator();
    evaluator.useGroups = true;

    const outerBrush = new Brush(bodyGeo, woodMaterial);
    outerBrush.updateMatrixWorld();

    // Inner hollow acoustic chamber
    const cavityGeo = new THREE.SphereGeometry(57 * MM, 40, 32);
    cavityGeo.scale(1.0, 0.92, 1.0);
    ensureAOChannel(cavityGeo);
    const cavityBrush = new Brush(cavityGeo, innerCavityMaterial);
    cavityBrush.position.set(0, 0, 5 * MM);
    cavityBrush.updateMatrixWorld();

    // Horizontal front sound slit cutting from front (+Z) back to z = +2mm
    const slitGeo = new THREE.BoxGeometry(190 * MM, 9.5 * MM, 110 * MM);
    ensureAOChannel(slitGeo);
    const slitBrush = new Brush(slitGeo, cutEdgeWoodMaterial);
    slitBrush.position.set(0, 0, 57 * MM);
    slitBrush.updateMatrixWorld();

    // Transverse circular endpoint sound-holes (Ø26mm) at z = +2mm
    const holeGeo = new THREE.CylinderGeometry(13 * MM, 13 * MM, 190 * MM, 40);
    holeGeo.rotateZ(Math.PI / 2);
    ensureAOChannel(holeGeo);
    const holeBrush = new Brush(holeGeo, cutEdgeWoodMaterial);
    holeBrush.position.set(0, 0, 2 * MM);
    holeBrush.updateMatrixWorld();

    const hollowed = evaluator.evaluate(outerBrush, cavityBrush, SUBTRACTION);
    hollowed.updateMatrixWorld();

    const withSlit = evaluator.evaluate(hollowed, slitBrush, SUBTRACTION);
    withSlit.updateMatrixWorld();

    const finalBody = evaluator.evaluate(withSlit, holeBrush, SUBTRACTION);
    ensureAOChannel(finalBody.geometry);
    finalBody.castShadow = true;
    finalBody.receiveShadow = true;

    bodyGeo.dispose();
    cavityGeo.dispose();
    slitGeo.dispose();
    holeGeo.dispose();
    hollowed.geometry.dispose();
    withSlit.geometry.dispose();

    return finalBody;
  } catch (err) {
    console.warn('CSG module unavailable, using geometry fallback:', err);
    return buildFallbackBodyGroup();
  }
}

function buildFallbackBodyGroup() {
  const group = new THREE.Group();
  const r = 75 * MM;

  const upperGeo = new THREE.SphereGeometry(r, 56, 32, 0, Math.PI * 2, 0, Math.PI * 0.455);
  ensureAOChannel(upperGeo);
  const upper = new THREE.Mesh(upperGeo, woodMaterial);
  upper.scale.set(1.0, 0.94, 1.04);
  upper.castShadow = true;
  upper.receiveShadow = true;
  group.add(upper);

  const lowerGeo = new THREE.SphereGeometry(r, 56, 32, 0, Math.PI * 2, Math.PI * 0.545, Math.PI * 0.455);
  ensureAOChannel(lowerGeo);
  const lower = new THREE.Mesh(lowerGeo, woodMaterial);
  lower.scale.set(1.0, 0.94, 1.04);
  lower.castShadow = true;
  lower.receiveShadow = true;
  group.add(lower);

  const rearGeo = new THREE.SphereGeometry(r, 48, 18, Math.PI * 0.86, Math.PI * 1.28, Math.PI * 0.44, Math.PI * 0.12);
  ensureAOChannel(rearGeo);
  const rear = new THREE.Mesh(rearGeo, woodMaterial);
  rear.scale.set(1.0, 0.94, 1.04);
  rear.castShadow = true;
  group.add(rear);

  const cavity = new THREE.Mesh(new THREE.SphereGeometry(r * 0.86, 32, 24), innerCavityMaterial);
  cavity.scale.set(1.0, 0.94, 1.04);
  group.add(cavity);

  return group;
}

// ============================================================================
// 3. HandleMesh: Thick Horizontal Ring Handle (Outer Ø110mm, Total Length 240mm)
// ============================================================================
const handleTorusGeo = new THREE.TorusGeometry(40.5 * MM, 14.8 * MM, 32, 64);
handleTorusGeo.rotateX(Math.PI / 2);
ensureAOChannel(handleTorusGeo);
const handleMesh = new THREE.Mesh(handleTorusGeo, woodMaterial);
handleMesh.scale.set(1.0, 0.9, 1.0);
handleMesh.position.set(0, 0, -110 * MM);
handleMesh.castShadow = true;
handleMesh.receiveShadow = true;
moktakGeometryCenter.add(handleMesh);

// ============================================================================
// 4. MalletGroup (★ Corrected Orientation & Pivot per Blueprint #2 ★)
//    - Round Bead/Ball End (l = 0)  => HANDLE & ROTATION PIVOT
//    - Opposite Tapered Rounded End => STRIKING HEAD (hits upper moktak dome)
// ============================================================================
function createCorrectedMalletGeometry() {
  // Lathe profile along +Y (l in mm): ball handle centered at y=0, striking tip at y=246mm
  const profileMM = [
    // Round wooden ball handle (radius 13.5mm centered at y = 0)
    [0.0, -13.5],
    [4.6, -12.7],
    [8.8, -10.2],
    [11.8, -6.5],
    [13.4, -2.0],
    [13.5, 1.5],
    [12.2, 6.0],
    [9.4, 10.0],
    [6.2, 13.5],
    // Subtle carved collar neck right past the handgrip bead
    [5.5, 16.5],
    [6.4, 19.5],
    [5.7, 23.0],
    // Slender shaft gradually thickening toward the sculpted striking head
    [6.1, 52.0],
    [7.2, 105.0],
    [8.6, 152.0],
    [10.4, 186.0],
    // Sculpted tapered striking head (shoulder swell -> tapered rounded impact tip)
    [12.2, 200.0],
    [12.5, 210.0],
    [11.6, 224.0],
    [9.9, 237.0],
    [7.8, 243.5],
    [4.6, 246.2],
    [0.0, 247.0],
  ];

  const points = profileMM.map(([r, y]) => new THREE.Vector2(r * MM, y * MM));
  const geo = new THREE.LatheGeometry(points, 36);
  // Rotate so ball handle sits at origin (0,0,0) and tapered striking tip extends along +X
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  ensureAOChannel(geo);
  return geo;
}

const malletPivot = new THREE.Group();
// Pivot sits AT the round ball handle in the upper-left, swinging the tapered tip
// cleanly down onto the moktak's upper-left crown along a natural pendulum arc
const MALLET_PIVOT_Y = 2.03;
malletPivot.position.set(-2.315, MALLET_PIVOT_Y, -1.46);
moktakGroup.add(malletPivot);

const malletMesh = new THREE.Mesh(createCorrectedMalletGeometry(), malletWoodMaterial);
malletMesh.castShadow = true;
malletMesh.receiveShadow = true;
malletPivot.add(malletMesh);

// Pendulum arc angles around the round ball handle:
// REST (-0.14 rad): tapered tip poised above moktak crown
// STRIKE (-0.32 rad): tapered tip kisses upper wooden crown cleanly with zero clipping
const MALLET_REST_Z = -0.14;
const MALLET_STRIKE_Z = -0.32;
malletPivot.rotation.set(0.0, -0.78, MALLET_REST_Z);

// Async-build CSG hollow moktak body and mount into moktakGeometryCenter
buildMoktakBodyMesh().then((mesh) => {
  moktakGeometryCenter.add(mesh);
});

// ============================================================================
// 5. Zen Sound Resonance Rings (Custom GLSL Shader + THREE.RingGeometry)
//    Radiating horizontally right from the moktak's sound slit (y = 0)
// ============================================================================
const RIPPLE_VERTEX_SHADER = `
  varying vec2 vUv;
  varying vec3 vLocalPos;
  uniform float uTime;
  uniform float uProgress;

  void main() {
    vUv = uv;
    vec3 pos = position;
    // Subtle vertical harmonic wave undulation along the expanding sound ring
    float angle = atan(pos.z, pos.x);
    float wave = sin(angle * 5.0 + uTime * 4.5) * 0.018 * (1.0 - uProgress);
    pos.y += wave;
    vLocalPos = pos;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const RIPPLE_FRAGMENT_SHADER = `
  varying vec2 vUv;
  varying vec3 vLocalPos;
  uniform float uTime;
  uniform float uProgress;
  uniform float uOpacity;
  uniform vec3 uColor;
  uniform float uRingCount;

  void main() {
    float r = length(vLocalPos.xz);
    float angle = atan(vLocalPos.z, vLocalPos.x);

    // Normalize radial distance across RingGeometry [innerRadius=0.58 .. outerRadius=1.0]
    float radialT = clamp((r - 0.58) / 0.42, 0.0, 1.0);

    // Subtle organic sine-wave ripple distortion & flowing shimmer
    float distort =
      sin(angle * 4.0 - uTime * 3.2) * 0.025 +
      sin(angle * 9.0 + uTime * 5.4) * 0.012;
    float warpedT = clamp(radialT + distort, 0.0, 1.0);

    // Multiple crisp glowing concentric harmonic rings
    float bands = pow(0.5 + 0.5 * cos((warpedT * uRingCount - 0.5) * 6.2831853), 5.0);
    // Soft luminous mist envelope between rings
    float envelope = sin(radialT * 3.14159265);
    float softMist = pow(envelope, 1.8) * 0.36;

    // Gentle directional highlight shimmer around the ring
    float shimmer = 0.78 + 0.22 * sin(angle * 2.0 + uTime * 2.6 + radialT * 5.0);

    float intensity = (bands * envelope * 0.92 + softMist) * shimmer;
    float alpha = intensity * uOpacity;

    if (alpha < 0.004) discard;
    vec3 col = mix(uColor, vec3(1.0, 0.96, 0.86), bands * 0.55);
    gl_FragColor = vec4(col, alpha);
  }
`;

class ZenRippleRing extends THREE.Mesh {
  constructor(geometry) {
    const material = new THREE.ShaderMaterial({
      vertexShader: RIPPLE_VERTEX_SHADER,
      fragmentShader: RIPPLE_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uOpacity: { value: 0 },
        uColor: { value: new THREE.Color('#f4c786') },
        uRingCount: { value: 2.0 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    super(geometry, material);

    this.active = false;
    this.age = 0;
    this.duration = 1.2;
    this.speed = 2.0;
    this.maxOpacity = 0.75;
    this.visible = false;
  }

  trigger(options) {
    this.active = true;
    this.age = 0;
    this.duration = options.duration;
    this.speed = options.speed;
    this.maxOpacity = options.maxOpacity;

    this.position.set(0, options.y, 0);
    this.rotation.set(options.tiltX, options.rotY, options.tiltZ);
    this.scale.setScalar(options.startScale);

    this.material.uniforms.uProgress.value = 0;
    this.material.uniforms.uOpacity.value = options.maxOpacity;
    this.material.uniforms.uColor.value.set(options.color);
    this.material.uniforms.uRingCount.value = options.ringCount;
    this.visible = true;
  }

  update(dt, elapsed) {
    if (!this.active) return;

    this.age += dt;
    const progress = this.age / this.duration;

    if (progress >= 1.0) {
      this.active = false;
      this.visible = false;
      this.material.uniforms.uOpacity.value = 0;
      return;
    }

    // Smoothly decelerating expansion (scale.addScalar with natural ease-out damping)
    const speedFactor = 0.38 + 0.85 * Math.pow(1.0 - progress, 1.3);
    this.scale.addScalar(this.speed * speedFactor * dt);

    // Quick crisp bloom then serene fade-out
    const fadeIn = Math.min(progress / 0.06, 1.0);
    const fadeOut = Math.pow(Math.max(0, 1.0 - progress), 1.85);

    this.material.uniforms.uTime.value = elapsed;
    this.material.uniforms.uProgress.value = progress;
    this.material.uniforms.uOpacity.value = this.maxOpacity * fadeIn * fadeOut;
  }
}

const RIPPLE_POOL_SIZE = 16;
const ripplePool = [];
const sharedRippleGeo = new THREE.RingGeometry(0.58, 1.0, 96, 4);
sharedRippleGeo.rotateX(-Math.PI / 2);

for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
  const ring = new ZenRippleRing(sharedRippleGeo);
  moktakRoot.add(ring);
  ripplePool.push(ring);
}

let rippleCursor = 0;

function triggerZenRippleBurst(hitX = 0) {
  // Primary luminous golden concentric resonance emitted horizontally from the sound slit (y = 0)
  const primary = ripplePool[rippleCursor];
  rippleCursor = (rippleCursor + 1) % RIPPLE_POOL_SIZE;
  primary.trigger({
    duration: 1.35,
    startScale: 1.28,
    speed: 2.1,
    maxOpacity: 0.78,
    color: '#fad69e',
    ringCount: 2.0,
    y: -0.02,
    tiltX: 0.06,
    rotY: Math.random() * Math.PI * 2,
    tiltZ: -hitX * 0.06,
  });

  // Secondary softer wider incense-gold harmonic wave
  const secondary = ripplePool[rippleCursor];
  rippleCursor = (rippleCursor + 1) % RIPPLE_POOL_SIZE;
  secondary.trigger({
    duration: 1.85,
    startScale: 1.18,
    speed: 2.45,
    maxOpacity: 0.42,
    color: '#d89b56',
    ringCount: 3.0,
    y: -0.08,
    tiltX: 0.04,
    rotY: Math.random() * Math.PI * 2,
    tiltZ: hitX * 0.04,
  });
}

// ============================================================================
// 6. Zen Atmospheric Elements: Golden Dust (THREE.Points), Incense Smoke, Petals
// ============================================================================
const atmosphereGroup = new THREE.Group();
scene.add(atmosphereGroup);

// 6-A. Floating Golden Dust / Ember Particles (THREE.Points)
const DUST_COUNT = 95;
const dustPositions = new Float32Array(DUST_COUNT * 3);
const dustSpeeds = new Float32Array(DUST_COUNT);
const dustPhases = new Float32Array(DUST_COUNT);

for (let i = 0; i < DUST_COUNT; i++) {
  dustPositions[i * 3] = (Math.random() - 0.5) * 7.6;
  dustPositions[i * 3 + 1] = (Math.random() - 0.5) * 6.4;
  dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 5.2 - 0.4;
  dustSpeeds[i] = 0.08 + Math.random() * 0.16;
  dustPhases[i] = Math.random() * Math.PI * 2;
}

const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));

const dustMat = new THREE.PointsMaterial({
  map: createGlowDotTexture(),
  color: new THREE.Color('#ffdca2'),
  size: 0.085,
  transparent: true,
  opacity: 0.65,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  sizeAttenuation: true,
});

const dustPoints = new THREE.Points(dustGeo, dustMat);
atmosphereGroup.add(dustPoints);

// 6-B. Wispy Rising Incense Smoke (향 연기)
const smokeTexture = createSmokeTexture();
const SMOKE_COUNT = 10;
const smokeWisps = [];

for (let i = 0; i < SMOKE_COUNT; i++) {
  const mat = new THREE.SpriteMaterial({
    map: smokeTexture,
    color: new THREE.Color('#d8d2cb'),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    rotation: Math.random() * Math.PI * 2,
  });
  const sprite = new THREE.Sprite(mat);
  atmosphereGroup.add(sprite);

  const wisp = {
    sprite,
    age: (i / SMOKE_COUNT) * 9.0,
    life: 8.5 + Math.random() * 3.5,
    originX: 0.35 + (Math.random() - 0.5) * 1.35,
    originZ: -0.95 - Math.random() * 0.9,
    driftX: (Math.random() - 0.35) * 0.18,
    riseSpeed: 0.24 + Math.random() * 0.12,
    swayAmp: 0.18 + Math.random() * 0.18,
    swayFreq: 0.45 + Math.random() * 0.35,
    phase: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 0.14,
    baseScale: 1.15 + Math.random() * 0.55,
    peakOpacity: 0.12 + Math.random() * 0.07,
  };
  smokeWisps.push(wisp);
}

// 6-C. Intermittently Drifting Pink Blossom Petals (분홍빛 꽃잎)
const petalTexture = createPetalTexture();
const petalGeo = new THREE.PlaneGeometry(0.19, 0.22, 3, 3);
// Gently cup the petal geometry so it catches soft light organically
const pPos = petalGeo.attributes.position;
for (let i = 0; i < pPos.count; i++) {
  const px = pPos.getX(i);
  const py = pPos.getY(i);
  pPos.setZ(i, (px * px * 2.2) - (py * py * 1.1));
}
petalGeo.computeVertexNormals();

const petalMat = new THREE.MeshStandardMaterial({
  map: petalTexture,
  transparent: true,
  opacity: 0.86,
  roughness: 0.55,
  metalness: 0.0,
  side: THREE.DoubleSide,
  depthWrite: false,
  emissive: new THREE.Color('#5c2e38'),
  emissiveIntensity: 0.18,
});

const PETAL_COUNT = 8;
const petals = [];

function resetPetal(p, initialSpread = false) {
  p.mesh.position.set(
    (Math.random() - 0.4) * 5.8,
    initialSpread ? (Math.random() - 0.5) * 5.6 : 3.2 + Math.random() * 2.2,
    (Math.random() - 0.5) * 2.6 + 0.15
  );
  p.fallSpeed = 0.22 + Math.random() * 0.18;
  p.driftX = -0.14 - Math.random() * 0.14;
  p.swayAmp = 0.28 + Math.random() * 0.25;
  p.swayFreq = 0.7 + Math.random() * 0.55;
  p.phase = Math.random() * Math.PI * 2;
  p.rotSpeedX = (Math.random() - 0.5) * 0.9;
  p.rotSpeedY = (Math.random() - 0.5) * 1.1;
  p.rotSpeedZ = (Math.random() - 0.5) * 0.8;
  const s = 0.72 + Math.random() * 0.45;
  p.mesh.scale.setScalar(s);
}

for (let i = 0; i < PETAL_COUNT; i++) {
  const mesh = new THREE.Mesh(petalGeo, petalMat);
  atmosphereGroup.add(mesh);
  const p = { mesh };
  resetPetal(p, true);
  petals.push(p);
}

// ============================================================================
// Ground Shadow Catcher (Soft floating shadow below the hovering moktak)
// ============================================================================
const groundShadowPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(10, 10),
  new THREE.ShadowMaterial({ opacity: 0.28 })
);
groundShadowPlane.rotation.x = -Math.PI / 2;
groundShadowPlane.position.set(0, -1.62, 0);
groundShadowPlane.receiveShadow = true;
moktakRoot.add(groundShadowPlane);

// ============================================================================
// Device Gyroscope (DeviceOrientationEvent) + Parallax Toggle + Drag State
// ============================================================================
const tiltState = {
  enabled: false,
  gyroAvailable: false,
  gyroActive: false,
  permissionGranted: false,
  calibrated: false,
  baseBeta: 0,
  baseGamma: 0,
  targetRotX: 0,
  targetRotY: 0,
  targetCamX: 0,
  targetCamY: 0,
  curRotX: 0,
  curRotY: 0,
  curShiftX: 0,
  curShiftY: 0,
};

const dragState = {
  isDown: false,
  isDragging: false,
  pointerId: null,
  startX: 0,
  startY: 0,
  lastX: 0,
  lastY: 0,
  targetRotX: 0,
  targetRotY: 0,
  curRotX: 0,
  curRotY: 0,
};

const hoverState = {
  targetX: 0,
  targetY: 0,
  curX: 0,
  curY: 0,
};

let gyroListenerAttached = false;

function getScreenOrientationAngle() {
  if (window.screen && window.screen.orientation && typeof window.screen.orientation.angle === 'number') {
    return window.screen.orientation.angle;
  }
  return typeof window.orientation === 'number' ? window.orientation : 0;
}

function updateGyroButtonUI(customLabel) {
  if (!gyroBtn || !gyroBtnText) return;
  gyroBtn.classList.toggle('is-active', tiltState.enabled);
  gyroBtn.setAttribute('aria-pressed', String(tiltState.enabled));
  if (customLabel) {
    gyroBtnText.textContent = customLabel;
  } else {
    gyroBtnText.textContent = tiltState.enabled ? '기울기 효과 켜짐' : '기울기 효과 켜기';
  }
}

function onDeviceOrientation(event) {
  if (event.beta == null || event.gamma == null) return;
  tiltState.gyroAvailable = true;

  if (!tiltState.enabled) return;

  const angle = getScreenOrientationAngle();
  let beta = event.beta;
  let gamma = event.gamma;

  if (angle === 90) {
    const tmp = beta;
    beta = -gamma;
    gamma = tmp;
  } else if (angle === -90 || angle === 270) {
    const tmp = beta;
    beta = gamma;
    gamma = -tmp;
  } else if (angle === 180) {
    beta = -beta;
    gamma = -gamma;
  }

  if (!tiltState.calibrated) {
    tiltState.baseBeta = THREE.MathUtils.clamp(beta, -60, 80);
    tiltState.baseGamma = THREE.MathUtils.clamp(gamma, -45, 45);
    tiltState.calibrated = true;
  }

  const relBeta = THREE.MathUtils.clamp(beta - tiltState.baseBeta, -45, 45);
  const relGamma = THREE.MathUtils.clamp(gamma - tiltState.baseGamma, -45, 45);

  tiltState.gyroActive = true;
  tiltState.targetRotX = relBeta * 0.005;
  tiltState.targetRotY = relGamma * 0.005;
  tiltState.targetCamX = relGamma * 0.011;
  tiltState.targetCamY = -relBeta * 0.008;
}

function attachGyroListener() {
  if (gyroListenerAttached) return;
  window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });
  gyroListenerAttached = true;
}

function resetTiltTargets() {
  tiltState.gyroActive = false;
  tiltState.calibrated = false;
  tiltState.targetRotX = 0;
  tiltState.targetRotY = 0;
  tiltState.targetCamX = 0;
  tiltState.targetCamY = 0;
}

function initDeviceOrientationControls() {
  const hasDeviceOrientation = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
  const needsIOSPermission =
    hasDeviceOrientation && typeof DeviceOrientationEvent.requestPermission === 'function';

  // On Android / non-iOS devices, listen passively to detect gyro availability
  if (hasDeviceOrientation && !needsIOSPermission) {
    attachGyroListener();
  }

  updateGyroButtonUI();

  if (!gyroBtn) return;

  gyroBtn.addEventListener('click', async (event) => {
    event.stopPropagation();

    // Turning OFF
    if (tiltState.enabled) {
      tiltState.enabled = false;
      resetTiltTargets();
      updateGyroButtonUI();
      return;
    }

    // Turning ON (request iOS Safari permission when required)
    if (needsIOSPermission && !tiltState.permissionGranted) {
      try {
        const response = await DeviceOrientationEvent.requestPermission();
        if (response === 'granted') {
          tiltState.permissionGranted = true;
          tiltState.enabled = true;
          tiltState.calibrated = false;
          attachGyroListener();
          updateGyroButtonUI();
        } else {
          updateGyroButtonUI('기울기 권한 거부됨');
          setTimeout(() => updateGyroButtonUI(), 1800);
        }
      } catch {
        updateGyroButtonUI('센서 사용 불가');
        setTimeout(() => updateGyroButtonUI(), 1800);
      }
      return;
    }

    // Android / Tablet / Desktop parallax toggle ON
    tiltState.enabled = true;
    tiltState.calibrated = false;
    if (hasDeviceOrientation) attachGyroListener();
    updateGyroButtonUI();
  });
}

initDeviceOrientationControls();

// ============================================================================
// Elastic Spring & Damping Recoil Physics (Instant Rapid-Tap Response)
// ============================================================================
const physics = {
  compress: 0,
  compressVel: 0,
  tiltX: 0,
  tiltXVel: 0,
  tiltZ: 0,
  tiltZVel: 0,
  glow: 0,
  dustImpulse: 0,
  malletPhase: 0,
  malletStriking: false,
  malletStrikeTime: 0,
};

const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();

function triggerMoktakStrike(clientX, clientY) {
  // 1. Trigger wood audio & haptic vibration synchronously inside user gesture
  audioEngine.playStrike(1.0);
  triggerHaptic();

  // 2. Compute optional directional bias via raycast
  let biasX = 0;
  let biasY = 0;

  if (typeof clientX === 'number' && typeof clientY === 'number') {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObject(moktakGroup, true);
      if (hits.length > 0) {
        const localPoint = moktakGroup.worldToLocal(hits[0].point.clone());
        biasX = THREE.MathUtils.clamp(localPoint.x * 0.65, -0.7, 0.7);
        biasY = THREE.MathUtils.clamp(localPoint.z * 0.5, -0.5, 0.5);
      } else {
        biasX = THREE.MathUtils.clamp(pointerNDC.x * 0.45, -0.5, 0.5);
      }
    }
  }

  // 3. Spring/Damping recoil impulse (smoothly stacks on fast consecutive taps)
  physics.compress = Math.min(physics.compress + 0.058, 0.15);
  physics.compressVel = Math.min(physics.compressVel + 1.48, 2.3);

  physics.tiltXVel = THREE.MathUtils.clamp(physics.tiltXVel + 1.2 + biasY * 0.55, -2.1, 2.2);
  physics.tiltZVel = THREE.MathUtils.clamp(
    physics.tiltZVel - biasX * 1.35 + (Math.random() - 0.5) * 0.22,
    -2.1,
    2.1
  );

  physics.glow = 1.0;
  physics.dustImpulse = Math.min(physics.dustImpulse + 0.85, 1.4);

  // 4. Restart pendulum arc strike animation immediately
  physics.malletStriking = true;
  physics.malletStrikeTime = 0;

  // 5. Emit horizontal shader-driven Zen sound ripples from the moktak's sound slit
  triggerZenRippleBurst(biasX);
}

// ============================================================================
// Pointer (Instant Tap Strike + Gentle Drag Inspection) & Keyboard Input
// ============================================================================
container.addEventListener('pointerdown', (event) => {
  if (event.pointerType === 'mouse' && event.button !== 0) return;

  triggerMoktakStrike(event.clientX, event.clientY);

  dragState.isDown = true;
  dragState.isDragging = false;
  dragState.pointerId = event.pointerId;
  dragState.startX = event.clientX;
  dragState.startY = event.clientY;
  dragState.lastX = event.clientX;
  dragState.lastY = event.clientY;

  try {
    container.setPointerCapture(event.pointerId);
  } catch {
    // Ignore if pointer capture is unsupported
  }
});

container.addEventListener('pointermove', (event) => {
  // Subtle desktop pointer parallax when tilt effect is enabled or passively subtle
  if (event.pointerType === 'mouse' && !dragState.isDown && !tiltState.gyroActive) {
    const nx = (event.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
    const ny = (event.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
    hoverState.targetX = THREE.MathUtils.clamp(nx, -1, 1);
    hoverState.targetY = THREE.MathUtils.clamp(ny, -1, 1);
  }

  if (!dragState.isDown || event.pointerId !== dragState.pointerId) return;

  const totalDx = event.clientX - dragState.startX;
  const totalDy = event.clientY - dragState.startY;
  if (!dragState.isDragging && Math.hypot(totalDx, totalDy) > 6) {
    dragState.isDragging = true;
    container.classList.add('is-dragging');
  }

  if (dragState.isDragging) {
    const dx = event.clientX - dragState.lastX;
    const dy = event.clientY - dragState.lastY;

    dragState.targetRotY = THREE.MathUtils.clamp(dragState.targetRotY + dx * 0.0075, -1.15, 1.15);
    dragState.targetRotX = THREE.MathUtils.clamp(dragState.targetRotX + dy * 0.0055, -0.55, 0.55);
  }

  dragState.lastX = event.clientX;
  dragState.lastY = event.clientY;
});

function endPointerDrag(event) {
  if (!dragState.isDown || (event && event.pointerId !== dragState.pointerId)) return;

  dragState.isDown = false;
  dragState.isDragging = false;
  dragState.pointerId = null;
  container.classList.remove('is-dragging');
}

container.addEventListener('pointerup', endPointerDrag);
container.addEventListener('pointercancel', endPointerDrag);

container.addEventListener('pointerleave', () => {
  hoverState.targetX = 0;
  hoverState.targetY = 0;
});

container.addEventListener('contextmenu', (event) => {
  event.preventDefault();
});

window.addEventListener('keydown', (event) => {
  if (event.code === 'Space' || event.code === 'Enter') {
    if (event.repeat) return;
    event.preventDefault();
    triggerMoktakStrike();
  }
});

// ============================================================================
// Responsive Viewport Layout (PC, Tablet, Mobile Portrait & Landscape)
// ============================================================================
const cameraBase = {
  x: 0,
  y: 1.18,
  z: 6.2,
  lookY: -0.08,
};

function updateViewportLayout() {
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;
  const aspect = width / Math.max(height, 1);

  camera.aspect = aspect;

  let camZ = 6.2;
  let camY = 1.18;
  let rootY = -0.14;

  if (aspect < 0.7) {
    // Portrait phones
    camZ = THREE.MathUtils.clamp((7.4 / Math.max(aspect, 0.45)) * 0.56 + 3.0, 6.9, 8.9);
    camY = 1.38;
    rootY = -0.18;
  } else if (aspect < 1.05) {
    // Tablets / square viewports
    camZ = 6.8;
    camY = 1.28;
    rootY = -0.16;
  } else if (height < 520) {
    // Compact landscape mobile
    camZ = 6.7;
    camY = 1.02;
    rootY = -0.26;
  }

  cameraBase.x = 0;
  cameraBase.y = camY;
  cameraBase.z = camZ;

  camera.position.set(cameraBase.x, cameraBase.y, cameraBase.z);
  camera.lookAt(0, cameraBase.lookY, 0);
  camera.updateProjectionMatrix();

  moktakRoot.position.y = rootY;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
}

window.addEventListener('resize', updateViewportLayout);
window.addEventListener('orientationchange', () => {
  tiltState.calibrated = false;
  setTimeout(updateViewportLayout, 90);
});
updateViewportLayout();

// ============================================================================
// Main Animation Loop
// ============================================================================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  // --- 1. Damped Spring Physics (Strike Compression & Micro-Vibration) ---
  const stiffness = 215;
  const damping = 16.2;

  const compressAcc = -stiffness * physics.compress - damping * physics.compressVel;
  physics.compressVel += compressAcc * dt;
  physics.compress += physics.compressVel * dt;

  const tiltStiffness = 148;
  const tiltDamping = 13.0;

  const tiltXAcc = -tiltStiffness * physics.tiltX - tiltDamping * physics.tiltXVel;
  physics.tiltXVel += tiltXAcc * dt;
  physics.tiltX += physics.tiltXVel * dt;

  const tiltZAcc = -tiltStiffness * physics.tiltZ - tiltDamping * physics.tiltZVel;
  physics.tiltZVel += tiltZAcc * dt;
  physics.tiltZ += physics.tiltZVel * dt;

  const c = THREE.MathUtils.clamp(physics.compress, -0.09, 0.2);
  const scaleY = 1 - c;
  const scaleXZ = 1 + c * 0.54;

  // Zero-gravity mid-air meditative floating: y = Math.sin(time) * 0.05
  const idleFloatY = Math.sin(elapsed * 1.15) * 0.05;
  const idleSwayY = Math.sin(elapsed * 0.65) * 0.024;

  // --- 2. Device Gyroscope Tilt (Priority) & Drag / Hover Parallax Lerp (0.08) ---
  const lerpAlpha = 1 - Math.pow(1 - 0.08, dt * 60);

  if (!dragState.isDown) {
    const decay = tiltState.gyroActive ? 0.065 : 0.032;
    const returnAlpha = 1 - Math.pow(1 - decay, dt * 60);
    dragState.targetRotX += (0 - dragState.targetRotX) * returnAlpha;
    dragState.targetRotY += (0 - dragState.targetRotY) * returnAlpha;
  }

  dragState.curRotX += (dragState.targetRotX - dragState.curRotX) * lerpAlpha;
  dragState.curRotY += (dragState.targetRotY - dragState.curRotY) * lerpAlpha;

  tiltState.curRotX += (tiltState.targetRotX - tiltState.curRotX) * lerpAlpha;
  tiltState.curRotY += (tiltState.targetRotY - tiltState.curRotY) * lerpAlpha;

  hoverState.curX += (hoverState.targetX - hoverState.curX) * lerpAlpha;
  hoverState.curY += (hoverState.targetY - hoverState.curY) * lerpAlpha;

  // Desktop hover parallax scales up smoothly when user enables the tilt toggle
  const desktopStrength = tiltState.enabled ? 1.0 : 0.35;
  const activeTiltRotX = tiltState.gyroActive
    ? tiltState.curRotX
    : hoverState.curY * 0.085 * desktopStrength;
  const activeTiltRotY = tiltState.gyroActive
    ? tiltState.curRotY
    : hoverState.curX * 0.12 * desktopStrength;

  const targetCamX =
    cameraBase.x +
    (tiltState.gyroActive ? tiltState.targetCamX : hoverState.curX * 0.28 * desktopStrength);
  const targetCamY =
    cameraBase.y +
    (tiltState.gyroActive ? tiltState.targetCamY : -hoverState.curY * 0.18 * desktopStrength);

  camera.position.x += (targetCamX - camera.position.x) * lerpAlpha;
  camera.position.y += (targetCamY - camera.position.y) * lerpAlpha;
  camera.lookAt(0, cameraBase.lookY, 0);

  const targetShiftX = tiltState.gyroActive
    ? tiltState.curRotY * 0.55
    : hoverState.curX * 0.07 * desktopStrength;
  const targetShiftY = tiltState.gyroActive
    ? -tiltState.curRotX * 0.4
    : -hoverState.curY * 0.05 * desktopStrength;
  tiltState.curShiftX += (targetShiftX - tiltState.curShiftX) * lerpAlpha;
  tiltState.curShiftY += (targetShiftY - tiltState.curShiftY) * lerpAlpha;

  moktakRig.scale.set(scaleXZ, scaleY, scaleXZ);
  moktakRig.position.set(tiltState.curShiftX, idleFloatY - c * 0.32 + tiltState.curShiftY, 0);
  moktakRig.rotation.set(physics.tiltX, idleSwayY, physics.tiltZ);

  moktakGroup.rotation.set(
    BASE_ROT_X + activeTiltRotX + dragState.curRotX,
    BASE_ROT_Y + activeTiltRotY + dragState.curRotY,
    BASE_ROT_Z - activeTiltRotY * 0.16
  );

  // --- 3. Warm Wood Emissive & Resonance Light Pulse ---
  physics.glow = Math.max(0, physics.glow - dt * 3.4);
  const easedGlow = physics.glow * physics.glow;
  woodMaterial.emissiveIntensity = 0.03 + easedGlow * 0.2;
  cutEdgeWoodMaterial.emissiveIntensity = 0.02 + easedGlow * 0.12;
  impactPointLight.intensity = 0.35 + easedGlow * 1.6;

  // --- 4. Corrected Mallet Pendulum Arc Strike (Ball Handle Pivot -> Tapered Tip Hit) ---
  if (physics.malletStriking) {
    physics.malletStrikeTime += dt;
    const hitDuration = 0.048;
    const returnDuration = 0.24;

    if (physics.malletStrikeTime <= hitDuration) {
      const t = physics.malletStrikeTime / hitDuration;
      physics.malletPhase = 1 - Math.pow(1 - t, 3);
    } else if (physics.malletStrikeTime <= hitDuration + returnDuration) {
      const t = (physics.malletStrikeTime - hitDuration) / returnDuration;
      const easeOut = 1 - Math.pow(1 - t, 2.4);
      physics.malletPhase = 1 - easeOut;
    } else {
      physics.malletPhase = 0;
      physics.malletStriking = false;
    }
  }

  const malletIdle = Math.sin(elapsed * 1.15 - 0.55) * 0.02;
  malletPivot.rotation.z =
    THREE.MathUtils.lerp(MALLET_REST_Z, MALLET_STRIKE_Z, physics.malletPhase) + malletIdle;
  malletPivot.position.y = MALLET_PIVOT_Y + idleFloatY * 0.45;

  // --- 5. Update Custom Shader Zen Sound Ripples ---
  for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
    ripplePool[i].update(dt, elapsed);
  }

  // --- 6. Update Zen Atmosphere (Golden Dust, Incense Smoke, Pink Petals) ---
  physics.dustImpulse = Math.max(0, physics.dustImpulse - dt * 1.5);
  const dustAttr = dustGeo.attributes.position;
  for (let i = 0; i < DUST_COUNT; i++) {
    let x = dustAttr.getX(i);
    let y = dustAttr.getY(i);
    const z = dustAttr.getZ(i);

    y += (dustSpeeds[i] + physics.dustImpulse * 0.28) * dt;
    x += Math.sin(elapsed * 0.65 + dustPhases[i]) * 0.06 * dt;

    if (y > 3.4) {
      y = -3.2;
      x = (Math.random() - 0.5) * 7.6;
    }
    dustAttr.setXYZ(i, x, y, z);
  }
  dustAttr.needsUpdate = true;
  dustMat.opacity = 0.55 + easedGlow * 0.3;

  // Rising wispy incense smoke
  for (let i = 0; i < SMOKE_COUNT; i++) {
    const w = smokeWisps[i];
    w.age += dt;
    if (w.age >= w.life) {
      w.age = 0;
      w.originX = 0.3 + (Math.random() - 0.5) * 1.4;
      w.originZ = -0.85 - Math.random() * 0.9;
    }
    const p = w.age / w.life;
    const riseY = -0.35 + p * w.life * w.riseSpeed;
    const swayX = Math.sin(elapsed * w.swayFreq + w.phase) * w.swayAmp * (0.4 + p);
    w.sprite.position.set(w.originX + w.driftX * w.age + swayX, riseY, w.originZ);

    const scale = w.baseScale * (0.7 + p * 1.55);
    w.sprite.scale.set(scale, scale * 1.18, 1);
    w.sprite.material.rotation += w.rotSpeed * dt;

    const fade = Math.sin(p * Math.PI);
    w.sprite.material.opacity = w.peakOpacity * Math.pow(fade, 1.3);
  }

  // Drifting pink blossom petals
  for (let i = 0; i < PETAL_COUNT; i++) {
    const p = petals[i];
    p.mesh.position.y -= p.fallSpeed * dt;
    p.mesh.position.x += (p.driftX + Math.sin(elapsed * p.swayFreq + p.phase) * p.swayAmp) * dt;
    p.mesh.position.z += Math.cos(elapsed * p.swayFreq * 0.7 + p.phase) * 0.09 * dt;

    p.mesh.rotation.x += p.rotSpeedX * dt;
    p.mesh.rotation.y += p.rotSpeedY * dt;
    p.mesh.rotation.z += p.rotSpeedZ * dt;

    if (p.mesh.position.y < -3.2 || p.mesh.position.x < -4.2) {
      resetPetal(p, false);
    }
  }

  renderer.render(scene, camera);
}

animate();
