import * as THREE from 'three';

// ============================================================================
// DOM References
// ============================================================================
const container = document.getElementById('canvas-container');
const iosHapticLabel = document.getElementById('ios-haptic-label');

// ============================================================================
// Cross-Platform Haptic Feedback (Android Vibration API + iOS 17.4+ Switch)
// ============================================================================
function triggerHaptic() {
  let vibrated = false;

  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      vibrated = Boolean(navigator.vibrate(40));
    } catch {
      vibrated = false;
    }
  }

  // Synchronous <label>.click() inside user gesture triggers iOS 17.4+ Taptic Engine
  if (!vibrated && iosHapticLabel) {
    iosHapticLabel.click();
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
      // Exponentially weighted dry crackle noise for crisp wood impact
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
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(this.masterGain);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.24);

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
    lowGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    lowOsc.connect(lowFilter);
    lowFilter.connect(lowGain);
    lowGain.connect(this.masterGain);
    lowOsc.start(now);
    lowOsc.stop(now + 0.16);

    // 3. Characteristic bright woody overtone (~1340 Hz, ~2.1x modal ratio)
    const overtoneOsc = ctx.createOscillator();
    const overtoneGain = ctx.createGain();
    overtoneOsc.type = 'sine';
    overtoneOsc.frequency.setValueAtTime(1450 * jitter, now);
    overtoneOsc.frequency.exponentialRampToValueAtTime(1335 * jitter, now + 0.012);

    overtoneGain.gain.setValueAtTime(0.0001, now);
    overtoneGain.gain.linearRampToValueAtTime(0.28 * vol, now + 0.002);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

    overtoneOsc.connect(overtoneGain);
    overtoneGain.connect(this.masterGain);
    overtoneOsc.start(now);
    overtoneOsc.stop(now + 0.11);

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
// Procedural Warm Wood & Shadow Textures (No External Assets)
// ============================================================================
function createWoodTextures() {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  // Rich warm camphor/jujube wood base gradient
  const baseGrad = cCtx.createLinearGradient(0, 0, size, size);
  baseGrad.addColorStop(0, '#c88c52');
  baseGrad.addColorStop(0.35, '#b6763f');
  baseGrad.addColorStop(0.7, '#9f6130');
  baseGrad.addColorStop(1, '#bd7f47');
  cCtx.fillStyle = baseGrad;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Flowing organic wood-grain waves
  for (let y = 0; y < size; y++) {
    const ny = y / size;
    const wave =
      Math.sin(ny * Math.PI * 18) * 0.5 +
      Math.sin(ny * Math.PI * 42 + 1.3) * 0.28 +
      Math.sin(ny * Math.PI * 7 + 0.6) * 0.22;

    const ring = Math.pow((wave + 1) * 0.5, 1.8);
    const alpha = 0.05 + ring * 0.16;

    cCtx.fillStyle = ring > 0.55
      ? `rgba(74, 38, 16, ${alpha.toFixed(3)})`
      : `rgba(235, 186, 128, ${(alpha * 0.65).toFixed(3)})`;
    cCtx.fillRect(0, y, size, 1.5);

    const bVal = Math.floor(110 + ring * 45);
    bCtx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
    bCtx.fillRect(0, y, size, 1.5);
  }

  // Subtle curved grain streaks & fine wood fibers
  for (let i = 0; i < 160; i++) {
    const yStart = Math.random() * size;
    const amp = 4 + Math.random() * 14;
    const freq = 0.008 + Math.random() * 0.015;
    const phase = Math.random() * Math.PI * 2;
    const dark = Math.random() > 0.35;

    cCtx.beginPath();
    bCtx.beginPath();
    for (let x = 0; x <= size; x += 16) {
      const y = yStart + Math.sin(x * freq + phase) * amp;
      if (x === 0) {
        cCtx.moveTo(x, y);
        bCtx.moveTo(x, y);
      } else {
        cCtx.lineTo(x, y);
        bCtx.lineTo(x, y);
      }
    }
    cCtx.strokeStyle = dark
      ? `rgba(68, 34, 14, ${(0.05 + Math.random() * 0.1).toFixed(3)})`
      : `rgba(242, 198, 145, ${(0.04 + Math.random() * 0.08).toFixed(3)})`;
    cCtx.lineWidth = 0.8 + Math.random() * 2.2;
    cCtx.stroke();

    bCtx.strokeStyle = dark ? 'rgba(70, 70, 70, 0.24)' : 'rgba(185, 185, 185, 0.18)';
    bCtx.lineWidth = 1.1;
    bCtx.stroke();
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(1.3, 1.3);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(1.3, 1.3);

  return { colorMap, bumpMap };
}

function createContactShadowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.06,
    size / 2,
    size / 2,
    size * 0.5
  );
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
  grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(0.78, 'rgba(0, 0, 0, 0.07)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return new THREE.CanvasTexture(canvas);
}

