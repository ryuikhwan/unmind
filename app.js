import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// ============================================================================
// DOM References
// ============================================================================
const container = document.getElementById('canvas-container');
const iosHapticLabel = document.getElementById('ios-haptic-label');
const gyroBtn = document.getElementById('gyro-permission-btn');
const gyroBtnText = document.getElementById('gyro-btn-text');

// ============================================================================
// Blueprint Physical Scale (150mm body, 240mm total length, 110mm handle)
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
// Hand-Sanded Oiled Walnut / Cherry Wood Procedural Textures
// Low-frequency, wide organic grain, gentle contrast (#b88256 <-> #7a4b2a)
// ============================================================================
function createSoftOiledWoodTextures(maxAnisotropy) {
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

  // Smooth value-noise helper (toroidally tileable) for soft organic wood fibers
  const gridN = 64;
  const noiseGrid = new Float32Array(gridN * gridN);
  for (let i = 0; i < gridN * gridN; i++) {
    const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
    noiseGrid[i] = s - Math.floor(s);
  }

  function smoothNoise(u, v) {
    const x = ((u % 1) + 1) % 1 * gridN;
    const y = ((v % 1) + 1) % 1 * gridN;
    const x0 = Math.floor(x) % gridN;
    const y0 = Math.floor(y) % gridN;
    const x1 = (x0 + 1) % gridN;
    const y1 = (y0 + 1) % gridN;
    const fx = x - Math.floor(x);
    const fy = y - Math.floor(y);
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);

    const n00 = noiseGrid[y0 * gridN + x0];
    const n10 = noiseGrid[y0 * gridN + x1];
    const n01 = noiseGrid[y1 * gridN + x0];
    const n11 = noiseGrid[y1 * gridN + x1];

    const nx0 = n00 + (n10 - n00) * sx;
    const nx1 = n01 + (n11 - n01) * sx;
    return nx0 + (nx1 - nx0) * sy;
  }

  // Light grain (#b88256 = 184, 130, 86) & Dark grain (#7a4b2a = 122, 75, 42)
  const lightR = 184;
  const lightG = 130;
  const lightB = 86;
  const darkR = 122;
  const darkG = 75;
  const darkB = 42;

  for (let y = 0; y < size; y++) {
    const ny = y / size;
    for (let x = 0; x < size; x++) {
      const nx = x / size;

      // Wide, flowing low-frequency warp so wood rings wrap gently around the curved body
      const nLow = smoothNoise(nx * 0.25, ny * 0.25);
      const nMid = smoothNoise(nx * 0.6, ny * 0.35);
      const warp =
        Math.sin(nx * Math.PI * 2 + Math.sin(ny * Math.PI * 2) * 0.65) * 0.14 +
        (nLow - 0.5) * 0.22 +
        (nMid - 0.5) * 0.08;

      // Broad cathedral/elliptical growth rings (low frequency: ~10 gentle rings)
      const dx = (nx - 0.5) * 1.05;
      const dy = (ny - 0.5) * 1.85;
      const dist = Math.sqrt(dx * dx + dy * dy) + warp;

      // Soft cosine blending (no harsh black stripes)
      const primaryRing = (Math.sin(dist * Math.PI * 11.0) + 1.0) * 0.5;
      const secondaryRing = (Math.sin(dist * Math.PI * 22.0 + 0.9) + 1.0) * 0.5;
      const smoothRing = primaryRing * 0.72 + Math.pow(secondaryRing, 1.4) * 0.28;

      // Very delicate, sanded wood grain streaks (low amplitude)
      const fineFiber = smoothNoise(nx * 0.45, ny * 3.8);

      // Broad natural warm/cool wood patina across the body
      const broadTone =
        (Math.sin(nx * Math.PI * 2 + 0.5) * Math.cos(ny * Math.PI * 2 - 0.3) + 1.0) * 0.5;

      // Gentle blend factor [0..1] between #b88256 and #7a4b2a
      const t = THREE.MathUtils.clamp(
        smoothRing * 0.68 + fineFiber * 0.14 + (1.0 - broadTone) * 0.18,
        0.0,
        1.0
      );

      // Subtle height variation for whisper-soft normal relief
      heightField[y * size + x] = 1.0 - (smoothRing * 0.65 + fineFiber * 0.35);

      const idx = (y * size + x) * 4;
      aImg.data[idx] = Math.round(lightR + (darkR - lightR) * t);
      aImg.data[idx + 1] = Math.round(lightG + (darkG - lightG) * t);
      aImg.data[idx + 2] = Math.round(lightB + (darkB - lightB) * t);
      aImg.data[idx + 3] = 255;

      // Subtle satin-matte roughness variation (keeps effective roughness ~0.64..0.72)
      const roughVal = Math.round(230 + t * 25);
      rImg.data[idx] = roughVal;
      rImg.data[idx + 1] = roughVal;
      rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Subtle Sobel Normal Map (low strength for silky hand-sanded surface)
  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = size;
  normalCanvas.height = size;
  const nCtx = normalCanvas.getContext('2d');
  const nImg = nCtx.createImageData(size, size);
  const normalStrength = 0.65;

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

      let nx = -dX * normalStrength;
      let ny = -dY * normalStrength;
      let nz = 1.0;
      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * size + x) * 4;
      nImg.data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const setupTex = (canvas, isColor = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1.0, 1.0);
    tex.anisotropy = Math.min(8, maxAnisotropy);
    return tex;
  };

  return {
    map: setupTex(albedoCanvas, true),
    normalMap: setupTex(normalCanvas, false),
    roughnessMap: setupTex(roughCanvas, false),
  };
}

