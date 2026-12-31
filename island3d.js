/*!
 * Okinawa 2027 — Interactive 3D 11-Day Story & Adventure Island (Three.js r128)
 * Directly powered by single-source-of-truth window.DATA / window.PHOTOS / IndexedDB photos / localStorage mission & quiz state!
 * Works 100% offline with local ./vendor/three.min.js.
 */
(function () {
  'use strict';

  // Well-spaced 3D coordinates around Okinawa so pins never overlap & orbit feels centered
  const DAY_NODES = [
    { day: 1,  pos: [-5.6, 0.56,  5.0], color: '#0284C7', short: '抵達那霸',   action: ['flights', '✈️ 機票訂單'] },
    { day: 2,  pos: [-3.9, 0.62,  4.1], color: '#C2410C', short: '壺屋老街',   action: ['stays', '🏠 壺屋住宿'] },
    { day: 3,  pos: [-2.9, 0.60,  2.5], color: '#D97706', short: '新都心會合', action: ['flights', '✈️ 阿公阿嬤航班'] },
    { day: 4,  pos: [-0.4, 0.64,  0.5], color: '#0E6BA8', short: '取車進恩納', action: ['car', '🚗 ORIX 租車'] },
    { day: 5,  pos: [ 1.2, 0.66, -0.5], color: '#0284C7', short: '琉球村海邊', action: ['stays', '🏠 恩納別墅61圖'] },
    { day: 6,  pos: [ 3.3, 1.05, -2.1], color: '#0F9D6B', short: 'JUNGLIA',   action: ['zones', '🦖 北部攻略', 'north'] },
    { day: 7,  pos: [ 4.5, 0.68, -4.4], color: '#DB2777', short: '古宇利櫻花', action: ['zones', '🌸 北部攻略', 'north'] },
    { day: 8,  pos: [-1.4, 0.72, -1.9], color: '#B45309', short: '座喜味城',   action: ['zones', '🏰 恩納讀谷', 'onna'] },
    { day: 9,  pos: [-1.6, 0.62,  1.9], color: '#7C3AED', short: '來客夢',     action: ['zones', '🏬 商場攻略', 'mall'] },
    { day: 10, pos: [ 0.3, 0.64, -1.9], color: '#0D9488', short: '恩納告別',   action: ['pack', '🎒 行李清單'] },
    { day: 11, pos: [-4.8, 0.56,  2.5], color: '#E11D74', short: '美國村返台', action: ['qr', '🎟️ QR Code'] }
  ];

  const DAY_PHOTO_MAP = {
    1: ['naha_airport', 'tsuboya_st'],
    2: ['tsuboya_st', 'kintsubo'],
    3: ['naminoue'],
    4: ['onna_eki', 'sana_ishikawa'],
    5: ['ryukyu_mura', 'sheraton', 'cape_maeda'],
    6: ['junglia'],
    7: ['churaumi', 'nakijin_sakura', 'kouri'],
    8: ['zakimi', 'cape_zanpa'],
    9: ['rycom'],
    10: ['yunta', 'gyomu_super'],
    11: ['american_village', 'naha_airport']
  };

  let overlay = null;
  let renderer = null, scene = null, camera = null, rafId = null, clock = null, raycaster = null;
  let isOpen = false;

  const target = { x: 0, y: 0.5, z: 0.2 };
  const goalTarget = { x: 0, y: 0.5, z: 0.2 };
  let spherical = { theta: -0.42, phi: 0.90, radius: 14.8 };
  let goalSpherical = { theta: -0.42, phi: 0.90, radius: 14.8 };
  let activeIdx = -1;

  let oceanGeo = null, oceanBaseY = null;
  let planeGroup = null, boatGroup = null, ferrisWheel = null, carMarker = null;
  const clouds = [];
  const labelEls = [];
  const hitMeshes = [];
  const nodeMeshes = []; // 3D stage beacon per Day 1..11
  const nodeRings = [];

  let pointerDown = false, dragMoved = false, lastPt = { x: 0, y: 0 }, pinchDist = null;
  let carGoalPos = null;

  function loadLS(k, def) {
    try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; }
  }
  function getRole() { return window.role || localStorage.getItem('ok27_role') || 'dad'; }
  function isKidRole() { const r = getRole(); return r === 'renchieh' || r === 'hsingchen'; }
  function isElderRole() { const r = getRole(); return r === 'grandpa' || r === 'grandma'; }
  function getDayData(dayN) {
    const days = (window.DATA && window.DATA.days) || [];
    return days.find(d => d.n === dayN) || null;
  }
  function isDayCleared(dayN) {
    const r = getRole();
    if (!isKidRole()) return false;
    const ms = loadLS('ok27_mission', {});
    return !!ms[r + ':' + dayN];
  }
  function getNextOpenIdx() {
    if (!isKidRole()) return 0;
    for (let i = 0; i < DAY_NODES.length; i++) {
      if (!isDayCleared(DAY_NODES[i].day)) return i;
    }
    return DAY_NODES.length - 1;
  }
  function calcScore() {
    if (typeof window.calcKidScore === 'function') return window.calcKidScore(getRole());
    const r = getRole();
    const ms = loadLS('ok27_mission', {});
    return DAY_NODES.filter(n => ms[r + ':' + n.day]).length;
  }
  function getClearedCount() {
    return DAY_NODES.filter(n => isDayCleared(n.day)).length;
  }

  function ensureStyles() {
    if (document.getElementById('island3d-styles')) return;
    const st = document.createElement('style');
    st.id = 'island3d-styles';
    st.textContent = `
      #island3dOverlay {
        position: fixed; inset: 0; z-index: 220;
        background: linear-gradient(180deg, #8FD6FA 0%, #D9F2FF 55%, #FFF6E6 100%);
        display: none; flex-direction: column; overflow: hidden;
        font-family: -apple-system, BlinkMacSystemFont, "PingFang TC", "Noto Sans TC", sans-serif;
        user-select: none;
      }
      #island3dOverlay.show { display: flex; }
      #island3dCanvasWrap { position: relative; flex: 1 1 auto; width: 100%; height: 100%; overflow: hidden; touch-action: none; }
      #island3dCanvasWrap canvas { display: block; width: 100%; height: 100%; }

      .i3d-topbar {
        position: absolute; top: 10px; left: 10px; right: 10px; z-index: 18;
        display: flex; align-items: center; justify-content: space-between; gap: 6px; pointer-events: none;
      }
      .i3d-topbar > * { pointer-events: auto; }
      .i3d-pill {
        display: inline-flex; align-items: center; gap: 5px;
        background: rgba(255,255,255,0.95); backdrop-filter: blur(10px);
        color: #12263A; border: 1.5px solid rgba(14,107,168,0.22);
        border-radius: 999px; padding: 6px 12px; font-size: 13px; font-weight: 900;
        box-shadow: 0 4px 12px rgba(15,41,66,0.12); cursor: pointer;
      }
      .i3d-pill.primary { background: #0E6BA8; color: #FFFFFF; border-color: #0E6BA8; }
      .i3d-status-hud {
        position: absolute; top: 52px; left: 50%; transform: translateX(-50%); z-index: 14;
        background: rgba(255,255,255,0.92); backdrop-filter: blur(8px);
        color: #0A5384; font-size: 12.5px; font-weight: 900;
        padding: 5px 14px; border-radius: 999px; pointer-events: none;
        box-shadow: 0 4px 12px rgba(15,41,66,0.10); white-space: nowrap;
        border: 1.5px solid rgba(14,107,168,0.18);
      }

      /* Floating 3D-projected Day Pins */
      .i3d-label {
        position: absolute; top: 0; left: 0; z-index: 10;
        transform: translate(-50%, -115%);
        background: rgba(255,255,255,0.96); color: #12263A;
        border: 2px solid #0E6BA8; border-radius: 999px;
        padding: 3px 9px; font-size: 11.5px; font-weight: 900;
        white-space: nowrap; cursor: pointer;
        box-shadow: 0 4px 10px rgba(15,41,66,0.18);
        display: flex; align-items: center; gap: 4px;
        transition: transform 0.14s ease, background 0.14s ease;
      }
      .i3d-label .day-dot {
        display: inline-flex; align-items: center; justify-content: center;
        width: 17px; height: 17px; border-radius: 50%; font-size: 10px;
        color: #FFFFFF; font-weight: 900;
      }
      .i3d-label.cleared { border-color: #0F9D6B; background: #ECFDF5; color: #065F46; }
      .i3d-label.active {
        transform: translate(-50%, -128%) scale(1.16);
        background: #0E6BA8; color: #FFFFFF; border-color: #FFFFFF;
        box-shadow: 0 8px 22px rgba(14,107,168,0.35); z-index: 13;
      }

      /* Bottom Day 1..11 Stage Track */
      .i3d-bottom-bar {
        position: absolute; bottom: 12px; left: 8px; right: 8px; z-index: 18;
        display: flex; gap: 7px; overflow-x: auto; padding: 4px 2px 6px;
        scrollbar-width: none; -webkit-overflow-scrolling: touch; touch-action: pan-x;
      }
      .i3d-bottom-bar::-webkit-scrollbar { display: none; }
      .i3d-stop {
        flex: 0 0 auto; border: none; border-radius: 14px;
        background: rgba(255,255,255,0.96); color: #12263A;
        padding: 7px 11px; font-size: 12.5px; font-weight: 900; cursor: pointer;
        box-shadow: 0 3px 0 rgba(15,41,66,0.16), 0 5px 12px rgba(15,41,66,0.12);
        display: flex; flex-direction: column; align-items: flex-start; gap: 1px;
        min-width: 72px;
      }
      .i3d-stop small { font-size: 10px; color: #64748B; font-weight: 800; }
      .i3d-stop.cleared { background: #ECFDF5; color: #065F46; box-shadow: 0 3px 0 #10B981; }
      .i3d-stop.active { background: #0E6BA8; color: #FFFFFF; box-shadow: 0 3px 0 #094670; transform: translateY(-2px); }
      .i3d-stop.active small { color: #CBEAFF; }

      /* Connected Scrollable Stage Drawer */
      .i3d-drawer-mask {
        position: absolute; inset: 0; z-index: 21;
        background: rgba(15,41,66,0.28); backdrop-filter: blur(2px);
        display: none;
      }
      .i3d-drawer-mask.show { display: block; }
      .i3d-drawer {
        position: absolute; left: 10px; right: 10px; bottom: 72px; z-index: 22;
        max-width: 440px; max-height: 70dvh; margin: 0 auto;
        background: #FFFFFF;
        border: 2.5px solid #0E6BA8; border-radius: 22px; overflow: hidden;
        box-shadow: 0 20px 50px rgba(15,41,66,0.32);
        display: none; flex-direction: column;
        animation: i3dUp 0.2s ease-out; touch-action: pan-y;
      }
      .i3d-drawer.show { display: flex; }
      #island3dCanvasWrap.drawer-open .i3d-label { opacity: 0; pointer-events: none; }
      .i3d-toast {
        position: absolute; top: 96px; left: 50%; transform: translateX(-50%); z-index: 30;
        background: #0F9D6B; color: #FFFFFF; font-size: 13.5px; font-weight: 900;
        padding: 7px 16px; border-radius: 999px; box-shadow: 0 8px 20px rgba(15,157,107,0.35);
        display: none; white-space: nowrap; pointer-events: none;
      }
      @keyframes i3dUp { from { opacity: 0; transform: translateY(16px) scale(0.97); } to { opacity: 1; transform: translateY(0) scale(1); } }
      .i3d-d-scroll { overflow-y: auto; -webkit-overflow-scrolling: touch; display: flex; flex-direction: column; }
      .i3d-d-scroll > * { flex-shrink: 0; }
      .i3d-d-photos { display: grid; grid-template-columns: repeat(auto-fit, minmax(90px, 1fr)); gap: 2px; background: #E2E8F0; }
      .i3d-d-photos img { width: 100%; height: 118px; object-fit: cover; display: block; cursor: pointer; }
      .i3d-d-body { padding: 12px 14px 16px; display: flex; flex-direction: column; gap: 9px; color: #162435; }
      .i3d-d-head { display: flex; justify-content: space-between; align-items: center; gap: 6px; flex-wrap: wrap; }
      .i3d-d-badge { background: #0E6BA8; color: #FFF; font-size: 11.5px; font-weight: 900; padding: 3px 9px; border-radius: 999px; }
      .i3d-d-title { font-size: 18px; font-weight: 900; color: #0F172A; line-height: 1.5; }
      .i3d-d-desc { font-size: 14.5px; line-height: 1.65; color: #334155; margin: 0; }
      .i3d-d-list { margin: 0; padding-left: 18px; font-size: 13.8px; line-height: 1.55; color: #334155; display: flex; flex-direction: column; gap: 4px; }
      .i3d-d-btns { display: flex; gap: 7px; flex-wrap: wrap; }
      .i3d-btn {
        flex: 1; min-width: 108px; border: none; border-radius: 12px; padding: 9px 11px;
        font-size: 13.5px; font-weight: 900; cursor: pointer; text-decoration: none;
        display: inline-flex; align-items: center; justify-content: center; gap: 4px;
        background: #0E6BA8; color: #FFFFFF; box-shadow: 0 3px 0 #094670;
      }
      .i3d-btn.green { background: #0F9D6B; box-shadow: 0 3px 0 #047857; }
      .i3d-btn.ghost { background: #F1F5F9; color: #12263A; box-shadow: 0 3px 0 #CBD5E1; }
      .i3d-x {
        position: absolute; top: 8px; right: 8px; z-index: 4;
        width: 30px; height: 30px; border-radius: 50%; border: none;
        background: rgba(255,255,255,0.95); color: #12263A; font-size: 16px; font-weight: 900;
        cursor: pointer; box-shadow: 0 3px 8px rgba(0,0,0,0.22);
      }
      .i3d-nav-row {
        display: flex; justify-content: space-between; align-items: center; gap: 8px;
        padding-top: 6px; border-top: 1px solid #E2E8F0;
      }
      .i3d-nav-row button {
        border: 1.5px solid #CBD5E1; background: #FFF; color: #0F172A;
        border-radius: 999px; padding: 6px 13px; font-size: 13px; font-weight: 900; cursor: pointer;
      }
      .i3d-nav-row button:disabled { opacity: 0.35; }
    `;
    document.head.appendChild(st);
  }

  function buildOverlay() {
    if (overlay) return;
    ensureStyles();
    overlay = document.createElement('div');
    overlay.id = 'island3dOverlay';
    overlay.innerHTML = `
      <div id="island3dCanvasWrap">
        <div class="i3d-topbar">
          <button class="i3d-pill primary" id="i3dBackBtn">← 經典手冊</button>
          <div style="display:flex;gap:6px;">
            <button class="i3d-pill" id="i3dResetBtn">↺ 全島</button>
            <button class="i3d-pill" id="i3dNextOpenBtn">▶ 下一站</button>
          </div>
        </div>
        <div class="i3d-status-hud" id="i3dHud"></div>
        <div class="i3d-toast" id="i3dToast"></div>
        <div class="i3d-drawer-mask" id="i3dDrawerMask"></div>
        <div class="i3d-drawer" id="i3dDrawer">
          <button class="i3d-x" id="i3dDrawerClose">✕</button>
          <div class="i3d-d-scroll" id="i3dDrawerScroll"></div>
        </div>
        <div class="i3d-bottom-bar" id="i3dBottomBar"></div>
      </div>
    `;
    document.body.appendChild(overlay);

    document.getElementById('i3dBackBtn').addEventListener('click', closeIsland3D);
    document.getElementById('i3dResetBtn').addEventListener('click', resetCameraView);
    document.getElementById('i3dDrawerClose').addEventListener('click', closeDrawer);
    document.getElementById('i3dDrawerMask').addEventListener('click', closeDrawer);
    document.getElementById('i3dNextOpenBtn').addEventListener('click', () => {
      if (activeIdx < 0) focusDay(getNextOpenIdx());
      else focusDay((activeIdx + 1) % DAY_NODES.length);
    });
    renderBottomTrack();
  }

  function renderBottomTrack() {
    const bar = document.getElementById('i3dBottomBar');
    if (!bar) return;
    bar.innerHTML = DAY_NODES.map((n, i) => {
      const done = isDayCleared(n.day);
      return `
        <button class="i3d-stop ${done ? 'cleared' : ''} ${i === activeIdx ? 'active' : ''}" data-idx="${i}">
          <span>${done ? '✅ ' : ''}D${n.day}</span>
          <small>${n.short}</small>
        </button>`;
    }).join('');
    bar.querySelectorAll('.i3d-stop').forEach(btn => {
      btn.addEventListener('click', () => focusDay(parseInt(btn.dataset.idx, 10)));
    });
  }

  function updateHud() {
    const hud = document.getElementById('i3dHud');
    if (!hud) return;
    const r = getRole();
    if (r === 'renchieh') {
      hud.textContent = `⚡ UNIT-07 隊長仁傑｜已破 ${getClearedCount()}/11 關・⭐ ${calcScore()} 星`;
    } else if (r === 'hsingchen') {
      hud.textContent = `💎 星晨秘寶島｜已點亮 ${getClearedCount()}/11 關・⭐ ${calcScore()} 星`;
    } else if (isElderRole()) {
      hud.textContent = `阿公阿嬤慢遊沖繩島｜點下方日期看今天去哪裡`;
    } else {
      hud.textContent = `2027 沖繩 11 天自駕路線島｜點 Day 1–11 直接看真實行程`;
    }
  }

  function initScene() {
    if (renderer || typeof THREE === 'undefined') return;
    const wrap = document.getElementById('island3dCanvasWrap');
    const w = wrap.clientWidth || window.innerWidth;
    const h = wrap.clientHeight || window.innerHeight;

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    wrap.insertBefore(renderer.domElement, wrap.firstChild);

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2('#D8F1FF', 0.022);
    camera = new THREE.PerspectiveCamera(42, w / h, 0.2, 120);
    clock = new THREE.Clock();
    raycaster = new THREE.Raycaster();

    scene.add(new THREE.HemisphereLight('#F4FBFF', '#FDE7C8', 1.15));
    const sun = new THREE.DirectionalLight('#FFF6DC', 1.25);
    sun.position.set(12, 18, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -12; sun.shadow.camera.right = 12;
    sun.shadow.camera.top = 12; sun.shadow.camera.bottom = -12;
    scene.add(sun);

    // Animated Turquoise Ocean
    oceanGeo = new THREE.PlaneGeometry(80, 80, 32, 32);
    oceanGeo.rotateX(-Math.PI / 2);
    const posAttr = oceanGeo.attributes.position;
    oceanBaseY = new Float32Array(posAttr.count);
    for (let i = 0; i < posAttr.count; i++) oceanBaseY[i] = posAttr.getY(i);
    const ocean = new THREE.Mesh(oceanGeo, new THREE.MeshStandardMaterial({
      color: '#20B5CC', roughness: 0.26, metalness: 0.05, flatShading: true
    }));
    ocean.receiveShadow = true;
    scene.add(ocean);

    // Sculpted Okinawa Island Terrain
    const addBlob = (x, z, rx, rz, h, color, yBase = -0.18) => {
      const geo = new THREE.CylinderGeometry(rx * 0.86, rx, h, 20);
      geo.scale(1, 1, rz / rx);
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.88, flatShading: true }));
      m.position.set(x, yBase + h / 2, z);
      m.receiveShadow = true; m.castShadow = true;
      scene.add(m);
    };
    addBlob(-4.6, 4.4, 2.35, 1.95, 0.34, '#F5E1B8');
    addBlob(-1.8, 1.4, 2.55, 2.15, 0.36, '#F5E1B8');
    addBlob(-0.3, -0.8, 2.45, 2.25, 0.36, '#F5E1B8');
    addBlob( 2.6, -2.5, 2.95, 2.55, 0.38, '#F5E1B8');
    addBlob( 4.5, -4.6, 1.30, 1.10, 0.32, '#F5E1B8');

    addBlob(-4.5, 4.3, 1.95, 1.55, 0.42, '#57B85A', 0.02);
    addBlob(-1.8, 1.35, 2.15, 1.80, 0.46, '#4EB05B', 0.02);
    addBlob(-0.3, -0.8, 2.05, 1.90, 0.48, '#53B562', 0.02);
    addBlob( 2.6, -2.5, 2.50, 2.18, 0.56, '#3B9E56', 0.02);
    addBlob( 4.5, -4.6, 0.94, 0.80, 0.38, '#5CC475', 0.02);

    // Connected Glowing 11-Day Route Ribbon!
    const routePts = DAY_NODES.map(n => new THREE.Vector3(n.pos[0], n.pos[1] + 0.05, n.pos[2]));
    const curve = new THREE.CatmullRomCurve3(routePts);
    const tubeGeo = new THREE.TubeGeometry(curve, 96, 0.065, 8, false);
    const tube = new THREE.Mesh(tubeGeo, new THREE.MeshStandardMaterial({
      color: '#FDE047', emissive: '#F59E0B', emissiveIntensity: 0.28, roughness: 0.35
    }));
    scene.add(tube);

    // Miniature Iconic Scenery (Castle, Ferris wheel, Villa, Volcano, Kouri Bridge, Trees)
    const addPeak = (x, z, r, h, c) => {
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true }));
      m.position.set(x, 0.5 + h / 2, z); m.castShadow = true; m.receiveShadow = true; scene.add(m);
    };
    addPeak(2.7, -3.2, 0.95, 1.35, '#2E7D47');
    addPeak(3.9, -2.2, 0.72, 1.0, '#368F50');

    const addTree = (x, z, c) => {
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 0.4, 5), new THREE.MeshStandardMaterial({ color: '#8D6E63' }));
      tr.position.set(x, 0.68, z);
      const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), new THREE.MeshStandardMaterial({ color: c, flatShading: true }));
      cr.position.set(x, 0.96, z); cr.castShadow = true; scene.add(tr, cr);
    };
    [[-3.1, 3.3], [-0.9, 0.3], [0.9, -0.2], [1.7, -2.9], [2.4, -1.4]].forEach(([x, z]) => addTree(x, z, '#2D9B4E'));
    [[3.8, -3.9], [4.3, -4.1], [2.9, -4.0], [4.9, -4.4]].forEach(([x, z]) => addTree(x, z, '#F472B6'));

    // Ryukyu Red Castle (Tsuboya/Shuri accent)
    const gTsu = new THREE.Group(); gTsu.position.set(-4.3, 0.46, 3.9);
    const tb = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.38, 0.54), new THREE.MeshStandardMaterial({ color: '#DC2626' })); tb.position.y = 0.25;
    const trf = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.3, 4), new THREE.MeshStandardMaterial({ color: '#991B1B', flatShading: true })); trf.position.y = 0.58; trf.rotation.y = Math.PI / 4;
    gTsu.add(tb, trf); scene.add(gTsu);

    // Ferris Wheel at Chatan/Rycom
    ferrisWheel = new THREE.Group(); ferrisWheel.position.set(-2.3, 1.32, 1.4);
    ferrisWheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.055, 8, 22), new THREE.MeshStandardMaterial({ color: '#EC4899' })));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), new THREE.MeshStandardMaterial({ color: i % 2 ? '#FDE047' : '#38BDF8' }));
      pod.position.set(Math.cos(a) * 0.54, Math.sin(a) * 0.54, 0); ferrisWheel.add(pod);
    }
    scene.add(ferrisWheel);

    // Blooming Season white villa
    const gVil = new THREE.Group(); gVil.position.set(0.1, 0.5, -0.45);
    const vb = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.55, 0.6), new THREE.MeshStandardMaterial({ color: '#FFFFFF' })); vb.position.y = 0.27;
    const vr = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 0.72), new THREE.MeshStandardMaterial({ color: '#0E6BA8' })); vr.position.y = 0.6;
    gVil.add(vb, vr); scene.add(gVil);

    // Kouri cross-sea bridge
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 1.75), new THREE.MeshStandardMaterial({ color: '#FFFFFF' }));
    br.position.set(4.1, 0.3, -4.0); br.rotation.y = -0.6; scene.add(br);

    // 11 Clickable 3D Stage Beacons (Day 1 -> Day 11!)
    DAY_NODES.forEach((n, i) => {
      const g = new THREE.Group();
      g.position.set(n.pos[0], n.pos[1], n.pos[2]);

      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.30, 0.36, 0.16, 16),
        new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.35 })
      );
      pedestal.position.y = 0.08;
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        new THREE.MeshStandardMaterial({ color: n.color, emissive: n.color, emissiveIntensity: 0.22, roughness: 0.2 })
      );
      gem.position.y = 0.58; gem.castShadow = true;

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.38, 0.48, 24),
        new THREE.MeshBasicMaterial({ color: '#FDE047', side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
      );
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.09;

      g.add(pedestal, gem, ring);
      g.traverse(ch => { if (ch.isMesh) { ch.userData.dayIdx = i; hitMeshes.push(ch); } });
      scene.add(g);
      nodeMeshes.push(gem);
      nodeRings.push(ring);

      const el = document.createElement('button');
      el.className = 'i3d-label';
      el.innerHTML = `<span class="day-dot" style="background:${n.color}">${n.day}</span><span>${n.short}</span>`;
      el.addEventListener('click', (ev) => { ev.stopPropagation(); focusDay(i); });
      wrap.appendChild(el);
      labelEls.push(el);
    });

    // Moving Serena van marker that rides to whichever day you select!
    carMarker = new THREE.Group();
    const cb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.24), new THREE.MeshStandardMaterial({ color: '#0284C7' }));
    const ct = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.22), new THREE.MeshStandardMaterial({ color: '#E0F2FE' }));
    ct.position.y = 0.15;
    carMarker.add(cb, ct);
    const startN = DAY_NODES[0];
    carMarker.position.set(startN.pos[0], startN.pos[1] + 0.18, startN.pos[2] + 0.45);
    carGoalPos = carMarker.position.clone();
    scene.add(carMarker);

    // Animated plane + boat + clouds
    planeGroup = new THREE.Group();
    planeGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.58), new THREE.MeshStandardMaterial({ color: '#FFFFFF' })));
    planeGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.04, 0.18), new THREE.MeshStandardMaterial({ color: '#E11D74' })));
    scene.add(planeGroup);

    boatGroup = new THREE.Group();
    boatGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.44), new THREE.MeshStandardMaterial({ color: '#FFFFFF' })));
    const sail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 3), new THREE.MeshStandardMaterial({ color: '#38BDF8' }));
    sail.position.y = 0.18; boatGroup.add(sail);
    scene.add(boatGroup);

    const cMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 1, flatShading: true });
    for (let i = 0; i < 6; i++) {
      const cg = new THREE.Group();
      for (let j = 0; j < 3; j++) {
        const pf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42 + (j === 1 ? 0.14 : 0), 0), cMat);
        pf.position.set((j - 1) * 0.4, j === 1 ? 0.1 : 0, 0);
        cg.add(pf);
      }
      cg.position.set(-8 + i * 3.1, 3.6 + (i % 2) * 0.55, -5 + (i % 4) * 3.0);
      cg.userData.speed = 0.2 + (i % 3) * 0.07;
      clouds.push(cg); scene.add(cg);
    }

    bindControls(renderer.domElement);
    window.addEventListener('resize', onResize);
    updateCameraImmediate();
  }

  function show3DToast(msg) {
    const el = document.getElementById('i3dToast');
    if (!el) return;
    el.textContent = msg; el.style.display = 'block';
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.style.display = 'none'; }, 1700);
  }

  function bindControls(canvas) {
    const getPinch = (ts) => Math.hypot(ts[0].clientX - ts[1].clientX, ts[0].clientY - ts[1].clientY);

    let touchDragging = false;
    let touchStart = { x: 0, y: 0 };
    let touchMoved = false;

    canvas.addEventListener('touchstart', (e) => {
      if (e.touches.length === 2) {
        touchDragging = false;
        pinchDist = getPinch(e.touches);
      } else if (e.touches.length === 1) {
        touchDragging = true; touchMoved = false;
        touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        lastPt = { x: touchStart.x, y: touchStart.y };
      }
    }, { passive: true });

    canvas.addEventListener('touchmove', (e) => {
      if (!isOpen) return;
      if (e.touches.length === 2 && pinchDist !== null) {
        e.preventDefault();
        const d = getPinch(e.touches);
        goalSpherical.radius = Math.max(7.2, Math.min(22, goalSpherical.radius - (d - pinchDist) * 0.04));
        pinchDist = d;
      } else if (touchDragging && e.touches.length === 1) {
        e.preventDefault();
        const x = e.touches[0].clientX, y = e.touches[0].clientY;
        const dx = x - lastPt.x, dy = y - lastPt.y;
        if (Math.hypot(x - touchStart.x, y - touchStart.y) > 8) touchMoved = true;
        lastPt = { x, y };
        goalSpherical.theta -= dx * 0.0095;
        goalSpherical.phi = Math.max(0.45, Math.min(1.24, goalSpherical.phi - dy * 0.008));
      }
    }, { passive: false });

    canvas.addEventListener('touchend', (e) => {
      if (e.touches.length < 2) pinchDist = null;
      if (touchDragging && !touchMoved && e.changedTouches.length > 0) {
        const t = e.changedTouches[0];
        const rect = canvas.getBoundingClientRect();
        const ndc = new THREE.Vector2(((t.clientX - rect.left) / rect.width) * 2 - 1, -((t.clientY - rect.top) / rect.height) * 2 + 1);
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(hitMeshes, false);
        if (hits.length > 0) focusDay(hits[0].object.userData.dayIdx);
      }
      touchDragging = false;
    }, { passive: true });

    canvas.addEventListener('mousedown', (e) => { pointerDown = true; dragMoved = false; lastPt = { x: e.clientX, y: e.clientY }; });
    window.addEventListener('mousemove', (e) => {
      if (!pointerDown || !isOpen) return;
      const dx = e.clientX - lastPt.x, dy = e.clientY - lastPt.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) dragMoved = true;
      lastPt = { x: e.clientX, y: e.clientY };
      goalSpherical.theta -= dx * 0.008;
      goalSpherical.phi = Math.max(0.45, Math.min(1.24, goalSpherical.phi - dy * 0.007));
    });
    window.addEventListener('mouseup', (e) => {
      if (!pointerDown || !isOpen) return;
      pointerDown = false;
      if (!dragMoved && e.target === canvas) {
        const rect = canvas.getBoundingClientRect();
        const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(hitMeshes, false);
        if (hits.length > 0) focusDay(hits[0].object.userData.dayIdx);
      }
    });
    canvas.addEventListener('wheel', (e) => {
      if (isOpen) goalSpherical.radius = Math.max(7.2, Math.min(22, goalSpherical.radius + e.deltaY * 0.01));
    }, { passive: true });
  }

  function refreshNodeStates() {
    nodeMeshes.forEach((gem, i) => {
      const n = DAY_NODES[i];
      const cleared = isDayCleared(n.day);
      const col = cleared ? '#10B981' : n.color;
      gem.material.color.set(col);
      gem.material.emissive.set(col);
      gem.material.emissiveIntensity = (i === activeIdx) ? 0.55 : (cleared ? 0.35 : 0.20);
      const lbl = labelEls[i];
      if (lbl) {
        lbl.classList.toggle('cleared', cleared);
        lbl.classList.toggle('active', i === activeIdx);
      }
    });
    renderBottomTrack();
    updateHud();
  }

  function resetCameraView() {
    activeIdx = -1;
    goalTarget.x = 0; goalTarget.y = 0.5; goalTarget.z = 0.2;
    goalSpherical.theta = -0.42; goalSpherical.phi = 0.90; goalSpherical.radius = 14.8;
    closeDrawer();
    refreshNodeStates();
  }

  function focusDay(idx) {
    const n = DAY_NODES[idx];
    if (!n) return;
    activeIdx = idx;
    goalTarget.x = n.pos[0] * 0.45; goalTarget.y = 0.5; goalTarget.z = n.pos[2] * 0.45;
    goalSpherical.radius = 10.6;
    goalSpherical.phi = 0.90;
    if (carGoalPos) carGoalPos.set(n.pos[0], n.pos[1] + 0.18, n.pos[2] + 0.42);
    openDayDrawer(idx, false);
    refreshNodeStates();
  }

  function openDayDrawer(idx, keepScroll) {
    const n = DAY_NODES[idx];
    const d = getDayData(n.day);
    if (!d) return;
    const scEl = document.getElementById('i3dDrawerScroll');
    const prevTop = scEl ? scEl.scrollTop : 0;
    const role = getRole();
    const P = window.PHOTOS || {};
    const pKeys = DAY_PHOTO_MAP[d.n] || [];
    const photosHtml = pKeys.length ? `<div class="i3d-d-photos">${pKeys.map(k =>
      P[k] ? `<img src="${P[k]}" alt="${d.title}" onclick="if(window.openSingleLB) openSingleLB(this.src,'Day ${d.n}・${d.short}')">` : ''
    ).join('')}</div>` : '';

    let inner = '';
    if (role === 'renchieh' || role === 'hsingchen') {
      const isRen = role === 'renchieh';
      const ms = loadLS('ok27_mission', {});
      const qs = loadLS('ok27_quiz', {});
      const notes = loadLS('ok27_notes', {});
      const done = !!ms[role + ':' + d.n];
      const qz = isRen ? d.renchiehQuiz : d.hsingchenQuiz;
      const picked = qs[role + ':' + d.n];
      const pKey = `day:${role}:${d.n}`;
      const pic = (window.photoCache || {})[pKey];
      const nKey = `note:${role}:${d.n}`;
      const noteVal = (notes[nKey] || '').replace(/"/g, '&quot;');

      let photoBlock = '';
      if (pic) {
        if (isRen) {
          photoBlock = `
            <div class="mecha-frame">
              <img src="${pic}" onclick="if(window.openSingleLB) openSingleLB(this.src,'Day ${d.n} 隊長仁傑認證照')">
              <div class="mecha-stamp">
                <span>UNIT-07 認證</span>
                <div style="display:flex;gap:4px;">
                  <button onclick="window.savePhotoToPhone('${pKey}','Okinawa2027_Renchieh_Day${d.n}')" style="border:none;background:#FFF;color:#0369A1;font-weight:900;border-radius:5px;padding:2px 6px;cursor:pointer;">存圖</button>
                  <button onclick="window.deletePhoto('${pKey}');setTimeout(window.refresh3DDrawer,120);" style="border:none;background:rgba(0,0,0,0.22);color:#FFF;font-weight:900;border-radius:5px;padding:2px 6px;cursor:pointer;">重拍</button>
                </div>
              </div>
            </div>`;
        } else {
          photoBlock = `
            <div class="polaroid-frame">
              <img src="${pic}" onclick="if(window.openSingleLB) openSingleLB(this.src,'Day ${d.n} 星晨旅拍拍立得')">
              <input class="polaroid-note" type="text" placeholder="✏️ 寫下一句今日旅拍心情…" value="${noteVal}" onchange="window.saveNote('${nKey}', this.value)">
              <div style="display:flex;justify-content:flex-end;gap:5px;margin-top:5px;">
                <button onclick="window.savePhotoToPhone('${pKey}','Okinawa2027_Hsingchen_Day${d.n}')" style="border:none;background:#EDE9FE;color:#5B21B6;border-radius:5px;padding:2px 7px;font-weight:800;font-size:11.5px;cursor:pointer;">存圖</button>
                <button onclick="window.deletePhoto('${pKey}');setTimeout(window.refresh3DDrawer,120);" style="border:none;background:#E2E8F0;color:#334155;border-radius:5px;padding:2px 7px;font-weight:800;font-size:11.5px;cursor:pointer;">換照片</button>
              </div>
            </div>`;
        }
      }

      inner = `
        ${photosHtml}
        <div class="i3d-d-body">
          <div class="i3d-d-head">
            <span class="i3d-d-badge" style="background:${done ? '#0F9D6B' : n.color}">Day ${d.n}｜${d.short}</span>
            <span style="font-size:12.5px;font-weight:900;color:${done ? '#059669' : '#D97706'};">${done ? '🌟 已破關' : '⚡ 挑戰中'}</span>
          </div>
          <div class="i3d-d-title">${isRen ? d.zhuyinTitle : d.title}</div>
          <p class="i3d-d-desc">${isRen ? d.zhuyinDesc : d.kidMission}</p>
          ${photoBlock}
          <div class="i3d-d-btns">
            <button class="i3d-btn ghost" onclick="window.triggerCamera('${pKey}')">${isRen ? '📸 戰隊拍照' : '📷 拍立得'}</button>
            <button class="i3d-btn ${done ? 'green' : ''}" onclick="window.toggleMission('${role}',${d.n});window.refresh3DDrawer();">${done ? '✅ 已拿過關星' : '⭐ 完成這一關！'}</button>
          </div>
          <div class="quiz-box">
            <div class="quiz-q">🧩 ${qz.q}</div>
            ${qz.opts.map((opt, oi) => {
              let cls = '';
              if (picked !== undefined) {
                if (oi === qz.ans) cls = 'correct';
                else if (oi === picked) cls = 'wrong';
              }
              return `<button class="quiz-opt ${cls}" onclick="window.answerQuiz('${role}',${d.n},${oi},${qz.ans});window.refresh3DDrawer();">${oi === 0 ? 'A. ' : 'B. '}${opt}</button>`;
            }).join('')}
            ${picked !== undefined ? `<div style="font-size:13px;color:#065F46;font-weight:800;line-height:1.5;">${qz.explain}</div>` : ''}
          </div>
          <div class="i3d-nav-row">
            <button ${idx === 0 ? 'disabled' : ''} onclick="window.focus3DDay(${idx - 1})">‹ 上一關</button>
            <span style="font-size:12px;font-weight:900;color:#64748B;">${idx + 1} / 11</span>
            <button ${idx === 10 ? 'disabled' : ''} onclick="window.focus3DDay(${idx + 1})">下一關 ›</button>
          </div>
        </div>`;
    } else if (isElderRole()) {
      inner = `
        ${photosHtml}
        <div class="i3d-d-body">
          <div class="i3d-d-badge" style="align-self:flex-start;background:${n.color}">${d.date}</div>
          <div class="i3d-d-title" style="font-size:21px;">${d.elderWhere}</div>
          <div class="i3d-d-desc" style="font-size:16px;font-weight:700;">
            <div>出發：${d.elderTime}</div>
            <div>吃飯：${d.elderEat}</div>
            <div>攜帶：${d.elderBring}</div>
          </div>
          <div class="i3d-d-btns">
            <button class="i3d-btn" onclick="if(window.openQR) openQR('${role}')">出示我的 QR Code</button>
          </div>
          <div class="i3d-nav-row">
            <button ${idx === 0 ? 'disabled' : ''} onclick="window.focus3DDay(${idx - 1})">‹ 上一天</button>
            <span style="font-size:12.5px;font-weight:900;color:#475569;">Day ${d.n} / 11</span>
            <button ${idx === 10 ? 'disabled' : ''} onclick="window.focus3DDay(${idx + 1})">下一天 ›</button>
          </div>
        </div>`;
    } else {
      const [actTab, actLabel, zFilter] = n.action;
      const firstMap = (d.links && d.links[0]) ? d.links[0][1] : 'https://www.google.com/maps/search/?api=1&query=Okinawa';
      inner = `
        ${photosHtml}
        <div class="i3d-d-body">
          <div class="i3d-d-head">
            <span class="i3d-d-badge" style="background:${n.color}">Day ${d.n}｜${d.short}</span>
            <span style="font-size:12px;font-weight:800;color:#64748B;">${d.tag}</span>
          </div>
          <div class="i3d-d-title">${d.title}</div>
          <ul class="i3d-d-list">${(d.items || []).map(x => `<li>${x}</li>`).join('')}</ul>
          <div class="i3d-d-btns">
            <button class="i3d-btn" onclick="window.jumpFrom3D('${actTab}','${zFilter || ''}')">${actLabel}</button>
            <a class="i3d-btn ghost" href="${firstMap}" target="_blank" rel="noopener">📍 地圖導航</a>
          </div>
          <div class="i3d-nav-row">
            <button ${idx === 0 ? 'disabled' : ''} onclick="window.focus3DDay(${idx - 1})">‹ 上一天</button>
            <span style="font-size:12px;font-weight:900;color:#64748B;">${idx + 1} / 11</span>
            <button ${idx === 10 ? 'disabled' : ''} onclick="window.focus3DDay(${idx + 1})">下一天 ›</button>
          </div>
        </div>`;
    }

    const wrapEl = document.getElementById('island3dCanvasWrap');
    scEl.innerHTML = inner;
    scEl.scrollTop = keepScroll ? prevTop : 0;
    document.getElementById('i3dDrawerMask').classList.add('show');
    document.getElementById('i3dDrawer').classList.add('show');
    if (wrapEl) wrapEl.classList.add('drawer-open');
  }

  function closeDrawer() {
    document.getElementById('i3dDrawer').classList.remove('show');
    const m = document.getElementById('i3dDrawerMask'); if (m) m.classList.remove('show');
    const w = document.getElementById('island3dCanvasWrap'); if (w) w.classList.remove('drawer-open');
  }

  function jumpFrom3D(targetTab, zFilter) {
    if (zFilter) window.zoneFilter = zFilter;
    closeIsland3D();
    if (window.setTab) window.setTab(targetTab || 'days');
  }

  function updateCameraImmediate() {
    const r = spherical.radius;
    camera.position.set(
      target.x + r * Math.sin(spherical.phi) * Math.sin(spherical.theta),
      target.y + r * Math.cos(spherical.phi),
      target.z + r * Math.sin(spherical.phi) * Math.cos(spherical.theta)
    );
    camera.lookAt(target.x, target.y, target.z);
  }

  function onResize() {
    if (!renderer || !camera) return;
    const wrap = document.getElementById('island3dCanvasWrap');
    const w = wrap.clientWidth || window.innerWidth;
    const h = wrap.clientHeight || window.innerHeight;
    camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h);
  }

  function animate() {
    if (!isOpen) return;
    rafId = requestAnimationFrame(animate);
    const t = clock.getElapsedTime();

    const k = 0.09;
    target.x += (goalTarget.x - target.x) * k;
    target.y += (goalTarget.y - target.y) * k;
    target.z += (goalTarget.z - target.z) * k;
    spherical.theta += (goalSpherical.theta - spherical.theta) * k;
    spherical.phi += (goalSpherical.phi - spherical.phi) * k;
    spherical.radius += (goalSpherical.radius - spherical.radius) * k;
    updateCameraImmediate();

    if (oceanGeo && oceanBaseY) {
      const pos = oceanGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        pos.setY(i, oceanBaseY[i] + Math.sin(t * 1.4 + pos.getX(i) * 0.45 + pos.getZ(i) * 0.35) * 0.075);
      }
      pos.needsUpdate = true;
    }

    // Bob & pulse 11-day stage crystals
    nodeMeshes.forEach((gem, i) => {
      gem.rotation.y = t * 1.1 + i * 0.5;
      gem.position.y = 0.58 + Math.sin(t * 2.2 + i * 0.8) * 0.07;
      const sc = (i === activeIdx) ? 1.32 : (isDayCleared(DAY_NODES[i].day) ? 1.08 : 1.0);
      gem.scale.setScalar(sc);
    });
    nodeRings.forEach((ring, i) => {
      const pulse = 1 + Math.sin(t * 3.0 + i) * 0.14;
      ring.scale.setScalar(i === activeIdx ? 1.35 * pulse : (isDayCleared(DAY_NODES[i].day) ? 1.0 : 0.85 * pulse));
    });

    if (carMarker && carGoalPos) carMarker.position.lerp(carGoalPos, 0.08);
    if (ferrisWheel) ferrisWheel.rotation.z = t * 0.35;
    clouds.forEach(c => { c.position.x += c.userData.speed * 0.024; if (c.position.x > 11) c.position.x = -11; });
    if (planeGroup) {
      const a = t * 0.25;
      planeGroup.position.set(-4.8 + Math.cos(a) * 3.0, 2.75 + Math.sin(t * 1.2) * 0.12, 4.5 + Math.sin(a) * 2.2);
      planeGroup.rotation.y = -a + Math.PI;
    }
    if (boatGroup) {
      const b = t * 0.18;
      boatGroup.position.set(-3.4 + Math.cos(b) * 1.5, 0.05 + Math.sin(t * 2.2) * 0.04, -0.7 + Math.sin(b) * 1.3);
      boatGroup.rotation.y = -b + Math.PI;
    }

    renderer.render(scene, camera);

    const wrap = document.getElementById('island3dCanvasWrap');
    const w = wrap.clientWidth || window.innerWidth;
    const h = wrap.clientHeight || window.innerHeight;
    DAY_NODES.forEach((n, i) => {
      const v = new THREE.Vector3(n.pos[0], n.pos[1] + 1.05, n.pos[2]);
      v.project(camera);
      const el = labelEls[i];
      if (!el) return;
      if (v.z > 1) { el.style.display = 'none'; return; }
      el.style.display = 'flex';
      el.style.left = ((v.x * 0.5 + 0.5) * w) + 'px';
      el.style.top = ((-v.y * 0.5 + 0.5) * h) + 'px';
    });
  }

  function refresh3DDrawer() {
    if (!isOpen) return;
    if (activeIdx >= 0) openDayDrawer(activeIdx, true);
    refreshNodeStates();
  }
  window.show3DToast = show3DToast;

  function openIsland3D() {
    buildOverlay();
    if (typeof THREE === 'undefined') {
      alert('3D 引擎載入中或此裝置不支援 WebGL，請先使用經典手冊模式。');
      return;
    }
    overlay.classList.add('show');
    isOpen = true;
    initScene();
    onResize();
    refreshNodeStates();
    if (!rafId) animate();
  }

  function closeIsland3D() {
    isOpen = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (overlay) overlay.classList.remove('show');
    if (typeof window.renderContent === 'function') window.renderContent(true);
  }

  window.openIsland3D = openIsland3D;
  window.closeIsland3D = closeIsland3D;
  window.focus3DDay = focusDay;
  window.jumpFrom3D = jumpFrom3D;
  window.refresh3DDrawer = refresh3DDrawer;
})();