// ============================================================================
// Three.js Scene, Camera, Renderer & Lighting
// ============================================================================
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  38,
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
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

// Warm Zen Studio Lighting
const hemiLight = new THREE.HemisphereLight(0xffe8cc, 0x221a14, 0.95);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.35);
keyLight.position.set(3.2, 5.4, 4.2);
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xd9b38c, 0.72);
fillLight.position.set(-4.0, 1.5, 2.8);
scene.add(fillLight);

const rimLight = new THREE.PointLight(0xffb86b, 3.2, 12, 1.8);
rimLight.position.set(-1.8, 2.2, -3.4);
scene.add(rimLight);

const warmGlowLight = new THREE.PointLight(0xf6b974, 0.4, 8, 2);
warmGlowLight.position.set(0, 0.2, 2.1);
scene.add(warmGlowLight);

// ============================================================================
// Build 3D Moktak (Pure Three.js Geometries)
// ============================================================================
const { colorMap: woodColorMap, bumpMap: woodBumpMap } = createWoodTextures();
const maxAniso = renderer.capabilities.getMaxAnisotropy();
woodColorMap.anisotropy = Math.min(8, maxAniso);
woodBumpMap.anisotropy = Math.min(8, maxAniso);

const woodMaterial = new THREE.MeshStandardMaterial({
  map: woodColorMap,
  bumpMap: woodBumpMap,
  bumpScale: 0.026,
  roughness: 0.44,
  metalness: 0.04,
  emissive: new THREE.Color('#6a3812'),
  emissiveIntensity: 0.04,
});

const handleWoodMaterial = new THREE.MeshStandardMaterial({
  map: woodColorMap,
  bumpMap: woodBumpMap,
  bumpScale: 0.022,
  color: new THREE.Color('#e8d4bc'),
  roughness: 0.48,
  metalness: 0.04,
  emissive: new THREE.Color('#5a2f10'),
  emissiveIntensity: 0.03,
});

const darkCavityMaterial = new THREE.MeshStandardMaterial({
  color: new THREE.Color('#190e07'),
  roughness: 0.94,
  metalness: 0.0,
  side: THREE.DoubleSide,
});

const malletWoodMaterial = new THREE.MeshStandardMaterial({
  map: woodColorMap,
  bumpMap: woodBumpMap,
  bumpScale: 0.018,
  color: new THREE.Color('#f1dfc8'),
  roughness: 0.38,
  metalness: 0.05,
});

const accentCollarMaterial = new THREE.MeshStandardMaterial({
  color: new THREE.Color('#3b2213'),
  roughness: 0.65,
  metalness: 0.08,
});

// Root assembly positioned optically centered below top branding
const moktakRoot = new THREE.Group();
moktakRoot.position.set(0, -0.22, 0);
scene.add(moktakRoot);

// Rig receives elastic impact physics (squash/stretch & tilt)
const moktakRig = new THREE.Group();
moktakRoot.add(moktakRig);

