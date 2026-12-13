import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// ---------------------------------------------------------------------------
// DOM Elements
// ---------------------------------------------------------------------------
const canvas = document.getElementById('canvas');
const petSpeech = document.getElementById('pet-speech');
const formatBubble = document.getElementById('format-bubble');
const bubbleFilename = document.getElementById('bubble-filename');
const bubbleSubtitle = document.getElementById('bubble-subtitle');
const bubbleCloseBtn = document.getElementById('bubble-close');
const formatGrid = document.getElementById('format-grid');
const formatMoreBtn = document.getElementById('format-more-btn');
const formatMoreGrid = document.getElementById('format-more-grid');
const statusToast = document.getElementById('status-toast');

const petAPI = window.petAPI;

// ---------------------------------------------------------------------------
// Three.js Scene, Renderer, Soft Clay Lighting
// ---------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.AgXToneMapping ?? THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

const scene = new THREE.Scene();

// Subtle studio environment reflection so matte clay & glossy dark eyes look vibrant
const pmremGenerator = new THREE.PMREMGenerator(renderer);
const roomEnv = new RoomEnvironment();
scene.environment = pmremGenerator.fromScene(roomEnv, 0.04).texture;
scene.environmentIntensity = 0.42;
roomEnv.dispose();
pmremGenerator.dispose();

// Camera framed cleanly with cozy play-mat margin for 3D local strolling, jumping & format bubble
const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 30);
camera.position.set(0.18, 1.12, 4.28);
camera.lookAt(0.0, 0.90, 0.0);

// Warm matte vinyl/clay studio lighting (Ambient + Hemisphere + Key + Fill + Rim)
const ambientLight = new THREE.AmbientLight(0xfff7ec, 0.82);
const hemiLight = new THREE.HemisphereLight(0xfffaf2, 0xe8d5bf, 0.52);

const keyLight = new THREE.DirectionalLight(0xfff7ec, 1.55);
keyLight.position.set(-2.2, 3.2, 3.4);

const fillLight = new THREE.DirectionalLight(0xf3f6ff, 0.55);
fillLight.position.set(2.8, 1.8, 2.2);

const rimLight = new THREE.DirectionalLight(0xffe7c9, 0.72);
rimLight.position.set(1.0, 2.6, -2.8);

scene.add(ambientLight, hemiLight, keyLight, fillLight, rimLight);

// Outer stage transform group: moves & rotates the puppy in 3D without fighting AnimationMixer!
const puppyStage = new THREE.Group();
scene.add(puppyStage);

// Soft warm grounded shadow disc beneath puppy paws (tracks stage position & jump height)
function createGroundShadowMesh() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(68, 44, 30, 0.24)');
  grad.addColorStop(0.55, 'rgba(68, 44, 30, 0.10)');
  grad.addColorStop(1, 'rgba(68, 44, 30, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.18), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, 0.002, 0.02);
  mesh.renderOrder = -1;
  return mesh;
}

const groundShadow = createGroundShadowMesh();
scene.add(groundShadow);

