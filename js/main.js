/* =================================================================
   main.js — Simulasi Tata Surya 3D
   Proyek UAS Grafika Komputer

   Struktur:
   1. Setup dasar (scene, camera, renderer)
   2. Loading manager + texture loader (file .jpg/.png di textures/)
   3. Pencahayaan
   4. Sistem partikel (starfield)
   5. Matahari
   6. Data & pembuatan planet
   7. Kontrol kamera (mouse + touch)
   8. Raycaster (klik planet -> info)
   9. GUI / panel kontrol
   10. Keyboard controls
   11. Animation loop
   ================================================================= */

(function () {

  // ============================================================
  // 1. SETUP DASAR
  // ============================================================
  const container = document.getElementById('container');
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(
    50, window.innerWidth / window.innerHeight, 0.1, 2000
  );

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  container.appendChild(renderer.domElement);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // ============================================================
  // 2. LOADING MANAGER + TEXTURE LOADER
  //    Semua tekstur planet adalah file gambar asli di folder
  //    textures/ (lihat generate_textures_v2.py untuk cara dibuat),
  //    dimuat lewat THREE.TextureLoader -> ini bagian texture mapping.
  // ============================================================
  const loadingScreen = document.getElementById('loading');
  const loadingText = document.getElementById('loadingText');

  const manager = new THREE.LoadingManager();
  manager.onProgress = (url, loaded, total) => {
    const pct = Math.round((loaded / total) * 100);
    loadingText.textContent = `Memuat tekstur planet... ${pct}%`;
  };
  manager.onLoad = () => {
    loadingScreen.classList.add('hidden');
    animate();
  };

  const loader = new THREE.TextureLoader(manager);
  function loadTex(filename) {
    return loader.load(`textures/${filename}`);
  }

  // ============================================================
  // 3. PENCAHAYAAN (lighting)
  // ============================================================
  const sunLight = new THREE.PointLight(0xfff2d9, 2.4, 0, 0);
  sunLight.position.set(0, 0, 0);
  scene.add(sunLight);

  const ambient = new THREE.AmbientLight(0x40405a, 0.35);
  scene.add(ambient);

  // ============================================================
  // 4. SISTEM PARTIKEL: BINTANG LATAR
  // ============================================================
  function buildStarfield() {
    const starGeo = new THREE.BufferGeometry();
    const count = 3500;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 300 + Math.random() * 500;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 2 - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
    const starTex = new THREE.CanvasTexture(c);

    const starMat = new THREE.PointsMaterial({
      size: 1.6, map: starTex, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, color: 0xffffff
    });
    return new THREE.Points(starGeo, starMat);
  }
  const stars = buildStarfield();
  scene.add(stars);

  // ============================================================
  // 5. MATAHARI
  // ============================================================
  function makeGlowSprite(color, size) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(size, size, 1);
    return sprite;
  }

  const sunGeo = new THREE.SphereGeometry(6, 48, 48);
  const sunMat = new THREE.MeshBasicMaterial({ map: loadTex('sun.jpg') });
  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  scene.add(sunMesh);
  const sunGlowSprite = makeGlowSprite('rgba(255,210,120,0.9)', 26);
  scene.add(sunGlowSprite);

  // ============================================================
  // 6. DATA & PEMBUATAN PLANET
  //    Jarak & ukuran diskalakan untuk kenyamanan visual,
  //    BUKAN representasi skala asli tata surya.
  // ============================================================
  const PLANET_DATA = [
    { name: 'Merkurius', radius: 0.6, distance: 13, orbitSpeed: 1.9, rotSpeed: 0.4,
      texture: 'mercury.jpg',
      fact: 'Planet terdekat dengan Matahari, nyaris tanpa atmosfer sehingga suhu permukaannya berubah drastis antara siang dan malam.',
      realDist: '0.39 SA', period: '88 hari', diameter: '4.879 km' },

    { name: 'Venus', radius: 0.9, distance: 18, orbitSpeed: 1.5, rotSpeed: 0.15,
      texture: 'venus.jpg',
      fact: 'Planet terpanas di tata surya akibat efek rumah kaca ekstrem dari atmosfer karbon dioksida yang pekat.',
      realDist: '0.72 SA', period: '225 hari', diameter: '12.104 km' },

    { name: 'Bumi', radius: 1.0, distance: 24, orbitSpeed: 1.2, rotSpeed: 1.2,
      texture: 'earth.jpg', hasMoon: true,
      fact: 'Satu-satunya planet yang diketahui mendukung kehidupan, dengan 71% permukaannya tertutup air.',
      realDist: '1.00 SA', period: '365 hari', diameter: '12.742 km' },

    { name: 'Mars', radius: 0.75, distance: 30, orbitSpeed: 0.97, rotSpeed: 1.1,
      texture: 'mars.jpg',
      fact: 'Dikenal sebagai "Planet Merah" karena oksida besi (karat) yang melapisi permukaannya.',
      realDist: '1.52 SA', period: '687 hari', diameter: '6.779 km' },

    { name: 'Jupiter', radius: 3.0, distance: 42, orbitSpeed: 0.53, rotSpeed: 2.4,
      texture: 'jupiter.jpg',
      fact: 'Planet terbesar di tata surya; Bintik Merah Besarnya adalah badai raksasa yang telah berlangsung ratusan tahun.',
      realDist: '5.20 SA', period: '4.333 hari (~12 tahun)', diameter: '139.820 km' },

    { name: 'Saturnus', radius: 2.6, distance: 53, orbitSpeed: 0.39, rotSpeed: 2.2,
      texture: 'saturn.jpg', hasRing: true,
      fact: 'Terkenal dengan sistem cincinnya yang luas, tersusun dari miliaran partikel es dan batuan.',
      realDist: '9.58 SA', period: '10.759 hari (~29,5 tahun)', diameter: '116.460 km' },

    { name: 'Uranus', radius: 1.8, distance: 65, orbitSpeed: 0.27, rotSpeed: 1.6,
      texture: 'uranus.jpg',
      fact: 'Berputar "menyamping" dengan kemiringan sumbu rotasi sekitar 98°, kemungkinan akibat tabrakan besar di masa lalu.',
      realDist: '19.20 SA', period: '30.687 hari (~84 tahun)', diameter: '50.724 km' },

    { name: 'Neptunus', radius: 1.75, distance: 76, orbitSpeed: 0.21, rotSpeed: 1.5,
      texture: 'neptune.jpg',
      fact: 'Planet terjauh dari Matahari, memiliki angin terkencang di tata surya yang bisa mencapai lebih dari 2.000 km/jam.',
      realDist: '30.05 SA', period: '60.190 hari (~165 tahun)', diameter: '49.244 km' },
  ];

  // Jarak SA (Satuan Astronomi) asli, dipakai untuk menghitung jarak
  // antar-planet bertetangga (bukan jarak skala-visual `distance`).
  const REAL_AU = {
    'Merkurius': 0.39, 'Venus': 0.72, 'Bumi': 1.00,
    'Mars': 1.52, 'Jupiter': 5.20, 'Saturnus': 9.58,
    'Uranus': 19.20, 'Neptunus': 30.05
  };

  // Hitung jarak ke tetangga terdekat (planet sebelum/sesudah dalam urutan
  // jarak) berdasarkan SA asli, lalu simpan sebagai teks siap-tampil.
  PLANET_DATA.forEach((d, i) => {
    const prev = PLANET_DATA[i - 1];
    const next = PLANET_DATA[i + 1];
    const auHere = REAL_AU[d.name];
    let label, valueAU;
    if (!prev) {
      // planet pertama: tetangga terdekat adalah yang berikutnya
      valueAU = REAL_AU[next.name] - auHere;
      label = `${valueAU.toFixed(2)} SA ke ${next.name}`;
    } else if (!next) {
      valueAU = auHere - REAL_AU[prev.name];
      label = `${valueAU.toFixed(2)} SA ke ${prev.name}`;
    } else {
      const dPrev = auHere - REAL_AU[prev.name];
      const dNext = REAL_AU[next.name] - auHere;
      if (dPrev <= dNext) {
        label = `${dPrev.toFixed(2)} SA ke ${prev.name}`;
      } else {
        label = `${dNext.toFixed(2)} SA ke ${next.name}`;
      }
    }
    d.nearestNeighborLabel = label;
  });

  function makeLabelSprite(text, opts) {
    const small = opts && opts.small;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.font = small ? '500 22px sans-serif' : '600 30px sans-serif';
    ctx.fillStyle = small ? 'rgba(110,231,224,0.85)' : 'rgba(233,231,226,0.9)';
    ctx.textAlign = 'center';
    ctx.fillText(text, 128, 40);
    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(small ? 4.6 : 6, small ? 1.15 : 1.5, 1);
    return sprite;
  }

  const planets = [];
  const orbitLines = [];
  const labelSprites = [];

  PLANET_DATA.forEach((d) => {
    // garis orbit
    const orbitPts = [];
    for (let i = 0; i <= 128; i++) {
      const a = (i / 128) * Math.PI * 2;
      orbitPts.push(new THREE.Vector3(Math.cos(a) * d.distance, 0, Math.sin(a) * d.distance));
    }
    const orbitGeo = new THREE.BufferGeometry().setFromPoints(orbitPts);
    const orbitMat = new THREE.LineBasicMaterial({ color: 0x4a5568, transparent: true, opacity: 0.4 });
    const orbitLine = new THREE.LineLoop(orbitGeo, orbitMat);
    scene.add(orbitLine);
    orbitLines.push(orbitLine);

    // pivot revolusi
    const pivot = new THREE.Object3D();
    pivot.rotation.y = Math.random() * Math.PI * 2;
    scene.add(pivot);

    // mesh planet dengan tekstur dari file
    const geo = new THREE.SphereGeometry(d.radius, 40, 40);
    const mat = new THREE.MeshPhongMaterial({ map: loadTex(d.texture), shininess: 6 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(d.distance, 0, 0);
    mesh.userData.planetName = d.name;
    pivot.add(mesh);

    // label nama
    const label = makeLabelSprite(d.name);
    label.position.set(0, d.radius + 1.6, 0);
    mesh.add(label);
    labelSprites.push(label);

    // label jarak (dari Matahari & dari planet terdekat)
    const distLabel = makeLabelSprite(`${d.realDist} • ${d.nearestNeighborLabel}`, { small: true });
    distLabel.position.set(0, d.radius + 0.65, 0);
    mesh.add(distLabel);
    labelSprites.push(distLabel);

    // cincin Saturnus (tekstur dari file PNG ber-alpha)
    if (d.hasRing) {
      const ringGeo = new THREE.RingGeometry(d.radius * 1.4, d.radius * 2.4, 64);
      const ringMat = new THREE.MeshBasicMaterial({
        map: loadTex('saturn_ring.png'), side: THREE.DoubleSide,
        transparent: true
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2.2;
      mesh.add(ring);
    }

    // bulan Bumi
    let moonPivot = null;
    if (d.hasMoon) {
      moonPivot = new THREE.Object3D();
      mesh.add(moonPivot);
      const moonGeo = new THREE.SphereGeometry(0.27, 20, 20);
      const moonMat = new THREE.MeshPhongMaterial({ map: loadTex('moon.jpg') });
      const moonMesh = new THREE.Mesh(moonGeo, moonMat);
      moonMesh.position.set(2.0, 0, 0);
      moonPivot.add(moonMesh);
    }

    planets.push({ mesh, pivot, moonPivot, data: d });
  });

  // ============================================================
  // 6b. FITUR: MATAHARI -> BLACK HOLE
  //     Saat diaktifkan: matahari diganti visual lubang hitam
  //     (event horizon gelap + accretion disk + lensing glow ungu),
  //     dan setiap planet perlahan tersedot (spiral ke dalam &
  //     mengecil) sampai hilang ditelan.
  // ============================================================
  let isBlackHole = false;
  let blackHoleGroup = null;
  let accretionDisk = null;
  let eventHorizonGlow = null;

  function buildBlackHole() {
    const group = new THREE.Object3D();

    // event horizon: bola hitam pekat
    const horizonGeo = new THREE.SphereGeometry(4.2, 48, 48);
    const horizonMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    const horizon = new THREE.Mesh(horizonGeo, horizonMat);
    group.add(horizon);

    // glow ungu di sekeliling horizon (efek lensing sederhana)
    const glow = makeGlowSprite('rgba(150,90,255,0.85)', 22);
    group.add(glow);
    eventHorizonGlow = glow;

    // accretion disk: ring partikel berputar dengan gradasi warna
    const c = document.createElement('canvas');
    c.width = 512; c.height = 64;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0.00, 'rgba(120,40,255,0)');
    grad.addColorStop(0.18, 'rgba(150,80,255,0.9)');
    grad.addColorStop(0.45, 'rgba(255,200,150,1)');
    grad.addColorStop(0.55, 'rgba(255,200,150,1)');
    grad.addColorStop(0.82, 'rgba(150,80,255,0.9)');
    grad.addColorStop(1.00, 'rgba(120,40,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 64);
    const diskTex = new THREE.CanvasTexture(c);

    const diskGeo = new THREE.RingGeometry(5.2, 15, 128, 1);
    const diskMat = new THREE.MeshBasicMaterial({
      map: diskTex, side: THREE.DoubleSide, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const disk = new THREE.Mesh(diskGeo, diskMat);
    disk.rotation.x = Math.PI / 2.4;
    group.add(disk);
    accretionDisk = disk;

    group.visible = false;
    scene.add(group);
    return group;
  }
  blackHoleGroup = buildBlackHole();

  // status sedot per planet: progress 0 (utuh) -> 1 (tertelan habis)
  planets.forEach(p => {
    p.suckProgress = 0;
    p.swallowed = false;
    p.baseDistance = p.data.distance;
    p.baseRadius = p.data.radius;
  });

  function setBlackHoleMode(active) {
    isBlackHole = active;
    sunMesh.visible = !active;
    sunGlowSprite.visible = !active;
    sunLight.color.set(active ? 0xb98cff : 0xfff2d9);
    sunLight.intensity = active ? 1.4 : 2.4;
    blackHoleGroup.visible = active;

    const blackholeBtnEl = document.getElementById('blackholeBtn');
    blackholeBtnEl.textContent = active
      ? '☀ Kembalikan Matahari'
      : '🕳 Ubah Matahari jadi Black Hole';
    blackholeBtnEl.classList.toggle('active', active);

    if (!active) {
      // reset semua planet ke posisi & ukuran semula
      planets.forEach(p => {
        p.suckProgress = 0;
        p.swallowed = false;
        p.mesh.visible = true;
        p.mesh.position.x = p.baseDistance;
        p.mesh.scale.setScalar(1);
        p.data.distance = p.baseDistance;
      });
    }
  }

  // ============================================================
  // 7. KAMERA & KONTROL MOUSE/TOUCH (manual orbit, tanpa addon)
  // ============================================================
  let camDistance = 90, camTheta = 0.9, camPhi = 1.1;
  let camTarget = new THREE.Vector3(0, 0, 0);
  let isDragging = false, dragMoved = false;
  let lastX = 0, lastY = 0;

  function updateCameraPosition() {
    const x = camTarget.x + camDistance * Math.sin(camPhi) * Math.cos(camTheta);
    const y = camTarget.y + camDistance * Math.cos(camPhi);
    const z = camTarget.z + camDistance * Math.sin(camPhi) * Math.sin(camTheta);
    camera.position.set(x, y, z);
    camera.lookAt(camTarget);
  }
  updateCameraPosition();

  renderer.domElement.addEventListener('mousedown', (e) => {
    isDragging = true; dragMoved = false; lastX = e.clientX; lastY = e.clientY;
  });
  window.addEventListener('mouseup', () => { isDragging = false; });
  window.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    if (Math.abs(dx) + Math.abs(dy) > 2) dragMoved = true;
    camTheta -= dx * 0.005;
    camPhi -= dy * 0.005;
    camPhi = Math.max(0.25, Math.min(Math.PI - 0.25, camPhi));
    lastX = e.clientX; lastY = e.clientY;
    updateCameraPosition();
  });
  renderer.domElement.addEventListener('wheel', (e) => {
    camDistance += e.deltaY * 0.05;
    camDistance = Math.max(10, Math.min(260, camDistance));
    updateCameraPosition();
  }, { passive: true });

  renderer.domElement.addEventListener('touchstart', (e) => {
    isDragging = true; dragMoved = false;
    lastX = e.touches[0].clientX; lastY = e.touches[0].clientY;
  });
  renderer.domElement.addEventListener('touchend', () => { isDragging = false; });
  renderer.domElement.addEventListener('touchmove', (e) => {
    if (!isDragging) return;
    const dx = e.touches[0].clientX - lastX, dy = e.touches[0].clientY - lastY;
    if (Math.abs(dx) + Math.abs(dy) > 2) dragMoved = true;
    camTheta -= dx * 0.005;
    camPhi -= dy * 0.005;
    camPhi = Math.max(0.25, Math.min(Math.PI - 0.25, camPhi));
    lastX = e.touches[0].clientX; lastY = e.touches[0].clientY;
    updateCameraPosition();
  }, { passive: true });

  // ============================================================
  // 8. RAYCASTER: KLIK PLANET -> INFO PANEL
  // ============================================================
  const raycaster = new THREE.Raycaster();
  const mouseNDC = new THREE.Vector2();
  const infoCard = document.getElementById('info-card');

  function showInfo(d) {
    document.getElementById('infoName').textContent = d.name;
    document.getElementById('infoDist').textContent = d.realDist;
    document.getElementById('infoNeighbor').textContent = d.nearestNeighborLabel || '-';
    document.getElementById('infoPeriod').textContent = d.period;
    document.getElementById('infoDiameter').textContent = d.diameter;
    document.getElementById('infoFact').textContent = d.fact;
    infoCard.style.display = 'block';
  }
  document.getElementById('closeInfo').addEventListener('click', () => {
    infoCard.style.display = 'none';
  });

  renderer.domElement.addEventListener('click', (e) => {
    if (dragMoved) return;
    mouseNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouseNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(mouseNDC, camera);
    const meshes = planets.map(p => p.mesh);
    const hits = raycaster.intersectObjects(meshes, false);
    if (hits.length) {
      const hitName = hits[0].object.userData.planetName;
      const p = planets.find(pl => pl.data.name === hitName);
      if (p) showInfo(p.data);
    }
  });

  // ============================================================
  // 9. GUI / PANEL KONTROL (HTML overlay)
  // ============================================================
  let timeScale = 1.0;
  let isPaused = false;

  const speedSlider = document.getElementById('speedSlider');
  const speedVal = document.getElementById('speedVal');
  speedSlider.addEventListener('input', () => {
    timeScale = parseFloat(speedSlider.value);
    speedVal.textContent = timeScale.toFixed(1) + 'x';
  });

  document.getElementById('toggleOrbit').addEventListener('change', (e) => {
    orbitLines.forEach(l => l.visible = e.target.checked);
  });
  document.getElementById('toggleLabel').addEventListener('change', (e) => {
    labelSprites.forEach(l => l.visible = e.target.checked);
  });

  const pauseBtn = document.getElementById('pauseBtn');
  function setPaused(state) {
    isPaused = state;
    pauseBtn.textContent = isPaused ? '▶ Lanjutkan' : '⏸ Jeda';
  }
  pauseBtn.addEventListener('click', () => setPaused(!isPaused));

  document.getElementById('resetBtn').addEventListener('click', () => {
    camDistance = 90; camTheta = 0.9; camPhi = 1.1; camTarget.set(0, 0, 0);
    updateCameraPosition();
  });

  const blackholeBtn = document.getElementById('blackholeBtn');
  blackholeBtn.addEventListener('click', () => setBlackHoleMode(!isBlackHole));

  const listEl = document.getElementById('planet-list');
  function focusPlanet(p) {
    camTarget.copy(p.mesh.getWorldPosition(new THREE.Vector3()));
    camDistance = p.data.radius * 8 + 6;
    updateCameraPosition();
    showInfo(p.data);
  }
  planets.forEach((p, idx) => {
    const chip = document.createElement('div');
    chip.className = 'planet-chip';
    chip.textContent = (idx + 1) + '. ' + p.data.name;
    chip.addEventListener('click', () => focusPlanet(p));
    listEl.appendChild(chip);
  });

  // ============================================================
  // 10. KEYBOARD CONTROLS
  // ============================================================
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); setPaused(!isPaused); }
    if (e.code === 'ArrowUp') {
      timeScale = Math.min(5, timeScale + 0.2);
      speedSlider.value = timeScale; speedVal.textContent = timeScale.toFixed(1) + 'x';
    }
    if (e.code === 'ArrowDown') {
      timeScale = Math.max(0, timeScale - 0.2);
      speedSlider.value = timeScale; speedVal.textContent = timeScale.toFixed(1) + 'x';
    }
    const num = parseInt(e.key);
    if (num >= 1 && num <= planets.length) focusPlanet(planets[num - 1]);
  });

  // ============================================================
  // 11. ANIMATION LOOP
  //     (dipanggil otomatis oleh manager.onLoad setelah semua
  //     tekstur selesai dimuat)
  // ============================================================
  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.1);

    if (!isPaused) {
      sunMesh.rotation.y += delta * 0.05;
      stars.rotation.y += delta * 0.002;

      if (isBlackHole) {
        blackHoleGroup.rotation.y += delta * 0.15;
        accretionDisk.rotation.z += delta * 0.6 * timeScale;
        const pulse = 1 + Math.sin(clock.elapsedTime * 2) * 0.05;
        eventHorizonGlow.scale.set(22 * pulse, 22 * pulse, 1);
      }

      planets.forEach(p => {
        p.pivot.rotation.y += delta * 0.08 * p.data.orbitSpeed * timeScale;
        p.mesh.rotation.y += delta * 0.6 * p.data.rotSpeed * timeScale;
        if (p.moonPivot) p.moonPivot.rotation.y += delta * 1.6 * timeScale;

        if (isBlackHole && !p.swallowed) {
          // planet yang lebih dekat ke Matahari tersedot lebih dulu &
          // lebih cepat (gravitasi makin kuat saat mendekati horizon)
          const distFactor = 1 / (0.5 + p.baseDistance / 20);
          const pullSpeed = (0.05 + (1 - p.suckProgress) * 0.025) * distFactor * timeScale;
          p.suckProgress = Math.min(1, p.suckProgress + delta * pullSpeed);

          // jarak menyusut secara spiral menuju pusat
          const newDist = p.baseDistance * (1 - p.suckProgress);
          p.mesh.position.x = newDist;
          p.data.distance = newDist;

          // planet mengecil & berputar makin cepat saat mendekati horizon
          const shrink = Math.max(0.02, 1 - p.suckProgress);
          p.mesh.scale.setScalar(shrink);
          p.pivot.rotation.y += delta * p.suckProgress * 4 * timeScale;

          if (p.suckProgress >= 1) {
            p.swallowed = true;
            p.mesh.visible = false;
          }
        }
      });
    }

    renderer.render(scene, camera);
  }
  // animate() dipanggil dari manager.onLoad di atas

})();