// Sculpted Moktak body angled gracefully in 3/4 view
const moktakModel = new THREE.Group();
moktakModel.rotation.set(0.14, -0.34, 0.03);
moktakRig.add(moktakModel);

// Hollow Body Proportions
const bodyScaleX = 1.12;
const bodyScaleY = 0.94;
const bodyScaleZ = 1.04;
const shellRadius = 1.14;

// Upper shell dome (stops above front acoustic mouth)
const upperShellGeo = new THREE.SphereGeometry(
  shellRadius,
  64,
  36,
  0,
  Math.PI * 2,
  0,
  Math.PI * 0.452
);
const upperShell = new THREE.Mesh(upperShellGeo, woodMaterial);
upperShell.scale.set(bodyScaleX, bodyScaleY, bodyScaleZ);
moktakModel.add(upperShell);

// Lower shell dome (begins below front acoustic mouth)
const lowerShellGeo = new THREE.SphereGeometry(
  shellRadius,
  64,
  36,
  0,
  Math.PI * 2,
  Math.PI * 0.548,
  Math.PI * 0.452
);
const lowerShell = new THREE.Mesh(lowerShellGeo, woodMaterial);
lowerShell.scale.set(bodyScaleX, bodyScaleY, bodyScaleZ);
moktakModel.add(lowerShell);

// Rear solid equator band so the acoustic mouth only opens across the front ~130 deg
// In SphereGeometry: phi=PI/2 is +Z (front). Front opening: phi in [0.14*PI, 0.86*PI].
const rearBandGeo = new THREE.SphereGeometry(
  shellRadius,
  48,
  20,
  Math.PI * 0.86,
  Math.PI * 1.28,
  Math.PI * 0.44,
  Math.PI * 0.12
);
const rearBand = new THREE.Mesh(rearBandGeo, woodMaterial);
rearBand.scale.set(bodyScaleX, bodyScaleY, bodyScaleZ);
moktakModel.add(rearBand);

// Deep carved hollow interior cavity visible through the front slit
const innerCavityGeo = new THREE.SphereGeometry(shellRadius * 0.89, 40, 28);
const innerCavity = new THREE.Mesh(innerCavityGeo, darkCavityMaterial);
innerCavity.scale.set(bodyScaleX, bodyScaleY, bodyScaleZ);
moktakModel.add(innerCavity);

// Rounded carved wooden upper & lower mouth lip rims framing the slit
function createSlitLip(thetaAngle) {
  const ringRadius = shellRadius * Math.sin(thetaAngle);
  const yPos = shellRadius * Math.cos(thetaAngle) * bodyScaleY;
  const arcLength = Math.PI * 0.72;
  const lipGeo = new THREE.TorusGeometry(ringRadius, 0.056, 18, 48, arcLength);
  // Orient arc in XZ plane across front (+Z) BEFORE applying ellipsoid scale
  lipGeo.rotateZ(Math.PI * 0.14);
  lipGeo.rotateX(Math.PI / 2);

  const lip = new THREE.Mesh(lipGeo, woodMaterial);
  lip.position.y = yPos;
  lip.scale.set(bodyScaleX, 1, bodyScaleZ);
  return lip;
}

moktakModel.add(createSlitLip(Math.PI * 0.454));
moktakModel.add(createSlitLip(Math.PI * 0.546));

// Iconic Twin Round Sound Holes (눈 / 양쪽 구멍) at the left & right corners of the mouth slit
const cornerAngles = [Math.PI * 0.14, Math.PI * 0.86];
cornerAngles.forEach((phi) => {
  const x = -Math.cos(phi) * shellRadius * bodyScaleX * 0.99;
  const z = Math.sin(phi) * shellRadius * bodyScaleZ * 0.99;

  const holeGroup = new THREE.Group();
  holeGroup.position.set(x, 0, z);
  holeGroup.lookAt(x * 2, 0, z * 2);

  const holeRimGeo = new THREE.TorusGeometry(0.145, 0.044, 16, 32);
  const holeRim = new THREE.Mesh(holeRimGeo, woodMaterial);
  holeGroup.add(holeRim);

  const holeCoreGeo = new THREE.CylinderGeometry(0.125, 0.125, 0.16, 24);
  holeCoreGeo.rotateX(Math.PI / 2);
  const holeCore = new THREE.Mesh(holeCoreGeo, darkCavityMaterial);
  holeCore.position.z = -0.05;
  holeGroup.add(holeCore);

  moktakModel.add(holeGroup);
});