// ---------------------------------------------------------------------------
// Procedural 3D Particles: Sparkles, Smoke, Pink Hearts, Musical Notes & Paw Dust
// ---------------------------------------------------------------------------
function makeSparkleTexture() {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const cx = s / 2;
  const cy = s / 2;

  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, s * 0.45);
  glow.addColorStop(0, 'rgba(255, 245, 196, 0.95)');
  glow.addColorStop(0.45, 'rgba(255, 212, 102, 0.45)');
  glow.addColorStop(1, 'rgba(255, 212, 102, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, s, s);

  ctx.fillStyle = '#FFE27A';
  ctx.beginPath();
  const outer = s * 0.42;
  const inner = s * 0.11;
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i * Math.PI) / 4;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSmokeTexture() {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');

  ctx.fillStyle = 'rgba(255, 250, 244, 0.92)';
  const blobs = [
    [32, 34, 16],
    [21, 37, 11],
    [43, 37, 11],
    [27, 25, 11],
    [38, 27, 10],
  ];
  for (const [bx, by, br] of blobs) {
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHeartTexture() {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');

  // Soft sakura halo
  const halo = ctx.createRadialGradient(32, 32, 4, 32, 32, 29);
  halo.addColorStop(0, 'rgba(255, 168, 184, 0.65)');
  halo.addColorStop(1, 'rgba(255, 168, 184, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, s, s);

  // Cute chubby heart silhouette
  ctx.fillStyle = '#FF8FA3';
  ctx.beginPath();
  ctx.moveTo(32, 50);
  ctx.bezierCurveTo(14, 38, 10, 22, 20, 15);
  ctx.bezierCurveTo(26, 11, 32, 16, 32, 22);
  ctx.bezierCurveTo(32, 16, 38, 11, 44, 15);
  ctx.bezierCurveTo(54, 22, 50, 38, 32, 50);
  ctx.closePath();
  ctx.fill();

  // Warm glossy highlight dot
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.ellipse(22, 22, 4.2, 2.5, -0.55, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeNoteTexture() {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#E09A5C';
  ctx.strokeStyle = '#FFF7EB';
  ctx.lineWidth = 3;

  // Eighth-note head
  ctx.beginPath();
  ctx.ellipse(25, 45, 9, 6.5, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Stem + playful flag
  ctx.fillStyle = '#E09A5C';
  ctx.beginPath();
  ctx.roundRect(31, 16, 5, 29, 2.5);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(34, 16);
  ctx.quadraticCurveTo(50, 20, 46, 33);
  ctx.quadraticCurveTo(42, 24, 34, 23);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDustTexture() {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 26);
  grad.addColorStop(0, 'rgba(255, 244, 228, 0.88)');
  grad.addColorStop(0.6, 'rgba(236, 214, 186, 0.45)');
  grad.addColorStop(1, 'rgba(236, 214, 186, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const sparkleTexture = makeSparkleTexture();
const smokeTexture = makeSmokeTexture();
const heartTexture = makeHeartTexture();
const noteTexture = makeNoteTexture();
const dustTexture = makeDustTexture();

class ParticleSystem {
  constructor(texture, maxCount) {
    this.group = new THREE.Group();
    this.particles = [];
    for (let i = 0; i < maxCount; i++) {
      const mat = new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.group.add(sprite);
      this.particles.push({
        sprite,
        age: 0,
        life: 0,
        active: false,
        vel: new THREE.Vector3(),
        baseScale: 0.14,
        spinSpeed: 0,
        swayPhase: 0,
      });
    }
    this.spawnAccumulator = 0;
  }

  spawn(pos, vel, life, baseScale, spinSpeed = 0) {
    const slot = this.particles.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.age = 0;
    slot.life = life;
    slot.baseScale = baseScale;
    slot.spinSpeed = spinSpeed;
    slot.swayPhase = Math.random() * Math.PI * 2;
    slot.vel.copy(vel);
    slot.sprite.position.copy(pos);
    slot.sprite.material.opacity = 0;
    slot.sprite.material.rotation = spinSpeed === 0 ? 0 : Math.random() * 0.6 - 0.3;
    slot.sprite.scale.setScalar(0.001);
    slot.sprite.visible = true;
  }

  update(delta, mode) {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.age += delta;
      if (p.age >= p.life) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      const t = p.age / p.life;
      p.sprite.position.addScaledVector(p.vel, delta);
      p.sprite.material.rotation += p.spinSpeed * delta;

      if (mode === 'sparkle') {
        const pop = t < 0.25 ? t / 0.25 : 1 - (t - 0.25) / 0.75;
        const twinkle = 0.85 + 0.22 * Math.sin(p.age * 16);
        p.sprite.scale.setScalar(Math.max(0.001, p.baseScale * pop * twinkle));
        p.sprite.material.opacity = Math.min(1, pop * 1.25);
      } else if (mode === 'heart' || mode === 'note') {
        // Gentle joyful float with soft horizontal bob
        p.sprite.position.x += Math.sin(p.age * 5.2 + p.swayPhase) * delta * 0.16;
        const pop = t < 0.2 ? (t / 0.2) * 1.12 : (t < 0.32 ? 1.12 - ((t - 0.2) / 0.12) * 0.12 : 1.0);
        const fade = t < 0.18 ? t / 0.18 : 1 - Math.max(0, (t - 0.55) / 0.45);
        p.sprite.scale.setScalar(Math.max(0.001, p.baseScale * pop));
        p.sprite.material.opacity = Math.max(0, Math.min(1, fade));
      } else if (mode === 'dust') {
        // Quick cozy paw puff expanding & vanishing
        const grow = 0.55 + 0.85 * t;
        const fade = 1 - t;
        p.sprite.scale.setScalar(p.baseScale * grow);
        p.sprite.material.opacity = Math.max(0, fade * 0.65);
      } else {
        // Cartoon smoke puff grows gently while drifting and fades softly
        const grow = 0.45 + 0.85 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5);
        const fade = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;
        p.sprite.scale.setScalar(p.baseScale * grow);
        p.sprite.material.opacity = Math.max(0, fade * 0.88);
      }
    }
  }

  clear() {
    for (const p of this.particles) {
      p.active = false;
      p.sprite.visible = false;
    }
    this.spawnAccumulator = 0;
  }
}

const sparkleFX = new ParticleSystem(sparkleTexture, 18);
const smokeFX = new ParticleSystem(smokeTexture, 10);
const heartFX = new ParticleSystem(heartTexture, 18);
const noteFX = new ParticleSystem(noteTexture, 12);
const dustFX = new ParticleSystem(dustTexture, 12);
scene.add(sparkleFX.group, smokeFX.group, heartFX.group, noteFX.group, dustFX.group);

function burstHearts(center, count = 4) {
  for (let i = 0; i < count; i++) {
    const pos = new THREE.Vector3(
      center.x + (Math.random() - 0.5) * 0.52,
      center.y + (Math.random() - 0.2) * 0.28,
      center.z + 0.18 + Math.random() * 0.16,
    );
    const vel = new THREE.Vector3(
      (Math.random() - 0.5) * 0.22,
      0.34 + Math.random() * 0.26,
      0.03,
    );
    heartFX.spawn(pos, vel, 0.95 + Math.random() * 0.4, 0.19 + Math.random() * 0.08, (Math.random() - 0.5) * 0.5);
  }
}

function burstNotes(center, count = 3) {
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const pos = new THREE.Vector3(
      center.x + side * (0.22 + Math.random() * 0.26),
      center.y + Math.random() * 0.26,
      center.z + 0.22,
    );
    const vel = new THREE.Vector3(
      side * (0.16 + Math.random() * 0.16),
      0.32 + Math.random() * 0.22,
      0.04,
    );
    noteFX.spawn(pos, vel, 0.88 + Math.random() * 0.35, 0.18 + Math.random() * 0.07, side * 0.35);
  }
}

function burstSparkles(center, count = 6) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const pos = new THREE.Vector3(
      center.x + Math.cos(angle) * (0.28 + Math.random() * 0.22),
      center.y + Math.sin(angle) * 0.22,
      center.z + 0.24,
    );
    const vel = new THREE.Vector3(
      Math.cos(angle) * (0.24 + Math.random() * 0.18),
      0.24 + Math.random() * 0.24,
      0.05,
    );
    sparkleFX.spawn(pos, vel, 0.72 + Math.random() * 0.3, 0.17 + Math.random() * 0.09, (Math.random() - 0.5) * 3.5);
  }
}

// ---------------------------------------------------------------------------
// Speech Bubble (Mini Reactions Above Puppy) & Status Toast (File Conversion)
// ---------------------------------------------------------------------------
let speechTimerId = null;

function showSpeech(text, { love = false, durationMs = 2100 } = {}) {
  if (!petSpeech || isBubbleOpen) return;
  if (speechTimerId !== null) {
    clearTimeout(speechTimerId);
    speechTimerId = null;
  }
  petSpeech.textContent = text;
  petSpeech.classList.toggle('is-love', love);
  petSpeech.classList.remove('hidden');

  if (durationMs > 0) {
    speechTimerId = setTimeout(() => {
      hideSpeech();
    }, durationMs);
  }
}

function hideSpeech() {
  if (speechTimerId !== null) {
    clearTimeout(speechTimerId);
    speechTimerId = null;
  }
  if (petSpeech) {
    petSpeech.classList.add('hidden');
  }
}

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

// ---------------------------------------------------------------------------
// Model Loading & 9-State Animation State Machine (FSM)
// ---------------------------------------------------------------------------
const gltfLoader = new GLTFLoader();

let puppyModel = null;
let puppyRootNode = null;
let puppyMeshes = [];
let mixer = null;
let actions = {};
let activeAction = null;
let currentState = 'idle';
let stateTimerId = null;

const ONE_SHOT_STATES = new Set(['success', 'pet', 'poke', 'spin']);

// ---------------------------------------------------------------------------
// Autonomous 3D Idle Strolling & Running Controller
// ---------------------------------------------------------------------------
const wander = {
  enabled: true,
  phase: 'rest',        // 'rest' | 'stroll'
  restTimer: 3.4,       // First little stroll begins shortly after startup!
  waypoints: [],
  speed: 0.56,          // World units/sec synced with bouncy walk stride
  targetYaw: 0,         // Smoothly interpolated facing angle (0 = facing user +Z)
  centerReturn: false,  // Gently return to origin when file dragged/bubble opened
  dustAccum: 0,
};

function shortestAngleDiff(from, to) {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function randomPlaymatPoint(minDistFromCurrent = 0.38) {
  const curX = puppyStage.position.x;
  const curZ = puppyStage.position.z;
  for (let tries = 0; tries < 14; tries++) {
    // Cozy oval play-mat safely inside transparent window bounds
    const angle = Math.random() * Math.PI * 2;
    const radius = 0.42 + Math.random() * 0.58;
    const x = Math.cos(angle) * 0.54 * radius;
    const z = Math.sin(angle) * 0.22 * radius - 0.02;
    if (Math.hypot(x - curX, z - curZ) >= minDistFromCurrent) {
      return { x, z };
    }
  }
  return { x: curX >= 0 ? -0.42 : 0.42, z: (Math.random() - 0.5) * 0.24 };
}

function stopStroll(returnToCenter = false, faceFront = true) {
  wander.phase = 'rest';
  wander.waypoints = [];
  wander.dustAccum = 0;
  wander.restTimer = 5.5 + Math.random() * 4.5;
  if (faceFront) {
    wander.targetYaw = 0;
  }
  if (returnToCenter) {
    wander.centerReturn = true;
  }
}

function startStroll({ announce = false, forceLoop = false } = {}) {
  if (!mixer || !actions.walk) return;
  if (isConverting || isBubbleOpen || dragDepth > 0 || isDraggingWindow) return;

  wander.centerReturn = false;
  wander.waypoints = [];

  const doMiniLoop = forceLoop || Math.random() < 0.42;
  if (doMiniLoop) {
    const dir = Math.random() < 0.5 ? 1 : -1;
    wander.waypoints.push({ x: dir * 0.46, z: -0.14 });
    wander.waypoints.push({ x: -dir * 0.44, z: 0.08 });
    wander.waypoints.push({ x: (Math.random() - 0.5) * 0.30, z: 0.04 });
  } else {
    wander.waypoints.push(randomPlaymatPoint(0.38));
  }

  wander.phase = 'stroll';
  wander.dustAccum = 0;
  transitionTo('walk', 0.22);

  if (announce || Math.random() < 0.34) {
    showSpeech(
      pickRandom([
        '活动一下小短腿~ 🐾',
        '哒哒哒，巡逻桌面去！',
        '跑两步，伸个懒腰~',
        '溜达一圈再回来坐着 🐾',
      ]),
      { durationMs: 1900 },
    );
  }
}

function updateWander(delta) {
  // Smoothly glide back near center when needed (e.g. file dropped or format bubble open)
  if (wander.centerReturn) {
    const lerp = Math.min(1, delta * 5.2);
    puppyStage.position.x += (0 - puppyStage.position.x) * lerp;
    puppyStage.position.z += (0 - puppyStage.position.z) * lerp;
    if (Math.hypot(puppyStage.position.x, puppyStage.position.z) < 0.01) {
      puppyStage.position.x = 0;
      puppyStage.position.z = 0;
      wander.centerReturn = false;
    }
  }

  // Smoothly interpolate facing yaw
  const yawDiff = shortestAngleDiff(puppyStage.rotation.y, wander.targetYaw);
  const turnSpeed = wander.phase === 'stroll' ? 7.5 : 4.8;
  puppyStage.rotation.y += yawDiff * Math.min(1, delta * turnSpeed);

  const busy = isConverting || isBubbleOpen || dragDepth > 0 || isDraggingWindow;
  if (busy) return;

  if (wander.phase === 'stroll') {
    if (currentState !== 'walk') {
      wander.phase = 'rest';
      wander.waypoints = [];
      return;
    }

    const wp = wander.waypoints[0];
    if (!wp) {
      finishStroll();
      return;
    }

    const dx = wp.x - puppyStage.position.x;
    const dz = wp.z - puppyStage.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.045) {
      wander.waypoints.shift();
      if (wander.waypoints.length === 0) {
        finishStroll();
      }
      return;
    }

    wander.targetYaw = Math.atan2(dx, dz);

    // Slow down gently if cursor hovers over the puppy so clicking it feels effortless!
    const effSpeed = isHoveringPet ? wander.speed * 0.45 : wander.speed;
    const step = Math.min(dist, effSpeed * delta);
    puppyStage.position.x += (dx / dist) * step;
    puppyStage.position.z += (dz / dist) * step;

    // Emit tiny warm dust puffs behind running little paws
    wander.dustAccum += delta;
    if (wander.dustAccum >= 0.21) {
      wander.dustAccum = 0;
      const backX = -Math.sin(puppyStage.rotation.y);
      const backZ = -Math.cos(puppyStage.rotation.y);
      const pos = new THREE.Vector3(
        puppyStage.position.x + backX * 0.22 + (Math.random() - 0.5) * 0.16,
        0.07 + Math.random() * 0.04,
        puppyStage.position.z + backZ * 0.22 + (Math.random() - 0.5) * 0.14,
      );
      const vel = new THREE.Vector3(
        backX * 0.16 + (Math.random() - 0.5) * 0.08,
        0.16 + Math.random() * 0.08,
        backZ * 0.16,
      );
      dustFX.spawn(pos, vel, 0.42 + Math.random() * 0.14, 0.15 + Math.random() * 0.05, 0);
    }
    return;
  }

  // Resting phase: occasionally stand up and go for a cute 3D run!
  if (currentState === 'idle') {
    // Gentle cursor-tracking glance when hovered while sitting
    if (isHoveringPet) {
      wander.targetYaw = THREE.MathUtils.clamp(pointerNDC.x * 0.34, -0.32, 0.32);
    }

    if (wander.enabled && !isHoveringPet) {
      wander.restTimer -= delta;
      if (wander.restTimer <= 0) {
        startStroll();
      }
    }
  }
}

function finishStroll() {
  wander.phase = 'rest';
  wander.waypoints = [];
  wander.dustAccum = 0;
  wander.restTimer = 5.0 + Math.random() * 5.2;
  // Turn warmly back toward the user (slight natural angle so it looks cozy)
  wander.targetYaw = (Math.random() - 0.5) * 0.44;
  if (currentState === 'walk') {
    transitionTo('idle', 0.26);
  }
}

// ---------------------------------------------------------------------------
// Model Loader & Animation Transitions
// ---------------------------------------------------------------------------
function disposeCurrentModel() {
  if (mixer) {
    mixer.stopAllAction();
    if (puppyModel) mixer.uncacheRoot(puppyModel);
    mixer = null;
  }
  if (puppyModel) {
    puppyStage.remove(puppyModel);
    puppyModel.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const mat of mats) {
          for (const val of Object.values(mat)) {
            if (val && val.isTexture) val.dispose();
          }
          mat.dispose();
        }
      }
    });
    puppyModel = null;
    puppyRootNode = null;
    puppyMeshes = [];
    actions = {};
    activeAction = null;
  }
}

