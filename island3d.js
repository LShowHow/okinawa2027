/*!
 * Okinawa 2027 — Interactive 3D Island Mode (Three.js r128)
 * Reads single-source-of-truth window.DATA / window.PHOTOS / window.setTab / window.openSingleLB.
 * Works 100% offline with local ./vendor/three.min.js.
 */
(function () {
  'use strict';

  const LANDMARKS = [
    {
      id: 'airport',
      label: '那霸機場',
      sub: 'Day 1・11',
      pos: [-5.6, 0.45, 5.2],
      camOffset: [-2.6, 4.3, 5.8],
      color: '#0284C7',
      photos: ['naha_airport'],
      title: '那霸機場 & 啟程港',
      meta: 'CI122 抵達 19:25｜CI123 返台 20:25',
      desc: '全家 6 人會合起點與除夕返台終點。提醒 2/5 除夕務必提早於 17:00–18:00 到豐崎加滿油還車，再搭接駁巴士前往國際線航廈！',
      actionLabel: '查看 6 人機票與 QR Code',
      action: () => { exit3DToClassic('flights'); },
      map: 'https://www.google.com/maps/search/?api=1&query=那覇空港'
    },
    {
      id: 'tsuboya',
      label: '壺屋古城',
      sub: 'Day 1–3',
      pos: [-3.9, 0.65, 3.6],
      camOffset: [-1.4, 4.0, 5.2],
      color: '#C2410C',
      photos: ['tsuboya_st', 'kintsubo', 'naminoue'],
      title: '那霸壺屋・前 3 晚古街據點',
      meta: 'シーサーの隠れ家｜1/26–1/29',
      desc: '百年琉球陶藝老街、第一牧志公設市場與必吃台灣素食「金壺食堂」都在步行圈！1/28 晚上阿公阿嬤落地後也在這裡會合。',
      actionLabel: '查看壺屋住宿與確認碼',
      action: () => { exit3DToClassic('stays'); },
      map: 'https://www.google.com/maps/search/?api=1&query=壺屋やちむん通り'
    },
    {
      id: 'chatan',
      label: '美國村・來客夢',
      sub: 'Day 9・11',
      pos: [-2.1, 0.55, 1.3],
      camOffset: [-3.4, 4.3, 4.8],
      color: '#7C3AED',
      photos: ['american_village', 'rycom'],
      title: '北谷美國村 & 永旺來客夢',
      meta: '海景彩繪小鎮・寶可夢中心・雨天首選',
      desc: '轉動中的地標摩天輪！Day 9 去沖繩最大百貨「來客夢」大逛特逛（有巨型水槽與寶可夢中心），Day 11 返台前可去美國村看海吃午餐。',
      actionLabel: '查看商場與生活圈攻略',
      action: () => { window.zoneFilter = 'mall'; exit3DToClassic('zones'); },
      map: 'https://www.google.com/maps/search/?api=1&query=イオンモール沖縄ライカム'
    },
    {
      id: 'onna',
      label: '恩納基地',
      sub: 'Day 4–10',
      pos: [0.1, 0.65, -0.5],
      camOffset: [-3.8, 4.2, 4.4],
      color: '#0E6BA8',
      photos: ['ryukyu_mura', 'sheraton', 'onna_eki', 'sana_ishikawa'],
      title: '恩納真榮田・Blooming Season',
      meta: '後 7 晚獨棟別墅｜1/29–2/5',
      desc: '整趟旅程最舒服的海邊主基地！4 間獨立臥室、門前平地停放 8 人座 Serena，開車 5 分到琉球村、7 分到おんなの駅、13 分到石川三大超市圈。',
      actionLabel: '看 Blooming 61 張實拍與平面圖',
      action: () => { exit3DToClassic('stays'); },
      map: 'https://maps.app.goo.gl/qCWaFqvP83Z5RbAJ6'
    },
    {
      id: 'zakimi',
      label: '座喜味城',
      sub: 'Day 8',
      pos: [-1.4, 0.72, -1.6],
      camOffset: [-4.2, 4.0, 2.2],
      color: '#B45309',
      photos: ['zakimi', 'cape_zanpa', 'yunta'],
      title: '座喜味城跡・殘波岬白色燈塔',
      meta: '世界文化遺產・讀谷慢遊日',
      desc: '如城堡般優美的琉球拱形石牆，居高臨下遠眺翡翠海岸線！順遊殘波岬大燈塔與 JA 讀谷農夫市集（ゆんた市場），步調悠閒超適合全家。',
      actionLabel: '查看恩納讀谷圈攻略',
      action: () => { window.zoneFilter = 'onna'; exit3DToClassic('zones'); },
      map: 'https://www.google.com/maps/search/?api=1&query=座喜味城跡+読谷村'
    },
    {
      id: 'junglia',
      label: 'JUNGLIA',
      sub: 'Day 6 必去',
      pos: [3.2, 0.95, -2.5],
      camOffset: [2.8, 4.8, 4.6],
      color: '#0F9D6B',
      photos: ['junglia'],
      title: 'JUNGLIA 沖繩恐龍叢林樂園',
      meta: '1/31（日）全日重頭戲',
      desc: '藏在北部山原森林中的超大型恐龍＆冒險主題樂園！暴龍吉普車、叢林飛索與無邊際森林景觀，玩一整天最過癮，玩累直接回恩納休息。',
      actionLabel: '查看北部山原圈攻略',
      action: () => { window.zoneFilter = 'north'; exit3DToClassic('zones'); },
      map: 'https://www.google.com/maps/search/?api=1&query=JUNGLIA+OKINAWA+今帰仁村'
    },
    {
      id: 'kouri',
      label: '古宇利・櫻花',
      sub: 'Day 7',
      pos: [4.4, 0.6, -4.6],
      camOffset: [4.2, 4.1, 1.8],
      color: '#DB2777',
      photos: ['kouri', 'nakijin_sakura', 'churaumi'],
      title: '古宇利跨海橋・寒緋櫻・美麗海',
      meta: '2/1（一）北部慢活兜風日',
      desc: '筆直劃過漸層翡翠藍大海的古宇利大橋、1 月底粉紅盛開的今歸仁＆八重岳寒緋櫻，以及可自由選配的美麗海水族館！',
      actionLabel: '查看 11 天完整行程',
      action: () => { exit3DToClassic('days'); },
      map: 'https://www.google.com/maps/search/?api=1&query=古宇利大橋'
    }
  ];

  let overlay = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let rafId = null;
  let isOpen = false;
  let clock = null;

  // Interactive camera orbit state (around target)
  const target = { x: 0, y: 0.4, z: 0.1 };
  const goalTarget = { x: 0, y: 0.4, z: 0.1 };
  let spherical = { theta: -0.45, phi: 0.92, radius: 14.5 };
  let goalSpherical = { theta: -0.45, phi: 0.92, radius: 14.5 };
  let activeIdx = -1;

  // Animated meshes
  let oceanGeo = null;
  let oceanBaseZ = null;
  let planeGroup = null;
  let boatGroup = null;
  let ferrisWheel = null;
  const clouds = [];
  const labelEls = [];
  const hitMeshes = [];
  let raycaster = null;
  let pointerDown = false;
  let dragMoved = false;
  let lastPt = { x: 0, y: 0 };
  let pinchDist = null;

  function ensureStyles() {
    if (document.getElementById('island3d-styles')) return;
    const st = document.createElement('style');
    st.id = 'island3d-styles';
    st.textContent = `
      #island3dOverlay {
        position: fixed; inset: 0; z-index: 220;
        background: linear-gradient(180deg, #9DDDFC 0%, #D9F2FF 55%, #FFF6E6 100%);
        display: none; flex-direction: column; overflow: hidden;
        font-family: -apple-system, BlinkMacSystemFont, "PingFang TC", "Noto Sans TC", sans-serif;
        touch-action: none; user-select: none;
      }
      #island3dOverlay.show { display: flex; }
      #island3dCanvasWrap { position: relative; flex: 1 1 auto; width: 100%; height: 100%; overflow: hidden; }
      #island3dCanvasWrap canvas { display: block; width: 100%; height: 100%; }
      .i3d-topbar {
        position: absolute; top: 10px; left: 12px; right: 12px; z-index: 15;
        display: flex; align-items: center; justify-content: space-between; gap: 8px; pointer-events: none;
      }
      .i3d-topbar > * { pointer-events: auto; }
      .i3d-pill {
        display: inline-flex; align-items: center; gap: 6px;
        background: rgba(255,255,255,0.92); backdrop-filter: blur(10px);
        color: #12263A; border: 1.5px solid rgba(14,107,168,0.22);
        border-radius: 999px; padding: 7px 14px; font-size: 13.5px; font-weight: 900;
        box-shadow: 0 5px 14px rgba(15,41,66,0.12); cursor: pointer;
      }
      .i3d-pill.primary { background: #0E6BA8; color: #FFFFFF; border-color: #0E6BA8; }
      .i3d-hint {
        position: absolute; top: 56px; left: 50%; transform: translateX(-50%); z-index: 12;
        background: rgba(255,255,255,0.82); backdrop-filter: blur(6px);
        color: #0A5384; font-size: 12px; font-weight: 800;
        padding: 4px 12px; border-radius: 999px; pointer-events: none;
        box-shadow: 0 3px 10px rgba(15,41,66,0.08); white-space: nowrap;
      }
      .i3d-label {
        position: absolute; top: 0; left: 0; z-index: 10;
        transform: translate(-50%, -115%);
        background: rgba(255,255,255,0.95); color: #12263A;
        border: 2px solid #0E6BA8; border-radius: 999px;
        padding: 4px 10px; font-size: 12px; font-weight: 900;
        white-space: nowrap; cursor: pointer;
        box-shadow: 0 5px 14px rgba(15,41,66,0.18);
        transition: transform 0.14s ease, box-shadow 0.14s ease;
        display: flex; align-items: center; gap: 4px;
      }
      .i3d-label .dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
      .i3d-label.active {
        transform: translate(-50%, -125%) scale(1.12);
        box-shadow: 0 8px 20px rgba(15,41,66,0.28);
        background: #0E6BA8; color: #FFFFFF;
      }
      .i3d-bottom-bar {
        position: absolute; bottom: 14px; left: 10px; right: 10px; z-index: 16;
        display: flex; gap: 8px; overflow-x: auto; padding: 4px 2px; scrollbar-width: none;
      }
      .i3d-bottom-bar::-webkit-scrollbar { display: none; }
      .i3d-stop {
        flex: 0 0 auto; border: none; border-radius: 14px;
        background: rgba(255,255,255,0.94); color: #12263A;
        padding: 8px 13px; font-size: 13px; font-weight: 900; cursor: pointer;
        box-shadow: 0 4px 0 rgba(15,41,66,0.16), 0 6px 14px rgba(15,41,66,0.12);
        display: flex; flex-direction: column; align-items: flex-start; gap: 1px;
      }
      .i3d-stop small { font-size: 10.5px; color: #64748B; font-weight: 800; }
      .i3d-stop.active { background: #0E6BA8; color: #FFFFFF; box-shadow: 0 4px 0 #094670; }
      .i3d-stop.active small { color: #CBEAFF; }
      .i3d-drawer {
        position: absolute; left: 10px; right: 10px; bottom: 78px; z-index: 20;
        max-width: 440px; margin: 0 auto;
        background: rgba(255,255,255,0.96); backdrop-filter: blur(14px);
        border: 2px solid #0E6BA8; border-radius: 22px; overflow: hidden;
        box-shadow: 0 18px 46px rgba(15,41,66,0.28);
        display: none; flex-direction: column;
        animation: i3dUp 0.22s ease-out;
      }
      .i3d-drawer.show { display: flex; }
      @keyframes i3dUp { from { opacity: 0; transform: translateY(18px) scale(0.97); } to { opacity: 1; transform: translateY(0) scale(1); } }
      .i3d-d-photos { display: grid; grid-template-columns: repeat(auto-fit, minmax(80px, 1fr)); gap: 2px; background: #E2E8F0; }
      .i3d-d-photos img { width: 100%; height: 122px; object-fit: cover; display: block; cursor: pointer; }
      .i3d-d-body { padding: 12px 14px 14px; display: flex; flex-direction: column; gap: 7px; color: #162435; }
      .i3d-d-title { font-size: 17.5px; font-weight: 900; color: #12263A; }
      .i3d-d-meta { font-size: 12.5px; font-weight: 800; color: #0E6BA8; }
      .i3d-d-desc { font-size: 13.8px; line-height: 1.52; color: #334155; margin: 0; }
      .i3d-d-btns { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 2px; }
      .i3d-btn {
        flex: 1; min-width: 110px; border: none; border-radius: 12px; padding: 9px 12px;
        font-size: 13.5px; font-weight: 900; cursor: pointer; text-decoration: none;
        display: inline-flex; align-items: center; justify-content: center; gap: 4px;
        background: #0E6BA8; color: #FFFFFF; box-shadow: 0 3px 0 #094670;
      }
      .i3d-btn.ghost { background: #F1F5F9; color: #12263A; box-shadow: 0 3px 0 #CBD5E1; }
      .i3d-x {
        position: absolute; top: 8px; right: 8px; z-index: 3;
        width: 30px; height: 30px; border-radius: 50%; border: none;
        background: rgba(255,255,255,0.92); color: #12263A; font-size: 16px; font-weight: 900;
        cursor: pointer; box-shadow: 0 3px 8px rgba(0,0,0,0.2);
      }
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
          <button class="i3d-pill" id="i3dResetBtn">↺ 全島視角</button>
        </div>
        <div class="i3d-hint">單指旋轉・雙指縮放・點地標或下方站點探索</div>
        <div class="i3d-drawer" id="i3dDrawer">
          <button class="i3d-x" id="i3dDrawerClose">✕</button>
          <div class="i3d-d-photos" id="i3dDrawerPhotos"></div>
          <div class="i3d-d-body">
            <div class="i3d-d-title" id="i3dDrawerTitle"></div>
            <div class="i3d-d-meta" id="i3dDrawerMeta"></div>
            <p class="i3d-d-desc" id="i3dDrawerDesc"></p>
            <div class="i3d-d-btns">
              <button class="i3d-btn" id="i3dDrawerAction"></button>
              <a class="i3d-btn ghost" id="i3dDrawerMap" target="_blank" rel="noopener">📍 地圖導航</a>
            </div>
          </div>
        </div>
        <div class="i3d-bottom-bar" id="i3dBottomBar"></div>
      </div>
    `;
    document.body.appendChild(overlay);

    document.getElementById('i3dBackBtn').addEventListener('click', closeIsland3D);
    document.getElementById('i3dResetBtn').addEventListener('click', resetCameraView);
    document.getElementById('i3dDrawerClose').addEventListener('click', closeDrawer);

    const bar = document.getElementById('i3dBottomBar');
    bar.innerHTML = LANDMARKS.map((lm, i) => `
      <button class="i3d-stop" data-idx="${i}">
        <span>${lm.label}</span>
        <small>${lm.sub}</small>
      </button>
    `).join('');
    bar.querySelectorAll('.i3d-stop').forEach(btn => {
      btn.addEventListener('click', () => focusLandmark(parseInt(btn.dataset.idx, 10)));
    });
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
    scene.fog = new THREE.FogExp2('#D8F1FF', 0.024);

    camera = new THREE.PerspectiveCamera(42, w / h, 0.2, 120);
    clock = new THREE.Clock();
    raycaster = new THREE.Raycaster();

    // Sunny Tropical Lighting
    const hemi = new THREE.HemisphereLight('#F2FAFF', '#FDE7C8', 1.15);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight('#FFF6DC', 1.25);
    sun.position.set(12, 18, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -12; sun.shadow.camera.right = 12;
    sun.shadow.camera.top = 12; sun.shadow.camera.bottom = -12;
    scene.add(sun);

    // Animated Turquoise Ocean
    oceanGeo = new THREE.PlaneGeometry(80, 80, 34, 34);
    oceanGeo.rotateX(-Math.PI / 2);
    const posAttr = oceanGeo.attributes.position;
    oceanBaseZ = new Float32Array(posAttr.count);
    for (let i = 0; i < posAttr.count; i++) oceanBaseZ[i] = posAttr.getY(i);
    const oceanMat = new THREE.MeshStandardMaterial({
      color: '#20B5CC', roughness: 0.28, metalness: 0.05, flatShading: true
    });
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.receiveShadow = true;
    scene.add(ocean);

    // Sculpted Okinawa Miniature Island (warm sand base + lush green terrain)
    const addIslandBlob = (x, z, rx, rz, h, color, yBase = -0.18) => {
      const geo = new THREE.CylinderGeometry(rx * 0.86, rx, h, 20);
      geo.scale(1, 1, rz / rx);
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.88, flatShading: true }));
      mesh.position.set(x, yBase + h / 2, z);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      scene.add(mesh);
      return mesh;
    };

    // Sandy beach halo
    addIslandBlob(-4.6, 4.4, 2.3, 1.9, 0.34, '#F5E1B8');
    addIslandBlob(-1.8, 1.4, 2.5, 2.1, 0.36, '#F5E1B8');
    addIslandBlob(-0.3, -0.8, 2.4, 2.2, 0.36, '#F5E1B8');
    addIslandBlob(2.6, -2.5, 2.9, 2.5, 0.38, '#F5E1B8');
    addIslandBlob(4.5, -4.6, 1.25, 1.05, 0.32, '#F5E1B8');

    // Lush green landmass
    addIslandBlob(-4.5, 4.3, 1.95, 1.55, 0.42, '#57B85A', 0.02);
    addIslandBlob(-1.8, 1.35, 2.1, 1.75, 0.46, '#4EB05B', 0.02);
    addIslandBlob(-0.3, -0.8, 2.0, 1.85, 0.48, '#53B562', 0.02);
    addIslandBlob(2.6, -2.5, 2.5, 2.15, 0.56, '#3B9E56', 0.02);
    addIslandBlob(4.5, -4.6, 0.92, 0.78, 0.38, '#5CC475', 0.02);

    // Yanbaru mountain peaks (North / JUNGLIA)
    const addPeak = (x, z, r, h, c) => {
      const m = new THREE.Mesh(
        new THREE.ConeGeometry(r, h, 7),
        new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true })
      );
      m.position.set(x, 0.5 + h / 2, z);
      m.castShadow = true; m.receiveShadow = true;
      scene.add(m);
    };
    addPeak(2.8, -3.1, 1.0, 1.45, '#2E7D47');
    addPeak(3.9, -2.4, 0.75, 1.1, '#368F50');
    addPeak(1.9, -2.1, 0.65, 0.9, '#3E9E58');

    // Cute tiny highway connecting South -> Central -> North
    const roadMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.9 });
    const pts = [
      [-5.4, 5.0], [-4.0, 3.6], [-2.1, 1.4], [-0.2, -0.5], [1.4, -1.6], [3.0, -2.4]
    ];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, z1] = pts[i], [x2, z2] = pts[i + 1];
      const len = Math.hypot(x2 - x1, z2 - z1);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, len), roadMat);
      seg.position.set((x1 + x2) / 2, 0.52, (z1 + z2) / 2);
      seg.rotation.y = Math.atan2(x2 - x1, z2 - z1);
      scene.add(seg);
    }

    // Palm / Cherry Trees
    const addTree = (x, z, crownColor) => {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.07, 0.45, 5),
        new THREE.MeshStandardMaterial({ color: '#8D6E63' })
      );
      trunk.position.set(x, 0.7, z);
      const crown = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.24, 0),
        new THREE.MeshStandardMaterial({ color: crownColor, flatShading: true })
      );
      crown.position.set(x, 1.0, z);
      crown.castShadow = true;
      scene.add(trunk, crown);
    };
    [[-3.2, 3.1], [-0.8, 0.3], [0.7, -0.1], [1.6, -2.9], [2.4, -1.4], [3.6, -1.8]].forEach(([x, z]) => addTree(x, z, '#2D9B4E'));
    // Pink Kanhi-Zakura cherry trees in North!
    [[3.8, -3.9], [4.3, -4.1], [2.9, -4.0], [4.9, -4.4]].forEach(([x, z]) => addTree(x, z, '#F472B6'));

    // Build each 3D Landmark miniature
    const registerHit = (obj, idx) => {
      obj.traverse(child => {
        if (child.isMesh) { child.userData.lmIdx = idx; hitMeshes.push(child); }
      });
    };

    // 0: Naha Airport (runway + control tower)
    const gAir = new THREE.Group();
    gAir.position.set(-5.6, 0.42, 5.2);
    const rw = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.45), new THREE.MeshStandardMaterial({ color: '#475569' }));
    const tw = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.9, 0.32), new THREE.MeshStandardMaterial({ color: '#F8FAFC' }));
    tw.position.set(0.2, 0.45, -0.45); tw.castShadow = true;
    const twTop = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.46), new THREE.MeshStandardMaterial({ color: '#0284C7' }));
    twTop.position.set(0.2, 0.92, -0.45);
    gAir.add(rw, tw, twTop); scene.add(gAir); registerHit(gAir, 0);

    // 1: Tsuboya Ryukyu Castle Gate (Red tile roof!)
    const gTsu = new THREE.Group();
    gTsu.position.set(-3.9, 0.46, 3.6);
    const tBase = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.45, 0.72), new THREE.MeshStandardMaterial({ color: '#E7E5E4' }));
    tBase.position.y = 0.22; tBase.castShadow = true;
    const tBody = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.46, 0.56), new THREE.MeshStandardMaterial({ color: '#DC2626' }));
    tBody.position.y = 0.64; tBody.castShadow = true;
    const tRoof = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.38, 4), new THREE.MeshStandardMaterial({ color: '#991B1B', flatShading: true }));
    tRoof.position.y = 1.04; tRoof.rotation.y = Math.PI / 4; tRoof.castShadow = true;
    gTsu.add(tBase, tBody, tRoof); scene.add(gTsu); registerHit(gTsu, 1);

    // 2: American Village / Rycom (Spinning Ferris Wheel + colorful shops!)
    const gChat = new THREE.Group();
    gChat.position.set(-2.1, 0.5, 1.3);
    const shop1 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.45, 0.5), new THREE.MeshStandardMaterial({ color: '#F59E0B' }));
    shop1.position.set(-0.35, 0.22, 0.25); shop1.castShadow = true;
    const shop2 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.55, 0.5), new THREE.MeshStandardMaterial({ color: '#8B5CF6' }));
    shop2.position.set(0.38, 0.27, 0.2); shop2.castShadow = true;
    ferrisWheel = new THREE.Group();
    ferrisWheel.position.set(0, 0.95, -0.2);
    const fwRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 8, 24), new THREE.MeshStandardMaterial({ color: '#EC4899' }));
    ferrisWheel.add(fwRing);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), new THREE.MeshStandardMaterial({ color: i % 2 ? '#FDE047' : '#38BDF8' }));
      pod.position.set(Math.cos(ang) * 0.62, Math.sin(ang) * 0.62, 0);
      ferrisWheel.add(pod);
    }
    const fwStand = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.95, 4), new THREE.MeshStandardMaterial({ color: '#F8FAFC' }));
    fwStand.position.set(0, 0.48, -0.2);
    gChat.add(shop1, shop2, fwStand, ferrisWheel); scene.add(gChat); registerHit(gChat, 2);

    // 3: Onna Blooming Season Villa + white Serena van!
    const gOnna = new THREE.Group();
    gOnna.position.set(0.1, 0.5, -0.5);
    const villa = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.68, 0.72), new THREE.MeshStandardMaterial({ color: '#FFFFFF' }));
    villa.position.y = 0.34; villa.castShadow = true;
    const vRoof = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.14, 0.84), new THREE.MeshStandardMaterial({ color: '#0E6BA8' }));
    vRoof.position.y = 0.72; vRoof.castShadow = true;
    const van = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.22), new THREE.MeshStandardMaterial({ color: '#38BDF8' }));
    van.position.set(0.1, 0.12, 0.62); van.castShadow = true;
    gOnna.add(villa, vRoof, van); scene.add(gOnna); registerHit(gOnna, 3);

    // 4: Zakimi Castle Stone Ramparts + Zanpa White Lighthouse
    const gZak = new THREE.Group();
    gZak.position.set(-1.4, 0.52, -1.6);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.44, 12), new THREE.MeshStandardMaterial({ color: '#D6D3D1', flatShading: true }));
    wall.position.y = 0.22; wall.castShadow = true;
    const lh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 1.05, 10), new THREE.MeshStandardMaterial({ color: '#FFFFFF' }));
    lh.position.set(-0.62, 0.52, 0.18); lh.castShadow = true;
    const lhTop = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.18, 10), new THREE.MeshStandardMaterial({ color: '#EF4444' }));
    lhTop.position.set(-0.62, 1.06, 0.18);
    gZak.add(wall, lh, lhTop); scene.add(gZak); registerHit(gZak, 4);

    // 5: JUNGLIA Dino Volcano Peak + glowing beacon
    const gJun = new THREE.Group();
    gJun.position.set(3.2, 0.56, -2.5);
    const jDome = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.0, 6), new THREE.MeshStandardMaterial({ color: '#059669', flatShading: true }));
    jDome.position.y = 0.5; jDome.castShadow = true;
    const jSign = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), new THREE.MeshStandardMaterial({ color: '#F59E0B', emissive: '#D97706', emissiveIntensity: 0.35 }));
    jSign.position.y = 1.28;
    gJun.add(jDome, jSign); scene.add(gJun); registerHit(gJun, 5);

    // 6: Kouri Cross-Sea Bridge spanning turquoise water!
    const gKou = new THREE.Group();
    gKou.position.set(4.1, 0.28, -4.1);
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 1.9), new THREE.MeshStandardMaterial({ color: '#FFFFFF' }));
    br.rotation.y = -0.6; br.castShadow = true;
    const pin = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.52, 6), new THREE.MeshStandardMaterial({ color: '#EC4899' }));
    pin.position.set(0.35, 0.48, -0.5);
    gKou.add(br, pin); scene.add(gKou); registerHit(gKou, 6);

    // Tiny Animated Airplane circling toward Naha Airport
    planeGroup = new THREE.Group();
    const pBody = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.65), new THREE.MeshStandardMaterial({ color: '#FFFFFF' }));
    const pWing = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.04, 0.2), new THREE.MeshStandardMaterial({ color: '#E11D74' }));
    const pTail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.14), new THREE.MeshStandardMaterial({ color: '#0E6BA8' }));
    pTail.position.set(0, 0.11, -0.26);
    planeGroup.add(pBody, pWing, pTail);
    scene.add(planeGroup);

    // Tiny white gliding boat near Enna/Maeda
    boatGroup = new THREE.Group();
    const bHull = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.48), new THREE.MeshStandardMaterial({ color: '#FFFFFF' }));
    const bSail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 3), new THREE.MeshStandardMaterial({ color: '#38BDF8' }));
    bSail.position.set(0, 0.2, 0);
    boatGroup.add(bHull, bSail);
    scene.add(boatGroup);

    // Puffy drifting white clouds
    const cMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 1, flatShading: true });
    for (let i = 0; i < 7; i++) {
      const cg = new THREE.Group();
      for (let j = 0; j < 3; j++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 + (j === 1 ? 0.16 : 0), 0), cMat);
        puff.position.set((j - 1) * 0.42, (j === 1 ? 0.12 : 0), 0);
        cg.add(puff);
      }
      cg.position.set(-8 + i * 2.8, 3.6 + (i % 3) * 0.55, -5 + (i % 4) * 3.1);
      cg.userData.speed = 0.2 + (i % 3) * 0.08;
      clouds.push(cg);
      scene.add(cg);
    }

    // Create floating HTML labels for landmarks
    LANDMARKS.forEach((lm, i) => {
      const el = document.createElement('button');
      el.className = 'i3d-label';
      el.innerHTML = `<span class="dot" style="background:${lm.color}"></span><span>${lm.label}</span>`;
      el.addEventListener('click', (ev) => { ev.stopPropagation(); focusLandmark(i); });
      wrap.appendChild(el);
      labelEls.push(el);
    });

    bindControls(renderer.domElement);
    window.addEventListener('resize', onResize);
    updateCameraImmediate();
  }

  function bindControls(canvas) {
    const getPinch = (touches) => Math.hypot(
      touches[0].clientX - touches[1].clientX,
      touches[0].clientY - touches[1].clientY
    );

    canvas.addEventListener('pointerdown', (e) => {
      pointerDown = true; dragMoved = false;
      lastPt = { x: e.clientX, y: e.clientY };
    });
    window.addEventListener('pointermove', (e) => {
      if (!pointerDown || !isOpen || pinchDist !== null) return;
      const dx = e.clientX - lastPt.x;
      const dy = e.clientY - lastPt.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) dragMoved = true;
      lastPt = { x: e.clientX, y: e.clientY };
      goalSpherical.theta -= dx * 0.008;
      goalSpherical.phi = Math.max(0.42, Math.min(1.28, goalSpherical.phi - dy * 0.007));
    });
    window.addEventListener('pointerup', (e) => {
      if (!pointerDown || !isOpen) return;
      pointerDown = false;
      if (!dragMoved && e.target === canvas) pickLandmarkAt(e.clientX, e.clientY);
    });

    canvas.addEventListener('touchstart', (e) => {
      if (e.touches.length === 2) pinchDist = getPinch(e.touches);
    }, { passive: true });
    canvas.addEventListener('touchmove', (e) => {
      if (e.touches.length === 2 && pinchDist !== null) {
        const d = getPinch(e.touches);
        goalSpherical.radius = Math.max(6.2, Math.min(22, goalSpherical.radius - (d - pinchDist) * 0.035));
        pinchDist = d;
      }
    }, { passive: true });
    canvas.addEventListener('touchend', () => { pinchDist = null; }, { passive: true });

    canvas.addEventListener('wheel', (e) => {
      if (!isOpen) return;
      goalSpherical.radius = Math.max(6.2, Math.min(22, goalSpherical.radius + e.deltaY * 0.01));
    }, { passive: true });
  }

  function pickLandmarkAt(cx, cy) {
    const rect = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((cx - rect.left) / rect.width) * 2 - 1,
      -((cy - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(hitMeshes, false);
    if (hits.length > 0) focusLandmark(hits[0].object.userData.lmIdx);
  }

  function resetCameraView() {
    activeIdx = -1;
    goalTarget.x = 0; goalTarget.y = 0.4; goalTarget.z = 0.1;
    goalSpherical.theta = -0.45; goalSpherical.phi = 0.92; goalSpherical.radius = 14.5;
    closeDrawer();
    syncActiveUI();
  }

  function focusLandmark(idx) {
    const lm = LANDMARKS[idx];
    if (!lm) return;
    activeIdx = idx;
    goalTarget.x = lm.pos[0]; goalTarget.y = lm.pos[1] + 0.35; goalTarget.z = lm.pos[2];
    goalSpherical.radius = 6.9;
    goalSpherical.phi = 0.95;
    goalSpherical.theta = Math.atan2(lm.camOffset[0], lm.camOffset[2]);
    openDrawer(lm);
    syncActiveUI();
  }

  function syncActiveUI() {
    labelEls.forEach((el, i) => el.classList.toggle('active', i === activeIdx));
    document.querySelectorAll('#i3dBottomBar .i3d-stop').forEach((el, i) => {
      el.classList.toggle('active', i === activeIdx);
    });
  }

  function openDrawer(lm) {
    const pWrap = document.getElementById('i3dDrawerPhotos');
    const P = window.PHOTOS || {};
    pWrap.innerHTML = (lm.photos || []).map(k =>
      P[k] ? `<img src="${P[k]}" alt="${lm.title}" onclick="if(window.openSingleLB) openSingleLB(this.src,'${lm.title}')">` : ''
    ).join('');
    document.getElementById('i3dDrawerTitle').textContent = lm.title;
    document.getElementById('i3dDrawerMeta').textContent = lm.meta;
    document.getElementById('i3dDrawerDesc').textContent = lm.desc;
    const actBtn = document.getElementById('i3dDrawerAction');
    actBtn.textContent = lm.actionLabel;
    actBtn.onclick = lm.action;
    document.getElementById('i3dDrawerMap').href = lm.map;
    document.getElementById('i3dDrawer').classList.add('show');
  }

  function closeDrawer() {
    document.getElementById('i3dDrawer').classList.remove('show');
  }

  function exit3DToClassic(targetTab) {
    closeIsland3D();
    if (window.role === 'grandpa' || window.role === 'grandma') return;
    if (window.role === 'hsingchen' || window.role === 'renchieh') {
      if (window.setTab) window.setTab('missions');
    } else if (window.setTab) {
      window.setTab(targetTab || 'home');
    }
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
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  function animate() {
    if (!isOpen) return;
    rafId = requestAnimationFrame(animate);
    const t = clock.getElapsedTime();

    // Smoothly damp camera & target
    const k = 0.085;
    target.x += (goalTarget.x - target.x) * k;
    target.y += (goalTarget.y - target.y) * k;
    target.z += (goalTarget.z - target.z) * k;
    spherical.theta += (goalSpherical.theta - spherical.theta) * k;
    spherical.phi += (goalSpherical.phi - spherical.phi) * k;
    spherical.radius += (goalSpherical.radius - spherical.radius) * k;
    updateCameraImmediate();

    // Gentle ocean wave shimmer
    if (oceanGeo && oceanBaseZ) {
      const pos = oceanGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i);
        pos.setY(i, oceanBaseZ[i] + Math.sin(t * 1.4 + x * 0.45 + z * 0.35) * 0.08);
      }
      pos.needsUpdate = true;
    }

    // Spin Ferris wheel, drift clouds, orbit plane & boat
    if (ferrisWheel) ferrisWheel.rotation.z = t * 0.35;
    clouds.forEach(c => {
      c.position.x += c.userData.speed * 0.025;
      if (c.position.x > 11) c.position.x = -11;
    });
    if (planeGroup) {
      const ang = t * 0.25;
      planeGroup.position.set(-4.8 + Math.cos(ang) * 3.1, 2.7 + Math.sin(t * 1.2) * 0.12, 4.6 + Math.sin(ang) * 2.2);
      planeGroup.rotation.y = -ang + Math.PI;
    }
    if (boatGroup) {
      const ba = t * 0.18;
      boatGroup.position.set(-3.4 + Math.cos(ba) * 1.6, 0.05 + Math.sin(t * 2.2) * 0.04, -0.7 + Math.sin(ba) * 1.4);
      boatGroup.rotation.y = -ba + Math.PI;
    }

    renderer.render(scene, camera);

    // Update 2D projected floating pill labels
    const wrap = document.getElementById('island3dCanvasWrap');
    const w = wrap.clientWidth || window.innerWidth;
    const h = wrap.clientHeight || window.innerHeight;
    LANDMARKS.forEach((lm, i) => {
      const v = new THREE.Vector3(lm.pos[0], lm.pos[1] + 1.48, lm.pos[2]);
      v.project(camera);
      const el = labelEls[i];
      if (!el) return;
      if (v.z > 1) { el.style.display = 'none'; return; }
      el.style.display = 'flex';
      el.style.left = ((v.x * 0.5 + 0.5) * w) + 'px';
      el.style.top = ((-v.y * 0.5 + 0.5) * h) + 'px';
    });
  }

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
    if (!rafId) animate();
  }

  function closeIsland3D() {
    isOpen = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (overlay) overlay.classList.remove('show');
  }

  window.openIsland3D = openIsland3D;
  window.closeIsland3D = closeIsland3D;
})();