// ============================================================================
// Atmospheric Textures (Layered Incense Smoke, Soft Golden Dust, Blossom Petal)
// ============================================================================
function createSmokeTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, size, size);

  // Dreamy wispy incense curls
  const puffs = [
    { x: 0.5, y: 0.54, r: 0.44, a: 0.2 },
    { x: 0.37, y: 0.44, r: 0.31, a: 0.16 },
    { x: 0.63, y: 0.42, r: 0.28, a: 0.15 },
    { x: 0.47, y: 0.29, r: 0.24, a: 0.14 },
    { x: 0.56, y: 0.67, r: 0.26, a: 0.12 },
  ];

  puffs.forEach((p) => {
    const gx = p.x * size;
    const gy = p.y * size;
    const gr = p.r * size;
    const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
    grad.addColorStop(0, `rgba(235, 228, 220, ${p.a})`);
    grad.addColorStop(0.52, `rgba(208, 205, 202, ${(p.a * 0.42).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(190, 195, 208, 0)');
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
  grad.addColorStop(0, 'rgba(255, 246, 224, 1)');
  grad.addColorStop(0.3, 'rgba(255, 214, 148, 0.72)');
  grad.addColorStop(0.68, 'rgba(235, 168, 92, 0.16)');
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

  ctx.beginPath();
  ctx.moveTo(0, 44);
  ctx.bezierCurveTo(-34, 24, -36, -24, -10, -44);
  ctx.quadraticCurveTo(0, -34, 10, -44);
  ctx.bezierCurveTo(36, -24, 34, 24, 0, 44);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, 44, 0, -44);
  grad.addColorStop(0, 'rgba(232, 174, 186, 0.9)');
  grad.addColorStop(0.55, 'rgba(250, 222, 228, 0.94)');
  grad.addColorStop(1, 'rgba(255, 244, 246, 0.96)');

  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================================
// Three.js Scene, Backdrop Shader, RoomEnvironment, Lighting & Post-Processing
// ============================================================================
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0b0e14, 0.036);

const camera = new THREE.PerspectiveCamera(
  36,
  container.clientWidth / Math.max(container.clientHeight, 1),
  0.1,
  60
);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(container.clientWidth, container.clientHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

// Fullscreen Moody Indigo + Upper-Right Golden Shaft Backdrop (works seamlessly with EffectComposer)
const backdropGeo = new THREE.PlaneGeometry(2, 2);
const backdropMat = new THREE.ShaderMaterial({
  depthTest: false,
  depthWrite: false,
  fog: false,
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.9999, 1.0);
    }
  `,
  fragmentShader: `
    varying vec2 vUv;
    void main() {
      // Deep nocturnal charcoal / indigo base
      vec3 edgeCol = vec3(0.032, 0.042, 0.062);
      vec3 centerCol = vec3(0.072, 0.092, 0.125);
      float radial = length((vUv - vec2(0.48, 0.48)) * vec2(1.1, 1.0));
      vec3 col = mix(centerCol, edgeCol, smoothstep(0.0, 0.88, radial));

      // Diagonal warm golden beam from upper-right (matching Reference Image #3)
      vec2 beamOrigin = vec2(0.92, 0.96);
      vec2 d = vUv - beamOrigin;
      float dist = length(d * vec2(1.1, 0.85));
      // Soft directional shaft aligned along (-0.65, -0.76)
      vec2 dir = normalize(vec2(-0.62, -0.78));
      float proj = max(0.0, dot(d, dir));
      float perp = abs(d.x * dir.y - d.y * dir.x);
      float shaft = exp(-perp * 4.4) * smoothstep(1.25, 0.0, proj) * 0.24;
      float cornerGlow = exp(-dist * 2.15) * 0.34;

      vec3 warmLight = vec3(0.56, 0.41, 0.24);
      col += warmLight * (cornerGlow + shaft);

      // Subtle atmospheric mist haze near the lower third
      float lowerHaze = smoothstep(0.45, 0.0, vUv.y) * exp(-abs(vUv.x - 0.55) * 2.2) * 0.045;
      col += vec3(0.24, 0.28, 0.35) * lowerHaze;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const backdropMesh = new THREE.Mesh(backdropGeo, backdropMat);
backdropMesh.frustumCulled = false;
backdropMesh.renderOrder = -1000;
scene.add(backdropMesh);

// RoomEnvironment + PMREMGenerator for silky soft reflections (no harsh plastic glare)
const pmremGenerator = new THREE.PMREMGenerator(renderer);
const roomEnv = new RoomEnvironment();
scene.environment = pmremGenerator.fromScene(roomEnv, 0.04).texture;
scene.environmentIntensity = 0.6;
roomEnv.dispose();
pmremGenerator.dispose();

// Post-Processing: EffectComposer + RenderPass + UnrealBloomPass + OutputPass
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(container.clientWidth, container.clientHeight),
  0.3,  // strength (subtle dreamy glow)
  0.8,  // radius (soft atmospheric halo)
  0.85  // threshold (only luminous golden ripples & bright motes bloom)
);
composer.addPass(bloomPass);

const outputPass = new OutputPass();
composer.addPass(outputPass);

// ============================================================================
// Soft Diagonal 3-Point Studio Lighting (Matching Reference Image #3)
// ============================================================================
const hemiLight = new THREE.HemisphereLight(0xf6e6d0, 0x111722, 0.38);
scene.add(hemiLight);

// Primary Warm Upper-Right Diagonal Key Light (#ffdfb0) -> creates soft light band & mallet shadow
const keyLight = new THREE.DirectionalLight(0xffdfb0, 2.25);
keyLight.position.set(4.4, 5.6, 3.1);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 1.0;
keyLight.shadow.camera.far = 16.0;
keyLight.shadow.camera.left = -3.4;
keyLight.shadow.camera.right = 3.4;
keyLight.shadow.camera.top = 3.4;
keyLight.shadow.camera.bottom = -3.4;
keyLight.shadow.bias = -0.0008;
keyLight.shadow.normalBias = 0.015;
keyLight.shadow.radius = 6;
scene.add(keyLight);

// Focused Upper-Right Warm Spot Accent for the diagonal luminous band on the moktak dome
const keySpot = new THREE.SpotLight(0xffdfb0, 16, 16, Math.PI * 0.22, 0.78, 1.5);
keySpot.position.set(4.0, 5.0, 3.4);
keySpot.target.position.set(0.15, 0.1, 0.2);
scene.add(keySpot);
scene.add(keySpot.target);

// Subtle Rim Light outlining the dark left silhouette & handle curve
const rimLight = new THREE.DirectionalLight(0xeed4b4, 0.62);
rimLight.position.set(-4.2, 2.2, -3.6);
scene.add(rimLight);

// Gentle cool-indigo underside fill so shadow side keeps rich nocturnal depth
const fillLight = new THREE.DirectionalLight(0x526480, 0.28);
fillLight.position.set(-3.0, -2.5, 2.2);
scene.add(fillLight);

// Subtle warm pulse light near the acoustic mouth on strike
const impactPointLight = new THREE.PointLight(0xffcb82, 0.22, 8, 2.0);
impactPointLight.position.set(0.1, -0.05, 2.1);
scene.add(impactPointLight);

// ============================================================================
// Hand-Sanded Oiled Wood Material (MeshPhysicalMaterial)
// roughness: 0.70, normalScale: 0.12, clearcoat: 0.15, sheen: 0.3
// ============================================================================
const woodTextures = createSoftOiledWoodTextures(renderer.capabilities.getMaxAnisotropy());

const woodMaterial = new THREE.MeshPhysicalMaterial({
  map: woodTextures.map,
  normalMap: woodTextures.normalMap,
  normalScale: new THREE.Vector2(0.12, 0.12),
  roughnessMap: woodTextures.roughnessMap,
  roughness: 0.7,
  metalness: 0.0,
  clearcoat: 0.15,
  clearcoatRoughness: 0.45,
  sheen: 0.3,
  sheenRoughness: 0.8,
  sheenColor: new THREE.Color(0xd4a373),
  emissive: new THREE.Color('#5c2f10'),
  emissiveIntensity: 0.02,
});

// Slightly deeper shaded wood inside carved slit lips & circular sound-holes
const cutEdgeWoodMaterial = new THREE.MeshPhysicalMaterial({
  map: woodTextures.map,
  normalMap: woodTextures.normalMap,
  normalScale: new THREE.Vector2(0.14, 0.14),
  roughnessMap: woodTextures.roughnessMap,
  color: new THREE.Color('#8e6446'),
  roughness: 0.75,
  metalness: 0.0,
  clearcoat: 0.08,
  clearcoatRoughness: 0.55,
  sheen: 0.2,
  sheenRoughness: 0.85,
  sheenColor: new THREE.Color(0xd4a373),
});

// Deep dark acoustic interior cavity
const innerCavityMaterial = new THREE.MeshStandardMaterial({
  color: new THREE.Color('#130a04'),
  roughness: 0.94,
  metalness: 0.0,
});

// Smooth oiled wood for the mallet (warm cherry/walnut matching the moktak)
const malletWoodMaterial = new THREE.MeshPhysicalMaterial({
  map: woodTextures.map,
  normalMap: woodTextures.normalMap,
  normalScale: new THREE.Vector2(0.1, 0.1),
  roughnessMap: woodTextures.roughnessMap,
  color: new THREE.Color('#cfa07a'),
  roughness: 0.66,
  metalness: 0.0,
  clearcoat: 0.15,
  clearcoatRoughness: 0.45,
  sheen: 0.3,
  sheenRoughness: 0.8,
  sheenColor: new THREE.Color(0xd4a373),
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
// Angled to match Reference Image #3 (mouth front-left, right sound-hole visible, ring handle back-right)
const moktakGroup = new THREE.Group();
const BASE_ROT_X = 0.24;
const BASE_ROT_Y = -0.48;
const BASE_ROT_Z = 0.02;
moktakGroup.rotation.set(BASE_ROT_X, BASE_ROT_Y, BASE_ROT_Z);
moktakRig.add(moktakGroup);

// Optical centering offset for body (+75mm) + rear ring handle (-165mm)
const moktakGeometryCenter = new THREE.Group();
moktakGeometryCenter.position.set(0, 0, 32 * MM);
moktakGroup.add(moktakGeometryCenter);

// ============================================================================
// 1. Deformed Pear-Shaped Body Geometry (High-segment smooth silhouette)
// ============================================================================
function createDeformedBodyGeometry() {
  const baseRadius = 75 * MM;
  const geo = new THREE.SphereGeometry(baseRadius, 80, 60);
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

    if (ny < 0) {
      ry *= 1 - 0.04 * Math.pow(-ny, 2.4);
    }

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
  return geo;
}

// ============================================================================
// 2. CSG BodyMesh + Rounded Bevel/Chamfer Lips around Sound Slit & Sound-Holes
// ============================================================================
function createBeveledSlitLipArc(yOffsetMM) {
  // Smooth rounded bevel tube along the outer front slit edge so light wraps softly
  const yAbs = Math.abs(yOffsetMM);
  const R = Math.sqrt(Math.max(1, 75 * 75 - yAbs * yAbs)) * MM;
  const tubeR = 3.4 * MM;
  const arcLen = Math.PI * 0.94; // Spans cleanly from left sound-hole across front to right sound-hole

  const lipGeo = new THREE.TorusGeometry(R - tubeR * 0.9, tubeR, 24, 72, arcLen);
  lipGeo.rotateZ(Math.PI * 0.03);
  lipGeo.rotateX(Math.PI / 2);

  const lipMesh = new THREE.Mesh(lipGeo, woodMaterial);
  lipMesh.position.y = yOffsetMM * MM;
  lipMesh.castShadow = true;
  lipMesh.receiveShadow = true;
  return lipMesh;
}

function createSoundHoleBevelRim(sideSign) {
  // Subtle chamfered wooden fillet around each side circular sound-hole
  const rimGeo = new THREE.TorusGeometry(13.0 * MM, 2.4 * MM, 20, 48);
  rimGeo.rotateY(Math.PI / 2);
  const rimMesh = new THREE.Mesh(rimGeo, woodMaterial);
  rimMesh.position.set(sideSign * 73.2 * MM, 0, 2 * MM);
  rimMesh.scale.set(0.55, 1.0, 1.0);
  rimMesh.castShadow = true;
  rimMesh.receiveShadow = true;
  return rimMesh;
}

async function buildMoktakBodyMesh() {
  const bodyGeo = createDeformedBodyGeometry();

  try {
    const { Brush, Evaluator, SUBTRACTION } = await import('three-bvh-csg');

    const evaluator = new Evaluator();
    evaluator.useGroups = true;

    const outerBrush = new Brush(bodyGeo, woodMaterial);
    outerBrush.updateMatrixWorld();

    // Inner hollow acoustic chamber
    const cavityGeo = new THREE.SphereGeometry(57 * MM, 44, 34);
    cavityGeo.scale(1.0, 0.92, 1.0);
    const cavityBrush = new Brush(cavityGeo, innerCavityMaterial);
    cavityBrush.position.set(0, 0, 5 * MM);
    cavityBrush.updateMatrixWorld();

    // Horizontal front sound slit (~10.5mm height)
    const slitGeo = new THREE.BoxGeometry(190 * MM, 10.5 * MM, 110 * MM);
    const slitBrush = new Brush(slitGeo, cutEdgeWoodMaterial);
    slitBrush.position.set(0, 0, 57 * MM);
    slitBrush.updateMatrixWorld();

    // Transverse circular endpoint sound-holes (Ø26mm) at z = +2mm
    const holeGeo = new THREE.CylinderGeometry(13 * MM, 13 * MM, 190 * MM, 48);
    holeGeo.rotateZ(Math.PI / 2);
    const holeBrush = new Brush(holeGeo, cutEdgeWoodMaterial);
    holeBrush.position.set(0, 0, 2 * MM);
    holeBrush.updateMatrixWorld();

    const hollowed = evaluator.evaluate(outerBrush, cavityBrush, SUBTRACTION);
    hollowed.updateMatrixWorld();

    const withSlit = evaluator.evaluate(hollowed, slitBrush, SUBTRACTION);
    withSlit.updateMatrixWorld();

    const finalBody = evaluator.evaluate(withSlit, holeBrush, SUBTRACTION);
    finalBody.castShadow = true;
    finalBody.receiveShadow = true;

    bodyGeo.dispose();
    cavityGeo.dispose();
    slitGeo.dispose();
    holeGeo.dispose();
    hollowed.geometry.dispose();
    withSlit.geometry.dispose();

    const wrapper = new THREE.Group();
    wrapper.add(finalBody);

    // Add rounded hand-sanded bevel lips along upper/lower slit edges & sound-holes
    wrapper.add(createBeveledSlitLipArc(5.2));
    wrapper.add(createBeveledSlitLipArc(-5.2));
    wrapper.add(createSoundHoleBevelRim(1));
    wrapper.add(createSoundHoleBevelRim(-1));

    return wrapper;
  } catch (err) {
    console.warn('CSG module unavailable, using geometry fallback:', err);
    return buildFallbackBodyGroup();
  }
}

function buildFallbackBodyGroup() {
  const group = new THREE.Group();
  const r = 75 * MM;

  const upper = new THREE.Mesh(
    new THREE.SphereGeometry(r, 64, 36, 0, Math.PI * 2, 0, Math.PI * 0.455),
    woodMaterial
  );
  upper.scale.set(1.0, 0.94, 1.04);
  upper.castShadow = true;
  upper.receiveShadow = true;
  group.add(upper);

  const lower = new THREE.Mesh(
    new THREE.SphereGeometry(r, 64, 36, 0, Math.PI * 2, Math.PI * 0.545, Math.PI * 0.455),
    woodMaterial
  );
  lower.scale.set(1.0, 0.94, 1.04);
  lower.castShadow = true;
  lower.receiveShadow = true;
  group.add(lower);

  const rear = new THREE.Mesh(
    new THREE.SphereGeometry(r, 52, 20, Math.PI * 0.86, Math.PI * 1.28, Math.PI * 0.44, Math.PI * 0.12),
    woodMaterial
  );
  rear.scale.set(1.0, 0.94, 1.04);
  rear.castShadow = true;
  group.add(rear);

  const cavity = new THREE.Mesh(new THREE.SphereGeometry(r * 0.86, 36, 28), innerCavityMaterial);
  cavity.scale.set(1.0, 0.94, 1.04);
  group.add(cavity);

  group.add(createBeveledSlitLipArc(5.2));
  group.add(createBeveledSlitLipArc(-5.2));

  return group;
}

// ============================================================================
// 3. HandleMesh: High-Segment Smooth Horizontal Ring Handle (Ø110mm)
// ============================================================================
const handleTorusGeo = new THREE.TorusGeometry(40.5 * MM, 15.0 * MM, 44, 80);
handleTorusGeo.rotateX(Math.PI / 2);
const handleMesh = new THREE.Mesh(handleTorusGeo, woodMaterial);
handleMesh.scale.set(1.0, 0.9, 1.0);
handleMesh.position.set(0, 0, -110 * MM);
handleMesh.castShadow = true;
handleMesh.receiveShadow = true;
moktakGeometryCenter.add(handleMesh);

// ============================================================================
// 4. MalletGroup (Matching Reference Image #3: Smooth High-Segment Sphere + Cylinder)
//    Enters diagonally from the right with a silky spherical knob poised above crown
// ============================================================================
function createSmoothMalletGeometry() {
  // High-resolution Lathe profile (64 radial segments) smoothly blending
  // a spherical wooden head (radius 16.5mm) into a gently tapered shaft via a concave fillet
  const pts = [];
  const headR = 16.5;
  const headCenterY = -205; // Tip head positioned at x = -205 * MM along mallet axis

  // Smooth hemispherical-to-neck curve (20 steps around spherical head)
  for (let i = 0; i <= 20; i++) {
    const theta = Math.PI - (i / 20) * (Math.PI * 0.82); // PI (tip) -> 0.18*PI (neck)
    const r = Math.max(0.0, Math.sin(theta) * headR);
    const y = headCenterY + Math.cos(theta) * headR;
    pts.push(new THREE.Vector2(r * MM, y * MM));
  }

  // Silky concave fillet transition from spherical knob into tapered cylindrical shaft
  const neckFillet = [
    [8.2, -190.0],
    [7.4, -186.5],
    [7.5, -181.0],
    [8.1, -162.0],
    [9.2, -115.0],
    [10.4, -55.0],
    [11.4, 10.0],
    [12.2, 85.0],
    [12.5, 135.0],
    [11.0, 144.0],
    [7.0, 149.0],
    [0.0, 151.0],
  ];

  neckFillet.forEach(([r, y]) => {
    pts.push(new THREE.Vector2(r * MM, y * MM));
  });

  const geo = new THREE.LatheGeometry(pts, 64);
  // Rotate so head extends along -X (toward moktak crown) and shaft extends along +X (right side)
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

const malletPivot = new THREE.Group();
// Positioned off to the right so the diagonal shaft enters cleanly like Reference Image #3
// and the round wooden head hovers right above the center-top of the moktak
const MALLET_PIVOT_Y = 0.22;
malletPivot.position.set(2.38, MALLET_PIVOT_Y, 0.22);
moktakGroup.add(malletPivot);

const malletMesh = new THREE.Mesh(createSmoothMalletGeometry(), malletWoodMaterial);
malletMesh.castShadow = true;
malletMesh.receiveShadow = true;
malletPivot.add(malletMesh);

// Diagonal resting & strike angles calibrated for non-clipping crown contact
const MALLET_REST_Z = -0.50;
const MALLET_STRIKE_Z = -0.335;
malletPivot.rotation.set(0.02, 0.16, MALLET_REST_Z);

// Async-build beveled CSG moktak body
buildMoktakBodyMesh().then((mesh) => {
  moktakGeometryCenter.add(mesh);
});

// ============================================================================
// 5. Golden Sound Resonance Ripples (Ambient Halo + Dynamic Tap Waves + Bloom)
//    HDR golden intensity (> 0.85) softly activates UnrealBloomPass
// ============================================================================
const RIPPLE_VERTEX_SHADER = `
  varying vec3 vLocalPos;
  uniform float uTime;
  uniform float uProgress;

  void main() {
    vec3 pos = position;
    float angle = atan(pos.z, pos.x);
    float wave = sin(angle * 4.0 + uTime * 3.4) * 0.014 * (1.0 - uProgress * 0.7);
    pos.y += wave;
    vLocalPos = pos;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const RIPPLE_FRAGMENT_SHADER = `
  varying vec3 vLocalPos;
  uniform float uTime;
  uniform float uProgress;
  uniform float uOpacity;
  uniform vec3 uColor;
  uniform float uRingCount;
  uniform float uFlowSpeed;

  void main() {
    float r = length(vLocalPos.xz);
    float angle = atan(vLocalPos.z, vLocalPos.x);

    // Normalize across RingGeometry [0.54 .. 1.0]
    float radialT = clamp((r - 0.54) / 0.46, 0.0, 1.0);

    // Subtle flowing wave distortion around waist
    float distort =
      sin(angle * 3.0 - uTime * 2.2) * 0.02 +
      sin(angle * 7.0 + uTime * 3.8) * 0.008;
    float warpedT = radialT + distort - uTime * uFlowSpeed;

    // Fine luminous concentric rings (matching Image #3's sleek golden halo)
    float bands = pow(0.5 + 0.5 * cos(warpedT * uRingCount * 6.2831853), 7.5);
    float envelope = sin(radialT * 3.14159265);
    float softGlow = pow(envelope, 2.2) * 0.24;

    // Directional golden sheen (brighter on the sunlit right/front arc)
    float sheen = 0.68 + 0.32 * sin(angle * 2.0 - 0.5 + uTime * 1.4);

    float intensity = (bands * envelope * 1.05 + softGlow) * sheen;
    float alpha = intensity * uOpacity;

    if (alpha < 0.003) discard;

    // Subtle HDR core (> 1.0) so UnrealBloomPass blooms only the fine golden crests
    vec3 coreCol = mix(uColor, vec3(1.55, 1.32, 0.92), bands * 0.65);
    gl_FragColor = vec4(coreCol, alpha);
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
        uColor: { value: new THREE.Color('#f0c27b') },
        uRingCount: { value: 3.0 },
        uFlowSpeed: { value: 0.0 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    super(geometry, material);

    this.active = false;
    this.age = 0;
    this.duration = 1.4;
    this.speed = 1.85;
    this.maxOpacity = 0.72;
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
    this.material.uniforms.uFlowSpeed.value = 0.0;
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

    const speedFactor = 0.35 + 0.85 * Math.pow(1.0 - progress, 1.35);
    this.scale.addScalar(this.speed * speedFactor * dt);

    const fadeIn = Math.min(progress / 0.07, 1.0);
    const fadeOut = Math.pow(Math.max(0, 1.0 - progress), 1.9);

    this.material.uniforms.uTime.value = elapsed;
    this.material.uniforms.uProgress.value = progress;
    this.material.uniforms.uOpacity.value = this.maxOpacity * fadeIn * fadeOut;
  }
}

const sharedRippleGeo = new THREE.RingGeometry(0.54, 1.0, 96, 4);
sharedRippleGeo.rotateX(-Math.PI / 2);

// Always-present serene ambient golden aura ring around the moktak's waist (matching Image #3)
const ambientRippleMat = new THREE.ShaderMaterial({
  vertexShader: RIPPLE_VERTEX_SHADER,
  fragmentShader: RIPPLE_FRAGMENT_SHADER,
  uniforms: {
    uTime: { value: 0 },
    uProgress: { value: 0.2 },
    uOpacity: { value: 0.58 },
    uColor: { value: new THREE.Color('#e8b874') },
    uRingCount: { value: 3.5 },
    uFlowSpeed: { value: 0.14 },
  },
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
});
const ambientRippleMesh = new THREE.Mesh(sharedRippleGeo, ambientRippleMat);
ambientRippleMesh.position.set(0.05, -0.04, 0.08);
ambientRippleMesh.scale.set(2.05, 1, 1.88);
ambientRippleMesh.rotation.set(0.04, 0, 0);
moktakRoot.add(ambientRippleMesh);

// Dynamic tap ripple pool
const RIPPLE_POOL_SIZE = 16;
const ripplePool = [];

for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
  const ring = new ZenRippleRing(sharedRippleGeo);
  moktakRoot.add(ring);
  ripplePool.push(ring);
}

let rippleCursor = 0;

function triggerZenRippleBurst(hitX = 0) {
  const primary = ripplePool[rippleCursor];
  rippleCursor = (rippleCursor + 1) % RIPPLE_POOL_SIZE;
  primary.trigger({
    duration: 1.45,
    startScale: 1.38,
    speed: 2.0,
    maxOpacity: 0.82,
    color: '#f8d294',
    ringCount: 2.5,
    y: -0.04,
    tiltX: 0.05,
    rotY: Math.random() * Math.PI * 2,
    tiltZ: -hitX * 0.05,
  });

  const secondary = ripplePool[rippleCursor];
  rippleCursor = (rippleCursor + 1) % RIPPLE_POOL_SIZE;
  secondary.trigger({
    duration: 1.95,
    startScale: 1.25,
    speed: 2.35,
    maxOpacity: 0.44,
    color: '#d99e59',
    ringCount: 3.5,
    y: -0.09,
    tiltX: 0.03,
    rotY: Math.random() * Math.PI * 2,
    tiltZ: hitX * 0.04,
  });
}

// ============================================================================
// 6. Dreamy Atmosphere: Golden Dust (THREE.Points), Incense Smoke, Pink Petals
// ============================================================================
const atmosphereGroup = new THREE.Group();
scene.add(atmosphereGroup);

// 6-A. Delicate Floating Golden Dust Particles (THREE.Points)
const DUST_COUNT = 105;
const dustPositions = new Float32Array(DUST_COUNT * 3);
const dustSpeeds = new Float32Array(DUST_COUNT);
const dustPhases = new Float32Array(DUST_COUNT);

for (let i = 0; i < DUST_COUNT; i++) {
  dustPositions[i * 3] = (Math.random() - 0.42) * 7.2;
  dustPositions[i * 3 + 1] = (Math.random() - 0.5) * 6.2;
  dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 4.8 - 0.3;
  dustSpeeds[i] = 0.06 + Math.random() * 0.14;
  dustPhases[i] = Math.random() * Math.PI * 2;
}

const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));

const dustMat = new THREE.PointsMaterial({
  map: createGlowDotTexture(),
  color: new THREE.Color(1.35, 1.12, 0.78), // Subtle HDR sparkle under UnrealBloomPass
  size: 0.072,
  transparent: true,
  opacity: 0.65,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  sizeAttenuation: true,
});

const dustPoints = new THREE.Points(dustGeo, dustMat);
atmosphereGroup.add(dustPoints);

// 6-B. Wispy Rising Incense Smoke Layers (curling gently behind the moktak & handle)
const smokeTexture = createSmokeTexture();
const SMOKE_COUNT = 12;
const smokeWisps = [];

for (let i = 0; i < SMOKE_COUNT; i++) {
  const mat = new THREE.SpriteMaterial({
    map: smokeTexture,
    color: new THREE.Color('#ddd6ce'),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    rotation: Math.random() * Math.PI * 2,
  });
  const sprite = new THREE.Sprite(mat);
  atmosphereGroup.add(sprite);

  smokeWisps.push({
    sprite,
    age: (i / SMOKE_COUNT) * 9.5,
    life: 8.8 + Math.random() * 3.6,
    originX: 0.42 + (Math.random() - 0.5) * 1.45,
    originZ: -0.9 - Math.random() * 0.85,
    driftX: (Math.random() - 0.3) * 0.16,
    riseSpeed: 0.23 + Math.random() * 0.11,
    swayAmp: 0.2 + Math.random() * 0.18,
    swayFreq: 0.42 + Math.random() * 0.32,
    phase: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 0.13,
    baseScale: 1.2 + Math.random() * 0.55,
    peakOpacity: 0.13 + Math.random() * 0.07,
  });
}

// 6-C. Intermittently Drifting Soft Pink Blossom Petals (matching Image #3)
const petalTexture = createPetalTexture();
const petalGeo = new THREE.PlaneGeometry(0.18, 0.21, 3, 3);
const pPos = petalGeo.attributes.position;
for (let i = 0; i < pPos.count; i++) {
  const px = pPos.getX(i);
  const py = pPos.getY(i);
  pPos.setZ(i, px * px * 2.2 - py * py * 1.1);
}
petalGeo.computeVertexNormals();

const petalMat = new THREE.MeshStandardMaterial({
  map: petalTexture,
  transparent: true,
  opacity: 0.86,
  roughness: 0.6,
  metalness: 0.0,
  side: THREE.DoubleSide,
  depthWrite: false,
  emissive: new THREE.Color('#5a2d37'),
  emissiveIntensity: 0.16,
});

const PETAL_COUNT = 7;
const petals = [];

function resetPetal(p, initialSpread = false) {
  p.mesh.position.set(
    (Math.random() - 0.4) * 5.6,
    initialSpread ? (Math.random() - 0.5) * 5.4 : 3.2 + Math.random() * 2.0,
    (Math.random() - 0.5) * 2.4 + 0.15
  );
  p.fallSpeed = 0.2 + Math.random() * 0.16;
  p.driftX = -0.12 - Math.random() * 0.13;
  p.swayAmp = 0.26 + Math.random() * 0.22;
  p.swayFreq = 0.65 + Math.random() * 0.5;
  p.phase = Math.random() * Math.PI * 2;
  p.rotSpeedX = (Math.random() - 0.5) * 0.85;
  p.rotSpeedY = (Math.random() - 0.5) * 1.05;
  p.rotSpeedZ = (Math.random() - 0.5) * 0.75;
  p.mesh.scale.setScalar(0.72 + Math.random() * 0.42);
}

for (let i = 0; i < PETAL_COUNT; i++) {
  const mesh = new THREE.Mesh(petalGeo, petalMat);
  atmosphereGroup.add(mesh);
  const p = { mesh };
  resetPetal(p, true);
  petals.push(p);
}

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

  if (hasDeviceOrientation && !needsIOSPermission) {
    attachGyroListener();
  }

  updateGyroButtonUI();

  if (!gyroBtn) return;

  gyroBtn.addEventListener('click', async (event) => {
    event.stopPropagation();

    if (tiltState.enabled) {
      tiltState.enabled = false;
      resetTiltTargets();
      updateGyroButtonUI();
      return;
    }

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
  audioEngine.playStrike(1.0);
  triggerHaptic();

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

  physics.compress = Math.min(physics.compress + 0.056, 0.14);
  physics.compressVel = Math.min(physics.compressVel + 1.45, 2.25);

  physics.tiltXVel = THREE.MathUtils.clamp(physics.tiltXVel + 1.15 + biasY * 0.5, -2.0, 2.1);
  physics.tiltZVel = THREE.MathUtils.clamp(
    physics.tiltZVel - biasX * 1.3 + (Math.random() - 0.5) * 0.2,
    -2.0,
    2.0
  );

  physics.glow = 1.0;
  physics.dustImpulse = Math.min(physics.dustImpulse + 0.8, 1.35);

  physics.malletStriking = true;
  physics.malletStrikeTime = 0;

  triggerZenRippleBurst(biasX);
}

// ============================================================================
// Pointer (Tap Strike + Gentle Drag Inspection) & Keyboard Input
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
  y: 1.16,
  z: 5.95,
  lookY: -0.06,
};

function updateViewportLayout() {
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;
  const aspect = width / Math.max(height, 1);

  camera.aspect = aspect;

  let camZ = 5.95;
  let camY = 1.16;
  let rootY = -0.14;

  if (aspect < 0.7) {
    // Portrait phones (frames moktak + golden ripple + diagonal mallet just like Image #3)
    camZ = THREE.MathUtils.clamp((7.1 / Math.max(aspect, 0.45)) * 0.55 + 2.85, 6.7, 8.6);
    camY = 1.32;
    rootY = -0.16;
  } else if (aspect < 1.05) {
    camZ = 6.5;
    camY = 1.24;
    rootY = -0.15;
  } else if (height < 520) {
    camZ = 6.4;
    camY = 1.0;
    rootY = -0.24;
  }

  cameraBase.x = 0;
  cameraBase.y = camY;
  cameraBase.z = camZ;

  camera.position.set(cameraBase.x, cameraBase.y, cameraBase.z);
  camera.lookAt(0, cameraBase.lookY, 0);
  camera.updateProjectionMatrix();

  moktakRoot.position.y = rootY;

  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(width, height);
  bloomPass.setSize(width, height);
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

  // --- 1. Damped Spring Physics (Strike Recoil & Micro-Vibration) ---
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

  // Serene zero-gravity mid-air floating: y = Math.sin(time) * 0.05
  const idleFloatY = Math.sin(elapsed * 1.15) * 0.05;
  const idleSwayY = Math.sin(elapsed * 0.65) * 0.022;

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

  const desktopStrength = tiltState.enabled ? 1.0 : 0.35;
  const activeTiltRotX = tiltState.gyroActive
    ? tiltState.curRotX
    : hoverState.curY * 0.085 * desktopStrength;
  const activeTiltRotY = tiltState.gyroActive
    ? tiltState.curRotY
    : hoverState.curX * 0.12 * desktopStrength;

  const targetCamX =
    cameraBase.x +
    (tiltState.gyroActive ? tiltState.targetCamX : hoverState.curX * 0.26 * desktopStrength);
  const targetCamY =
    cameraBase.y +
    (tiltState.gyroActive ? tiltState.targetCamY : -hoverState.curY * 0.16 * desktopStrength);

  camera.position.x += (targetCamX - camera.position.x) * lerpAlpha;
  camera.position.y += (targetCamY - camera.position.y) * lerpAlpha;
  camera.lookAt(0, cameraBase.lookY, 0);

  const targetShiftX = tiltState.gyroActive
    ? tiltState.curRotY * 0.55
    : hoverState.curX * 0.06 * desktopStrength;
  const targetShiftY = tiltState.gyroActive
    ? -tiltState.curRotX * 0.4
    : -hoverState.curY * 0.04 * desktopStrength;
  tiltState.curShiftX += (targetShiftX - tiltState.curShiftX) * lerpAlpha;
  tiltState.curShiftY += (targetShiftY - tiltState.curShiftY) * lerpAlpha;

  moktakRig.scale.set(scaleXZ, scaleY, scaleXZ);
  moktakRig.position.set(tiltState.curShiftX, idleFloatY - c * 0.3 + tiltState.curShiftY, 0);
  moktakRig.rotation.set(physics.tiltX, idleSwayY, physics.tiltZ);

  moktakGroup.rotation.set(
    BASE_ROT_X + activeTiltRotX + dragState.curRotX,
    BASE_ROT_Y + activeTiltRotY + dragState.curRotY,
    BASE_ROT_Z - activeTiltRotY * 0.15
  );

  // --- 3. Soft Warm Emissive & Resonance Light Pulse ---
  physics.glow = Math.max(0, physics.glow - dt * 3.2);
  const easedGlow = physics.glow * physics.glow;
  woodMaterial.emissiveIntensity = 0.02 + easedGlow * 0.14;
  impactPointLight.intensity = 0.22 + easedGlow * 1.15;

  // --- 4. Diagonal Mallet Strike & Elastic Rebound ---
  if (physics.malletStriking) {
    physics.malletStrikeTime += dt;
    const hitDuration = 0.05;
    const returnDuration = 0.25;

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

  const malletIdle = Math.sin(elapsed * 1.15 - 0.5) * 0.018;
  malletPivot.rotation.z =
    THREE.MathUtils.lerp(MALLET_REST_Z, MALLET_STRIKE_Z, physics.malletPhase) + malletIdle;
  malletPivot.position.y = MALLET_PIVOT_Y + idleFloatY * 0.45;

  // --- 5. Update Ambient Golden Aura & Dynamic Tap Sound Ripples ---
  ambientRippleMat.uniforms.uTime.value = elapsed;
  ambientRippleMat.uniforms.uOpacity.value = 0.52 + Math.sin(elapsed * 1.15) * 0.08 + easedGlow * 0.28;
  ambientRippleMesh.position.y = -0.05 + idleFloatY * 0.6;

  for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
    ripplePool[i].update(dt, elapsed);
  }

  // --- 6. Update Dreamy Atmosphere (Golden Dust, Incense Smoke, Pink Petals) ---
  physics.dustImpulse = Math.max(0, physics.dustImpulse - dt * 1.4);
  const dustAttr = dustGeo.attributes.position;
  for (let i = 0; i < DUST_COUNT; i++) {
    let x = dustAttr.getX(i);
    let y = dustAttr.getY(i);
    const z = dustAttr.getZ(i);

    y += (dustSpeeds[i] + physics.dustImpulse * 0.25) * dt;
    x += Math.sin(elapsed * 0.6 + dustPhases[i]) * 0.055 * dt;

    if (y > 3.3) {
      y = -3.1;
      x = (Math.random() - 0.42) * 7.2;
    }
    dustAttr.setXYZ(i, x, y, z);
  }
  dustAttr.needsUpdate = true;
  dustMat.opacity = 0.58 + easedGlow * 0.26;

  // Wispy rising incense smoke
  for (let i = 0; i < SMOKE_COUNT; i++) {
    const w = smokeWisps[i];
    w.age += dt;
    if (w.age >= w.life) {
      w.age = 0;
      w.originX = 0.42 + (Math.random() - 0.5) * 1.45;
      w.originZ = -0.88 - Math.random() * 0.85;
    }
    const p = w.age / w.life;
    const riseY = -0.3 + p * w.life * w.riseSpeed;
    const swayX = Math.sin(elapsed * w.swayFreq + w.phase) * w.swayAmp * (0.35 + p);
    w.sprite.position.set(w.originX + w.driftX * w.age + swayX, riseY, w.originZ);

    const scale = w.baseScale * (0.72 + p * 1.55);
    w.sprite.scale.set(scale, scale * 1.2, 1);
    w.sprite.material.rotation += w.rotSpeed * dt;

    const fade = Math.sin(p * Math.PI);
    w.sprite.material.opacity = w.peakOpacity * Math.pow(fade, 1.35);
  }

  // Drifting pink blossom petals
  for (let i = 0; i < PETAL_COUNT; i++) {
    const p = petals[i];
    p.mesh.position.y -= p.fallSpeed * dt;
    p.mesh.position.x += (p.driftX + Math.sin(elapsed * p.swayFreq + p.phase) * p.swayAmp) * dt;
    p.mesh.position.z += Math.cos(elapsed * p.swayFreq * 0.7 + p.phase) * 0.08 * dt;

    p.mesh.rotation.x += p.rotSpeedX * dt;
    p.mesh.rotation.y += p.rotSpeedY * dt;
    p.mesh.rotation.z += p.rotSpeedZ * dt;

    if (p.mesh.position.y < -3.1 || p.mesh.position.x < -4.0) {
      resetPetal(p, false);
    }
  }

  // Render through EffectComposer (RenderPass -> UnrealBloomPass -> OutputPass)
  composer.render();
}

animate();