async function loadPuppyModel(forceBustCache = false) {
  clearStateTimer();
  stopStroll(true, true);
  disposeCurrentModel();
  sparkleFX.clear();
  smokeFX.clear();
  heartFX.clear();
  noteFX.clear();
  dustFX.clear();

  const url = forceBustCache ? `./assets/puppy.glb?t=${Date.now()}` : './assets/puppy.glb';

  try {
    const gltf = await gltfLoader.loadAsync(url);
    puppyModel = gltf.scene;
    puppyRootNode = puppyModel.getObjectByName('Puppy_Root') || puppyModel;

    puppyMeshes = [];
    puppyModel.traverse((child) => {
      if (child.isMesh) {
        child.frustumCulled = false;
        puppyMeshes.push(child);
      }
    });

    puppyStage.position.set(0, 0, 0);
    puppyStage.rotation.set(0, 0, 0);
    puppyStage.add(puppyModel);

    mixer = new THREE.AnimationMixer(puppyModel);
    actions = {};

    const clipNames = [
      'idle', 'waiting', 'chewing', 'success', 'error',
      'walk', 'pet', 'poke', 'spin',
    ];
    for (const name of clipNames) {
      const clip = THREE.AnimationClip.findByName(gltf.animations, name);
      if (!clip) {
        console.warn(`[Puppy] Missing animation clip: ${name}`);
        continue;
      }
      const action = mixer.clipAction(clip);
      if (ONE_SHOT_STATES.has(name)) {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      } else {
        action.setLoop(THREE.LoopRepeat, Infinity);
      }
      if (name === 'walk') {
        action.timeScale = 1.25;
      }
      actions[name] = action;
    }

    mixer.addEventListener('finished', (event) => {
      for (const stateName of ONE_SHOT_STATES) {
        if (event.action === actions[stateName] && currentState === stateName) {
          transitionTo('idle', 0.28);
          break;
        }
      }
    });

    if (actions.idle) {
      activeAction = actions.idle;
      activeAction.reset().play();
      currentState = 'idle';
    }

    wander.restTimer = 3.4;

    if (forceBustCache) {
      showToast('已重新加载小狗模型', 'info', 1800);
    }
  } catch (err) {
    console.error('[Puppy] Failed to load puppy.glb:', err);
    showToast('加载 assets/puppy.glb 失败', 'error', 4000);
  }
}