// Subtle decorative carved ridge ring wrapping around the rear shell
const ridgeGeo = new THREE.TorusGeometry(shellRadius * 0.995, 0.024, 12, 64, Math.PI * 1.12);
ridgeGeo.rotateZ(Math.PI * 0.94);
ridgeGeo.rotateX(Math.PI / 2);
const ridgeMesh = new THREE.Mesh(ridgeGeo, woodMaterial);
ridgeMesh.scale.set(bodyScaleX, 1, bodyScaleZ);
moktakModel.add(ridgeMesh);

// Sculpted Traditional Wooden Handle extending toward the rear (-Z)
const handlePoints = [
  new THREE.Vector2(0.0, 0.0),
  new THREE.Vector2(0.32, 0.02),
  new THREE.Vector2(0.28, 0.16),
  new THREE.Vector2(0.24, 0.34),
  new THREE.Vector2(0.27, 0.62),
  new THREE.Vector2(0.31, 0.88),
  new THREE.Vector2(0.28, 1.04),
  new THREE.Vector2(0.18, 1.14),
  new THREE.Vector2(0.0, 1.18),
];
const handleGeo = new THREE.LatheGeometry(handlePoints, 32);
handleGeo.rotateX(-Math.PI / 2); // Extend along -Z
const handleMesh = new THREE.Mesh(handleGeo, handleWoodMaterial);
handleMesh.position.set(0, -0.02, -shellRadius * bodyScaleZ * 0.86);
moktakModel.add(handleMesh);

// Carved neck collar ring between body and handle
const neckCollarGeo = new THREE.TorusGeometry(0.31, 0.048, 14, 32);
const neckCollar = new THREE.Mesh(neckCollarGeo, accentCollarMaterial);
neckCollar.position.set(0, -0.02, -shellRadius * bodyScaleZ * 0.94);
moktakModel.add(neckCollar);

// Small carved pommel ring accent near end of handle
const pommelCollarGeo = new THREE.TorusGeometry(0.295, 0.022, 12, 28);
const pommelCollar = new THREE.Mesh(pommelCollarGeo, accentCollarMaterial);
pommelCollar.position.set(0, -0.02, -shellRadius * bodyScaleZ * 0.86 - 0.84);
moktakModel.add(pommelCollar);

// ============================================================================
// Minimalist Wooden Striker Mallet (목탁채)
// ============================================================================
const malletPivot = new THREE.Group();
// Pivot positioned to the upper-right so the mallet arcs onto the moktak crown cleanly
malletPivot.position.set(1.95, 1.02, 0.35);
moktakRoot.add(malletPivot);

const malletGroup = new THREE.Group();
malletPivot.add(malletGroup);

const malletShaftGeo = new THREE.CylinderGeometry(0.04, 0.054, 1.65, 20);
malletShaftGeo.rotateZ(Math.PI / 2);
const malletShaft = new THREE.Mesh(malletShaftGeo, malletWoodMaterial);
malletShaft.position.set(-0.72, 0, 0);
malletGroup.add(malletShaft);

const malletTipGeo = new THREE.SphereGeometry(0.142, 28, 24);
malletTipGeo.scale(1.16, 0.94, 0.94);
const malletTip = new THREE.Mesh(malletTipGeo, malletWoodMaterial);
malletTip.position.set(-1.55, 0, 0);
malletGroup.add(malletTip);

