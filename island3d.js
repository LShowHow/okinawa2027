// 2027 沖繩全 3D 互動世界 (Three.js r128) — v27 開闊大世界＋三段鏡頭 LOD＋滑鼠 Hover 版
// 特色：2.6 倍開闊真實海岸線沖繩本島＋獨立古宇利島＋跨海大橋、
// 遠景（大區大標＋1–11 小編號球）→ 中景（D1–D11 詳標＋Serena）→ 近景（斜上方低空看微縮 6 位小人與名牌）、
// 雙指縮放＋平移偏移、單指旋轉/平移切換、滑鼠移過地標浮起高亮！
(function () {
  const WORLD_SCALE = 2.6;
  let renderer, scene, camera, rafId;
  let seaMesh, cloudGroup, cruiserMesh, serenaMesh, serenaTag, routeCurve;
  let familyWalkers = [];
  let landmarkMeshes = [];
  let hoverTargets = [];
  let hoveredGroup = null;
  let dayEntries = [];
  let hubEntries = [];
  let zoneBanners = [];
  let spriteMap = {};
  let containerEl = null;
  let isOpen = false;
  let isTouring = false;
  let isFollowingCar = false;
  let tourDay = 1;
  let tourTimer = 0;
  let navMode = 'orbit'; // 'orbit' | 'pan'

  const DEFAULT_LOOK = [-1.2 * WORLD_SCALE, 0.4, 0.35 * WORLD_SCALE];
  const DEFAULT_RADIUS = 41.5;

  // 平滑球座標攝影機狀態
  const camState = {
    theta: 0.36,
    phi: 0.86,
    radius: DEFAULT_RADIUS,
    targetTheta: 0.36,
    targetPhi: 0.86,
    targetRadius: DEFAULT_RADIUS,
    lookAt: null,
    targetLookAt: null
  };

  // 真實經緯度投影之沖繩本島輪廓（乘以 WORLD_SCALE 展開成開闊大世界）
  const OKINAWA_MAIN_POLY = [
    [4.43, 6.99], [5.07, 6.08], [4.46, 4.49], [3.25, 2.99], [2.19, 1.76],
    [1.06, 0.88], [-0.15, 0.00], [-0.91, -0.62], [-1.89, -0.88], [-1.74, -1.94],
    [-0.38, -2.52], [-1.29, -2.99], [-2.19, -2.91], [-2.65, -3.96], [-2.49, -4.93],
    [-1.89, -5.28], [-2.42, -5.99], [-3.25, -6.60], [-4.51, -7.04], [-4.61, -6.16],
    [-4.81, -5.46], [-5.28, -4.92], [-4.57, -4.53], [-4.01, -3.78], [-3.36, -2.82],
    [-3.48, -1.76], [-4.05, -0.62], [-3.05, -0.53], [-2.04, 0.35], [-0.83, 1.06],
    [0.08, 1.94], [-0.53, 2.11], [-1.36, 2.99], [-1.62, 3.87], [-0.53, 4.17],
    [0.38, 3.57], [1.66, 3.96], [2.80, 5.37]
  ].map(([x, y]) => [x * WORLD_SCALE, y * WORLD_SCALE]);

  // 獨立古宇利島真實輪廓
  const KOURI_POLY = [
    [0.72, 4.52], [1.06, 4.40], [1.08, 4.08], [0.76, 3.96], [0.54, 4.22]
  ].map(([x, y]) => [x * WORLD_SCALE, y * WORLD_SCALE]);

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function smoothStep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function panByScreenDelta(dx, dy) {
    if (!camState.targetLookAt) return;
    const panScale = camState.radius * 0.0021;
    const cosT = Math.cos(camState.theta);
    const sinT = Math.sin(camState.theta);
    const moveX = (-dx * cosT - dy * sinT) * panScale;
    const moveZ = (dx * sinT - dy * cosT) * panScale;
    camState.targetLookAt.x = clamp(camState.targetLookAt.x + moveX, -19, 19);
    camState.targetLookAt.z = clamp(camState.targetLookAt.z + moveZ, -23, 23);
  }

  function makeShapeFromPoly(pts) {
    const sh = new THREE.Shape();
    sh.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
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
    cv.width = 280;
    cv.height = 96;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 280, 96);
    ctx.fillStyle = trophy ? '#10B981' : bgColor;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 6;
    roundRect(ctx, 12, 14, 256, 66, 33);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 32px -apple-system, BlinkMacSystemFont, "PingFang TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((trophy ? '★ ' : '') + text, 140, 49);
    const tex = new THREE.CanvasTexture(cv);
    tex.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(scaleW || 2.0, scaleH || 0.72, 1);
    return sp;
  }

  function makeNumberBallSprite(numText, bgColor, trophy) {
    const cv = document.createElement('canvas');
    cv.width = 128;
    cv.height = 128;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    ctx.beginPath();
    ctx.arc(64, 64, 48, 0, Math.PI * 2);
    ctx.fillStyle = trophy ? '#10B981' : bgColor;
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 44px -apple-system, BlinkMacSystemFont, "PingFang TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(trophy ? '★' : String(numText), 64, 67);
    const tex = new THREE.CanvasTexture(cv);
    tex.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(1.25, 1.25, 1);
    return sp;
  }

  function makeZoneBannerSprite(text, bgColor) {
    const cv = document.createElement('canvas');
    cv.width = 340;
    cv.height = 100;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 340, 100);
    ctx.fillStyle = bgColor;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 7;
    roundRect(ctx, 14, 14, 312, 70, 35);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 36px -apple-system, BlinkMacSystemFont, "PingFang TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 170, 51);
    const tex = new THREE.CanvasTexture(cv);
    tex.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(5.4, 1.6, 1);
    sp.renderOrder = 8;
    return sp;
  }

  // ===== 我們租的白色 Nissan Serena 8 人座休旅車（微縮精緻比例） =====
  function buildSerenaVan() {
    const g = new THREE.Group();
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.15 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.15, metalness: 0.5 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.6 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.7 });
    const tailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.5 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35 });

    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.94), whiteMat);
    lower.position.y = 0.18;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.22, 0.70), whiteMat);
    cabin.position.set(0, 0.38, -0.05);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.445, 0.14, 0.64), glassMat);
    glass.position.set(0, 0.37, -0.03);
    const frontWindshield = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.16, 0.08), glassMat);
    frontWindshield.position.set(0, 0.37, 0.29);
    frontWindshield.rotation.x = -0.25;
    const roofRack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.035, 0.50), accentMat);
    roofRack.position.set(0, 0.51, -0.06);

    [-0.15, 0.15].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.065, 0.03), headMat);
      hl.position.set(lx, 0.20, 0.475);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.075, 0.03), tailMat);
      tl.position.set(lx, 0.21, -0.475);
      g.add(hl, tl);
    });

    [[-0.23, 0.28], [0.23, 0.28], [-0.23, -0.28], [0.23, -0.28]].forEach(([wx, wz]) => {
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.065, 12), wheelMat);
      tire.rotation.z = Math.PI / 2;
      tire.position.set(wx, 0.105, wz);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.07, 8), rimMat);
      rim.rotation.z = Math.PI / 2;
      rim.position.set(wx, 0.105, wz);
      g.add(tire, rim);
    });

    g.add(lower, cabin, glass, frontWindshield, roofRack);

    const tag = makeLabelSprite('🚗 Serena', '#0284C7', false, 1.5, 0.54);
    tag.position.set(0, 1.05, 0);
    tag.renderOrder = 12;
    g.add(tag);
    serenaTag = tag;
    return g;
  }

  // ===== 全家 6 位年輕有活力微縮小人（無老態、精緻比例、近景自動浮出名牌） =====
  function buildFamilyCharacter(spec) {
    const g = new THREE.Group();
    const s = (spec.scale || 1.0) * 0.78;
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xfde2c8, roughness: 0.55 });
    const hairMat = new THREE.MeshStandardMaterial({ color: spec.hairColor || 0x1e293b, roughness: 0.65 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: spec.shirtColor, roughness: 0.4 });
    const pantMat = new THREE.MeshStandardMaterial({ color: spec.pantColor || 0x334155, roughness: 0.6 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

    const footRing = new THREE.Mesh(
      new THREE.RingGeometry(0.18 * s, 0.27 * s, 18),
      new THREE.MeshBasicMaterial({ color: spec.shirtColor, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    footRing.rotation.x = -Math.PI / 2;
    footRing.position.y = 0.02;
    g.add(footRing);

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

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.125 * s, 0.15 * s, 0.34 * s, 12), shirtMat);
    torso.position.y = 0.46 * s;

    const armGeo = new THREE.CylinderGeometry(0.048 * s, 0.044 * s, 0.26 * s, 8);
    const armL = new THREE.Mesh(armGeo, shirtMat);
    armL.position.set(-0.175 * s, 0.46 * s, 0);
    const armR = new THREE.Mesh(armGeo, shirtMat);
    armR.position.set(0.175 * s, 0.46 * s, 0);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17 * s, 14, 14), skinMat);
    head.position.y = 0.78 * s;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.178 * s, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    hair.position.y = 0.80 * s;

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

    if (spec.capColor) {
      const capMat = new THREE.MeshStandardMaterial({ color: spec.capColor, roughness: 0.38 });
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.17 * s, 0.065 * s, 12), capMat);
      cap.position.y = 0.93 * s;
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.22 * s, 0.028 * s, 0.15 * s), capMat);
      brim.position.set(0, 0.91 * s, 0.13 * s);
      g.add(cap, brim);
    }

    g.add(legL, legR, torso, armL, armR, head, hair);

    const badge = makeLabelSprite(spec.label, spec.cssColor, false, 1.15, 0.44);
    badge.position.set(0, 1.18 * s + 0.32, 0);
    badge.renderOrder = 13;
    g.add(badge);

    return { group: g, badge, legL, legR, armL, armR, spec };
  }

  function buildHubModel(hubId, colorHex) {
    const g = new THREE.Group();
    const baseMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.15 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.5 });

    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.86, 0.18, 24), goldMat);
    ring.position.y = 0.09;
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.22, 24), baseMat);
    inner.position.y = 0.11;
    g.add(ring, inner);

    if (hubId === 'airport') {
      const runway = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.06, 0.34), new THREE.MeshStandardMaterial({ color: 0x334155 }));
      runway.position.y = 0.24;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.90, 12), whiteMat);
      body.rotation.z = Math.PI / 2;
      body.position.y = 0.56;
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.96), baseMat);
      wing.position.y = 0.56;
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 4), baseMat);
      tail.position.set(-0.38, 0.72, 0);
      g.add(runway, body, wing, tail);
    } else if (hubId === 'stay_naha') {
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.74, 0.68), whiteMat);
      b1.position.y = 0.56;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.64, 0.40, 4), baseMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 1.10;
      g.add(b1, roof);
    } else {
      const v1 = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.46, 0.78), whiteMat);
      v1.position.y = 0.44;
      const v2 = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.42, 0.66), whiteMat);
      v2.position.set(0.04, 0.86, 0);
      const topRoof = new THREE.Mesh(new THREE.BoxGeometry(1.00, 0.12, 0.78), baseMat);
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

    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.60, 0.16, 18), baseMat);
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
    scene.fog = new THREE.FogExp2(0xdbeafe, 0.0055);

    camera = new THREE.PerspectiveCamera(44, w / h, 0.15, 220);
    camState.lookAt = new THREE.Vector3(DEFAULT_LOOK[0], DEFAULT_LOOK[1], DEFAULT_LOOK[2]);
    camState.targetLookAt = new THREE.Vector3(DEFAULT_LOOK[0], DEFAULT_LOOK[1], DEFAULT_LOOK[2]);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x38bdf8, 0.96));
    const sun = new THREE.DirectionalLight(0xfffbeb, 0.96);
    sun.position.set(28, 45, 22);
    scene.add(sun);

    // 遼闊沖繩湛藍大海
    const seaGeo = new THREE.PlaneGeometry(210, 210, 42, 42);
    seaGeo.rotateX(-Math.PI / 2);
    const seaMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.28, metalness: 0.12, flatShading: true });
    seaMesh = new THREE.Mesh(seaGeo, seaMat);
    seaMesh.position.y = -0.35;
    scene.add(seaMesh);

    // 2.6 倍開闊沖繩本島：金色沙灘層 + 翠綠陸地層
    const islandShape = makeShapeFromPoly(OKINAWA_MAIN_POLY);
    const extrudeSand = new THREE.ExtrudeGeometry(islandShape, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.38, bevelSegments: 2 });
    extrudeSand.rotateX(-Math.PI / 2);
    const sandMesh = new THREE.Mesh(extrudeSand, new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.82 }));
    sandMesh.position.y = -0.16;
    scene.add(sandMesh);

    const extrudeGreen = new THREE.ExtrudeGeometry(islandShape, { depth: 0.26, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2 });
    extrudeGreen.rotateX(-Math.PI / 2);
    const greenMesh = new THREE.Mesh(extrudeGreen, new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.75 }));
    greenMesh.position.set(0, 0.20, 0);
    scene.add(greenMesh);

    // 獨立 3D 古宇利島 + 白色古宇利跨海大橋
    const kouriShape = makeShapeFromPoly(KOURI_POLY);
    const kouriSand = new THREE.ExtrudeGeometry(kouriShape, { depth: 0.30, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.22, bevelSegments: 2 });
    kouriSand.rotateX(-Math.PI / 2);
    const kSandMesh = new THREE.Mesh(kouriSand, new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 }));
    kSandMesh.position.y = -0.14;
    const kGreenGeo = new THREE.ExtrudeGeometry(kouriShape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2 });
    kGreenGeo.rotateX(-Math.PI / 2);
    const kGreenMesh = new THREE.Mesh(kGreenGeo, new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.75 }));
    kGreenMesh.position.y = 0.20;
    scene.add(kSandMesh, kGreenMesh);

    // 古宇利跨海大橋（連接本部東北岸至古宇利島）
    const bridgeGeo = new THREE.BoxGeometry(0.24, 0.14, 0.72 * WORLD_SCALE);
    const bridgeMesh = new THREE.Mesh(bridgeGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 }));
    bridgeMesh.position.set(0.60 * WORLD_SCALE, 0.42, -3.86 * WORLD_SCALE);
    bridgeMesh.rotation.y = -0.52;
    scene.add(bridgeMesh);

    // 北部山原綠林＋本部半島八重岳寒緋櫻山脈
    const hills = [
      [3.3 * WORLD_SCALE, 0.44, -4.6 * WORLD_SCALE, 2.3, 1.9, 0x16a34a],
      [2.1 * WORLD_SCALE, 0.44, -3.1 * WORLD_SCALE, 2.0, 1.6, 0x22c55e],
      [3.9 * WORLD_SCALE, 0.44, -5.8 * WORLD_SCALE, 1.8, 1.5, 0x15803d],
      [-0.85 * WORLD_SCALE, 0.44, -3.55 * WORLD_SCALE, 1.45, 1.35, 0xf9a8d4]
    ];
    hills.forEach(([x, y, z, r, h, col]) => {
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), new THREE.MeshStandardMaterial({ color: col, roughness: 0.72 }));
      m.position.set(x, y + h / 2 - 0.1, z);
      scene.add(m);
    });

    // 漂浮白雲
    cloudGroup = new THREE.Group();
    const cMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, transparent: true, opacity: 0.86 });
    [[-16, 10.5, -6], [15, 11.2, 3], [-13, 10.8, 15], [12, 10.2, -16]].forEach(([x, y, z]) => {
      const cg = new THREE.Group();
      const s1 = new THREE.Mesh(new THREE.SphereGeometry(1.35, 10, 10), cMat);
      const s2 = new THREE.Mesh(new THREE.SphereGeometry(1.05, 10, 10), cMat);
      s2.position.set(1.1, -0.15, 0);
      const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.92, 10, 10), cMat);
      s3.position.set(-1.05, -0.2, 0.2);
      cg.add(s1, s2, s3);
      cg.position.set(x, y, z);
      cloudGroup.add(cg);
    });
    scene.add(cloudGroup);

    // 遠景三大區域大標（A 規則：全景只見大標＋基地＋1-11 小球，拉近自動淡出讓位）
    zoneBanners = [];
    [
      { text: '🌴 名護・北部', color: '#D97706', pos: [4.8 * WORLD_SCALE, 3.2, -3.5 * WORLD_SCALE] },
      { text: '🌊 恩納・讀谷', color: '#059669', pos: [-4.6 * WORLD_SCALE, 3.0, -0.2 * WORLD_SCALE] },
      { text: '🏙️ 那霸市區',   color: '#0284C7', pos: [-6.6 * WORLD_SCALE, 3.0, 5.2 * WORLD_SCALE] }
    ].forEach((zb) => {
      const sp = makeZoneBannerSprite(zb.text, zb.color);
      sp.position.set(zb.pos[0], zb.pos[1], zb.pos[2]);
      scene.add(sp);
      zoneBanners.push(sp);
    });

    // 建立 Day 1–11 全部 11 個立體地標與 2.6 倍開闊公路
    const D = window.OKINAWA_DATA;
    const coords = D.games.mapCoords;
    const routePts = [];
    landmarkMeshes = [];
    hoverTargets = [];
    dayEntries = [];
    hubEntries = [];
    spriteMap = {};

    D.itineraryNodes.forEach((node) => {
      const c = coords[node.day];
      if (!c || !c.z3d) return;
      const x = c.z3d[0] * WORLD_SCALE;
      const z = c.z3d[1] * WORLD_SCALE;
      const y = 0.56;
      routePts.push(new THREE.Vector3(x, y + 0.08, z));

      const colorHex = c.zone === 'naha' ? 0x0ea5e9 : c.zone === 'onna' ? 0x10b981 : 0xf59e0b;
      const colorCss = c.zone === 'naha' ? '#0EA5E9' : c.zone === 'onna' ? '#10B981' : '#F59E0B';
      const lm = buildLandmarkModel(node.day, colorHex);
      lm.position.set(x, y, z);
      lm.userData = { day: node.day, hoverRoot: lm };

      const hitSphere = new THREE.Mesh(
        new THREE.SphereGeometry(1.35, 10, 10),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitSphere.position.y = 0.72;
      hitSphere.userData = { day: node.day, hoverRoot: lm };
      lm.add(hitSphere);
      landmarkMeshes.push(hitSphere);

      // B 規則：遠景顯示精巧編號球（1–11），中近景自動切換詳細標題（D1 1/26）
      const dotSp = makeNumberBallSprite(node.day, colorCss, false);
      dotSp.position.set(0, 1.85, 0);
      dotSp.renderOrder = 9;
      dotSp.userData = { day: node.day, hoverRoot: lm };
      lm.add(dotSp);
      landmarkMeshes.push(dotSp);

      const labelTxt = node.day === 3 ? 'D3(Day1)' : `D${node.day} ${node.shortDate.split(' ')[0]}`;
      const detailSp = makeLabelSprite(labelTxt, colorCss, false, 2.1, 0.74);
      detailSp.position.set(0, 2.05, 0);
      detailSp.renderOrder = 10;
      detailSp.userData = { day: node.day, hoverRoot: lm };
      lm.add(detailSp);
      landmarkMeshes.push(detailSp);

      spriteMap[node.day] = { dotSprite: dotSp, detailSprite: detailSp, text: labelTxt, colorCss };
      dayEntries.push({ group: lm, dotSp, detailSp });
      hoverTargets.push(lm);
      scene.add(lm);
    });

    // 建立常駐「✈️ 那霸機場」、「🏠 壺屋住宿」、「🏡 恩納別墅」3 大基地
    (D.games.mapHubs || []).forEach((hub) => {
      if (!hub.z3d) return;
      const hx = hub.z3d[0] * WORLD_SCALE;
      const hz = hub.z3d[1] * WORLD_SCALE;
      const hy = 0.56;
      const colInt = parseInt(hub.color.replace('#', '0x'), 16);
      const hm = buildHubModel(hub.id, colInt);
      hm.position.set(hx, hy, hz);
      hm.userData = { hubId: hub.id, hoverRoot: hm };

      const hit = new THREE.Mesh(
        new THREE.SphereGeometry(1.55, 10, 10),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.y = 0.80;
      hit.userData = { hubId: hub.id, hoverRoot: hm };
      hm.add(hit);
      landmarkMeshes.push(hit);

      const sp = makeLabelSprite(`${hub.icon} ${hub.shortLabel}`, hub.color, false, 2.5, 0.86);
      sp.position.set(0, 2.45, 0);
      sp.renderOrder = 11;
      sp.userData = { hubId: hub.id, hoverRoot: hm };
      hm.add(sp);
      landmarkMeshes.push(sp);

      hubEntries.push({ group: hm, sprite: sp });
      hoverTargets.push(hm);
      scene.add(hm);
    });

    // 3D 發光自駕公路路徑
    routeCurve = new THREE.CatmullRomCurve3(routePts, true);
    const tubeGeo = new THREE.TubeGeometry(routeCurve, 140, 0.11, 8, false);
    const tubeMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.28 });
    scene.add(new THREE.Mesh(tubeGeo, tubeMat));

    // 白色 Nissan Serena 8 人座休旅車沿路線環島行駛
    serenaMesh = buildSerenaVan();
    scene.add(serenaMesh);

    // 全家 6 位年輕有活力微縮小人沿島上公路散步（比例精緻，近景看超立體！）
    const familySpecs = [
      { id: 'dad',       label: '爸爸', cssColor: '#0EA5E9', shirtColor: 0x0ea5e9, pantColor: 0x1e3a8a, hairColor: 0x1e293b, shades: true,  scale: 1.04, offset: 0.04, speed: 0.015, sideOff: 0.52 },
      { id: 'mom',       label: '媽媽', cssColor: '#F43F5E', shirtColor: 0xf43f5e, pantColor: 0x334155, hairColor: 0x271912, shades: true,  scale: 0.98, offset: 0.20, speed: 0.015, sideOff: -0.52 },
      { id: 'grandpa',   label: '阿公', cssColor: '#0F766E', shirtColor: 0x0f766e, pantColor: 0x1e293b, hairColor: 0x1f2937, shades: true,  capColor: 0x14b8a6, scale: 1.02, offset: 0.37, speed: 0.014, sideOff: 0.52 },
      { id: 'grandma',   label: '阿嬤', cssColor: '#D97706', shirtColor: 0xf59e0b, pantColor: 0x475569, hairColor: 0x292524, shades: false, capColor: 0xfb7185, scale: 0.96, offset: 0.53, speed: 0.014, sideOff: -0.52 },
      { id: 'hsingchen', label: '星晨', cssColor: '#7C3AED', shirtColor: 0x8b5cf6, pantColor: 0x312e81, hairColor: 0x1e293b, capColor: 0xf472b6, scale: 0.88, offset: 0.70, speed: 0.017, sideOff: 0.48 },
      { id: 'renchieh',  label: '仁傑', cssColor: '#0284C7', shirtColor: 0x38bdf8, pantColor: 0x0f172a, hairColor: 0x1e293b, capColor: 0xfacc15, scale: 0.80, offset: 0.85, speed: 0.018, sideOff: -0.48 }
    ];
    familyWalkers = familySpecs.map((sp) => {
      const ch = buildFamilyCharacter(sp);
      scene.add(ch.group);
      return ch;
    });

    // 高空盤旋的華航白色小客機
    cruiserMesh = new THREE.Group();
    const fuse = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.10, 10), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    fuse.rotation.x = Math.PI / 2;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.05, 0.30), new THREE.MeshStandardMaterial({ color: 0xf43f5e }));
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.30, 0.24), new THREE.MeshStandardMaterial({ color: 0xf43f5e }));
    tailFin.position.set(0, 0.15, -0.40);
    cruiserMesh.add(fuse, wing, tailFin);
    scene.add(cruiserMesh);

    bindTouchAndMouse(renderer.domElement);
  }

  function updateLOD(r) {
    // 1. 遠景三大區域大標（r > 23 顯示，放大進中近景自動淡出讓出空間）
    const zoneAlpha = smoothStep(21, 31, r);
    const zoneW = clamp(r * 0.155, 3.2, 7.2);
    zoneBanners.forEach((sp) => {
      sp.visible = zoneAlpha > 0.03;
      sp.material.opacity = zoneAlpha;
      sp.scale.set(zoneW, zoneW * 0.295, 1);
    });

    // 2. 3 大基地標牌（隨距離動態等比縮放，絕不炸版）
    const hubW = clamp(r * 0.105, 1.45, 4.4);
    hubEntries.forEach((he) => {
      he.sprite.scale.set(hubW, hubW * 0.34, 1);
      he.sprite.position.y = 1.65 + clamp(r * 0.025, 0.25, 1.1);
    });

    // 3. Day 1–11 雙層 LOD：遠景顯示小編號球（1–11），放大後平順切換詳標（D1 1/26）
    const dotAlpha = smoothStep(18, 28, r);
    const detailAlpha = 1 - smoothStep(19, 28, r);
    const dotSize = clamp(r * 0.044, 0.85, 2.05);
    const detW = clamp(r * 0.11, 1.15, 2.95);
    dayEntries.forEach((de) => {
      de.dotSp.visible = dotAlpha > 0.04;
      de.dotSp.material.opacity = dotAlpha;
      de.dotSp.scale.set(dotSize, dotSize, 1);

      de.detailSp.visible = detailAlpha > 0.04;
      de.detailSp.material.opacity = detailAlpha;
      de.detailSp.scale.set(detW, detW * 0.34, 1);
      de.detailSp.position.y = 1.45 + clamp(r * 0.025, 0.18, 0.85);
    });

    // 4. Serena 車頂標牌（中近景才淡入）
    if (serenaTag) {
      const carAlpha = 1 - smoothStep(20, 29, r);
      serenaTag.visible = carAlpha > 0.04;
      serenaTag.material.opacity = carAlpha;
      const cw = clamp(r * 0.095, 0.95, 2.1);
      serenaTag.scale.set(cw, cw * 0.35, 1);
    }

    // 5. 6 位家族小人頭頂名牌（近景低空看小模型時才優雅浮現！）
    const kidAlpha = 1 - smoothStep(11.5, 17.5, r);
    const kw = clamp(r * 0.095, 0.72, 1.42);
    familyWalkers.forEach((w) => {
      w.badge.visible = kidAlpha > 0.04;
      w.badge.material.opacity = kidAlpha;
      w.badge.scale.set(kw, kw * 0.37, 1);
    });
  }

  function bindTouchAndMouse(dom) {
    const raycaster = new THREE.Raycaster();
    const ptr = new THREE.Vector2();
    let dragging = false;
    let panDragging = false;
    let lastX = 0, lastY = 0, moved = 0;
    let pinchDist = 0;
    let pinchMidX = 0, pinchMidY = 0;

    dom.style.cursor = 'grab';
    dom.addEventListener('contextmenu', (e) => e.preventDefault());

    function pickHit(clientX, clientY) {
      const rect = dom.getBoundingClientRect();
      ptr.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ptr.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ptr, camera);
      const hits = raycaster.intersectObjects(landmarkMeshes, false);
      for (let i = 0; i < hits.length; i++) {
        const obj = hits[i].object;
        if (obj.isSprite && (!obj.visible || (obj.material && obj.material.opacity < 0.1))) continue;
        return obj;
      }
      return null;
    }

    function handlePick(clientX, clientY) {
      const obj = pickHit(clientX, clientY);
      if (!obj) return;
      const ud = obj.userData || {};
      if (ud.hubId) {
        isTouring = false;
        isFollowingCar = false;
        window.Island3D.focusHub(ud.hubId);
        if (typeof window.onIsland3DSelectHub === 'function') window.onIsland3DSelectHub(ud.hubId);
        return;
      }
      if (ud.day) {
        isTouring = false;
        isFollowingCar = false;
        window.Island3D.focusDay(ud.day);
        if (typeof window.onIsland3DSelectDay === 'function') window.onIsland3DSelectDay(ud.day);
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
      dom.style.cursor = 'grabbing';
    });
    dom.addEventListener('pointermove', (e) => {
      if (e.isPrimary === false) return;
      if (!dragging) {
        // 桌機滑鼠 Hover 回饋：移到可點地標時游標變手指且模型浮起放大
        if (e.pointerType === 'mouse') {
          const hit = pickHit(e.clientX, e.clientY);
          hoveredGroup = (hit && hit.userData && hit.userData.hoverRoot) || null;
          dom.style.cursor = hoveredGroup ? 'pointer' : 'grab';
        }
        return;
      }
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      moved += Math.hypot(dx, dy);
      lastX = e.clientX;
      lastY = e.clientY;
      if (panDragging) {
        panByScreenDelta(dx, dy);
      } else {
        camState.targetTheta -= dx * 0.0085;
        camState.targetPhi = clamp(camState.targetPhi - dy * 0.007, 0.28, 1.34);
      }
    });
    dom.addEventListener('pointerup', (e) => {
      if (!dragging || e.isPrimary === false) return;
      dragging = false;
      panDragging = false;
      dom.style.cursor = hoveredGroup ? 'pointer' : 'grab';
      if (moved < 10) handlePick(e.clientX, e.clientY);
    });
    dom.addEventListener('pointercancel', () => {
      dragging = false;
      panDragging = false;
      hoveredGroup = null;
      dom.style.cursor = 'grab';
    });
    dom.addEventListener('pointerleave', () => {
      hoveredGroup = null;
      if (!dragging) dom.style.cursor = 'grab';
    });

    // 手機雙指同時支援「真正深層縮放」＋「平移偏移」
    dom.addEventListener('touchstart', (e) => {
      if (e.touches.length === 2) {
        dragging = false;
        panDragging = false;
        isTouring = false;
        isFollowingCar = false;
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
          const factor = 1 - (d - pinchDist) * 0.0045;
          camState.targetRadius = clamp(camState.targetRadius * factor, 2.4, 62);
          panByScreenDelta(midX - pinchMidX, midY - pinchMidY);
        }
        pinchDist = d;
        pinchMidX = midX;
        pinchMidY = midY;
      }
    }, { passive: true });

    dom.addEventListener('wheel', (e) => {
      e.preventDefault();
      isFollowingCar = false;
      const factor = 1 + clamp(e.deltaY * 0.0014, -0.25, 0.25);
      camState.targetRadius = clamp(camState.targetRadius * factor, 2.4, 62);
    }, { passive: false });
  }

  function animate(t) {
    if (!isOpen) return;
    rafId = requestAnimationFrame(animate);
    const sec = (t || 0) * 0.001;

    if (seaMesh) seaMesh.position.y = -0.35 + Math.sin(sec * 1.4) * 0.05;
    if (cloudGroup) cloudGroup.position.x = Math.sin(sec * 0.18) * 2.5;

    // Hover 彈性微放大回饋
    for (let i = 0; i < hoverTargets.length; i++) {
      const grp = hoverTargets[i];
      const goal = (grp === hoveredGroup) ? 1.22 : 1.0;
      const cur = grp.scale.x;
      const next = cur + (goal - cur) * 0.18;
      grp.scale.set(next, next, next);
    }

    // 1. 白色 Nissan Serena 沿 2.6 倍開闊公路順暢行駛
    if (routeCurve && serenaMesh) {
      const uCar = (sec * 0.020) % 1;
      const pCar = routeCurve.getPointAt(uCar);
      const pNext = routeCurve.getPointAt((uCar + 0.008) % 1);
      serenaMesh.position.set(pCar.x, 0.56 + Math.abs(Math.sin(sec * 10)) * 0.015, pCar.z);
      serenaMesh.lookAt(pNext.x, 0.56, pNext.z);
      if (isFollowingCar && camState.targetLookAt) {
        camState.targetLookAt.set(pCar.x, 0.85, pCar.z);
        camState.targetRadius = 6.2;
        camState.targetPhi = 1.04;
      }
    }

    // 2. 全家 6 位微縮小人沿路線散步
    if (routeCurve && familyWalkers.length) {
      familyWalkers.forEach((w, idx) => {
        const sp = w.spec;
        const u = (sp.offset + sec * sp.speed) % 1;
        const p = routeCurve.getPointAt(u);
        const pn = routeCurve.getPointAt((u + 0.008) % 1);
        const dirX = pn.x - p.x;
        const dirZ = pn.z - p.z;
        const len = Math.hypot(dirX, dirZ) || 1;
        const perpX = (-dirZ / len) * sp.sideOff;
        const perpZ = (dirX / len) * sp.sideOff;
        const stepPhase = sec * 8.5 + idx * 1.3;
        const bounce = Math.abs(Math.sin(stepPhase)) * 0.08;

        w.group.position.set(p.x + perpX, 0.56 + bounce, p.z + perpZ);
        w.group.lookAt(pn.x + perpX, 0.56 + bounce, pn.z + perpZ);

        const swing = Math.sin(stepPhase) * 0.62;
        w.legL.rotation.x = swing;
        w.legR.rotation.x = -swing;
        w.armL.rotation.x = -swing * 0.9;
        w.armR.rotation.x = swing * 0.9;
      });
    }

    // 3. 華航客機高空盤旋巡航
    if (cruiserMesh) {
      const ang = sec * 0.24;
      const ax = DEFAULT_LOOK[0] + Math.cos(ang) * 11.5;
      const az = DEFAULT_LOOK[2] + Math.sin(ang) * 15.5;
      const nx = DEFAULT_LOOK[0] + Math.cos(ang + 0.05) * 11.5;
      const nz = DEFAULT_LOOK[2] + Math.sin(ang + 0.05) * 15.5;
      cruiserMesh.position.set(ax, 7.6 + Math.sin(sec * 2.0) * 0.25, az);
      cruiserMesh.lookAt(nx, 7.6, nz);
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

    // 依鏡頭距離即時更新三段 LOD
    updateLOD(camState.radius);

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
      isFollowingCar = false;
      hoveredGroup = null;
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
      camState.targetPhi = 0.86;
      camState.targetRadius = DEFAULT_RADIUS;
      if (camState.targetLookAt) camState.targetLookAt.set(DEFAULT_LOOK[0], DEFAULT_LOOK[1], DEFAULT_LOOK[2]);
    },
    focusDay(dayNum) {
      isFollowingCar = false;
      const c = window.OKINAWA_DATA && window.OKINAWA_DATA.games.mapCoords[dayNum];
      if (!c || !c.z3d || !camState.targetLookAt) return;
      camState.targetLookAt.set(c.z3d[0] * WORLD_SCALE, 0.72, c.z3d[1] * WORLD_SCALE);
      camState.targetRadius = 13.8;
      camState.targetPhi = 0.90;
    },
    focusHub(hubId) {
      isFollowingCar = false;
      const hubs = (window.OKINAWA_DATA && window.OKINAWA_DATA.games.mapHubs) || [];
      const h = hubs.find((x) => x.id === hubId);
      if (!h || !h.z3d || !camState.targetLookAt) return;
      camState.targetLookAt.set(h.z3d[0] * WORLD_SCALE, 0.75, h.z3d[1] * WORLD_SCALE);
      camState.targetRadius = 12.2;
      camState.targetPhi = 0.92;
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
        const dotNew = makeNumberBallSprite(d, item.colorCss, won);
        item.dotSprite.material.map.dispose();
        item.dotSprite.material.map = dotNew.material.map;
        item.dotSprite.material.needsUpdate = true;

        const detNew = makeLabelSprite(item.text, item.colorCss, won, 2.1, 0.74);
        item.detailSprite.material.map.dispose();
        item.detailSprite.material.map = detNew.material.map;
        item.detailSprite.material.needsUpdate = true;
      });
    }
  };

  window.addEventListener('resize', () => {
    if (isOpen) window.Island3D.resize();
  });
})();