function clearStateTimer() {
  if (stateTimerId !== null) {
    clearTimeout(stateTimerId);
    stateTimerId = null;
  }
}

function transitionTo(nextState, fadeDuration = 0.2) {
  if (!mixer || !actions[nextState]) return;
  const allowRestart = ONE_SHOT_STATES.has(nextState);
  if (currentState === nextState && !allowRestart) return;

  clearStateTimer();

  const nextAction = actions[nextState];

  // Cleanly stop any stale 3rd-party fading actions so rapid click combos never freeze a limb!
  for (const act of Object.values(actions)) {
    if (act !== nextAction && act !== activeAction) {
      act.stop();
    }
  }

  nextAction.stopFading();
  nextAction.enabled = true;
  nextAction.setEffectiveWeight(1);
  nextAction.reset();

  if (activeAction && activeAction !== nextAction) {
    activeAction.stopFading();
    activeAction.crossFadeTo(nextAction, fadeDuration, false);
  }
  nextAction.play();

  activeAction = nextAction;
  currentState = nextState;

  if (nextState !== 'chewing') sparkleFX.spawnAccumulator = 0;
  if (nextState !== 'error') smokeFX.spawnAccumulator = 0;

  if (nextState === 'error') {
    stateTimerId = setTimeout(() => {
      if (currentState === 'error') {
        transitionTo('idle', 0.35);
      }
    }, 3000);
  } else if (ONE_SHOT_STATES.has(nextState)) {
    const clipDurationMs = Math.round((nextAction.getClip().duration || 2.1) * 1000) + 120;
    stateTimerId = setTimeout(() => {
      if (currentState === nextState) {
        transitionTo('idle', 0.28);
      }
    }, clipDurationMs);
  }
}

// ---------------------------------------------------------------------------
// Interactive Reactions (Head Pat, Ear Rub, Belly Poke, Paw Shake, 360 Spin)
// ---------------------------------------------------------------------------
let petComboCount = 0;
let petComboResetTimer = null;

function classifyBodyZone(meshName) {
  if (!meshName) return 'belly';
  if (meshName === 'Ear_L' || meshName === 'Ear_R') return 'ear';
  if (
    meshName === 'Head' ||
    meshName.startsWith('Eye_') ||
    meshName.startsWith('SpiralEye_') ||
    meshName.startsWith('Blush_') ||
    meshName.startsWith('Mouth_') ||
    meshName === 'Nose' ||
    meshName === 'Tongue_Error'
  ) {
    return 'head';
  }
  if (meshName === 'Paw_FL' || meshName === 'Paw_FR') return 'front_paw';
  if (meshName === 'Paw_BL' || meshName === 'Paw_BR') return 'hind_paw';
  if (meshName === 'Tail') return 'tail';
  return 'belly';
}

function getPuppyHeadWorldPos() {
  return new THREE.Vector3(puppyStage.position.x, 1.24, puppyStage.position.z + 0.16);
}

function getPuppyCenterWorldPos() {
  return new THREE.Vector3(puppyStage.position.x, 0.72, puppyStage.position.z + 0.22);
}

