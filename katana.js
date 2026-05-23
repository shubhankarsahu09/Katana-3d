import * as THREE from './three.module.js';

// --- APPLICATION INITIALIZATION ---
let scene, camera, renderer, katanaGroup;
let sparksGeometry, sparksParticles;
let currentScroll = 0;
let targetScroll = 0;

// Mouse coordinates for immersive 3D parallax sway
let mouseX = 0, mouseY = 0;
let targetMouseX = 0, targetMouseY = 0;

// Material variables for customization
let bladeMaterial, hiltWrapMaterial, guardMaterial;

// Customizer Options States
const materialsMap = {
  steel: {
    damascus: { color: 0xffffff, metalness: 0.2, roughness: 0.12 }, // Pristine polished white steel - fully visible under forge lights
    crimson: { color: 0xff3344, metalness: 0.25, roughness: 0.18, emissive: 0x5a000a },
    cobalt: { color: 0x33aaff, metalness: 0.25, roughness: 0.12, emissive: 0x002c66 }
  },
  wrap: {
    black: { color: 0x0e0e11, roughness: 0.85 },
    red: { color: 0x990d16, roughness: 0.7 },
    gold: { color: 0xd4af37, roughness: 0.45 }
  }
};

function init() {
  const container = document.getElementById('canvas-container');

  // Scene
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x060608, 0.08);

  // Camera
  camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, 5.5);

  // Renderer
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  container.appendChild(renderer.domElement);

  // Lights
  setupLights();

  // Katana Group setup
  katanaGroup = new THREE.Group();
  buildKatana();
  scene.add(katanaGroup);

  // Sparks/Embers
  createSparks();

  // Event Listeners
  window.addEventListener('resize', onWindowResize);
  window.addEventListener('scroll', onScroll);
  setupCustomizerControls();

  // Initial update
  onWindowResize();

  // Start Animation Loop
  animate();
}

// --- LIGHTING SYSTEM ---
function setupLights() {
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.15);
  scene.add(ambientLight);

  // Main dramatic soft directional light (Forge Blue)
  const dirLight1 = new THREE.DirectionalLight(0x7fb3d5, 2.5);
  dirLight1.position.set(5, 5, 4);
  dirLight1.castShadow = true;
  scene.add(dirLight1);

  // Secondary fire/ember rim light (Forge Red/Orange)
  const dirLight2 = new THREE.DirectionalLight(0xe65c1e, 3.5);
  dirLight2.position.set(-6, -2, -2);
  scene.add(dirLight2);

  // Soft fill light from front-top
  const fillLight = new THREE.DirectionalLight(0xfff5ea, 1.0);
  fillLight.position.set(0, 4, 2);
  scene.add(fillLight);
}

// --- PROCEDURAL TEXTURE GENERATORS ---

