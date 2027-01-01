// 2027 沖繩全 3D 互動世界 (Three.js r128) — v24 真實海岸線比例版
// 特色：真實經緯度沖繩本島＋獨立古宇利島＋跨海大橋、雙指縮放＋平移偏移、單指旋轉/平移切換、
// 白色 Nissan Serena 8 人座休旅車環島行駛 ＋ 全家 6 位年輕有活力立體人物巡遊 ＋ 華航客機空中盤旋！
(function () {
  let renderer, scene, camera, rafId;
  let seaMesh, cloudGroup, cruiserMesh, serenaMesh, routeCurve;
  let familyWalkers = [];
  let landmarkMeshes = [];
  let spriteMap = {};
  let containerEl = null;
  let isOpen = false;
  let isTouring = false;
  let isFollowingCar = false;
  let tourDay = 1;
  let tourTimer = 0;
  let navMode = 'orbit'; // 'orbit' | 'pan'

  // 平滑球座標攝影機狀態
  const camState = {
    theta: 0.36,
    phi: 0.90,
    radius: 17.5,
    targetTheta: 0.36,
    targetPhi: 0.90,
    targetRadius: 17.5,
    lookAt: null,
    targetLookAt: null
  };

  // 真實經緯度投影之沖繩本島輪廓 (Shape 座標 [x3d, -z3d]，經 rotateX(-PI/2) 後落於 3D (x3d, y, z3d))
  const OKINAWA_MAIN_POLY = [
    [4.43, 6.99], [5.07, 6.08], [4.46, 4.49], [3.25, 2.99], [2.19, 1.76],
    [1.06, 0.88], [-0.15, 0.00], [-0.91, -0.62], [-1.89, -0.88], [-1.74, -1.94],
    [-0.38, -2.52], [-1.29, -2.99], [-2.19, -2.91], [-2.65, -3.96], [-2.49, -4.93],
    [-1.89, -5.28], [-2.42, -5.99], [-3.25, -6.60], [-4.51, -7.04], [-4.61, -6.16],
    [-4.81, -5.46], [-5.28, -4.92], [-4.57, -4.53], [-4.01, -3.78], [-3.36, -2.82],
    [-3.48, -1.76], [-4.05, -0.62], [-3.05, -0.53], [-2.04, 0.35], [-0.83, 1.06],
    [0.08, 1.94], [-0.53, 2.11], [-1.36, 2.99], [-1.62, 3.87], [-0.53, 4.17],
    [0.38, 3.57], [1.66, 3.96], [2.80, 5.37]
  ];

  // 獨立古宇利島真實輪廓
  const KOURI_POLY = [
    [0.72, 4.52], [1.06, 4.40], [1.08, 4.08], [0.76, 3.96], [0.54, 4.22]
  ];

  function panByScreenDelta(dx, dy) {
    if (!camState.targetLookAt) return;
    const panScale = camState.radius * 0.0022;
    const cosT = Math.cos(camState.theta);
    const sinT = Math.sin(camState.theta);
    const moveX = (-dx * cosT - dy * sinT) * panScale;
    const moveZ = (dx * sinT - dy * cosT) * panScale;
    camState.targetLookAt.x = Math.max(-7.5, Math.min(7.5, camState.targetLookAt.x + moveX));
    camState.targetLookAt.z = Math.max(-9.0, Math.min(9.0, camState.targetLookAt.z + moveZ));
  }

  function makeShapeFromPoly(pts) {
    const sh = new THREE.Shape();
    sh.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      sh.lineTo(pts[i][0], pts[i][1]);
    }
    sh.closePath();
    return sh;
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

  function makeLabelSprite(text, bgColor, trophy, scaleW, scaleH) {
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
    sp.scale.set(scaleW || 2.0, scaleH || 0.75, 1);
    return sp;
  }

  // ===== 我們租的白色 Nissan Serena 8 人座休旅車 (3D Q版立體車) =====
  function buildSerenaVan() {
    const g = new THREE.Group();
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.15 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.15, metalness: 0.5 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.6 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.6 });
    const tailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.45 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35 });

    // 車身主體（+Z 為車頭方向，配合 lookAt）
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.20, 0.86), whiteMat);
    lower.position.y = 0.17;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.20, 0.64), whiteMat);
    cabin.position.set(0, 0.35, -0.05);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.405, 0.13, 0.58), glassMat);
    glass.position.set(0, 0.34, -0.03);
    const frontWindshield = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.15, 0.08), glassMat);
    frontWindshield.position.set(0, 0.34, 0.26);
    frontWindshield.rotation.x = -0.25;
    // 車頂藍飾條（行李架感）
    const roofRack = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.03, 0.46), accentMat);
    roofRack.position.set(0, 0.465, -0.06);

    // 頭燈與尾燈
    [-0.14, 0.14].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.03), headMat);
      hl.position.set(lx, 0.19, 0.435);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.03), tailMat);
      tl.position.set(lx, 0.20, -0.435);
      g.add(hl, tl);
    });

    // 四輪
    [[-0.21, 0.26], [0.21, 0.26], [-0.21, -0.26], [0.21, -0.26]].forEach(([wx, wz]) => {
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.06, 12), wheelMat);
      tire.rotation.z = Math.PI / 2;
      tire.position.set(wx, 0.095, wz);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.065, 8), rimMat);
      rim.rotation.z = Math.PI / 2;
      rim.position.set(wx, 0.095, wz);
      g.add(tire, rim);
    });

    g.add(lower, cabin, glass, frontWindshield, roofRack);
    g.scale.set(1.48, 1.48, 1.48);

    // 車頂醒目標牌「🚗 Serena」
    const tag = makeLabelSprite('🚗 Serena', '#0284C7', false, 1.32, 0.48);
    tag.position.set(0, 0.88, 0);
    tag.renderOrder = 12;
    g.add(tag);
    return g;
  }

  // ===== 全家 6 位年輕有活力立體人物（放大 1.5 倍、亮色度假穿搭＋五官墨鏡＋腳底光環＋頭頂名牌） =====
  function buildFamilyCharacter(spec) {
    const g = new THREE.Group();
    const s = (spec.scale || 1.0) * 1.48;
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xfde2c8, roughness: 0.55 });
    const hairMat = new THREE.MeshStandardMaterial({ color: spec.hairColor || 0x1e293b, roughness: 0.65 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: spec.shirtColor, roughness: 0.4 });
    const pantMat = new THREE.MeshStandardMaterial({ color: spec.pantColor || 0x334155, roughness: 0.6 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

    // 腳底白色小光環，讓人物在綠地上超級顯眼
    const footRing = new THREE.Mesh(
      new THREE.RingGeometry(0.16 * s, 0.24 * s, 18),
      new THREE.MeshBasicMaterial({ color: spec.shirtColor, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
    );
    footRing.rotation.x = -Math.PI / 2;
    footRing.position.y = 0.02;
    g.add(footRing);

    // 兩條可擺動的腿＋小白球鞋
    const legGeo = new THREE.CylinderGeometry(0.062 * s, 0.056 * s, 0.28 * s, 8);
    const shoeGeo = new THREE.BoxGeometry(0.09 * s, 0.06 * s, 0.14 * s);
    const legL = new THREE.Group();
    const legLMesh = new THREE.Mesh(legGeo, pantMat);
    legLMesh.position.y = -0.14 * s;
    const shoeL = new THREE.Mesh(shoeGeo, shoeMat);
    shoeL.position.set(0, -0.27 * s, 0.03 * s);
    legL.add(legLMesh, shoeL);
    legL.position.set(-0.08 * s, 0.30 * s, 0);

    const legR = new THREE.Group();
    const legRMesh = new THREE.Mesh(legGeo, pantMat);
    legRMesh.position.y = -0.14 * s;
    const shoeR = new THREE.Mesh(shoeGeo, shoeMat);
    shoeR.position.set(0, -0.27 * s, 0.03 * s);
    legR.add(legRMesh, shoeR);
    legR.position.set(0.08 * s, 0.30 * s, 0);

    // 活力上衣身體
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.125 * s, 0.15 * s, 0.34 * s, 12), shirtMat);
    torso.position.y = 0.46 * s;

    // 兩隻擺動手臂
    const armGeo = new THREE.CylinderGeometry(0.048 * s, 0.044 * s, 0.26 * s, 8);
    const armL = new THREE.Mesh(armGeo, shirtMat);
    armL.position.set(-0.175 * s, 0.46 * s, 0);
    const armR = new THREE.Mesh(armGeo, shirtMat);
    armR.position.set(0.175 * s, 0.46 * s, 0);

    // 頭部＋五官＋年輕時尚髮型
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17 * s, 14, 14), skinMat);
    head.position.y = 0.78 * s;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.178 * s, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    hair.position.y = 0.80 * s;

    // 雙眼或度假太陽眼鏡（+Z 為正面）
    if (spec.shades) {
      const shades = new THREE.Mesh(new THREE.BoxGeometry(0.22 * s, 0.06 * s, 0.05 * s), eyeMat);
      shades.position.set(0, 0.79 * s, 0.15 * s);
      g.add(shades);
    } else {
      [-0.055, 0.055].forEach((ex) => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022 * s, 8, 8), eyeMat);
        eye.position.set(ex * s, 0.79 * s, 0.155 * s);
        g.add(eye);
      });
    }

    // 度假遮陽帽／棒球帽
    if (spec.capColor) {
      const capMat = new THREE.MeshStandardMaterial({ color: spec.capColor, roughness: 0.38 });
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.17 * s, 0.065 * s, 12), capMat);
      cap.position.y = 0.93 * s;
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.22 * s, 0.028 * s, 0.15 * s), capMat);
      brim.position.set(0, 0.91 * s, 0.13 * s);
      g.add(cap, brim);
    }

    g.add(legL, legR, torso, armL, armR, head, hair);

    // 頭頂醒目圓角名牌
    const badge = makeLabelSprite(spec.label, spec.cssColor, false, 1.55, 0.58);
    badge.position.set(0, 1.24 * s + 0.22, 0);
    badge.renderOrder = 11;
    g.add(badge);

    return { group: g, legL, legR, armL, armR, baseY: 0.56, spec };
  }

  function buildHubModel(hubId, colorHex) {
    const g = new THREE.Group();
    const baseMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.15 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.5 });

    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.18, 24), goldMat);
    ring.position.y = 0.09;
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.22, 24), baseMat);
    inner.position.y = 0.11;
    g.add(ring, inner);

    if (hubId === 'airport') {
      const runway = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.06, 0.30), new THREE.MeshStandardMaterial({ color: 0x334155 }));
      runway.position.y = 0.24;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.80, 12), whiteMat);
      body.rotation.z = Math.PI / 2;
      body.position.y = 0.52;
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.86), baseMat);
      wing.position.y = 0.52;
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.26, 4), baseMat);
      tail.position.set(-0.34, 0.68, 0);
      g.add(runway, body, wing, tail);
    } else if (hubId === 'stay_naha') {
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.68, 0.62), whiteMat);
      b1.position.y = 0.52;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.36, 4), baseMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 1.02;
      g.add(b1, roof);
    } else {
      const v1 = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.40, 0.68), whiteMat);
      v1.position.y = 0.40;
      const v2 = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.38, 0.58), whiteMat);
      v2.position.set(0.03, 0.78, 0);
      const topRoof = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.11, 0.68), baseMat);
      topRoof.position.set(0.03, 1.02, 0);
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

    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.58, 0.16, 18), baseMat);
    pad.position.y = 0.08;
    g.add(pad);

    if (dayNum === 1) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.24, 0.80, 12), whiteMat);
      tower.position.y = 0.48;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.19, 0.22, 12), baseMat);
      top.position.y = 0.94;
      g.add(tower, top);
    } else if (dayNum === 2 || dayNum === 5) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.40, 0.56), whiteMat);
      body.position.y = 0.34;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.34, 4), roofMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 0.70;
      g.add(body, roof);
    } else if (dayNum === 4) {
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.58, 0.58), whiteMat);
      b1.position.y = 0.42;
      const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.11, 0.64), baseMat);
      r1.position.y = 0.74;
      g.add(b1, r1);
    } else if (dayNum === 6) {
      const pine = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 14), goldMat);
      pine.scale.set(1, 1.3, 1);
      pine.position.y = 0.50;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.38, 6), greenMat);
      leaf.position.y = 0.98;
      g.add(pine, leaf);
    } else if (dayNum === 7) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.40, 0.07, 10, 20, Math.PI), whiteMat);
      arch.position.y = 0.20;
      const heart = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 14), pinkMat);
      heart.scale.set(1.15, 1.0, 0.7);
      heart.position.set(0, 0.84, 0);
      g.add(arch, heart);
    } else if (dayNum === 8) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 0.50, 8), new THREE.MeshStandardMaterial({ color: 0x78350f }));
      trunk.position.y = 0.38;
      const crown = new THREE.Mesh(new THREE.SphereGeometry(0.40, 14, 14), pinkMat);
      crown.position.y = 0.80;
      g.add(trunk, crown);
    } else if (dayNum === 10) {
      // 殘波岬白色燈塔
      const lt = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.88, 12), whiteMat);
      lt.position.y = 0.56;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.16, 12), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
      cap.position.y = 1.06;
      g.add(lt, cap);
    } else if (dayNum === 11) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.40, 0.06, 10, 24), new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0x7f1d1d, emissiveIntensity: 0.25 }));
      ring.position.y = 0.68;
      g.add(ring);
    } else {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.58, 0.60), whiteMat);
      box.position.y = 0.42;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 12), baseMat);
      cap.position.y = 0.86;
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
    scene.fog = new THREE.FogExp2(0xdbeafe, 0.014);

    camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 140);
    camState.lookAt = new THREE.Vector3(-1.2, 0.4, 0.4);
    camState.targetLookAt = new THREE.Vector3(-1.2, 0.4, 0.4);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x38bdf8, 0.96));
    const sun = new THREE.DirectionalLight(0xfffbeb, 0.96);
    sun.position.set(14, 22, 10);
    scene.add(sun);

    // 沖繩漸層湛藍大海
    const seaGeo = new THREE.PlaneGeometry(84, 84, 36, 36);
    seaGeo.rotateX(-Math.PI / 2);
    const seaMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.28, metalness: 0.12, flatShading: true });
    seaMesh = new THREE.Mesh(seaGeo, seaMat);
    seaMesh.position.y = -0.35;
    scene.add(seaMesh);

    // 真實比例沖繩本島：沙灘外緣層 + 翠綠陸地層
    const islandShape = makeShapeFromPoly(OKINAWA_MAIN_POLY);
    const extrudeSand = new THREE.ExtrudeGeometry(islandShape, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.18, bevelSegments: 2 });
    extrudeSand.rotateX(-Math.PI / 2);
    const sandMesh = new THREE.Mesh(extrudeSand, new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.82 }));
    sandMesh.position.y = -0.16;
    scene.add(sandMesh);

    const extrudeGreen = new THREE.ExtrudeGeometry(islandShape, { depth: 0.26, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.04, bevelSegments: 2 });
    extrudeGreen.rotateX(-Math.PI / 2);
    const greenMesh = new THREE.Mesh(extrudeGreen, new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.75 }));
    greenMesh.position.set(0, 0.20, 0);
    scene.add(greenMesh);

    // 獨立 3D 古宇利島 + 白色古宇利跨海大橋
    const kouriShape = makeShapeFromPoly(KOURI_POLY);
    const kouriSand = new THREE.ExtrudeGeometry(kouriShape, { depth: 0.30, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.10, bevelSegments: 2 });
    kouriSand.rotateX(-Math.PI / 2);
    const kSandMesh = new THREE.Mesh(kouriSand, new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 }));
    kSandMesh.position.y = -0.14;
    const kGreenGeo = new THREE.ExtrudeGeometry(kouriShape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.02, bevelSegments: 2 });
    kGreenGeo.rotateX(-Math.PI / 2);
    const kGreenMesh = new THREE.Mesh(kGreenGeo, new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.75 }));
    kGreenMesh.position.y = 0.20;
    scene.add(kSandMesh, kGreenMesh);

    // 古宇利跨海大橋立體白色橋身（連接屋我地/本部東北岸至古宇利島）
    const bridgeGeo = new THREE.BoxGeometry(0.11, 0.10, 0.72);
    const bridgeMesh = new THREE.Mesh(bridgeGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 }));
    bridgeMesh.position.set(0.60, 0.36, -3.86);
    bridgeMesh.rotation.y = -0.52;
    scene.add(bridgeMesh);

    // 真實地理山脈裝飾（北部山原綠林＋本部半島八重岳櫻花山）
    const hills = [
      [3.3, 0.44, -4.6, 1.0, 0.95, 0x16a34a], // 北部山原國頭森林
      [2.0, 0.44, -3.2, 0.9, 0.85, 0x22c55e], // 大宜味山林
      [-0.85, 0.44, -3.55, 0.62, 0.68, 0xf9a8d4] // 本部半島八重岳寒緋櫻山
    ];
    hills.forEach(([x, y, z, r, h, col]) => {
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), new THREE.MeshStandardMaterial({ color: col, roughness: 0.72 }));
      m.position.set(x, y + h / 2 - 0.08, z);
      scene.add(m);
    });

    // 漂浮白雲
    cloudGroup = new THREE.Group();
    const cMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, transparent: true, opacity: 0.86 });
    [[-6.5, 4.8, -2.5], [5.8, 5.2, 1.0], [-4.8, 5.0, 6.2], [4.5, 4.6, -6.5]].forEach(([x, y, z]) => {
      const cg = new THREE.Group();
      const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 10), cMat);
      const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.48, 10, 10), cMat);
      s2.position.set(0.52, -0.08, 0);
      const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 10), cMat);
      s3.position.set(-0.48, -0.1, 0.1);
      cg.add(s1, s2, s3);
      cg.position.set(x, y, z);
      cloudGroup.add(cg);
    });
    scene.add(cloudGroup);

    // 建立 Day 1–11 全部 11 個立體地標與真實公路路線
    const D = window.OKINAWA_DATA;
    const coords = D.games.mapCoords;
    const routePts = [];
    landmarkMeshes = [];
    spriteMap = {};

    D.itineraryNodes.forEach((node) => {
      const c = coords[node.day];
      if (!c || !c.z3d) return;
      const [x, z] = c.z3d;
      const y = 0.50;
      routePts.push(new THREE.Vector3(x, y + 0.08, z));

      const colorHex = c.zone === 'naha' ? 0x0ea5e9 : c.zone === 'onna' ? 0x10b981 : 0xf59e0b;
      const colorCss = c.zone === 'naha' ? '#0EA5E9' : c.zone === 'onna' ? '#10B981' : '#F59E0B';
      const lm = buildLandmarkModel(node.day, colorHex);
      lm.position.set(x, y, z);
      lm.userData = { day: node.day };

      const hitSphere = new THREE.Mesh(
        new THREE.SphereGeometry(1.05, 10, 10),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitSphere.position.y = 0.65;
      hitSphere.userData = { day: node.day };
      lm.add(hitSphere);
      landmarkMeshes.push(hitSphere);

      const labelTxt = node.day === 3 ? 'D3(Day1)' : `D${node.day} ${node.shortDate.split(' ')[0]}`;
      const sp = makeLabelSprite(labelTxt, colorCss, false, 1.95, 0.72);
      sp.position.set(0, 1.75, 0);
      sp.userData = { day: node.day };
      lm.add(sp);
      landmarkMeshes.push(sp);
      spriteMap[node.day] = { sprite: sp, text: labelTxt, colorCss };

      scene.add(lm);
    });

    // 建立常駐「✈️ 那霸機場」、「🏠 壺屋住宿」、「🏡 恩納別墅」3 大地標點
    (D.games.mapHubs || []).forEach((hub) => {
      if (!hub.z3d) return;
      const [hx, hz] = hub.z3d;
      const hy = 0.50;
      const colInt = parseInt(hub.color.replace('#', '0x'), 16);
      const hm = buildHubModel(hub.id, colInt);
      hm.position.set(hx, hy, hz);
      hm.userData = { hubId: hub.id };

      const hit = new THREE.Mesh(
        new THREE.SphereGeometry(1.15, 10, 10),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.y = 0.70;
      hit.userData = { hubId: hub.id };
      hm.add(hit);
      landmarkMeshes.push(hit);

      const sp = makeLabelSprite(`${hub.icon} ${hub.shortLabel}`, hub.color, false, 2.25, 0.80);
      sp.position.set(0, 1.98, 0);
      sp.userData = { hubId: hub.id };
      hm.add(sp);
      landmarkMeshes.push(sp);

      scene.add(hm);
    });

    // 3D 發光自駕公路路徑
    routeCurve = new THREE.CatmullRomCurve3(routePts, true);
    const tubeGeo = new THREE.TubeGeometry(routeCurve, 96, 0.065, 8, false);
    const tubeMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.3 });
    scene.add(new THREE.Mesh(tubeGeo, tubeMat));

    // 我們租的白色 Nissan Serena 8 人座休旅車沿路線環島行駛！
    serenaMesh = buildSerenaVan();
    scene.add(serenaMesh);

    // 全家 6 位年輕有活力立體小人物沿島上公路與景點熱鬧巡遊！
    const familySpecs = [
      { id: 'dad',       label: '爸爸', cssColor: '#0EA5E9', shirtColor: 0x0ea5e9, pantColor: 0x1e3a8a, hairColor: 0x1e293b, shades: true,  scale: 1.02, offset: 0.05, speed: 0.020, sideOff: 0.22 },
      { id: 'mom',       label: '媽媽', cssColor: '#F43F5E', shirtColor: 0xf43f5e, pantColor: 0x334155, hairColor: 0x271912, shades: true,  scale: 0.96, offset: 0.21, speed: 0.020, sideOff: -0.22 },
      { id: 'grandpa',   label: '阿公', cssColor: '#0F766E', shirtColor: 0x0f766e, pantColor: 0x1e293b, hairColor: 0x1f2937, shades: true,  capColor: 0x14b8a6, scale: 1.00, offset: 0.38, speed: 0.019, sideOff: 0.22 },
      { id: 'grandma',   label: '阿嬤', cssColor: '#D97706', shirtColor: 0xf59e0b, pantColor: 0x475569, hairColor: 0x292524, shades: false, capColor: 0xfb7185, scale: 0.95, offset: 0.54, speed: 0.019, sideOff: -0.22 },
      { id: 'hsingchen', label: '星晨', cssColor: '#7C3AED', shirtColor: 0x8b5cf6, pantColor: 0x312e81, hairColor: 0x1e293b, capColor: 0xf472b6, scale: 0.86, offset: 0.71, speed: 0.023, sideOff: 0.20 },
      { id: 'renchieh',  label: '仁傑', cssColor: '#0284C7', shirtColor: 0x38bdf8, pantColor: 0x0f172a, hairColor: 0x1e293b, capColor: 0xfacc15, scale: 0.78, offset: 0.86, speed: 0.024, sideOff: -0.20 }
    ];
    familyWalkers = familySpecs.map((sp) => {
      const ch = buildFamilyCharacter(sp);
      scene.add(ch.group);
      return ch;
    });

    // 高空盤旋的華航白色小客機
    cruiserMesh = new THREE.Group();
    const fuse = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.72, 10), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    fuse.rotation.x = Math.PI / 2;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.04, 0.20), new THREE.MeshStandardMaterial({ color: 0xf43f5e }));
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.20, 0.16), new THREE.MeshStandardMaterial({ color: 0xf43f5e }));
    tailFin.position.set(0, 0.10, -0.26);
    cruiserMesh.add(fuse, wing, tailFin);
    scene.add(cruiserMesh);

    bindTouchAndMouse(renderer.domElement);
  }

  function bindTouchAndMouse(dom) {
    const raycaster = new THREE.Raycaster();
    const ptr = new THREE.Vector2();
    let dragging = false;
    let panDragging = false;
    let lastX = 0, lastY = 0, moved = 0;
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
      isFollowingCar = false;
      lastX = e.clientX;
      lastY = e.clientY;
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
        camState.targetPhi = Math.max(0.32, Math.min(1.28, camState.targetPhi - dy * 0.007));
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

    // 手機雙指同時支援「縮放」＋「平移偏移」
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
          camState.targetRadius = Math.max(6.2, Math.min(28, camState.targetRadius - (d - pinchDist) * 0.04));
          panByScreenDelta(midX - pinchMidX, midY - pinchMidY);
        }
        pinchDist = d;
        pinchMidX = midX;
        pinchMidY = midY;
      }
    }, { passive: true });

    dom.addEventListener('wheel', (e) => {
      e.preventDefault();
      camState.targetRadius = Math.max(6.2, Math.min(28, camState.targetRadius + e.deltaY * 0.012));
    }, { passive: false });
  }

  function animate(t) {
    if (!isOpen) return;
    rafId = requestAnimationFrame(animate);
    const sec = (t || 0) * 0.001;

    if (seaMesh) seaMesh.position.y = -0.35 + Math.sin(sec * 1.4) * 0.05;
    if (cloudGroup) cloudGroup.position.x = Math.sin(sec * 0.2) * 1.2;

    // 1. 白色 Nissan Serena 8 人座休旅車沿著沖繩 11 天路線順暢奔馳
    if (routeCurve && serenaMesh) {
      const uCar = (sec * 0.030) % 1;
      const pCar = routeCurve.getPointAt(uCar);
      const pNext = routeCurve.getPointAt((uCar + 0.012) % 1);
      serenaMesh.position.set(pCar.x, 0.56 + Math.abs(Math.sin(sec * 10)) * 0.02, pCar.z);
      serenaMesh.lookAt(pNext.x, 0.56, pNext.z);
      if (isFollowingCar && camState.targetLookAt) {
        camState.targetLookAt.set(pCar.x, 0.85, pCar.z);
        camState.targetRadius = 6.8;
        camState.targetPhi = 0.82;
      }
    }

    // 2. 全家 6 位年輕有活力立體小人物沿路線跑跳漫步
    if (routeCurve && familyWalkers.length) {
      familyWalkers.forEach((w, idx) => {
        const sp = w.spec;
        const u = (sp.offset + sec * sp.speed) % 1;
        const p = routeCurve.getPointAt(u);
        const pn = routeCurve.getPointAt((u + 0.01) % 1);
        const dirX = pn.x - p.x;
        const dirZ = pn.z - p.z;
        const len = Math.hypot(dirX, dirZ) || 1;
        const perpX = (-dirZ / len) * sp.sideOff;
        const perpZ = (dirX / len) * sp.sideOff;
        const stepPhase = sec * 8.5 + idx * 1.3;
        const bounce = Math.abs(Math.sin(stepPhase)) * 0.11;

        w.group.position.set(p.x + perpX, 0.56 + bounce, p.z + perpZ);
        w.group.lookAt(pn.x + perpX, 0.56 + bounce, pn.z + perpZ);

        // 輕快手腳擺動
        const swing = Math.sin(stepPhase) * 0.62;
        w.legL.rotation.x = swing;
        w.legR.rotation.x = -swing;
        w.armL.rotation.x = -swing * 0.9;
        w.armR.rotation.x = swing * 0.9;
      });
    }

    // 3. 華航客機高空盤旋巡航
    if (cruiserMesh) {
      const ang = sec * 0.28;
      const ax = -1.2 + Math.cos(ang) * 4.4;
      const az = 0.2 + Math.sin(ang) * 6.0;
      const nx = -1.2 + Math.cos(ang + 0.05) * 4.4;
      const nz = 0.2 + Math.sin(ang + 0.05) * 6.0;
      cruiserMesh.position.set(ax, 3.25 + Math.sin(sec * 2.2) * 0.14, az);
      cruiserMesh.lookAt(nx, 3.25, nz);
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
      isFollowingCar = false;
      camState.targetTheta = 0.36;
      camState.targetPhi = 0.90;
      camState.targetRadius = 17.5;
      if (camState.targetLookAt) camState.targetLookAt.set(-1.2, 0.4, 0.4);
    },
    focusDay(dayNum) {
      isFollowingCar = false;
      const c = window.OKINAWA_DATA && window.OKINAWA_DATA.games.mapCoords[dayNum];
      if (!c || !c.z3d || !camState.targetLookAt) return;
      camState.targetLookAt.set(c.z3d[0], 0.65, c.z3d[1]);
      camState.targetRadius = 9.2;
      camState.targetPhi = 0.80;
    },
    focusHub(hubId) {
      isFollowingCar = false;
      const hubs = (window.OKINAWA_DATA && window.OKINAWA_DATA.games.mapHubs) || [];
      const h = hubs.find((x) => x.id === hubId);
      if (!h || !h.z3d || !camState.targetLookAt) return;
      camState.targetLookAt.set(h.z3d[0], 0.70, h.z3d[1]);
      camState.targetRadius = 9.0;
      camState.targetPhi = 0.78;
    },
    toggleFollowCar() {
      isTouring = false;
      isFollowingCar = !isFollowingCar;
      return isFollowingCar;
    },
    toggleTour() {
      isFollowingCar = false;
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
        const sp = makeLabelSprite(item.text, item.colorCss, won, 1.95, 0.72);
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