function triggerInteraction(kind, hitPoint = null, subZone = '') {
  if (!mixer || isConverting || isBubbleOpen) return;

  if (kind === 'walk') {
    startStroll({ announce: true, forceLoop: true });
    return;
  }

  // Pause strolling and turn warmly toward the user
  stopStroll(false, true);

  const fxOrigin = hitPoint ? hitPoint.clone() : getPuppyHeadWorldPos();

  if (kind === 'pet') {
    petComboCount += 1;
    if (petComboResetTimer) clearTimeout(petComboResetTimer);
    petComboResetTimer = setTimeout(() => {
      petComboCount = 0;
    }, 3200);

    transitionTo('pet', 0.16);
    const heartCenter = subZone === 'ear' ? fxOrigin : getPuppyHeadWorldPos();

    if (petComboCount >= 3) {
      burstHearts(heartCenter, 7);
      burstSparkles(heartCenter, 5);
      showSpeech(
        pickRandom([
          '最最喜欢你啦！！♥♥',
          '好感度爆表~ 蹭蹭你 ♥♥',
          '被摸得像软糯大福一样化掉啦 ♥',
        ]),
        { love: true, durationMs: 2400 },
      );
      petComboCount = 0;
    } else if (subZone === 'ear') {
      burstHearts(heartCenter, 4);
      showSpeech(
        pickRandom([
          '焦糖小垂耳，揉起来软乎乎的~',
          '耳朵痒痒的，别捏成小面包啦 ♥',
          '呼噜呼噜~ 摸耳朵最舒服了',
        ]),
        { love: true, durationMs: 2100 },
      );
    } else if (subZone === 'rub') {
      burstHearts(heartCenter, 5);
      showSpeech(
        pickRandom([
          '呼噜呼噜~ 轻轻摸头好治愈 ♥',
          '眯起眼睛享受抚摸中… ♥',
          '再多蹭蹭手心嘛~ (｡･ω･｡)',
        ]),
        { love: true, durationMs: 2200 },
      );
    } else {
      burstHearts(heartCenter, 4);
      showSpeech(
        pickRandom([
          '呜~ 摸摸头好舒服 (｡･ω･｡)',
          '贴贴蹭蹭~ ♥',
          '今天也是乖乖的糯米小狗 ♥',
          '摸头充电完成，随时帮你转文件！',
        ]),
        { love: true, durationMs: 2100 },
      );
    }
    return;
  }

  if (kind === 'poke') {
    transitionTo('poke', 0.12);
    const center = hitPoint ? hitPoint.clone() : getPuppyCenterWorldPos();
    if (subZone === 'hind_paw') {
      burstHearts(center, 3);
      burstSparkles(center, 3);
      showSpeech(
        pickRandom([
          '粉嫩小肉垫，盖章认证 🐾',
          '哎呀！小脚心最怕痒啦~',
          '捏一次肉垫要喂一个文件哦 🐾',
        ]),
        { love: true, durationMs: 2100 },
      );
    } else {
      burstNotes(center, 3);
      burstSparkles(center, 5);
      showSpeech(
        pickRandom([
          '呀！好痒呀哈哈哈~ ♪',
          'Q 弹糯米肚皮，弹性满分！',
          '别戳肚肚啦，要蹦出小星星了 ✨',
          '肚肚还空着呢，快拖个文件来喂我~',
        ]),
        { durationMs: 2100 },
      );
    }
    return;
  }

  if (kind === 'paw_shake') {
    transitionTo('waiting', 0.14);
    const center = hitPoint ? hitPoint.clone() : getPuppyCenterWorldPos();
    burstHearts(center, 3);
    burstSparkles(center, 3);
    showSpeech(
      pickRandom([
        '握手手~ 今天也要加油哦 🐾',
        '击掌！啪叽一下 ✨',
        '伸出小爪爪等你投喂文件~',
      ]),
      { love: true, durationMs: 2000 },
    );
    clearStateTimer();
    stateTimerId = setTimeout(() => {
      if (currentState === 'waiting' && !isBubbleOpen && dragDepth === 0 && !isConverting) {
        transitionTo('idle', 0.28);
      }
    }, 1500);
    return;
  }

  if (kind === 'spin') {
    transitionTo('spin', 0.12);
    const center = getPuppyCenterWorldPos();
    burstSparkles(center, 8);
    burstHearts(getPuppyHeadWorldPos(), 4);
    if (subZone === 'tail') {
      showSpeech(
        pickRandom([
          '哎呀！别揪我小尾巴啦~',
          '追着自己的小尾巴转圈圈！',
        ]),
        { durationMs: 2200 },
      );
    } else {
      showSpeech(
        pickRandom([
          '360° 糯米回旋跳！(★ ω ★)',
          '开心到原地起飞转圈圈~ ✨',
          '特技表演完毕，求夸夸 ♥',
        ]),
        { love: true, durationMs: 2300 },
      );
    }
  }
}

// ---------------------------------------------------------------------------
// Toast Feedback (clickable on success to reveal converted file in Explorer!)
// ---------------------------------------------------------------------------
let toastTimerId = null;
let lastOutputPath = '';

function showToast(message, type = 'info', durationMs = 2800, revealPath = '') {
  if (toastTimerId !== null) {
    clearTimeout(toastTimerId);
    toastTimerId = null;
  }

  lastOutputPath = revealPath || '';
  statusToast.textContent = message;
  statusToast.title = revealPath ? `点击在文件夹中显示：${revealPath}` : message;
  statusToast.classList.remove('hidden', 'is-success', 'is-error');
  if (type === 'success') statusToast.classList.add('is-success');
  if (type === 'error') statusToast.classList.add('is-error');

  if (durationMs > 0) {
    toastTimerId = setTimeout(() => {
      hideToast();
    }, durationMs);
  }
}

function hideToast() {
  if (toastTimerId !== null) {
    clearTimeout(toastTimerId);
    toastTimerId = null;
  }
  lastOutputPath = '';
  statusToast.classList.add('hidden');
}

statusToast.addEventListener('click', (event) => {
  event.stopPropagation();
  if (lastOutputPath && petAPI) {
    petAPI.revealFile(lastOutputPath);
  }
});

// ---------------------------------------------------------------------------
// Format Selection Bubble Logic
// ---------------------------------------------------------------------------
let pendingFilePath = '';
let isConverting = false;
let isBubbleOpen = false;

function openFormatBubble(filePath, fileName, formats, optionalFormats = []) {
  hideSpeech();
  stopStroll(true, true);
  pendingFilePath = filePath;
  isBubbleOpen = true;
  if (petAPI) petAPI.setInteractiveLock(true);

  bubbleFilename.textContent = fileName;
  bubbleFilename.title = filePath;
  bubbleSubtitle.textContent = `发现 ${formats.length} 种可用格式，点击即可转换`;

  formatGrid.innerHTML = '';
  formatMoreGrid.innerHTML = '';
  formatMoreGrid.classList.add('hidden');
  formatMoreBtn.classList.add('hidden');

  const QUICK_LIMIT = 9;
  const primaryList = formats.slice(0, QUICK_LIMIT);
  const overflowList = [...formats.slice(QUICK_LIMIT), ...optionalFormats];

  const createPill = (fmt) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'format-pill';
    btn.textContent = `.${fmt}`;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      startConversion(fmt);
    });
    return btn;
  };

  for (const fmt of primaryList) {
    formatGrid.appendChild(createPill(fmt));
  }

  if (overflowList.length > 0) {
    for (const fmt of overflowList) {
      formatMoreGrid.appendChild(createPill(fmt));
    }
    formatMoreBtn.textContent = `展开更多格式 (+${overflowList.length})`;
    formatMoreBtn.classList.remove('hidden');
  }

  formatBubble.classList.remove('hidden');
}

function closeFormatBubble(returnToIdle = true) {
  isBubbleOpen = false;
  pendingFilePath = '';
  formatBubble.classList.add('hidden');
  formatMoreGrid.classList.add('hidden');
  if (petAPI && !isDraggingWindow) {
    petAPI.setInteractiveLock(false);
  }
  if (returnToIdle && currentState === 'waiting' && !isConverting) {
    transitionTo('idle', 0.25);
  }
}

formatMoreBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  const expanded = !formatMoreGrid.classList.contains('hidden');
  formatMoreGrid.classList.toggle('hidden', expanded);
  const extraCount = formatMoreGrid.children.length;
  formatMoreBtn.textContent = expanded
    ? `展开更多格式 (+${extraCount})`
    : '收起更多格式';
});

bubbleCloseBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  closeFormatBubble(true);
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && isBubbleOpen) {
    closeFormatBubble(true);
  }
});

// ---------------------------------------------------------------------------
// Conversion Execution Workflow
// ---------------------------------------------------------------------------
async function startConversion(targetFormat) {
  const inputPath = pendingFilePath;
  if (!inputPath || isConverting) return;

  isConverting = true;
  hideSpeech();
  stopStroll(true, true);
  closeFormatBubble(false);

  transitionTo('chewing', 0.14);
  showToast(`嚼嚼嚼… 转为 .${targetFormat}`, 'info', 0);

  const minChewMs = 250;
  const startedAt = performance.now();

  try {
    const res = await petAPI.convertFile(inputPath, targetFormat);
    const elapsed = performance.now() - startedAt;
    if (elapsed < minChewMs) {
      await new Promise((r) => setTimeout(r, minChewMs - elapsed));
    }

    if (res && res.ok) {
      transitionTo('success', 0.12);
      const countLabel = res.count > 1 ? ` 等 ${res.count} 个文件` : '';
      showToast(
        `搞定！${res.outputName}${countLabel}（点击定位）`,
        'success',
        5000,
        res.primaryOutput,
      );
    } else {
      transitionTo('error', 0.14);
      showToast(res?.error || '噎住了…转换失败', 'error', 3600);
    }
  } catch (err) {
    transitionTo('error', 0.14);
    showToast(err?.message || '调用转换异常', 'error', 3600);
  } finally {
    isConverting = false;
  }
}

// ---------------------------------------------------------------------------
// HTML5 File Drag & Drop Handling
// ---------------------------------------------------------------------------
let dragDepth = 0;
let dragWatchdogId = null;

function clearDragState(returnToIdle = true) {
  if (dragWatchdogId !== null) {
    clearTimeout(dragWatchdogId);
    dragWatchdogId = null;
  }
  dragDepth = 0;
  document.body.classList.remove('is-drag-over');
  if (!isBubbleOpen && !isDraggingWindow && petAPI) {
    petAPI.setInteractiveLock(false);
  }
  if (returnToIdle && !isBubbleOpen && !isConverting && currentState === 'waiting') {
    transitionTo('idle', 0.22);
  }
}

function bumpDragWatchdog() {
  if (dragWatchdogId !== null) clearTimeout(dragWatchdogId);
  // Auto-recover if Chromium misses a dragleave on transparent Windows overlay
  dragWatchdogId = setTimeout(() => {
    if (dragDepth > 0 && !isBubbleOpen) {
      clearDragState(true);
    }
  }, 650);
}

window.addEventListener('dragenter', (event) => {
  event.preventDefault();
  dragDepth += 1;
  bumpDragWatchdog();
  if (isConverting) return;

  hideSpeech();
  stopStroll(true, true);
  document.body.classList.add('is-drag-over');
  if (petAPI) petAPI.setInteractiveLock(true);

  if (currentState !== 'waiting') {
    transitionTo('waiting', 0.16);
  }
});

window.addEventListener('dragover', (event) => {
  event.preventDefault();
  bumpDragWatchdog();
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = isConverting ? 'none' : 'copy';
  }
});

window.addEventListener('dragleave', (event) => {
  event.preventDefault();
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) {
    clearDragState(true);
  }
});

window.addEventListener('drop', async (event) => {
  event.preventDefault();
  if (dragWatchdogId !== null) {
    clearTimeout(dragWatchdogId);
    dragWatchdogId = null;
  }
  dragDepth = 0;
  document.body.classList.remove('is-drag-over');

  if (isConverting) {
    showToast('小狗还在嚼上一个文件呢，请稍候…', 'info', 2000);
    return;
  }

  const files = event.dataTransfer && event.dataTransfer.files;
  if (!files || files.length === 0) {
    closeFormatBubble(true);
    return;
  }

  const file = files[0];
  const filePath = petAPI ? petAPI.getPathForFile(file) : '';
  const fileName = file.name || (filePath ? filePath.split(/[\\/]/).pop() : '未知文件');

  if (!filePath) {
    if (petAPI) petAPI.setInteractiveLock(false);
    transitionTo('error', 0.14);
    showToast('无法读取该文件路径', 'error', 3000);
    return;
  }

  const dotIdx = fileName.lastIndexOf('.');
  const ext = dotIdx > 0 ? fileName.slice(dotIdx + 1).toLowerCase() : '';
  if (!ext) {
    if (petAPI) petAPI.setInteractiveLock(false);
    transitionTo('error', 0.14);
    showToast('该文件缺少扩展名，无法识别格式', 'error', 3000);
    return;
  }

  showToast(`查询 .${ext} 支持格式中…`, 'info', 0);

  try {
    const res = await petAPI.getFormats(ext);
    hideToast();
    if (res && res.ok && res.formats.length > 0) {
      openFormatBubble(filePath, fileName, res.formats, res.optionalFormats || []);
    } else if (res && res.ok && res.optionalFormats && res.optionalFormats.length > 0) {
      openFormatBubble(filePath, fileName, res.optionalFormats, []);
    } else {
      if (petAPI) petAPI.setInteractiveLock(false);
      transitionTo('error', 0.14);
      showToast(res?.error || `暂不支持转换 .${ext}`, 'error', 3200);
    }
  } catch (err) {
    hideToast();
    if (petAPI) petAPI.setInteractiveLock(false);
    transitionTo('error', 0.14);
    showToast(err?.message || '查询 filee 格式失败', 'error', 3200);
  }
});

// ---------------------------------------------------------------------------
// Pixel-Accurate Raycast Click-Through, Hit-Zone Clicking, Head Rub & Dragging
// ---------------------------------------------------------------------------
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();

let isHoveringPet = false;
let isIgnoringCached = true;
let isDraggingWindow = false;
let hasExceededDragDeadzone = false;
let dragAttemptId = 0;
let dragStartScreen = { x: 0, y: 0 };
let dragStartWin = { x: 0, y: 0 };
let pendingMovePos = null;
let moveRafId = null;

// Click / Double-click tracking
let pointerDownHit = null;
let lastClickAt = 0;

// Gentle hover head-rub detector (left <-> right strokes over head/ears without clicking!)
const headRub = {
  lastX: null,
  lastDir: 0,
  reversals: 0,
  windowStart: 0,
  lastTriggeredAt: 0,
};

function resetHeadRub() {
  headRub.lastX = null;
  headRub.lastDir = 0;
  headRub.reversals = 0;
  headRub.windowStart = 0;
}