const malletRingGeo = new THREE.TorusGeometry(0.056, 0.015, 10, 20);
malletRingGeo.rotateY(Math.PI / 2);
const malletRing = new THREE.Mesh(malletRingGeo, accentCollarMaterial);
malletRing.position.set(-1.4, 0, 0);
malletGroup.add(malletRing);

// Base resting orientation (poised gently above the moktak crown)
const MALLET_REST_Z = -0.34;
const MALLET_STRIKE_Z = 0.06;
malletPivot.rotation.set(0.04, 0.22, MALLET_REST_Z);

// ============================================================================
// Soft Contact Shadow Ground Plane
// ============================================================================
const shadowTexture = createContactShadowTexture();
const shadowPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(4.4, 3.8),
  new THREE.MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  })
);
shadowPlane.rotation.x = -Math.PI / 2;
shadowPlane.position.set(0.05, -1.36, -0.05);
moktakRoot.add(shadowPlane);

// ============================================================================
// 3D Expanding Ripple Waves Pool (Fast-Tap Friendly, Zero Stutter)
// ============================================================================
const RIPPLE_POOL_SIZE = 18;
const ripplePool = [];
const sharedRingGeo = new THREE.RingGeometry(0.92, 1.0, 64);
sharedRingGeo.rotateX(-Math.PI / 2);

for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#f4c88c'),
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(sharedRingGeo, mat);
  mesh.visible = false;
  moktakRoot.add(mesh);

  ripplePool.push({
    mesh,
    material: mat,
    active: false,
    age: 0,
    duration: 1.0,
    startScale: 1.0,
    endScale: 3.4,
    maxOpacity: 0.55,
  });
}

let rippleCursor = 0;

function spawnRipple(options) {
  const item = ripplePool[rippleCursor];
  rippleCursor = (rippleCursor + 1) % RIPPLE_POOL_SIZE;

  item.active = true;
  item.age = 0;
  item.duration = options.duration;
  item.startScale = options.startScale;
  item.endScale = options.endScale;
  item.maxOpacity = options.maxOpacity;

  item.material.color.set(options.color);
  item.material.opacity = options.maxOpacity;

  item.mesh.position.set(0, options.y, 0);
  item.mesh.rotation.set(options.tiltX, 0, options.tiltZ);
  item.mesh.scale.setScalar(options.startScale);
  item.mesh.visible = true;
}

function triggerRippleBurst(hitX = 0) {
  // Primary crisp golden acoustic ring
  spawnRipple({
    duration: 0.92,
    startScale: 1.15,
    endScale: 3.35,
    maxOpacity: 0.56,
    color: '#f8d29c',
    y: -0.05,
    tiltX: 0.12,
    tiltZ: -hitX * 0.08,
  });

  // Secondary softer meditative outer wave
  spawnRipple({
    duration: 1.38,
    startScale: 1.05,
    endScale: 4.4,
    maxOpacity: 0.28,
    color: '#d99a56',
    y: -0.22,
    tiltX: 0.08,
    tiltZ: hitX * 0.05,
  });
}

// ============================================================================
// Elastic Spring Physics & Impact State (Instant Rapid-Tap Response)
// ============================================================================
const physics = {
  // Vertical squash/stretch spring
  compress: 0,
  compressVel: 0,

  // Impact rotational recoil spring (X pitch & Z roll)
  tiltX: 0,
  tiltXVel: 0,
  tiltZ: 0,
  tiltZVel: 0,

  // Warm emissive flash pulse
  glow: 0,

  // Mallet strike animation state (0 = resting, 1 = full contact)
  malletPhase: 0,
  malletStriking: false,
  malletStrikeTime: 0,
};

const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();