// Generates a Damascus steel texture with a wavy, frosted tempering line (Hamon)
function createBladeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 2048;
  const ctx = canvas.getContext('2d');

  // 1. Base steel background - Clean bright white steel
  ctx.fillStyle = '#f5f6f8';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // 2. Draw fine Damascus wavy lines (grain/hada) - Subtle light silver/gray grain folds
  ctx.strokeStyle = '#d9dce1';
  ctx.lineWidth = 1.5;
  for (let y = 0; y < canvas.height; y += 4) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= canvas.width; x += 15) {
      // Create organic wiggles mimicking folded steel grain layers
      const wave = Math.sin(x * 0.04 + y * 0.08) * 4 + 
                   Math.cos(x * 0.08 - y * 0.03) * 3 +
                   Math.sin(x * 0.01 + y * 0.01) * 6;
      ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }

  // 3. Render distinct Hamon zones using linear gradients
  // Left is the spine (Mune), right is the edge (Ha)
  const grad = ctx.createLinearGradient(0, 0, canvas.width, 0);
  grad.addColorStop(0.0, 'rgba(230, 235, 240, 0.25)');   // Light spine (shinogi-ji)
  grad.addColorStop(0.60, 'rgba(240, 243, 245, 0.15)');  // Bright ridge line
  grad.addColorStop(0.71, 'rgba(255, 255, 255, 0.85)');  // Highly glowing white Hamon boundary
  grad.addColorStop(0.74, 'rgba(225, 230, 235, 0.3)');   // Polished edge body
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.98)');   // Mirror-polished razor edge
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // 4. Layer a highly realistic wavy white frosted hamon line (Yakiba)
  ctx.fillStyle = 'rgba(245, 248, 255, 0.38)';
  ctx.beginPath();
  // Start at the dividing ridge
  ctx.moveTo(canvas.width * 0.71, 0);
  for (let y = 0; y <= canvas.height; y += 6) {
    // Elegant organic waviness (Midare Hamon)
    const wave = Math.sin(y * 0.03) * 14 + 
                 Math.cos(y * 0.07) * 7 + 
                 Math.sin(y * 0.008) * 12;
    ctx.lineTo(canvas.width * 0.71 + wave, y);
  }
  ctx.lineTo(canvas.width, canvas.height);
  ctx.lineTo(canvas.width, 0);
  ctx.closePath();
  ctx.fill();

  // Create texture
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// Generates a matching micro-detailed bump map for the Damascus steel folds
function createBladeBumpTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  // Neutral height (gray)
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Fine layered grain bumps
  ctx.strokeStyle = '#767676';
  ctx.lineWidth = 1;
  for (let y = 0; y < canvas.height; y += 3) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= canvas.width; x += 10) {
      const wave = Math.sin(x * 0.05 + y * 0.1) * 2 + Math.cos(x * 0.08 - y * 0.04) * 1.5;
      ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }

  // Wavy ridge indent separating the edge
  ctx.strokeStyle = '#8c8c8c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(canvas.width * 0.71, 0);
  for (let y = 0; y <= canvas.height; y += 6) {
    const wave = Math.sin(y * 0.03) * 7 + Math.cos(y * 0.07) * 3.5;
    ctx.lineTo(canvas.width * 0.71 + wave, y);
  }
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// Generates a fine grid hatch fabric texture for hilt wrap threads
function createFabricBumpTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  // Base neutral height
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Cross-hatched threads
  ctx.strokeStyle = '#707070';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < canvas.width; i += 3) {
    // Vertical thread lines
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, canvas.height);
    ctx.stroke();

    // Horizontal thread lines
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(canvas.width, i);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  return texture;
}

