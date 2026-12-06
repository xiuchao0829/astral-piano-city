import * as THREE from 'three';
import { makeToonMat } from './toonStyle.js';
import { WHITE_KEYS } from './audioEngine.js';

/**
 * 经典三角钢琴 S 型轮廓 Shape（局部坐标：x 左右，y 对应世界 -z）
 */
export function createGrandPianoShape(inset = 0) {
  const s = new THREE.Shape();
  const L = -5.9 + inset;
  const R = 5.9 - inset;
  const frontY = -3.1 + inset; // World Z = +3.1
  const tailY = 8.4 - inset;   // World Z = -8.4

  s.moveTo(L, frontY);
  s.lineTo(L, tailY - 2.6);
  s.bezierCurveTo(L, tailY + 0.3, -1.6, tailY + 0.5, 0.8, tailY - 1.2);
  s.bezierCurveTo(2.4, tailY - 2.5, 2.5, 3.2, 4.3, 1.7);
  s.bezierCurveTo(5.6, 0.7, R, -0.5, R, frontY);
  s.closePath();
  return s;
}


/**
 * 绘制精致的绘本五线谱书页贴图
 */
function createSheetMusicTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff9eb';
  ctx.fillRect(0, 0, 256, 320);

  // 泛黄书页边框
  ctx.strokeStyle = '#d4b483';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 240, 304);

  // 4 行五线谱与手绘音符
  ctx.strokeStyle = '#8b6f56';
  ctx.lineWidth = 1.6;
  ctx.fillStyle = '#4f3b2c';
  for (let row = 0; row < 4; row++) {
    const baseY = 52 + row * 68;
    for (let l = 0; l < 5; l++) {
      ctx.beginPath();
      ctx.moveTo(26, baseY + l * 8);
      ctx.lineTo(230, baseY + l * 8);
      ctx.stroke();
    }
    // 音符头与符干
    for (let n = 0; n < 6; n++) {
      const nx = 46 + n * 31;
      const ny = baseY + ((n * 7 + row * 3) % 5) * 8;
      ctx.beginPath();
      ctx.ellipse(nx, ny, 5.5, 4, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(nx + 4.5, ny);
      ctx.lineTo(nx + 4.5, ny - 22);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGrandPiano(scene, gradientMap) {
  const root = new THREE.Group();
  scene.add(root);

  // 新效果图同款：温柔象牙奶油白 + 暖金线边 + 蜂蜜木雕花
  const ivoryMat = makeToonMat('#fbf3e4', gradientMap, { outlineThickness: 0.0042 });
  const creamSideMat = makeToonMat('#f1e3ca', gradientMap, { outlineThickness: 0.004 });
  const goldMat = makeToonMat('#e2b35a', gradientMap, { outlineThickness: 0.0032 });
  const brassDarkMat = makeToonMat('#b8853a', gradientMap, { outlineThickness: 0.003 });
  const soundboardMat = makeToonMat('#e5be7e', gradientMap, { outlineThickness: 0.0026 });
  const carveWoodMat = makeToonMat('#b67d4a', gradientMap, { outlineThickness: 0.0032 });
  const darkWoodMat = makeToonMat('#7a4f30', gradientMap, { outlineThickness: 0.003 });
  const blackKeyBaseMat = makeToonMat('#2d2738', gradientMap, { outlineThickness: 0.003 });

  // 1. 温柔象牙白主琴身（底部 Y = -1.55，顶部 Y = 0.05）
  const bodyShape = createGrandPianoShape(0);
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 1.55,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 2,
    curveSegments: 40
  });
  bodyGeo.rotateX(-Math.PI / 2);
  const bodyMesh = new THREE.Mesh(bodyGeo, [ivoryMat, creamSideMat]);
  bodyMesh.position.y = -1.55;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  root.add(bodyMesh);

  // 2. 上下暖金描边线
  const rimOuter = createGrandPianoShape(-0.04);
  const rimInner = createGrandPianoShape(0.24);
  rimOuter.holes.push(rimInner);
  const rimGeo = new THREE.ExtrudeGeometry(rimOuter, {
    depth: 0.16,
    bevelEnabled: false,
    curveSegments: 40
  });
  rimGeo.rotateX(-Math.PI / 2);

  const topRim = new THREE.Mesh(rimGeo, goldMat);
  topRim.position.y = 0.06;
  const botRim = new THREE.Mesh(rimGeo, goldMat);
  botRim.position.y = -1.58;
  root.add(topRim, botRim);

  // 3. 内部蜂蜜木音板 + 黄铜斜梁
  const innerShape = createGrandPianoShape(0.28);
  const innerGeo = new THREE.ShapeGeometry(innerShape, 40);
  innerGeo.rotateX(-Math.PI / 2);
  const soundboard = new THREE.Mesh(innerGeo, soundboardMat);
  soundboard.position.y = 0.09;
  soundboard.receiveShadow = true;
  root.add(soundboard);

  [
    { x1: -4.0, z1: 2.55, x2: -2.8, z2: -4.2 },
    { x1: -1.1, z1: 2.55, x2: -0.1, z2: -3.5 },
    { x1: 1.8, z1: 2.55, x2: 2.3, z2: -1.8 }
  ].forEach((b) => {
    const dx = b.x2 - b.x1;
    const dz = b.z2 - b.z1;
    const len = Math.hypot(dx, dz);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, len), brassDarkMat);
    beam.position.set((b.x1 + b.x2) / 2, 0.17, (b.z1 + b.z2) / 2);
    beam.rotation.y = Math.atan2(dx, dz);
    root.add(beam);
  });

  // 4. 象牙白琴键托盘与两侧复古颊板
  const keyBed = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.54, 2.75), creamSideMat);
  keyBed.position.set(0, -0.24, 4.35);
  keyBed.castShadow = true;
  keyBed.receiveShadow = true;
  root.add(keyBed);

  [-6.05, 6.05].forEach((sx) => {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.02, 2.94), ivoryMat);
    cheek.position.set(sx, 0.08, 4.35);
    cheek.castShadow = true;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 2.98), goldMat);
    trim.position.set(sx, -0.44, 4.35);
    root.add(cheek, trim);
  });

  const nameboard = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.44, 0.22), ivoryMat);
  nameboard.position.set(0, 0.36, 2.92);
  const nameGold = new THREE.Mesh(new THREE.BoxGeometry(11.62, 0.06, 0.24), goldMat);
  nameGold.position.set(0, 0.58, 2.92);
  root.add(nameboard, nameGold);

  // 5. 10 枚宽大白键（去掉右侧 4 键与字母标，手机不易误触）+ 判定环 + 10 条金色琴弦
  const whiteKeys = [];
  const strings = [];
  const keyStep = 1.12;
  const startX = -((WHITE_KEYS.length - 1) * keyStep) / 2;

  const whiteKeyGeo = new THREE.BoxGeometry(1.04, 0.26, 2.42);
  const haloGeo = new THREE.RingGeometry(0.3, 0.48, 28);
  haloGeo.rotateX(-Math.PI / 2);
  const pinGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.14, 8);

  WHITE_KEYS.forEach((wk, i) => {
    const kx = startX + i * keyStep;
    const pivot = new THREE.Group();
    pivot.position.set(kx, 0.18, 3.12);
    root.add(pivot);

    const kMat = makeToonMat('#fffdf8', gradientMap, { outlineThickness: 0.003 });
    const mesh = new THREE.Mesh(whiteKeyGeo, kMat);
    mesh.position.set(0, 0, 1.21);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.keyIndex = i;
    mesh.userData.isWhiteKey = true;
    pivot.add(mesh);

    const haloMat = new THREE.MeshBasicMaterial({
      color: '#f7c24e',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    haloMat.userData.outlineParameters = { visible: false };
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.set(0, 0.15, 1.48);
    pivot.add(halo);

    const ratio = i / (WHITE_KEYS.length - 1);
    const stringEndZ = THREE.MathUtils.lerp(-4.6, -0.35, Math.pow(ratio, 0.88));
    const stringEndX = kx * 0.84 - 0.15;
    const stringStart = new THREE.Vector3(kx, 0.3, 2.8);
    const stringEnd = new THREE.Vector3(stringEndX, 0.3, stringEndZ);
    const strLen = stringStart.distanceTo(stringEnd);

    const strMat = new THREE.MeshBasicMaterial({ color: '#e6ba5e' });
    strMat.userData.outlineParameters = { visible: false };
    const strMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, strLen, 6), strMat);
    strMesh.position.copy(stringStart).lerp(stringEnd, 0.5);
    strMesh.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      stringEnd.clone().sub(stringStart).normalize()
    );
    root.add(strMesh);

    const pin = new THREE.Mesh(pinGeo, goldMat);
    pin.position.set(kx, 0.28, 2.75);
    root.add(pin);

    strings.push({ mesh: strMesh, start: stringStart, end: stringEnd, glow: 0 });
    whiteKeys.push({
      index: i,
      pivot,
      mesh,
      mat: kMat,
      halo,
      haloMat,
      worldHitPos: new THREE.Vector3(kx, 0.38, 4.62),
      pressAmount: 0,
      targetPress: 0,
      glow: 0,
      guidePulse: 0
    });
  });

  // 6. 7 枚黑键（对应 C4..E5 音域）
  const blackKeys = [];
  const blackKeyGeo = new THREE.BoxGeometry(0.58, 0.28, 1.45);
  const blackKeySemitoneOffsets = [0, 1, 3, 4, 5, 7, 8];
  const blackFreqs = [277.18, 311.13, 369.99, 415.3, 466.16, 554.37, 622.25];

  blackKeySemitoneOffsets.forEach((whiteLeftIdx, idx) => {
    const bx = startX + (whiteLeftIdx + 0.5) * keyStep;
    const pivot = new THREE.Group();
    pivot.position.set(bx, 0.34, 3.12);
    root.add(pivot);

    const bMat = blackKeyBaseMat.clone();
    bMat.userData.outlineParameters = { ...blackKeyBaseMat.userData.outlineParameters };
    const mesh = new THREE.Mesh(blackKeyGeo, bMat);
    mesh.position.set(0, 0, 0.72);
    mesh.castShadow = true;
    mesh.userData.isBlackKey = true;
    mesh.userData.blackIndex = idx;
    mesh.userData.freq = blackFreqs[idx];
    pivot.add(mesh);

    blackKeys.push({
      index: idx,
      pivot,
      mesh,
      mat: bMat,
      freq: blackFreqs[idx],
      pressAmount: 0,
      targetPress: 0
    });
  });

  // =========================================================================
  // 7. 1:1 还原新效果图：45° 支起的「暮光晚霞 + 纤细金色同心弧线」象牙金边琴盖！
  // 因为左侧不再堆高楼，琴盖完美展开在左后上方，100% 不遮挡右侧任何建筑！
  // =========================================================================
  const lidHinge = new THREE.Group();
  lidHinge.position.set(-5.9, 0.34, 0);
  lidHinge.rotation.z = 0.66; // 优雅向右上 38° 支起
  root.add(lidHinge);

  const lidShape = createGrandPianoShape(-0.02);
  const lidPts = lidShape.getPoints(48).map((p) => new THREE.Vector2(p.x + 5.9, p.y));
  const shiftedLidShape = new THREE.Shape(lidPts);

  const lidGeo = new THREE.ExtrudeGeometry(shiftedLidShape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 40
  });
  lidGeo.rotateX(-Math.PI / 2);
  const lidMesh = new THREE.Mesh(lidGeo, [ivoryMat, goldMat]);
  lidMesh.userData.interactId = 'lid';
  lidMesh.castShadow = true;
  lidHinge.add(lidMesh);

  // Wind-shaped drifts on the lid lip and the two cheek blocks, clear of the keys.
  const powder = makeToonMat('#eef7ff', gradientMap, { transparent: true, depthWrite: false });
  powder.userData.outlineParameters = { visible: false };
  const snowCap = new THREE.SphereGeometry(1, 16, 8);
  const snowBanks = [];
  function addSnowBank(parent, x, y, z, width, height, depth) {
    const bank = new THREE.Mesh(snowCap, powder);
    bank.position.set(x, y, z);
    bank.scale.set(width, height, depth);
    bank.raycast = () => {};
    parent.add(bank);
    snowBanks.push(bank);
  }
  for (const x of [-6.05, 6.05]) {
    addSnowBank(root, x, 0.59, 4.32, 0.23, 0.13, 1.41);
  }
  for (let i = 0; i < 9; i++) {
    addSnowBank(lidHinge, 0.78 + i * 1.26, 0.245, 2.93 - 0.09 * Math.cos(i),
      0.76, 0.12 + 0.05 * Math.cos(i * 1.7), 0.26 + 0.09 * Math.sin(i));
  }

  // 琴盖内壁四档天光专属高级丝绒星河配色（彻底告别发灰发脏，随天光丝滑过渡！）
  const LID_THEMES = {
    night: {
      low: new THREE.Color('#13254d'),
      mid: new THREE.Color('#0c1736'),
      high: new THREE.Color('#070d22'),
      riverA: new THREE.Color('#4a86c8'),
      riverB: new THREE.Color('#ebd29b')
    },
    rain: {
      low: new THREE.Color('#284361'),
      mid: new THREE.Color('#1a3048'),
      high: new THREE.Color('#101e30'),
      riverA: new THREE.Color('#6fa6c9'),
      riverB: new THREE.Color('#d8ecfa')
    },
    snow: {
      low: new THREE.Color('#6989ad'),
      mid: new THREE.Color('#445779'),
      high: new THREE.Color('#283b58'),
      riverA: new THREE.Color('#b4dce7'),
      riverB: new THREE.Color('#f4def1')
    },
    sunset: {
      low: new THREE.Color('#e0986c'),
      mid: new THREE.Color('#343c6b'),
      high: new THREE.Color('#161e3d'),
      riverA: new THREE.Color('#7a84ba'),
      riverB: new THREE.Color('#f7d8a3')
    },
    day: {
      low: new THREE.Color('#7ec2eb'),
      mid: new THREE.Color('#4c93d1'),
      high: new THREE.Color('#2c66ab'),
      riverA: new THREE.Color('#b8e4ff'),
      riverB: new THREE.Color('#fff5db')
    }
  };

  const lidUniforms = {
    uTime: { value: 0 },
    uPulse: { value: 0 },
    uFever: { value: 0 },
    uLow: { value: LID_THEMES.snow.low.clone() },
    uMid: { value: LID_THEMES.snow.mid.clone() },
    uHigh: { value: LID_THEMES.snow.high.clone() },
    uRiverA: { value: LID_THEMES.snow.riverA.clone() },
    uRiverB: { value: LID_THEMES.snow.riverB.clone() }
  };
  let targetLidTheme = 'snow';
  const innerLidShape = createGrandPianoShape(0.2);
  const innerLidPts = innerLidShape.getPoints(48).map((p) => new THREE.Vector2(p.x + 5.9, p.y));
  const lidSkyGeo = new THREE.ShapeGeometry(new THREE.Shape(innerLidPts), 40);
  lidSkyGeo.rotateX(-Math.PI / 2);

  const lidSkyMat = new THREE.ShaderMaterial({
    uniforms: lidUniforms,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    vertexShader: `
      varying vec3 vLocal;
      void main() {
        vLocal = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uPulse;
      uniform float uFever;
      uniform vec3 uLow;
      uniform vec3 uMid;
      uniform vec3 uHigh;
      uniform vec3 uRiverA;
      uniform vec3 uRiverB;
      varying vec3 vLocal;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        float u = clamp(vLocal.x / 11.4, 0.0, 1.0);
        float v = clamp((vLocal.z + 8.0) / 11.2, 0.0, 1.0);

        // 1. 纯净丝绒三段天幕渐变（完全随当前天光主题同步，干净高级不发灰）
        vec3 col = mix(uLow, uMid, smoothstep(0.04, 0.44, u));
        col = mix(col, uHigh, smoothstep(0.42, 0.96, u));

        // 2. 丝绸般克制柔和的「流动星河光带」（无硬块、无过曝白光）
        float wave = sin(v * 3.8 - uTime * 0.24) * 0.12 + sin(v * 7.5 + uTime * 0.14) * 0.04;
        float axis = (v - 0.48) * 1.3 - (u - 0.52) * 0.78 + wave;
        float n1 = noise(vLocal.xz * 0.34 + vec2(uTime * 0.11, -uTime * 0.16));
        float n2 = noise(vLocal.xz * 0.72 + vec2(-uTime * 0.09, uTime * 0.13) + n1 * 0.9);
        float ribbon = exp(-pow(axis + (n1 - 0.5) * 0.3, 2.0) * 4.4) * smoothstep(0.10, 0.38, u);
        float silk = ribbon * (0.45 + 0.55 * n2);

        vec3 riverCol = mix(uRiverA, uRiverB, smoothstep(0.32, 0.85, n2 * 0.7 + ribbon * 0.45));
        col = mix(col, riverCol, clamp(silk * (0.58 + uPulse * 0.2 + uFever * 0.12), 0.0, 0.82));

        // 3. 极细腻的香槟金繁星与优雅菱形微星
        vec2 g1 = floor(vLocal.xz * 3.8);
        vec2 f1 = fract(vLocal.xz * 3.8) - 0.5;
        float r1 = hash(g1);
        if (r1 > 0.78 && u > 0.14) {
          float tw = 0.5 + 0.5 * sin(uTime * 2.4 + r1 * 44.0);
          float dotS = smoothstep(0.10, 0.02, length(f1));
          col = mix(col, vec3(1.0, 0.96, 0.86), dotS * tw * (0.65 + silk * 0.35));
        }

        vec2 g2 = floor(vLocal.xz * 1.6);
        vec2 f2 = fract(vLocal.xz * 1.6) - 0.5;
        float r2 = hash(g2 + 11.7);
        if (r2 > 0.82 && u > 0.22) {
          vec2 p = f2 - (vec2(hash(g2 + 2.1), hash(g2 + 5.9)) - 0.5) * 0.38;
          float diamond = smoothstep(0.11, 0.035, abs(p.x) + abs(p.y));
          float tw = 0.6 + 0.4 * sin(uTime * 2.8 + r2 * 33.0);
          col = mix(col, vec3(1.0, 0.95, 0.82), diamond * tw * (0.85 + uPulse * 0.15));
        }

        // 4. 偶发划过的优雅香槟金小流星
        float cycle = fract(uTime * 0.19);
        float mMask = smoothstep(0.0, 0.08, cycle) * smoothstep(0.42, 0.15, cycle);
        vec2 mPos = vec2(mix(9.4, 2.8, cycle * 2.2), mix(-5.4, 1.0, cycle * 2.2));
        vec2 mDir = normalize(vec2(-6.6, 6.4));
        vec2 rel = vLocal.xz - mPos;
        float along = dot(rel, mDir);
        float perp = length(rel - mDir * along);
        if (along < 0.0 && along > -2.1) {
          float trail = smoothstep(0.055, 0.012, perp) * smoothstep(-2.1, 0.0, along);
          col = mix(col, vec3(1.0, 0.94, 0.80), trail * mMask * 0.85 * smoothstep(0.16, 0.38, u));
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  lidSkyMat.userData.outlineParameters = { visible: false };
  const lidSkyMesh = new THREE.Mesh(lidSkyGeo, lidSkyMat);
  lidSkyMesh.position.y = -0.075;
  lidSkyMesh.userData.interactId = 'lid';
  lidHinge.add(lidSkyMesh);

  // 纤细优雅的暖金琴盖支撑杆（前移至 z=2.45，彻底避开音乐盒凉亭屋檐与底座！）
  const propStart = new THREE.Vector3(4.65, 0.16, 2.45);
  const propEnd = new THREE.Vector3(2.47, 6.82, 2.45);
  const propLen = propStart.distanceTo(propEnd);
  const propStick = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, propLen, 10), goldMat);
  propStick.position.copy(propStart).lerp(propEnd, 0.5);
  propStick.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    propEnd.clone().sub(propStart).normalize()
  );
  root.add(propStick);

  // =========================================================================
  // 8. 双雕花木质乐谱架 + 摊开的五线谱书页（中央大谱架 + 左侧高脚立式谱架！）
  // =========================================================================
  const sheetTex = createSheetMusicTexture();
  const sheetMat = new THREE.MeshBasicMaterial({ map: sheetTex, side: THREE.DoubleSide });
  sheetMat.userData.outlineParameters = { visible: false };

  function createMusicStand(scale = 1, hasStandLeg = false) {
    const sg = new THREE.Group();
    sg.scale.setScalar(scale);
    sg.userData.interactId = 'sheet';

    if (hasStandLeg) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.52, 0.14, 10), carveWoodMat);
      base.position.y = 0.07;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.95, 10), carveWoodMat);
      pole.position.y = 1.05;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 8, 16), goldMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.6;
      sg.add(base, pole, ring);
    }

    const desk = new THREE.Group();
    desk.position.y = hasStandLeg ? 2.15 : 0.65;
    desk.rotation.x = -0.28;
    sg.add(desk);

    // 雕花木质谱板 + 下沿书托
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.25, 0.08), carveWoodMat);
    const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(2.25, 1.33, 0.05), darkWoodMat);
    boardFrame.position.z = -0.03;
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 0.24), goldMat);
    ledge.position.set(0, -0.62, 0.1);
    desk.add(board, boardFrame, ledge);

    // 摊开的双页五线谱（前移至 z=0.115 并微向外翘，彻底杜绝书页插进木板！）
    const leftPage = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.12), sheetMat);
    leftPage.position.set(-0.47, 0.02, 0.115);
    leftPage.rotation.y = 0.08;

    const rightPagePivot = new THREE.Group();
    rightPagePivot.position.set(0, 0.02, 0.12);
    const rightPage = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.12), sheetMat);
    rightPage.position.set(0.47, 0, 0.02);
    rightPage.rotation.y = -0.06;
    rightPagePivot.add(rightPage);

    desk.add(leftPage, rightPagePivot);
    return { group: sg, rightPagePivot };
  }

  // 中央大乐谱架（立于琴键正后方，干净利落）
  const centerStand = createMusicStand(0.95, false);
  centerStand.group.position.set(-0.65, 0.56, 2.25);
  centerStand.group.rotation.y = 0.08;
  root.add(centerStand.group);

  // =========================================================================
  // 9. 3 条修长优雅的象牙白琴腿（稳稳踩在大云海顶面 Y = -4.2）+ 柔和云上暖光倒影
  // =========================================================================
  const legGlowMat = new THREE.MeshBasicMaterial({
    color: '#ffe9b8',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  legGlowMat.userData.outlineParameters = { visible: false };

  [
    [-4.8, -2.85, 2.45],
    [4.8, -2.85, 2.45],
    [-2.4, -2.85, -6.0]
  ].forEach(([lx, ly, lz]) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(lx, ly, lz);

    const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.44, 0.76), ivoryMat);
    topCap.position.y = 1.21;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.14, 10), goldMat);
    collar.position.y = 0.94;
    // 修长八角锥形琴腿（贴合新效果图修长比例）
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.21, 2.2, 8), ivoryMat);
    shaft.position.y = -0.18;
    const ankle = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.19, 0.2, 8), goldMat);
    ankle.position.y = -1.24;
    const caster = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), goldMat);
    caster.position.y = -1.38;

    // 腿底柔和的暖光云中倒影柱（完美呼应新效果图！）
    const reflection = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 1.35, 10, 1, true), legGlowMat);
    reflection.position.y = -2.1;

    legGroup.add(topCap, collar, shaft, ankle, caster, reflection);
    root.add(legGroup);
  });

  // 底部 3 枚可点击暖金踏板（稳稳接在主琴箱底面 z=2.2 处，不悬空！）
  const lyreGroup = new THREE.Group();
  lyreGroup.position.set(0, -2.65, 2.2);
  root.add(lyreGroup);

  [-0.5, 0.5].forEach((px) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 2.35, 8), ivoryMat);
    post.position.set(px, 0.1, 0);
    lyreGroup.add(post);
  });
  const pedalBox = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.38, 0.58), ivoryMat);
  pedalBox.position.set(0, -1.02, 0);
  const pedalTrim = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.62), goldMat);
  pedalTrim.position.set(0, -0.82, 0);
  lyreGroup.add(pedalBox, pedalTrim);

  const pedalIds = ['pedal-left', 'pedal-mid', 'pedal-right'];
  const pedals = [];
  [-0.5, 0, 0.5].forEach((px, idx) => {
    const pMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.82), goldMat);
    pMesh.position.set(px, -1.08, 0.44);
    pMesh.userData.interactId = pedalIds[idx];
    lyreGroup.add(pMesh);
    pedals.push({ mesh: pMesh, press: 0 });
  });

  // =========================================================================
  // 10. 琴键下方精致的「小铜铃铛 + 绘本纸签」风铃（1:1 还原新效果图！）
  // =========================================================================
  const chimes = [];
  const tagMat = makeToonMat('#fff5e0', gradientMap, { outlineThickness: 0.002 });
  [
    [-4.1, -0.52, 4.95],
    [-3.15, -0.52, 5.1],
    [1.65, -0.52, 5.1],
    [2.6, -0.52, 4.95],
    [3.55, -0.52, 4.85]
  ].forEach(([cx, cy, cz], idx) => {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    cg.userData.interactId = 'chimes';

    const cordLen = 0.65 + (idx % 3) * 0.32;
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, cordLen, 6), goldMat);
    cord.position.y = -cordLen / 2;
    // 小铜铃铛
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.26, 10), goldMat);
    bell.position.y = -cordLen - 0.1;
    bell.userData.interactId = 'chimes';
    // 垂坠纸签
    const tagCord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.25, 4), goldMat);
    tagCord.position.y = -cordLen - 0.34;
    const tag = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.02), tagMat);
    tag.position.y = -cordLen - 0.56;
    tag.userData.interactId = 'chimes';

    cg.add(cord, bell, tagCord, tag);
    root.add(cg);
    chimes.push({ group: cg, phase: idx * 1.15, swingBoost: 0 });
  });

  // 击中琴键时的柔和暖金小花瓣/火花
  const sparks = [];
  const sparkGeo = new THREE.CircleGeometry(0.11, 10);

  function spawnKeyBurst(keyIndex, color = '#ffd978', count = 7) {
    const wk = whiteKeys[keyIndex];
    if (!wk) return;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide
      });
      mat.userData.outlineParameters = { visible: false };
      const m = new THREE.Mesh(sparkGeo, mat);
      m.position.copy(wk.worldHitPos);
      m.position.y += 0.1;
      root.add(m);
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 1.9;
      sparks.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: 2.3 + Math.random() * 2.1,
        vz: Math.sin(ang) * spd,
        age: 0,
        maxAge: 0.55 + Math.random() * 0.25
      });
    }
  }

  let lidPulse = 0;
  let pageFlutter = 0;
  let feverLevel = 0;

  function triggerWhiteKey(idx, burstColor = '#ffd978') {
    const wk = whiteKeys[idx];
    if (!wk) return;
    wk.targetPress = 1;
    wk.glow = 1.0;
    if (strings[idx]) strings[idx].glow = 1.0;
    lidPulse = Math.min(1.4, lidPulse + 0.35);
    pageFlutter = Math.min(1.0, pageFlutter + 0.45);
    spawnKeyBurst(idx, burstColor, 7);
    setTimeout(() => {
      wk.targetPress = 0;
    }, 180);
  }

  function triggerBlackKey(idx) {
    const bk = blackKeys[idx];
    if (!bk) return;
    bk.targetPress = 1;
    pageFlutter = Math.min(1.0, pageFlutter + 0.35);
    setTimeout(() => {
      bk.targetPress = 0;
    }, 180);
  }

  function triggerLidPulse() {
    lidPulse = 1.5;
  }

  function triggerPageFlip() {
    pageFlutter = 1.2;
  }

  function triggerChimes() {
    chimes.forEach((c) => {
      c.swingBoost = 1.0;
    });
  }

  function triggerWaterfallBurst() {
    triggerChimes();
    for (let i = 0; i < whiteKeys.length; i += 2) {
      spawnKeyBurst(i, '#ffd978', 4);
    }
  }

  function triggerPedal(idx) {
    if (pedals[idx]) pedals[idx].press = 1.0;
  }

  function setGuideHighlight(keyIndex, strength) {
    const wk = whiteKeys[keyIndex];
    if (wk) wk.guidePulse = Math.max(wk.guidePulse, strength);
  }

  function setFeverLevel(level) {
    feverLevel = level;
  }

  function setTheme(themeKey) {
    if (LID_THEMES[themeKey]) targetLidTheme = themeKey;
  }

  function update(dt, elapsed, isNight) {
    root.position.y = Math.sin(elapsed * 0.72) * 0.16;

    lidPulse = Math.max(0, lidPulse - dt * 1.4);
    lidUniforms.uTime.value = elapsed;
    lidUniforms.uPulse.value = lidPulse;
    lidUniforms.uFever.value += (feverLevel / 3 - lidUniforms.uFever.value) * Math.min(1, dt * 2.5);

    const lt = LID_THEMES[targetLidTheme] || LID_THEMES.night;
    const tLerp = Math.min(1, dt * 3.0);
    powder.opacity += ((targetLidTheme === 'snow' ? 1 : 0) - powder.opacity) * tLerp;
    for (const bank of snowBanks) bank.visible = powder.opacity > 0.015;
    lidUniforms.uLow.value.lerp(lt.low, tLerp);
    lidUniforms.uMid.value.lerp(lt.mid, tLerp);
    lidUniforms.uHigh.value.lerp(lt.high, tLerp);
    lidUniforms.uRiverA.value.lerp(lt.riverA, tLerp);
    lidUniforms.uRiverB.value.lerp(lt.riverB, tLerp);

    // 乐谱书页随微风和弹奏轻柔向前翻动（只向 +Z 外侧翻，绝不插进谱板！）
    pageFlutter = Math.max(0, pageFlutter - dt * 1.6);
    const flipAngle = Math.abs(Math.sin(elapsed * 2.2)) * 0.06 + Math.sin(pageFlutter * Math.PI) * 0.52;
    centerStand.rightPagePivot.rotation.y = -flipAngle;

    for (let i = 0; i < whiteKeys.length; i++) {
      const wk = whiteKeys[i];
      wk.pressAmount += (wk.targetPress - wk.pressAmount) * Math.min(1, dt * 22);
      wk.pivot.rotation.x = wk.pressAmount * 0.11;

      wk.glow = Math.max(0, wk.glow - dt * 2.4);
      const activeGlow = Math.max(wk.glow, wk.guidePulse);

      if (activeGlow > 0.02) {
        wk.mat.emissive.setHex(0xf7bd4a);
        wk.mat.emissiveIntensity = activeGlow * 0.72;
      } else if (isNight) {
        wk.mat.emissive.setHex(0xffdfa3);
        wk.mat.emissiveIntensity = 0.22;
      } else {
        wk.mat.emissive.setHex(0x000000);
        wk.mat.emissiveIntensity = 0;
      }

      wk.haloMat.opacity = activeGlow * 0.9;
      const hs = 0.85 + activeGlow * 0.4 + Math.sin(elapsed * 8) * 0.05 * wk.guidePulse;
      wk.halo.scale.set(hs, hs, hs);
      wk.guidePulse = Math.max(0, wk.guidePulse - dt * 4.5);

      const st = strings[i];
      st.glow = Math.max(0, st.glow - dt * 2.2);
      if (st.glow > 0.01) {
        st.mesh.material.color.setRGB(
          THREE.MathUtils.lerp(0.9, 1.0, st.glow),
          THREE.MathUtils.lerp(0.73, 0.95, st.glow),
          THREE.MathUtils.lerp(0.37, 0.7, st.glow)
        );
        st.mesh.scale.set(1 + st.glow * 1.2, 1, 1 + st.glow * 1.2);
      } else {
        st.mesh.material.color.setHex(0xe6ba5e);
        st.mesh.scale.set(1, 1, 1);
      }
    }

    for (const bk of blackKeys) {
      bk.pressAmount += (bk.targetPress - bk.pressAmount) * Math.min(1, dt * 22);
      bk.pivot.rotation.x = bk.pressAmount * 0.1;
    }

    for (const p of pedals) {
      p.press = Math.max(0, p.press - dt * 3.5);
      p.mesh.rotation.x = p.press * 0.24;
    }

    for (const c of chimes) {
      c.swingBoost = Math.max(0, c.swingBoost - dt * 0.65);
      const amp = 0.06 + c.swingBoost * 0.32 + feverLevel * 0.04;
      c.group.rotation.z = Math.sin(elapsed * (2.2 + c.swingBoost * 3.8) + c.phase) * amp;
      c.group.rotation.x = Math.cos(elapsed * 1.7 + c.phase) * amp * 0.55;
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.age += dt;
      const t = sp.age / sp.maxAge;
      if (t >= 1) {
        root.remove(sp.mesh);
        sp.mesh.material.dispose();
        sparks.splice(i, 1);
      } else {
        sp.mesh.position.x += sp.vx * dt;
        sp.mesh.position.y += sp.vy * dt;
        sp.mesh.position.z += sp.vz * dt;
        sp.vy -= 6.5 * dt;
        sp.mesh.rotation.x += dt * 5;
        sp.mesh.rotation.y += dt * 5;
        sp.mesh.material.opacity = (1 - t) * 0.9;
      }
    }
  }

  return {
    root,
    rainSurfaces: [lidMesh, ...whiteKeys.map(key => key.mesh), ...blackKeys.map(key => key.mesh)],
    whiteKeys,
    blackKeys,
    strings,
    triggerWhiteKey,
    triggerBlackKey,
    triggerLidPulse,
    triggerPageFlip,
    triggerChimes,
    triggerWaterfallBurst,
    triggerPedal,
    setGuideHighlight,
    setFeverLevel,
    setTheme,
    update
  };
}