function triggerMoktakStrike(clientX, clientY) {
  // 1. Trigger audio & haptic synchronously inside user gesture
  audioEngine.playStrike(1.0);
  triggerHaptic();

  // 2. Calculate optional directional bias from click/tap location
  let biasX = 0;
  let biasY = 0;

  if (typeof clientX === 'number' && typeof clientY === 'number') {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObject(moktakModel, true);
      if (hits.length > 0) {
        const localPoint = moktakModel.worldToLocal(hits[0].point.clone());
        biasX = THREE.MathUtils.clamp(localPoint.x * 0.65, -0.7, 0.7);
        biasY = THREE.MathUtils.clamp(localPoint.z * 0.5, -0.5, 0.5);
      } else {
        biasX = THREE.MathUtils.clamp(pointerNDC.x * 0.45, -0.5, 0.5);
      }
    }
  }

  // 3. Apply immediate spring impulse (works smoothly even on rapid consecutive taps)
  physics.compress = Math.min(physics.compress + 0.065, 0.16);
  physics.compressVel = Math.min(physics.compressVel + 1.55, 2.4);

  physics.tiltXVel = THREE.MathUtils.clamp(physics.tiltXVel + 1.35 + biasY * 0.6, -2.2, 2.4);
  physics.tiltZVel = THREE.MathUtils.clamp(
    physics.tiltZVel - biasX * 1.45 + (Math.random() - 0.5) * 0.25,
    -2.2,
    2.2
  );

  physics.glow = 1.0;

  // 4. Restart mallet strike motion immediately so fast taps feel snappy
  physics.malletStriking = true;
  physics.malletStrikeTime = 0;

  // 5. Spawn layered 3D ripple rings
  triggerRippleBurst(biasX);
}

// ============================================================================
// Pointer & Keyboard Input Handling
// ============================================================================
container.addEventListener('pointerdown', (event) => {
  // Ignore non-primary mouse buttons (e.g., right-click)
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  triggerMoktakStrike(event.clientX, event.clientY);
});

window.addEventListener('keydown', (event) => {
  if (event.code === 'Space' || event.code === 'Enter') {
    if (event.repeat) return;
    event.preventDefault();
    triggerMoktakStrike();
  }
});

// Prevent context menu on long press on mobile
container.addEventListener('contextmenu', (event) => {
  event.preventDefault();
});

// ============================================================================
// Responsive Resize Handler (Desktop, Tablet, Mobile Portrait & Landscape)
// ============================================================================
function updateViewportLayout() {
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;
  const aspect = width / Math.max(height, 1);

  camera.aspect = aspect;

  // Adapt camera distance gently so the moktak & mallet stay generously framed
  let camZ = 5.4;
  let camY = 1.15;
  let rootY = -0.2;

  if (aspect < 0.7) {
    // Portrait phones
    camZ = 6.9 / Math.max(aspect, 0.45) * 0.58 + 2.8;
    camZ = THREE.MathUtils.clamp(camZ, 6.2, 8.2);
    camY = 1.35;
    rootY = -0.26;
  } else if (aspect < 1.05) {
    // Tablets / square viewports
    camZ = 6.1;
    camY = 1.25;
    rootY = -0.22;
  } else if (height < 520) {
    // Compact landscape mobile
    camZ = 6.2;
    camY = 1.0;
    rootY = -0.35;
  }

  camera.position.set(0, camY, camZ);
  camera.lookAt(0, -0.15, 0);
  camera.updateProjectionMatrix();

  moktakRoot.position.y = rootY;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
}

window.addEventListener('resize', updateViewportLayout);
window.addEventListener('orientationchange', () => {
  setTimeout(updateViewportLayout, 80);
});
updateViewportLayout();