// --- PROCEDURAL 3D KATANA BUILDER ---
function buildKatana() {
  // Generate procedural textures
  const bladeTex = createBladeTexture();
  const bladeBump = createBladeBumpTexture();
  const fabricBump = createFabricBumpTexture();

  // 1. Blade Material (Ultimate high-spec steel)
  bladeMaterial = new THREE.MeshStandardMaterial({
    map: bladeTex,
    bumpMap: bladeBump,
    bumpScale: 0.003,
    color: materialsMap.steel.damascus.color,
    metalness: materialsMap.steel.damascus.metalness,
    roughness: materialsMap.steel.damascus.roughness,
    roughnessMap: bladeBump,  // Makes Damascus waves catch specs differently
    envMapIntensity: 2.2
  });

  // 2. Guard Material (Tsuba - Polished Burnished Gold)
  guardMaterial = new THREE.MeshStandardMaterial({
    color: 0xe5c158,          // Rich historical gold
    metalness: 1.0,           // True metal
    roughness: 0.18,          // Highly specular
    envMapIntensity: 1.8
  });

  // 3. Hilt wrap material (Textured woven silk)
  hiltWrapMaterial = new THREE.MeshStandardMaterial({
    color: materialsMap.wrap.black.color,
    roughness: materialsMap.wrap.black.roughness,
    metalness: 0.12,
    bumpMap: fabricBump,
    bumpScale: 0.015          // Visible threads
  });

  // Ray skin background (Samegawa - Rough pebbled leather)
  const samegawaMaterial = new THREE.MeshStandardMaterial({
    color: 0xeeece8,
    roughness: 0.88,
    metalness: 0.05
  });

  // --- MODEL PARTS ---

  // Blade Extrusion (Nagasa)
  const bladeCrossSection = new THREE.Shape();
  bladeCrossSection.moveTo(0, 0.0075);            // Mune (back)
  bladeCrossSection.lineTo(0.038, 0.0035);        // Shinogi (ridge line)
  bladeCrossSection.lineTo(0.068, 0);             // Ha (cutting razor edge)
  bladeCrossSection.lineTo(0, -0.0075);           // Opposite mune
  bladeCrossSection.lineTo(-0.038, -0.0035);
  bladeCrossSection.closePath();

  // Create curved path for authentic katana curvature (Sori)
  const bladeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.015, 1.2, 0),
    new THREE.Vector3(0.05, 2.4, 0),
    new THREE.Vector3(0.14, 3.6, 0)
  ]);

  const extrudeSettings = {
    steps: 60,
    bevelEnabled: true,
    bevelSegments: 3,
    extrudePath: bladeCurve
  };

  const bladeGeometry = new THREE.ExtrudeGeometry(bladeCrossSection, extrudeSettings);

  // Programmatically taper blade towards the tip (Kissaki)
  const positions = bladeGeometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i);
    let taper = 1.0 - (y / 3.6) * 0.44; 
    
    if (y > 3.52) {
      taper = (3.6 - y) * 12.5; // Razor tip
    }
    
    positions.setX(i, positions.getX(i) * Math.max(0.01, taper));
    positions.setZ(i, positions.getZ(i) * Math.max(0.01, taper));
  }
  bladeGeometry.computeVertexNormals();

  const bladeMesh = new THREE.Mesh(bladeGeometry, bladeMaterial);
  bladeMesh.position.y = 0.15;
  katanaGroup.add(bladeMesh);

  // Habaki (Collar)
  const habakiGeometry = new THREE.CylinderGeometry(0.05, 0.055, 0.22, 16);
  const habakiMesh = new THREE.Mesh(habakiGeometry, guardMaterial);
  habakiMesh.position.y = 0.26;
  katanaGroup.add(habakiMesh);

  // Tsuba (Openwork Handguard - highly detailed)
  const tsubaGroup = new THREE.Group();
  
  const outerRingGeo = new THREE.TorusGeometry(0.24, 0.024, 8, 36);
  const outerRing = new THREE.Mesh(outerRingGeo, guardMaterial);
  outerRing.rotation.x = Math.PI / 2;
  tsubaGroup.add(outerRing);

  const centerPlateGeo = new THREE.CylinderGeometry(0.08, 0.085, 0.025, 16);
  const centerPlate = new THREE.Mesh(centerPlateGeo, guardMaterial);
  centerPlate.position.y = 0;
  tsubaGroup.add(centerPlate);

  const spokeCount = 6;
  const spokeGeo = new THREE.BoxGeometry(0.02, 0.02, 0.24);
  for (let i = 0; i < spokeCount; i++) {
    const spoke = new THREE.Mesh(spokeGeo, guardMaterial);
    spoke.rotation.y = (i / spokeCount) * Math.PI;
    tsubaGroup.add(spoke);
  }

  tsubaGroup.position.y = 0.15;
  katanaGroup.add(tsubaGroup);

  // Hilt (Tsuka)
  const tsukaLength = 1.35;
  const tsukaGroup = new THREE.Group();

  const coreGeometry = new THREE.CylinderGeometry(0.045, 0.04, tsukaLength, 16);
  const coreMesh = new THREE.Mesh(coreGeometry, samegawaMaterial);
  coreMesh.position.y = -tsukaLength / 2 + 0.15;
  tsukaGroup.add(coreMesh);

  // Crisscrossed silk cord wrap
  const wrapSegments = 16;
  for (let i = 0; i < wrapSegments; i++) {
    const wrapY = -((i / wrapSegments) * (tsukaLength - 0.1)) + 0.1;
    
    const wrapGeoL = new THREE.TorusGeometry(0.052, 0.009, 8, 24, Math.PI);
    const wrapMeshL = new THREE.Mesh(wrapGeoL, hiltWrapMaterial);
    wrapMeshL.position.y = wrapY;
    wrapMeshL.rotation.x = Math.PI / 2;
    wrapMeshL.rotation.y = 0.32;
    tsukaGroup.add(wrapMeshL);

    const wrapMeshR = wrapMeshL.clone();
    wrapMeshR.rotation.y = -0.32;
    tsukaGroup.add(wrapMeshR);
  }

  // Kashira (Pommel Cap)
  const kashiraGeometry = new THREE.CylinderGeometry(0.042, 0.028, 0.08, 16);
  const kashiraMesh = new THREE.Mesh(kashiraGeometry, guardMaterial);
  kashiraMesh.position.y = -tsukaLength + 0.15;
  tsukaGroup.add(kashiraMesh);

  // Fuchi (Hilt Collar)
  const fuchiGeometry = new THREE.CylinderGeometry(0.048, 0.046, 0.08, 16);
  const fuchiMesh = new THREE.Mesh(fuchiGeometry, guardMaterial);
  fuchiMesh.position.y = 0.11;
  tsukaGroup.add(fuchiMesh);

  katanaGroup.add(tsukaGroup);

  // Localized Dynamic Blade Light (Highlights reflecting blade grain)
  const bladeGlowLight = new THREE.PointLight(0xffaa66, 1.8, 4.0);
  bladeGlowLight.position.set(0.2, 1.5, 0.5);
  katanaGroup.add(bladeGlowLight);

  katanaGroup.position.set(0, 0, 0);
}