function trackHeadRub(clientX, hitResult) {
  if (isConverting || isBubbleOpen || isDraggingWindow || dragDepth > 0) {
    resetHeadRub();
    return;
  }
  const zone = classifyBodyZone(hitResult.meshName);
  if (zone !== 'head' && zone !== 'ear') {
    resetHeadRub();
    return;
  }
  const now = performance.now();
  if (now - headRub.lastTriggeredAt < 2800) return;

  if (headRub.lastX === null) {
    headRub.lastX = clientX;
    headRub.windowStart = now;
    return;
  }
  if (now - headRub.windowStart > 1200) {
    headRub.reversals = 0;
    headRub.windowStart = now;
  }

  const dx = clientX - headRub.lastX;
  if (Math.abs(dx) >= 6) {
    const dir = dx > 0 ? 1 : -1;
    if (headRub.lastDir !== 0 && dir !== headRub.lastDir) {
      headRub.reversals += 1;
      if (headRub.reversals >= 3) {
        headRub.lastTriggeredAt = now;
        resetHeadRub();
        triggerInteraction('pet', hitResult.point, 'rub');
        return;
      }
    }
    headRub.lastDir = dir;
    headRub.lastX = clientX;
  }
}

function isOverVisibleUI(clientX, clientY) {
  const el = document.elementFromPoint(clientX, clientY);
  if (!el) return false;
  if (!formatBubble.classList.contains('hidden') && formatBubble.contains(el)) return true;
  if (!statusToast.classList.contains('hidden') && statusToast.contains(el)) return true;
  return false;
}

function raycastPuppyDetailed(clientX, clientY) {
  if (!puppyModel || puppyMeshes.length === 0) {
    return { hit: false, meshName: '', point: null };
  }
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) {
    return { hit: false, meshName: '', point: null };
  }

  pointerNDC.set(
    ((clientX - rect.left) / rect.width) * 2 - 1,
    -((clientY - rect.top) / rect.height) * 2 + 1,
  );
  raycaster.setFromCamera(pointerNDC, camera);

  // Skip tiny hidden expression meshes (scale ~ 0.0001) so invisible parts never block clicks
  const activeMeshes = puppyMeshes.filter(
    (m) => m.visible && m.scale.x > 0.05 && m.scale.y > 0.05 && m.scale.z > 0.05,
  );
  const hits = raycaster.intersectObjects(activeMeshes, false);
  if (hits.length === 0) {
    return { hit: false, meshName: '', point: null };
  }
  return {
    hit: true,
    meshName: hits[0].object.name || '',
    point: hits[0].point.clone(),
  };
}

function syncIgnoreMouse(shouldIgnore) {
  if (!petAPI) return;
  if (isBubbleOpen || isDraggingWindow || dragDepth > 0) {
    shouldIgnore = false;
  }
  if (shouldIgnore === isIgnoringCached) return;
  isIgnoringCached = shouldIgnore;
  petAPI.setIgnoreMouseEvents(shouldIgnore);
}

window.addEventListener('pointermove', (event) => {
  if (isDraggingWindow) {
    const dx = event.screenX - dragStartScreen.x;
    const dy = event.screenY - dragStartScreen.y;
    // Ignore tiny clicks/jitter (< 4px) so clicking the puppy triggers interactions instead of window moves
    if (!hasExceededDragDeadzone) {
      if (Math.hypot(dx, dy) < 4) return;
      hasExceededDragDeadzone = true;
      document.body.classList.add('dragging-window');
    }
    pendingMovePos = { x: dragStartWin.x + dx, y: dragStartWin.y + dy };
    if (moveRafId === null) {
      moveRafId = requestAnimationFrame(() => {
        moveRafId = null;
        if (pendingMovePos && isDraggingWindow && petAPI) {
          petAPI.moveWindow(pendingMovePos.x, pendingMovePos.y);
        }
      });
    }
    return;
  }

  const overUI = isOverVisibleUI(event.clientX, event.clientY);
  const hitResult = overUI
    ? { hit: false, meshName: '', point: null }
    : raycastPuppyDetailed(event.clientX, event.clientY);

  isHoveringPet = hitResult.hit;
  document.body.classList.toggle('hover-pet', hitResult.hit);

  if (hitResult.hit) {
    trackHeadRub(event.clientX, hitResult);
  } else {
    resetHeadRub();
  }

  syncIgnoreMouse(!(overUI || hitResult.hit));
});

window.addEventListener('pointerleave', () => {
  if (isDraggingWindow) return;
  isHoveringPet = false;
  resetHeadRub();
  document.body.classList.remove('hover-pet');
  syncIgnoreMouse(true);
});

canvas.addEventListener('pointerdown', async (event) => {
  if (event.button !== 0) return;

  const hitResult = raycastPuppyDetailed(event.clientX, event.clientY);

  // Clicking on the puppy while bubble is open dismisses the bubble gently
  if (isBubbleOpen && hitResult.hit) {
    closeFormatBubble(true);
    return;
  }

  if (!hitResult.hit) return;

  pointerDownHit = hitResult;
  const attemptId = ++dragAttemptId;
  dragStartScreen = { x: event.screenX, y: event.screenY };

  if (petAPI) {
    petAPI.setInteractiveLock(true);
    const bounds = await petAPI.getWindowBounds();
    if (attemptId !== dragAttemptId) return;
    dragStartWin = bounds;
  }

  isDraggingWindow = true;
  hasExceededDragDeadzone = false;
  try {
    canvas.setPointerCapture(event.pointerId);
  } catch {
    // Ignore pointer capture rejection
  }
});

function handlePuppyClick(hitResult) {
  if (!hitResult || !hitResult.hit || isConverting || isBubbleOpen) return;

  const now = performance.now();
  const isDoubleClick = now - lastClickAt <= 320;
  lastClickAt = isDoubleClick ? 0 : now;

  if (isDoubleClick) {
    triggerInteraction('spin', hitResult.point, 'double');
    return;
  }

  const zone = classifyBodyZone(hitResult.meshName);
  if (zone === 'head') {
    triggerInteraction('pet', hitResult.point, 'head');
  } else if (zone === 'ear') {
    triggerInteraction('pet', hitResult.point, 'ear');
  } else if (zone === 'front_paw') {
    triggerInteraction('paw_shake', hitResult.point, 'front_paw');
  } else if (zone === 'hind_paw') {
    triggerInteraction('poke', hitResult.point, 'hind_paw');
  } else if (zone === 'tail') {
    triggerInteraction('spin', hitResult.point, 'tail');
  } else {
    triggerInteraction('poke', hitResult.point, 'belly');
  }
}

