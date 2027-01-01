// 2027 沖繩全 3D 互動世界 (Three.js r128)
// 修復觸控錨點、1 指旋轉 + 2 指縮放、點擊/拖曳精準分離、鏡頭平滑飛往 Day 1–11 立體地標、點哪裡就彈窗！
(function () {
  let renderer, scene, camera, rafId;
  let seaMesh, cloudGroup, cruiserMesh, routeCurve;
  let landmarkMeshes = [];
  let spriteMap = {};
  let containerEl = null;
  let isOpen = false;
  let isTouring = false;
  let tourDay = 1;
  let tourTimer = 0;
  let navMode = 'orbit'; // 'orbit' | 'pan' (單指模式切換；雙指恆支援縮放＋平移偏移)

  function panByScreenDelta(dx, dy) {
    if (!camState.targetLookAt) return;
    // 依據攝影機水平旋轉角 theta，將螢幕橫向/縱向拖曳換算成世界座標 XZ 平面偏移
    const panScale = camState.radius * 0.0022;
    const cosT = Math.cos(camState.theta);
    const sinT = Math.sin(camState.theta);
    // 螢幕右方 = (cosT, 0, -sinT)；螢幕上方(往前) = (-sinT, 0, -cosT)
    const moveX = (-dx * cosT - dy * sinT) * panScale;
    const moveZ = (dx * sinT - dy * cosT) * panScale;
    camState.targetLookAt.x = Math.max(-6.5, Math.min(6.5, camState.targetLookAt.x + moveX));
    camState.targetLookAt.z = Math.max(-8.5, Math.min(8.5, camState.targetLookAt.z + moveZ));
  }

  // 平滑球座標攝影機狀態
  const camState = {
    theta: 0.42,
    phi: 0.92,
    radius: 16.5,
    targetTheta: 0.42,
    targetPhi: 0.92,
    targetRadius: 16.5,
    lookAt: null,
    targetLookAt: null
  };

  function makeLabelSprite(text, bgColor, trophy) {
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 96;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 256, 96);
    ctx.fillStyle = trophy ? '#10B981' : bgColor;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 6;
    roundRect(ctx, 14, 14, 228, 66, 33);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 32px -apple-system, BlinkMacSystemFont, "PingFang TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((trophy ? '★ ' : '') + text, 128, 49);
    const tex = new THREE.CanvasTexture(cv);
    tex.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(2.1, 0.78, 1);
    return sp;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function buildHubModel(hubId, colorHex) {
    const g = new THREE.Group();
    const baseMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.15 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.5 });

    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.88, 0.2, 24), goldMat);
    ring.position.y = 0.1;
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.24, 24), baseMat);
    inner.position.y = 0.12;
    g.add(ring, inner);

    if (hubId === 'airport') {
      // 機場跑道＋立體客機
      const runway = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 0.32), new THREE.MeshStandardMaterial({ color: 0x334155 }));
      runway.position.y = 0.26;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.85, 12), whiteMat);
      body.rotation.z = Math.PI / 2;
      body.position.y = 0.56;
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.92), baseMat);
      wing.position.y = 0.56;
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 4), baseMat);
      tail.position.set(-0.36, 0.72, 0);
      g.add(runway, body, wing, tail);
    } else if (hubId === 'stay_naha') {
      // 那霸壺屋雙層商店街民宿
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.72, 0.68), whiteMat);
      b1.position.y = 0.56;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.64, 0.4, 4), baseMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 1.1;
      g.add(b1, roof);
    } else {
      // 恩納 Blooming Season 海邊雙層獨棟別墅
      const v1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.44, 0.74), whiteMat);
      v1.position.y = 0.44;
      const v2 = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.42, 0.64), whiteMat);
      v2.position.set(0.04, 0.86, 0);
      const topRoof = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.12, 0.74), baseMat);
      topRoof.position.set(0.04, 1.12, 0);
      g.add(v1, v2, topRoof);
    }
    return g;
  }

  function buildLandmarkModel(dayNum, colorHex) {
    const g = new THREE.Group();
    const baseMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.45, metalness: 0.1 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xd9480f, roughness: 0.6 });
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.65 });
    const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.6 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.4 });

    // 地標圓形基座
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.18, 20), baseMat);
    pad.position.y = 0.09;
    g.add(pad);

    if (dayNum === 1) {
      // 那霸機場塔台
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.9, 12), whiteMat);
      tower.position.y = 0.55;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.22, 0.26, 12), baseMat);
      top.position.y = 1.05;
      g.add(tower, top);
    } else if (dayNum === 2 || dayNum === 5) {
      // 壺屋 / 琉球村紅瓦古民家
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 0.65), whiteMat);
      body.position.y = 0.38;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.38, 4), roofMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 0.78;
      g.add(body, roof);
    } else if (dayNum === 4) {
      // Blooming Season 雙層海邊白別墅
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.68, 0.65), whiteMat);
      b1.position.y = 0.48;
      const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 0.72), baseMat);
      r1.position.y = 0.85;
      g.add(b1, r1);
    } else if (dayNum === 6) {
      // 名護鳳梨＋恐龍森林
      const pine = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 14), goldMat);
      pine.scale.set(1, 1.3, 1);
      pine.position.y = 0.55;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.42, 6), greenMat);
      leaf.position.y = 1.1;
      g.add(pine, leaf);
    } else if (dayNum === 7) {
      // 古宇利跨海大橋白拱橋＋心型岩
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.08, 10, 20, Math.PI), whiteMat);
      arch.position.y = 0.22;
      const heart = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 14), pinkMat);
      heart.scale.set(1.15, 1.0, 0.7);
      heart.position.set(0, 0.92, 0);
      g.add(arch, heart);
    } else if (dayNum === 8) {
      // 海洋博＋八重岳櫻花樹
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.55, 8), new THREE.MeshStandardMaterial({ color: 0x78350f }));
      trunk.position.y = 0.42;
      const crown = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 14), pinkMat);
      crown.position.y = 0.88;
      g.add(trunk, crown);
    } else if (dayNum === 11) {
      // 美國村摩天輪造型
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.07, 10, 24), new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0x7f1d1d, emissiveIntensity: 0.25 }));
      ring.position.y = 0.75;
      g.add(ring);
    } else {
      // 現代商場／地標柱
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.65, 0.68), whiteMat);
      box.position.y = 0.46;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), baseMat);
      cap.position.y = 0.94;
      g.add(box, cap);
    }
    return g;
  }

  function initScene(container) {
    containerEl = container;
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.setClearColor(0xbae6fd, 1);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xdbeafe, 0.016);

    camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 120);
    camState.lookAt = new THREE.Vector3(0, 0.4, 0);
    camState.targetLookAt = new THREE.Vector3(0, 0.4, 0);

    // 明亮沖繩陽光照明
    scene.add(new THREE.HemisphereLight(0xffffff, 0x38bdf8, 0.95));
    const sun = new THREE.DirectionalLight(0xfffbeb, 0.95);
    sun.position.set(12, 20, 10);
    scene.add(sun);

    // 波浪大海
    const seaGeo = new THREE.PlaneGeometry(70, 70, 36, 36);
    seaGeo.rotateX(-Math.PI / 2);
    const seaMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.28, metalness: 0.12, flatShading: true });
    seaMesh = new THREE.Mesh(seaGeo, seaMat);
    seaMesh.position.y = -0.35;
    scene.add(seaMesh);

    // 珊瑚礁淺海光圈
    const reef = new THREE.Mesh(
      new THREE.CylinderGeometry(7.2, 8.2, 0.12, 32),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4, transparent: true, opacity: 0.65 })
    );
    reef.scale.set(0.75, 1, 1.25);
    reef.position.set(0.2, -0.22, 0);
    scene.add(reef);

    // 沖繩本島立體地形（分區層疊：沙灘底＋翠綠山丘＋北部山原叢林＋八重岳櫻花坡）
    const islandShape = new THREE.Shape();
    islandShape.moveTo(-2.2, -6.5);
    islandShape.bezierCurveTo(-3.6, -5.2, -3.2, -2.0, -1.6, 0.5);
    islandShape.bezierCurveTo(-2.4, 2.2, -1.2, 4.6, 1.2, 6.8);
    islandShape.bezierCurveTo(3.4, 7.6, 4.5, 5.4, 3.6, 3.2);
    islandShape.bezierCurveTo(2.4, 1.0, 1.6, -1.2, 1.4, -3.6);
    islandShape.bezierCurveTo(1.2, -5.8, -0.8, -7.2, -2.2, -6.5);

    const extrudeSand = new THREE.ExtrudeGeometry(islandShape, { depth: 0.35, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.22, bevelSegments: 3 });
    extrudeSand.rotateX(-Math.PI / 2);
    const sandMesh = new THREE.Mesh(extrudeSand, new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 }));
    sandMesh.position.y = -0.15;
    scene.add(sandMesh);

    const extrudeGreen = new THREE.ExtrudeGeometry(islandShape, { depth: 0.28, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 2 });
    extrudeGreen.rotateX(-Math.PI / 2);
    const greenMesh = new THREE.Mesh(extrudeGreen, new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.75 }));
    greenMesh.scale.set(0.88, 1, 0.91);
    greenMesh.position.set(0.06, 0.22, 0);
    scene.add(greenMesh);

    // 北部山原小山丘裝飾
    const hills = [
      [1.8, 0.45, -4.8, 1.3, 0.9, 0x22c55e],
      [0.6, 0.45, -5.3, 1.1, 0.8, 0xf9a8d4], // 八重岳櫻花山
      [2.6, 0.45, -5.6, 1.2, 1.0, 0x16a34a]  // 北部山原綠林
    ];
    hills.forEach(([x, y, z, r, h, col]) => {
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), new THREE.MeshStandardMaterial({ color: col, roughness: 0.7 }));
      m.position.set(x, y + h / 2 - 0.1, z);
      scene.add(m);
    });

    // 漂浮白雲
    cloudGroup = new THREE.Group();
    const cMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, transparent: true, opacity: 0.88 });
    [[-6, 4.8, -3], [5.5, 5.2, 1.5], [-4.5, 5.0, 5.5], [4.2, 4.6, -6.2]].forEach(([x, y, z]) => {
      const cg = new THREE.Group();
      const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 10), cMat);
      const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 10), cMat);
      s2.position.set(0.55, -0.08, 0);
      const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 10), cMat);
      s3.position.set(-0.5, -0.1, 0.1);
      cg.add(s1, s2, s3);
      cg.position.set(x, y, z);
      cloudGroup.add(cg);
    });
    scene.add(cloudGroup);

    // 建立 Day 1–11 全部 11 個立體地標與 3D 路線
    const D = window.OKINAWA_DATA;
    const coords = D.games.mapCoords;
    const routePts = [];
    landmarkMeshes = [];
    spriteMap = {};

    D.itineraryNodes.forEach((node) => {
      const c = coords[node.day];
      if (!c || !c.z3d) return;
      const [x, z] = c.z3d;
      const y = 0.55;
      routePts.push(new THREE.Vector3(x, y + 0.2, z));

      const colorHex = c.zone === 'naha' ? 0x0ea5e9 : c.zone === 'onna' ? 0x10b981 : 0xf59e0b;
      const colorCss = c.zone === 'naha' ? '#0EA5E9' : c.zone === 'onna' ? '#10B981' : '#F59E0B';
      const lm = buildLandmarkModel(node.day, colorHex);
      lm.position.set(x, y, z);
      lm.userData = { day: node.day };

      // 隱形放大點擊判定球（手機手指超好點！）
      const hitSphere = new THREE.Mesh(
        new THREE.SphereGeometry(1.15, 10, 10),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitSphere.position.y = 0.7;
      hitSphere.userData = { day: node.day };
      lm.add(hitSphere);
      landmarkMeshes.push(hitSphere);

      const sp = makeLabelSprite(`D${node.day} ${node.shortDate}`, colorCss, false);
      sp.position.set(0, 1.85, 0);
      sp.userData = { day: node.day };
      lm.add(sp);
      landmarkMeshes.push(sp);
      spriteMap[node.day] = { sprite: sp, text: `D${node.day} ${node.shortDate}`, colorCss };

      scene.add(lm);
    });

    // 建立常駐「✈️ 那霸機場」、「🏠 壺屋住宿」、「🏡 恩納別墅」3 大地標點
    (D.games.mapHubs || []).forEach((hub) => {
      if (!hub.z3d) return;
      const [hx, hz] = hub.z3d;
      const hy = 0.55;
      const colInt = parseInt(hub.color.replace('#', '0x'), 16);
      const hm = buildHubModel(hub.id, colInt);
      hm.position.set(hx, hy, hz);
      hm.userData = { hubId: hub.id };

      const hit = new THREE.Mesh(
        new THREE.SphereGeometry(1.25, 10, 10),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.y = 0.75;
      hit.userData = { hubId: hub.id };
      hm.add(hit);
      landmarkMeshes.push(hit);

      const sp = makeLabelSprite(`${hub.icon} ${hub.shortLabel}`, hub.color, false);
      sp.scale.set(2.35, 0.86, 1);
      sp.position.set(0, 2.05, 0);
      sp.userData = { hubId: hub.id };
      hm.add(sp);
      landmarkMeshes.push(sp);

      scene.add(hm);
    });

    // 3D 發光旅行路徑
    routeCurve = new THREE.CatmullRomCurve3(routePts);
    const tubeGeo = new THREE.TubeGeometry(routeCurve, 80, 0.08, 8, false);
    const tubeMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.35 });
    scene.add(new THREE.Mesh(tubeGeo, tubeMat));

    // 沿路線巡航的白色小飛機／小車
    cruiserMesh = new THREE.Group();
    const fuse = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.72, 8), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    fuse.rotation.x = Math.PI / 2;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.05, 0.22), new THREE.MeshStandardMaterial({ color: 0xf43f5e }));
    cruiserMesh.add(fuse, wing);
    scene.add(cruiserMesh);

    bindTouchAndMouse(renderer.domElement);
  }

  function bindTouchAndMouse(dom) {
    const raycaster = new THREE.Raycaster();
    const ptr = new THREE.Vector2();
    let dragging = false;
    let panDragging = false;
    let startX = 0, startY = 0, lastX = 0, lastY = 0, moved = 0;
    let pinchDist = 0;
    let pinchMidX = 0, pinchMidY = 0;

    dom.addEventListener('contextmenu', (e) => e.preventDefault());

    function handlePick(clientX, clientY) {
      const rect = dom.getBoundingClientRect();
      ptr.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ptr.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ptr, camera);
      const hits = raycaster.intersectObjects(landmarkMeshes, false);
      if (hits.length > 0) {
        const ud = hits[0].object.userData || {};
        if (ud.hubId) {
          isTouring = false;
          window.Island3D.focusHub(ud.hubId);
          if (typeof window.onIsland3DSelectHub === 'function') {
            window.onIsland3DSelectHub(ud.hubId);
          }
          return;
        }
        const dayNum = ud.day;
        if (dayNum) {
          isTouring = false;
          window.Island3D.focusDay(dayNum);
          if (typeof window.onIsland3DSelectDay === 'function') {
            window.onIsland3DSelectDay(dayNum);
          }
        }
      }
    }

    dom.addEventListener('pointerdown', (e) => {
      if (e.isPrimary === false) return;
      dragging = true;
      panDragging = (navMode === 'pan') || (e.button === 2) || (e.button === 1) || e.shiftKey;
      isTouring = false;
      startX = lastX = e.clientX;
      startY = lastY = e.clientY;
      moved = 0;
    });
    dom.addEventListener('pointermove', (e) => {
      if (!dragging || e.isPrimary === false) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      moved += Math.hypot(dx, dy);
      lastX = e.clientX;
      lastY = e.clientY;
      if (panDragging) {
        panByScreenDelta(dx, dy);
      } else {
        camState.targetTheta -= dx * 0.0085;
        camState.targetPhi = Math.max(0.36, Math.min(1.25, camState.targetPhi - dy * 0.007));
      }
    });
    dom.addEventListener('pointerup', (e) => {
      if (!dragging || e.isPrimary === false) return;
      dragging = false;
      panDragging = false;
      if (moved < 10) handlePick(e.clientX, e.clientY);
    });
    dom.addEventListener('pointercancel', () => {
      dragging = false;
      panDragging = false;
    });

    // 雙指同時支援「縮放」＋「平移偏移」（iOS / Android）
    dom.addEventListener('touchstart', (e) => {
      if (e.touches.length === 2) {
        dragging = false;
        panDragging = false;
        isTouring = false;
        pinchDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        pinchMidX = (e.touches[0].clientX + e.touches[1].clientX) * 0.5;
        pinchMidY = (e.touches[0].clientY + e.touches[1].clientY) * 0.5;
      }
    }, { passive: true });
    dom.addEventListener('touchmove', (e) => {
      if (e.touches.length === 2) {
        const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        const midX = (e.touches[0].clientX + e.touches[1].clientX) * 0.5;
        const midY = (e.touches[0].clientY + e.touches[1].clientY) * 0.5;
        if (pinchDist > 0) {
          camState.targetRadius = Math.max(6.5, Math.min(26, camState.targetRadius - (d - pinchDist) * 0.04));
          panByScreenDelta(midX - pinchMidX, midY - pinchMidY);
        }
        pinchDist = d;
        pinchMidX = midX;
        pinchMidY = midY;
      }
    }, { passive: true });

    dom.addEventListener('wheel', (e) => {
      e.preventDefault();
      camState.targetRadius = Math.max(6.5, Math.min(26, camState.targetRadius + e.deltaY * 0.012));
    }, { passive: false });
  }

  function animate(t) {
    if (!isOpen) return;
    rafId = requestAnimationFrame(animate);
    const sec = (t || 0) * 0.001;

    // 海浪微動
    if (seaMesh) seaMesh.position.y = -0.35 + Math.sin(sec * 1.4) * 0.05;
    if (cloudGroup) cloudGroup.position.x = Math.sin(sec * 0.2) * 1.2;

    // 飛機沿 11 天路線飛行
    if (routeCurve && cruiserMesh) {
      const u = (sec * 0.045) % 1;
      const pos = routeCurve.getPointAt(u);
      const next = routeCurve.getPointAt((u + 0.01) % 1);
      cruiserMesh.position.set(pos.x, pos.y + 0.75 + Math.sin(sec * 3) * 0.08, pos.z);
      cruiserMesh.lookAt(next.x, next.y + 0.75, next.z);
    }

    // 自動巡航模式
    if (isTouring) {
      tourTimer += 0.016;
      if (tourTimer > 2.8) {
        tourTimer = 0;
        tourDay = (tourDay % 11) + 1;
        window.Island3D.focusDay(tourDay);
      }
    }

    // 攝影機平滑插值
    camState.theta += (camState.targetTheta - camState.theta) * 0.1;
    camState.phi += (camState.targetPhi - camState.phi) * 0.1;
    camState.radius += (camState.targetRadius - camState.radius) * 0.1;
    camState.lookAt.lerp(camState.targetLookAt, 0.1);

    const sx = Math.sin(camState.phi) * Math.sin(camState.theta) * camState.radius;
    const sy = Math.cos(camState.phi) * camState.radius;
    const sz = Math.sin(camState.phi) * Math.cos(camState.theta) * camState.radius;
    camera.position.set(camState.lookAt.x + sx, camState.lookAt.y + sy, camState.lookAt.z + sz);
    camera.lookAt(camState.lookAt);

    renderer.render(scene, camera);
  }

  window.Island3D = {
    open(container, trophies) {
      if (!window.THREE) {
        container.innerHTML = '<div style="padding:30px;text-align:center;color:#fff;">3D 引擎載入中，請稍候重試...</div>';
        return;
      }
      if (!renderer) initScene(container);
      else if (renderer.domElement.parentNode !== container) {
        container.innerHTML = '';
        container.appendChild(renderer.domElement);
      }
      this.updateTrophies(trophies || []);
      this.resize();
      isOpen = true;
      cancelAnimationFrame(rafId);
      animate(0);
    },
    close() {
      isOpen = false;
      isTouring = false;
      cancelAnimationFrame(rafId);
    },
    resize() {
      if (!renderer || !camera || !containerEl) return;
      const w = containerEl.clientWidth || window.innerWidth;
      const h = containerEl.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    },
    resetView() {
      isTouring = false;
      camState.targetTheta = 0.42;
      camState.targetPhi = 0.92;
      camState.targetRadius = 16.5;
      if (camState.targetLookAt) camState.targetLookAt.set(0, 0.4, 0);
    },
    focusDay(dayNum) {
      const c = window.OKINAWA_DATA && window.OKINAWA_DATA.games.mapCoords[dayNum];
      if (!c || !c.z3d || !camState.targetLookAt) return;
      camState.targetLookAt.set(c.z3d[0], 0.7, c.z3d[1]);
      camState.targetRadius = 9.5;
      camState.targetPhi = 0.82;
    },
    focusHub(hubId) {
      const hubs = (window.OKINAWA_DATA && window.OKINAWA_DATA.games.mapHubs) || [];
      const h = hubs.find((x) => x.id === hubId);
      if (!h || !h.z3d || !camState.targetLookAt) return;
      camState.targetLookAt.set(h.z3d[0], 0.75, h.z3d[1]);
      camState.targetRadius = 9.2;
      camState.targetPhi = 0.8;
    },
    toggleTour() {
      isTouring = !isTouring;
      tourTimer = 2.6;
      return isTouring;
    },
    toggleNavMode() {
      navMode = (navMode === 'orbit') ? 'pan' : 'orbit';
      return navMode;
    },
    setNavMode(mode) {
      navMode = (mode === 'pan') ? 'pan' : 'orbit';
      return navMode;
    },
    getNavMode() {
      return navMode;
    },
    updateTrophies(trophies) {
      const set = new Set(trophies || []);
      Object.keys(spriteMap).forEach((d) => {
        const item = spriteMap[d];
        const won = set.has(Number(d));
        const sp = makeLabelSprite(item.text, item.colorCss, won);
        item.sprite.material.map.dispose();
        item.sprite.material.map = sp.material.map;
        item.sprite.material.needsUpdate = true;
      });
    }
  };

  window.addEventListener('resize', () => {
    if (isOpen) window.Island3D.resize();
  });
})();