// --- EMBERS / FLOATING SPARKS GENERATOR ---
function createSparks() {
  const sparkCount = 100;
  sparksGeometry = new THREE.BufferGeometry();
  const positions = new Float32Array(sparkCount * 3);
  const speeds = [];

  for (let i = 0; i < sparkCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 8;       // X
    positions[i * 3 + 1] = (Math.random() - 0.5) * 6;   // Y
    positions[i * 3 + 2] = (Math.random() - 0.5) * 6;   // Z

    speeds.push({
      x: (Math.random() - 0.5) * 0.008,
      y: Math.random() * 0.015 + 0.008, // Always drift up
      z: (Math.random() - 0.5) * 0.008
    });
  }

  sparksGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  // Glowing orange-red particle texture/styling
  const sparksMaterial = new THREE.PointsMaterial({
    color: 0xe6391e,
    size: 0.06,
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  sparksParticles = new THREE.Points(sparksGeometry, sparksMaterial);
  sparksParticles.userData = { speeds: speeds };
  scene.add(sparksParticles);
}

function updateSparks() {
  if (!sparksGeometry) return;

  const positions = sparksGeometry.attributes.position.array;
  const speeds = sparksParticles.userData.speeds;

  for (let i = 0; i < speeds.length; i++) {
    positions[i * 3] += speeds[i].x;
    positions[i * 3 + 1] += speeds[i].y;
    positions[i * 3 + 2] += speeds[i].z;

    // Reset particle if it drifts too high or wide
    if (positions[i * 3 + 1] > 4) {
      positions[i * 3] = (Math.random() - 0.5) * 8;
      positions[i * 3 + 1] = -3;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 6;
    }
  }

  sparksGeometry.attributes.position.needsUpdate = true;
}

// --- MOUSE MOVE PARALLAX HANDLER ---
function onMouseMove(e) {
  // Normalize cursor positions from -1.0 to 1.0
  targetMouseX = (e.clientX / window.innerWidth) * 2 - 1;
  targetMouseY = (e.clientY / window.innerHeight) * 2 - 1;
}

// --- SCROLL ANIMATION SYSTEM (Lerp / Easing) ---
const keyframes = [
  {
    scroll: 0.0,
    katanaPos: { x: 0, y: -0.6, z: 0 },
    katanaRot: { x: 0.1, y: 0.4, z: -0.05 },
    cameraPos: { x: 0, y: 0, z: 5.0 }
  },
  {
    scroll: 0.28,
    // "Blade Edge View" - tilt Katana horizontal so user looks down the cutting curve!
    katanaPos: { x: 1.3, y: 0.2, z: 0 },
    katanaRot: { x: 0.4, y: Math.PI / 2 + 0.48, z: Math.PI / 2 - 0.22 },
    cameraPos: { x: 0, y: 0, z: 4.2 }
  },
  {
    scroll: 0.58,
    // Close-up showcase of tsuba and textured wrap options
    katanaPos: { x: -1.1, y: -0.45, z: 0.4 },
    katanaRot: { x: 0.9, y: -0.6, z: 0.35 },
    cameraPos: { x: 0, y: 0, z: 2.7 }
  },
  {
    scroll: 0.82,
    // Perfect profile view for specification hotspots scanning
    katanaPos: { x: 0.8, y: 0.35, z: 0 },
    katanaRot: { x: 0, y: Math.PI / 2, z: Math.PI / 2 - 0.16 },
    cameraPos: { x: 0, y: 0, z: 3.8 }
  },
  {
    scroll: 1.0,
    katanaPos: { x: 0, y: -0.5, z: 0 },
    katanaRot: { x: 0.1, y: Math.PI * 2 + 0.4, z: -0.05 },
    cameraPos: { x: 0, y: 0, z: 4.8 }
  }
];

function onScroll() {
  const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
  if (scrollHeight <= 0) return;
  targetScroll = window.scrollY / scrollHeight;
}

function updateKatanaState() {
  // Find keyframe interval
  let nextIdx = 1;
  while (nextIdx < keyframes.length && keyframes[nextIdx].scroll < currentScroll) {
    nextIdx++;
  }
  
  if (nextIdx >= keyframes.length) nextIdx = keyframes.length - 1;
  const prevIdx = nextIdx - 1;

  const prevKey = keyframes[prevIdx];
  const nextKey = keyframes[nextIdx];

  const range = nextKey.scroll - prevKey.scroll;
  const localScroll = range === 0 ? 0 : (currentScroll - prevKey.scroll) / range;

  // Easing curve (Smooth step)
  const eased = localScroll * localScroll * (3 - 2 * localScroll);

  // 1. Interpolate Position
  let posX = THREE.MathUtils.lerp(prevKey.katanaPos.x, nextKey.katanaPos.x, eased);
  let posY = THREE.MathUtils.lerp(prevKey.katanaPos.y, nextKey.katanaPos.y, eased);
  let posZ = THREE.MathUtils.lerp(prevKey.katanaPos.z, nextKey.katanaPos.z, eased);

  // Dynamic Horizontal Sliding Scanning Effect in specifications section
  if (currentScroll > 0.68 && currentScroll < 0.90) {
    const slideFactor = (currentScroll - 0.79) * 3.8; 
    posX -= slideFactor; // Slides the katana right-to-left dynamically as you scroll
  }

  katanaGroup.position.set(posX, posY, posZ);

  // 2. Interpolate Rotation
  let rotX = THREE.MathUtils.lerp(prevKey.katanaRot.x, nextKey.katanaRot.x, eased);
  let rotY = THREE.MathUtils.lerp(prevKey.katanaRot.y, nextKey.katanaRot.y, eased);
  let rotZ = THREE.MathUtils.lerp(prevKey.katanaRot.z, nextKey.katanaRot.z, eased);

  // Add a gentle rotating sway in hero section
  if (currentScroll < 0.15) {
    rotY += Math.sin(Date.now() * 0.001) * 0.08;
  }

  katanaGroup.rotation.set(rotX, rotY, rotZ);

  // 3. Interpolate Camera
  let camX = THREE.MathUtils.lerp(prevKey.cameraPos.x, nextKey.cameraPos.x, eased);
  let camY = THREE.MathUtils.lerp(prevKey.cameraPos.y, nextKey.cameraPos.y, eased);
  let camZ = THREE.MathUtils.lerp(prevKey.cameraPos.z, nextKey.cameraPos.z, eased);

  if (window.innerWidth < 968) {
    camZ = camZ === 2.7 ? 3.4 : camZ * 1.25; // Scale camera distance out dynamically for mobile screens
  }
  camera.position.set(camX, camY, camZ);
}

// --- WINDOW RESIZING ---
function onWindowResize() {
  const width = window.innerWidth;
  const height = window.innerHeight;

  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  renderer.setSize(width, height);

  // Adjust placement for mobile/tablet devices dynamically
  const isMobile = width < 968;
  
  keyframes[1].katanaPos.x = isMobile ? 0 : 1.3;
  keyframes[1].katanaPos.y = isMobile ? 0.7 : 0.2;
  
  keyframes[2].katanaPos.x = isMobile ? 0 : -1.1;
  keyframes[2].katanaPos.y = isMobile ? -0.85 : -0.45;
  
  keyframes[3].katanaPos.x = isMobile ? 0 : 0.8;
  keyframes[3].katanaPos.y = isMobile ? 0.6 : 0.35;
}

// --- INTERACTIVE CUSTOMIZER LOGIC ---
function setupCustomizerControls() {
  const buttons = document.querySelectorAll('.btn-option');

  buttons.forEach(button => {
    button.addEventListener('click', (e) => {
      const type = button.dataset.type;
      const value = button.dataset.value;

      // Deactivate all buttons in group, activate clicked
      const siblings = button.parentElement.querySelectorAll('.btn-option');
      siblings.forEach(sib => sib.classList.remove('active'));
      button.classList.add('active');

      // Update Three.js model materials
      if (type === 'steel') {
        const props = materialsMap.steel[value];
        bladeMaterial.color.setHex(props.color);
        bladeMaterial.metalness = props.metalness;
        bladeMaterial.roughness = props.roughness;
        
        if (props.emissive) {
          bladeMaterial.emissive.setHex(props.emissive);
        } else {
          bladeMaterial.emissive.setHex(0x000000);
        }
        bladeMaterial.needsUpdate = true;
      } 
      
      else if (type === 'wrap') {
        const props = materialsMap.wrap[value];
        hiltWrapMaterial.color.setHex(props.color);
        hiltWrapMaterial.roughness = props.roughness;
        hiltWrapMaterial.needsUpdate = true;
        
        // Match the kashira/tsuba trim slightly if imperial gold wrap is active
        if (value === 'gold') {
          guardMaterial.color.setHex(0xb28d25);
        } else {
          guardMaterial.color.setHex(0xd4af37);
        }
        guardMaterial.needsUpdate = true;
      }
    });
  });
}

// --- RENDER & GAME LOOP ---
function animate() {
  requestAnimationFrame(animate);

  // Smooth scroll interpolation (easing inertia)
  currentScroll += (targetScroll - currentScroll) * 0.075;
  currentScroll = Math.max(0, Math.min(1, currentScroll));

  // Update object positions based on scroll
  updateKatanaState();

  // Floating particles motion
  updateSparks();

  // Gentle floating rotation to the sparks system overall
  if (sparksParticles) {
    sparksParticles.rotation.y += 0.0008;
  }

  // Render scene
  renderer.render(scene, camera);
}

// Initialize the environment
init();