// ============================================================================
// Main Animation Loop
// ============================================================================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  // Clamp dt to keep spring physics rock-solid even after tab switches
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  // --- 1. Damped Harmonic Spring Physics for Moktak ---
  const stiffness = 210;
  const damping = 16.5;

  const compressAcc = -stiffness * physics.compress - damping * physics.compressVel;
  physics.compressVel += compressAcc * dt;
  physics.compress += physics.compressVel * dt;

  const tiltStiffness = 145;
  const tiltDamping = 13;

  const tiltXAcc = -tiltStiffness * physics.tiltX - tiltDamping * physics.tiltXVel;
  physics.tiltXVel += tiltXAcc * dt;
  physics.tiltX += physics.tiltXVel * dt;

  const tiltZAcc = -tiltStiffness * physics.tiltZ - tiltDamping * physics.tiltZVel;
  physics.tiltZVel += tiltZAcc * dt;
  physics.tiltZ += physics.tiltZVel * dt;

  // Volume-preserving squash & stretch
  const c = THREE.MathUtils.clamp(physics.compress, -0.09, 0.22);
  const scaleY = 1 - c;
  const scaleXZ = 1 + c * 0.56;

  // Calm meditative idle breathing motion
  const idleFloatY = Math.sin(elapsed * 1.45) * 0.045;
  const idleSwayY = Math.sin(elapsed * 0.72) * 0.035;

  moktakRig.scale.set(scaleXZ, scaleY, scaleXZ);
  moktakRig.position.y = idleFloatY - c * 0.34;
  moktakRig.rotation.set(physics.tiltX, idleSwayY, physics.tiltZ);

  // Subtle contact shadow response to vertical motion
  const shadowScale = 1 + c * 0.45 - idleFloatY * 0.6;
  shadowPlane.scale.set(shadowScale, shadowScale, 1);
  shadowPlane.material.opacity = THREE.MathUtils.clamp(0.72 + c * 0.55 - idleFloatY * 0.8, 0.5, 0.9);

  // --- 2. Warm Emissive & Light Pulse ---
  physics.glow = Math.max(0, physics.glow - dt * 3.8);
  const easedGlow = physics.glow * physics.glow;
  woodMaterial.emissiveIntensity = 0.04 + easedGlow * 0.24;
  handleWoodMaterial.emissiveIntensity = 0.03 + easedGlow * 0.14;
  warmGlowLight.intensity = 0.4 + easedGlow * 1.5;

  // --- 3. Mallet Strike & Elastic Rebound Animation ---
  if (physics.malletStriking) {
    physics.malletStrikeTime += dt;
    const hitDuration = 0.048;
    const returnDuration = 0.22;

    if (physics.malletStrikeTime <= hitDuration) {
      // Swift downward strike arc
      const t = physics.malletStrikeTime / hitDuration;
      physics.malletPhase = 1 - Math.pow(1 - t, 3);
    } else if (physics.malletStrikeTime <= hitDuration + returnDuration) {
      // Smooth elastic lift back to poised position
      const t = (physics.malletStrikeTime - hitDuration) / returnDuration;
      const easeOut = 1 - Math.pow(1 - t, 2.4);
      physics.malletPhase = 1 - easeOut;
    } else {
      physics.malletPhase = 0;
      physics.malletStriking = false;
    }
  }

  const malletIdle = Math.sin(elapsed * 1.45 - 0.5) * 0.028;
  malletPivot.rotation.z =
    THREE.MathUtils.lerp(MALLET_REST_Z, MALLET_STRIKE_Z, physics.malletPhase) + malletIdle;
  malletPivot.position.y = 1.02 + idleFloatY * 0.75;

  // --- 4. Update Expanding 3D Ripple Rings ---
  for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
    const ripple = ripplePool[i];
    if (!ripple.active) continue;

    ripple.age += dt;
    const progress = ripple.age / ripple.duration;

    if (progress >= 1) {
      ripple.active = false;
      ripple.mesh.visible = false;
      ripple.material.opacity = 0;
      continue;
    }

    const eased = 1 - Math.pow(1 - progress, 3);
    const currentScale = THREE.MathUtils.lerp(ripple.startScale, ripple.endScale, eased);
    ripple.mesh.scale.setScalar(currentScale);

    // Quick crisp appearance then smooth fade-out
    const fadeOut = Math.pow(1 - progress, 2.1);
    ripple.material.opacity = ripple.maxOpacity * fadeOut;
  }

  renderer.render(scene, camera);
}

animate();