function endWindowDrag(event, isCleanPointerUp = false) {
  const wasClick = isCleanPointerUp && !hasExceededDragDeadzone && pointerDownHit !== null;
  const clickHit = pointerDownHit;
  pointerDownHit = null;

  dragAttemptId += 1;
  pendingMovePos = null;
  if (moveRafId !== null) {
    cancelAnimationFrame(moveRafId);
    moveRafId = null;
  }

  if (isDraggingWindow) {
    isDraggingWindow = false;
    hasExceededDragDeadzone = false;
    document.body.classList.remove('dragging-window');
    if (event && typeof event.pointerId === 'number') {
      try {
        canvas.releasePointerCapture(event.pointerId);
      } catch {
        // Ignore if already released
      }
    }
  }

  if (petAPI && !isBubbleOpen && dragDepth === 0) {
    petAPI.setInteractiveLock(false);
  }

  if (wasClick) {
    handlePuppyClick(clickHit);
  }
}

canvas.addEventListener('pointerup', (e) => endWindowDrag(e, true));
canvas.addEventListener('pointercancel', (e) => endWindowDrag(e, false));
window.addEventListener('blur', () => endWindowDrag(null, false));

window.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  const overUI = isOverVisibleUI(event.clientX, event.clientY);
  const hitPet = raycastPuppyDetailed(event.clientX, event.clientY).hit;
  if ((overUI || hitPet || isHoveringPet) && petAPI) {
    petAPI.showContextMenu();
  }
});

window.addEventListener('resize', () => {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
});

// Ctrl + Mouse Wheel over the puppy smoothly adjusts window size!
let wheelThrottle = 0;
window.addEventListener('wheel', async (event) => {
  if (!event.ctrlKey || isBubbleOpen) return;
  event.preventDefault();
  const now = performance.now();
  if (now - wheelThrottle < 80) return;
  wheelThrottle = now;

  const deltaPx = event.deltaY < 0 ? 20 : -20;
  if (petAPI && typeof petAPI.adjustSize === 'function') {
    const newSize = await petAPI.adjustSize(deltaPx);
    showToast(`小狗大小：${newSize}px`, 'info', 1200);
  }
}, { passive: false });

if (petAPI && typeof petAPI.onReloadModel === 'function') {
  petAPI.onReloadModel(() => {
    loadPuppyModel(true);
  });
}

if (petAPI && typeof petAPI.onSizeChanged === 'function') {
  petAPI.onSizeChanged(() => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  });
}

if (petAPI && typeof petAPI.onToast === 'function') {
  petAPI.onToast((payload) => {
    if (!payload || !payload.message) return;
    showToast(payload.message, payload.type || 'info', 3000, payload.revealPath || '');
  });
}

if (petAPI && typeof petAPI.onPlayInteraction === 'function') {
  petAPI.onPlayInteraction((action) => {
    triggerInteraction(action);
  });
}

if (petAPI && typeof petAPI.onAutoWanderChanged === 'function') {
  petAPI.onAutoWanderChanged((enabled) => {
    wander.enabled = Boolean(enabled);
    if (!wander.enabled && wander.phase === 'stroll') {
      stopStroll(true, true);
      if (currentState === 'walk') {
        transitionTo('idle', 0.25);
      }
    } else if (wander.enabled && currentState === 'idle') {
      wander.restTimer = 1.6;
    }
  });
}

// Sync initial saved preferences (autoWander)
if (petAPI && typeof petAPI.getPreferences === 'function') {
  petAPI.getPreferences().then((prefs) => {
    if (prefs && typeof prefs.autoWander === 'boolean') {
      wander.enabled = prefs.autoWander;
    }
  }).catch(() => {});
}

// ---------------------------------------------------------------------------
// Main Animation Loop (Timer / Clamped Delta)
// ---------------------------------------------------------------------------
const hasTimer = typeof THREE.Timer === 'function';
const timer = hasTimer ? new THREE.Timer() : null;
if (timer && typeof timer.connect === 'function') {
  timer.connect(document);
}
let prevTimeMs = performance.now();

function animate() {
  let delta = 0;
  if (timer) {
    timer.update();
    delta = Math.min(timer.getDelta(), 0.05);
  } else {
    const now = performance.now();
    delta = Math.min((now - prevTimeMs) / 1000, 0.05);
    prevTimeMs = now;
  }

  if (mixer) {
    mixer.update(delta);
  }

  updateWander(delta);

  // Soft dynamic shadow tracks puppy horizontal stage position AND jump height!
  groundShadow.position.x = puppyStage.position.x;
  groundShadow.position.z = puppyStage.position.z + 0.02;
  if (puppyRootNode) {
    const rawLift = Math.max(0, puppyRootNode.position.y);
    // In bipedal 'walk', ~0.20m lift is standing leg height (feet stay grounded); only hop above that lifts off floor!
    const lift = currentState === 'walk' ? Math.max(0, rawLift - 0.20) : rawLift;
    const shadowScale = Math.max(0.62, 1.0 - lift * 1.15);
    groundShadow.scale.setScalar(shadowScale);
    groundShadow.material.opacity = Math.max(0.35, 1.0 - lift * 1.8);
  }

  // Spawn chewing starlight sparkles around cheeks
  if (currentState === 'chewing') {
    sparkleFX.spawnAccumulator += delta;
    if (sparkleFX.spawnAccumulator >= 0.16) {
      sparkleFX.spawnAccumulator = 0;
      const side = Math.random() < 0.5 ? -1 : 1;
      const pos = new THREE.Vector3(
        puppyStage.position.x + side * (0.44 + Math.random() * 0.24),
        0.68 + Math.random() * 0.42,
        puppyStage.position.z + 0.38 + Math.random() * 0.16,
      );
      const vel = new THREE.Vector3(
        side * (0.08 + Math.random() * 0.14),
        0.22 + Math.random() * 0.18,
        0.04,
      );
      sparkleFX.spawn(pos, vel, 0.65 + Math.random() * 0.3, 0.15 + Math.random() * 0.08, (Math.random() - 0.5) * 3.0);
    }
  }

  // Spawn cute cartoon sigh/smoke puffs beside mouth during error state
  if (currentState === 'error') {
    smokeFX.spawnAccumulator += delta;
    if (smokeFX.spawnAccumulator >= 0.28) {
      smokeFX.spawnAccumulator = 0;
      const pos = new THREE.Vector3(
        puppyStage.position.x - 0.24 - Math.random() * 0.12,
        0.72 + Math.random() * 0.08,
        puppyStage.position.z + 0.48,
      );
      const vel = new THREE.Vector3(
        -0.18 - Math.random() * 0.10,
        0.18 + Math.random() * 0.12,
        0.06,
      );
      smokeFX.spawn(pos, vel, 0.95 + Math.random() * 0.25, 0.17 + Math.random() * 0.07, (Math.random() - 0.5) * 1.2);
    }
  }

  sparkleFX.update(delta, 'sparkle');
  smokeFX.update(delta, 'smoke');
  heartFX.update(delta, 'heart');
  noteFX.update(delta, 'note');
  dustFX.update(delta, 'dust');

  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);
loadPuppyModel(false);
