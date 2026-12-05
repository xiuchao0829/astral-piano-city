import * as THREE from 'three';
import { makeToonMat } from './toonStyle.js';

/**
 * 程序化手绘微纹理与高精度 3D 微缩建筑构件库
 * 参考《星海漂流城》工艺密度：石砖拼接缝、层叠红陶瓦、手工抹灰、木纹、
 * 内凹拱窗与精细窗棂、镂空铁艺栏杆、迷你阳台花箱与黄铜壁挂灯。
 */

function makeRepeatingTex(canvas, rx = 2, ry = 2) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 1. 暖奶油砂岩石砖拼接缝微纹理
export function createStoneMasonryTexture(rx = 2, ry = 2) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#cbb89c';
  ctx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const rowH = 256 / rows;
  const palette = ['#f6ebd8', '#f0e2c9', '#ecdcbf', '#f8efe0', '#e8d5b7'];
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 32;
    for (let x = -32; x < 256; x += 64) {
      ctx.fillStyle = palette[(r * 7 + Math.abs(x)) % palette.length];
      ctx.fillRect(x + off + 2, r * rowH + 2, 60, rowH - 4);
      // 细微手工质感斑点
      ctx.fillStyle = 'rgba(130, 102, 74, 0.08)';
      ctx.fillRect(x + off + 6, r * rowH + rowH - 8, 52, 4);
      ctx.strokeStyle = 'rgba(84, 64, 48, 0.34)';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(x + off + 2, r * rowH + 2, 60, rowH - 4);
    }
  }
  return makeRepeatingTex(c, rx, ry);
}

// 2. 层叠圆弧红陶瓦片微纹理
export function createTerracottaTileTexture(rx = 2, ry = 2) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#9c3624';
  ctx.fillRect(0, 0, 256, 256);

  const rows = 9;
  const rowH = 256 / rows;
  const palette = ['#dc6145', '#d2553a', '#e36b4e', '#c94c33', '#d85c40'];
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 16;
    for (let x = -16; x < 256; x += 32) {
      ctx.fillStyle = palette[(r * 5 + Math.abs(x)) % palette.length];
      ctx.beginPath();
      ctx.roundRect(x + off + 1, r * rowH + 1, 30, rowH - 2, [0, 0, 9, 9]);
      ctx.fill();
      // 瓦片高光边与下沿叠影
      ctx.strokeStyle = 'rgba(255, 214, 185, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + off + 5, r * rowH + 4);
      ctx.lineTo(x + off + 27, r * rowH + 4);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(72, 24, 16, 0.55)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(x + off + 1, r * rowH + 1, 30, rowH - 2, [0, 0, 9, 9]);
      ctx.stroke();
    }
  }
  return makeRepeatingTex(c, rx, ry);
}

// 3. 手工抹灰奶油墙面微纹理
export function createPlasterWallTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fbf0dc';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 420; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    const r = 4 + (i % 9);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(232, 212, 182, 0.24)' : 'rgba(255, 252, 244, 0.32)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // 极淡的局部露石肌理
  ctx.strokeStyle = 'rgba(170, 146, 118, 0.16)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 12; i++) {
    ctx.strokeRect(18 + ((i * 71) % 190), 18 + ((i * 43) % 190), 34, 16);
  }
  return makeRepeatingTex(c, 1.5, 1.5);
}

// 4. 温暖明亮木纹微纹理（提亮底色，避免叠色发黑）
export function createWoodGrainTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#cf9e6e';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 8) {
    ctx.fillStyle = y % 16 === 0 ? 'rgba(156, 106, 66, 0.22)' : 'rgba(242, 206, 162, 0.2)';
    ctx.fillRect(0, y, 256, 4);
  }
  ctx.strokeStyle = 'rgba(116, 76, 48, 0.24)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(0, i * 64);
    ctx.lineTo(256, i * 64);
    ctx.stroke();
  }
  return makeRepeatingTex(c, 2, 2);
}

// 5. 暖金渐变拱窗透光玻璃贴图（带手绘窗棂暗影）
export function createArchWindowGlassTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2d1e18';
  ctx.fillRect(0, 0, 128, 160);

  const grad = ctx.createRadialGradient(64, 98, 6, 64, 86, 72);
  grad.addColorStop(0, '#fff9df');
  grad.addColorStop(0.55, '#ffc966');
  grad.addColorStop(1, '#d67e2c');
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(12, 150);
  ctx.lineTo(12, 56);
  ctx.arc(64, 56, 52, Math.PI, 0, false);
  ctx.lineTo(116, 150);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 构建整套带微纹理的精工材质集
 */
export function createCraftPalette(gradientMap) {
  const stoneTex = createStoneMasonryTexture(2, 2);
  const roofTex = createTerracottaTileTexture(2.2, 2.2);
  const plasterTex = createPlasterWallTexture();
  const woodTex = createWoodGrainTexture();
  const archGlassTex = createArchWindowGlassTexture();

  function texturedToon(color, map, opts = {}) {
    const m = makeToonMat(color, gradientMap, opts);
    m.map = map;
    m.needsUpdate = true;
    return m;
  }

  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffe9aa',
    map: archGlassTex,
    emissive: '#ffbe4a',
    emissiveMap: archGlassTex,
    emissiveIntensity: 0.78,
    roughness: 0.35
  });
  windowGlowMat.userData.outlineParameters = { visible: false };

  return {
    stoneMat: texturedToon('#ffffff', stoneTex, { outlineThickness: 0.0032 }),
    stoneDarkMat: texturedToon('#e6d9c4', stoneTex, { outlineThickness: 0.003 }),
    creamWallMat: texturedToon('#ffffff', plasterTex, { outlineThickness: 0.0034 }),
    roofMat: texturedToon('#ffffff', roofTex, { outlineThickness: 0.0036 }),
    roofDarkMat: makeToonMat('#b8523d', gradientMap, { outlineThickness: 0.0032 }),
    timberMat: texturedToon('#c48e62', woodTex, { outlineThickness: 0.0028 }),
    woodLightMat: texturedToon('#ecc292', woodTex, { outlineThickness: 0.0028 }),
    grassMat: makeToonMat('#84b86c', gradientMap, { outlineThickness: 0.0026 }),
    goldMat: makeToonMat('#e5b659', gradientMap, { outlineThickness: 0.003 }),
    brassMat: makeToonMat('#d19f49', gradientMap, { outlineThickness: 0.0028 }),
    ironMat: makeToonMat('#8f735b', gradientMap, { outlineThickness: 0.0024 }),
    shutterMat: makeToonMat('#6d9686', gradientMap, { outlineThickness: 0.0024 }),
    sailMat: makeToonMat('#fff8ec', gradientMap, { outlineThickness: 0.0024 }),
    windowGlowMat
  };
}

/**
 * 精工构件 1：真·内凹拱窗（石质拱券框 + 内凹窗洞 + 精细3D木窗棂 + 百叶窗扇 + 迷你花箱）
 */
export function createRecessedArchWindow(palette, w = 0.42, h = 0.56, opts = {}) {
  const g = new THREE.Group();
  const halfW = w / 2;
  const rectH = h * 0.62;
  const archR = halfW;

  // 深色内凹窗洞背板 + 透光拱窗玻璃（稍微退后形成真实立面进深）
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.88, h * 0.92), palette.windowGlowMat);
  glass.position.set(0, 0, 0.015);
  g.add(glass);

  // 立体外框：左右石柱 + 半圆石拱券 + 顶部拱心石（Keystone）
  const jambGeo = new THREE.BoxGeometry(0.06, rectH, 0.09);
  [-halfW, halfW].forEach((jx) => {
    const jamb = new THREE.Mesh(jambGeo, palette.stoneMat);
    jamb.position.set(jx, -h * 0.18, 0.045);
    g.add(jamb);
  });
  const archRim = new THREE.Mesh(new THREE.TorusGeometry(archR, 0.036, 8, 16, Math.PI), palette.stoneMat);
  archRim.position.set(0, rectH * 0.5 - h * 0.18, 0.045);
  const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.11), palette.stoneDarkMat);
  keystone.position.set(0, rectH * 0.5 - h * 0.18 + archR, 0.05);
  g.add(archRim, keystone);

  // 精细 3D 十字木质窗棂
  const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.028, h * 0.9, 0.05), palette.timberMat);
  mullionV.position.set(0, 0, 0.036);
  const mullionH1 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.028, 0.05), palette.timberMat);
  mullionH1.position.set(0, 0.06, 0.036);
  const mullionH2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.024, 0.05), palette.timberMat);
  mullionH2.position.set(0, -0.14, 0.036);
  g.add(mullionV, mullionH1, mullionH2);

  // 外挑倒角石窗台
  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.06, 0.14), palette.stoneMat);
  sill.position.set(0, -h * 0.5, 0.06);
  g.add(sill);

  // 可选：两侧复古绿百叶窗扇
  if (opts.shutters) {
    [-1, 1].forEach((dir) => {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(w * 0.36, rectH * 0.96, 0.035), palette.shutterMat);
      sh.position.set(dir * (halfW + w * 0.22), -h * 0.18, 0.05);
      sh.rotation.y = -dir * 0.22;
      g.add(sh);
    });
  }

  // 可选：迷你窗台花箱 + 盛开小花与绿叶
  if (opts.flowerBox !== false) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.1, 0.13), palette.woodLightMat);
    box.position.set(0, -h * 0.5 - 0.07, 0.08);
    g.add(box);
    const flowerCols = ['#ff88a6', '#ffda63', '#ff9b66', '#ffffff'];
    for (let i = 0; i < 4; i++) {
      const fx = -halfW * 0.65 + (i / 3) * w * 0.65;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), palette.grassMat);
      leaf.position.set(fx, -h * 0.5 + 0.01, 0.1);
      const fl = new THREE.Mesh(
        new THREE.SphereGeometry(0.038, 6, 5),
        new THREE.MeshBasicMaterial({ color: flowerCols[i % flowerCols.length] })
      );
      fl.material.userData.outlineParameters = { visible: false };
      fl.position.set(fx, -h * 0.5 + 0.05, 0.12);
      g.add(leaf, fl);
    }
  }

  return g;
}

/**
 * 精工构件 2：镂空铁艺栏杆迷你阳台 + 阳台花箱
 */
export function createIronBalcony(palette, width = 0.78, depth = 0.34) {
  const g = new THREE.Group();

  // 石质挑台底板 + 底部双石托架（Corbels）
  const slab = new THREE.Mesh(new THREE.BoxGeometry(width, 0.08, depth), palette.stoneMat);
  slab.position.set(0, 0, depth / 2);
  g.add(slab);

  [-width * 0.34, width * 0.34].forEach((cx) => {
    const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, depth * 0.7), palette.stoneDarkMat);
    corbel.position.set(cx, -0.09, depth * 0.35);
    g.add(corbel);
  });

  // 镂空铁艺栏杆（上下扶手 + 垂直细铁栅 + 中间精致铁艺圆环花饰）
  const railH = 0.28;
  const topFront = new THREE.Mesh(new THREE.BoxGeometry(width + 0.02, 0.026, 0.026), palette.ironMat);
  topFront.position.set(0, railH, depth - 0.02);
  const botFront = new THREE.Mesh(new THREE.BoxGeometry(width, 0.022, 0.022), palette.ironMat);
  botFront.position.set(0, 0.06, depth - 0.02);
  g.add(topFront, botFront);

  // 左右侧栏杆
  [-width / 2 + 0.02, width / 2 - 0.02].forEach((sx) => {
    const sideTop = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, depth), palette.ironMat);
    sideTop.position.set(sx, railH, depth / 2);
    const cornerPost = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, railH + 0.04, 6), palette.ironMat);
    cornerPost.position.set(sx, railH / 2 + 0.02, depth - 0.02);
    const brassKnob = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), palette.goldMat);
    brassKnob.position.set(sx, railH + 0.05, depth - 0.02);
    g.add(sideTop, cornerPost, brassKnob);
  });

  // 密集垂直铁艺栏柱 + 中央镂空花环
  const bars = 7;
  for (let i = 1; i < bars; i++) {
    const bx = -width / 2 + (i / bars) * width;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, railH - 0.04, 5), palette.ironMat);
    bar.position.set(bx, railH / 2 + 0.02, depth - 0.02);
    g.add(bar);
  }
  [-width * 0.22, 0, width * 0.22].forEach((rx) => {
    const scroll = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.01, 6, 12), palette.ironMat);
    scroll.position.set(rx, railH * 0.56, depth - 0.02);
    g.add(scroll);
  });

  // 挂在栏杆外侧的迷你花箱
  const fBox = new THREE.Mesh(new THREE.BoxGeometry(width * 0.52, 0.09, 0.1), palette.woodLightMat);
  fBox.position.set(0, railH - 0.04, depth + 0.04);
  g.add(fBox);
  [-0.12, 0, 0.12].forEach((fx, idx) => {
    const fl = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 6, 5),
      new THREE.MeshBasicMaterial({ color: idx === 1 ? '#ffe070' : '#ff8aa8' })
    );
    fl.material.userData.outlineParameters = { visible: false };
    fl.position.set(fx, railH + 0.03, depth + 0.05);
    g.add(fl);
  });

  return g;
}

/**
 * 精工构件 3：弯钩黄铜壁挂灯（Brass Wall Sconce）
 */
export function createBrassWallLamp(palette, lampBulbs) {
  const g = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.025, 8), palette.brassMat);
  plate.rotation.x = Math.PI / 2;
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 6), palette.brassMat);
  arm.rotation.x = Math.PI / 2;
  arm.position.set(0, 0.04, 0.09);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.07, 6), palette.brassMat);
  cap.position.set(0, 0.02, 0.17);

  const bulbMat = new THREE.MeshStandardMaterial({
    color: '#fff4c4',
    emissive: '#ffbc47',
    emissiveIntensity: 0.9
  });
  bulbMat.userData.outlineParameters = { visible: false };
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.036, 0.11, 6), bulbMat);
  glass.position.set(0, -0.05, 0.17);

  g.add(plate, arm, cap, glass);
  lampBulbs.push(bulbMat);
  return g;
}

/**
 * 精工构件 4：沿路径点生成精致「镂空铁艺 + 石柱」花园护栏
 */
export function buildWroughtIronFence(palette, points, baseY) {
  const fg = new THREE.Group();
  for (let i = 0; i < points.length; i++) {
    const [x, z] = points[i];
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.42, 0.11), palette.stoneMat);
    post.position.set(x, baseY + 0.21, z);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 0.15), palette.stoneDarkMat);
    cap.position.set(x, baseY + 0.43, z);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), palette.goldMat);
    ball.position.set(x, baseY + 0.49, z);
    fg.add(post, cap, ball);

    if (i < points.length - 1) {
      const [nx, nz] = points[i + 1];
      const dx = nx - x;
      const dz = nz - z;
      const len = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);
      const seg = new THREE.Group();
      seg.position.set((x + nx) / 2, baseY, (z + nz) / 2);
      seg.rotation.y = yaw;

      const rTop = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, len), palette.ironMat);
      rTop.position.y = 0.36;
      const rBot = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, len), palette.ironMat);
      rBot.position.y = 0.1;
      seg.add(rTop, rBot);

      const count = Math.max(3, Math.floor(len / 0.18));
      for (let k = 1; k < count; k++) {
        const bz = -len / 2 + (k / count) * len;
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.28, 5), palette.ironMat);
        bar.position.set(0, 0.23, bz);
        seg.add(bar);
      }
      // 中央铁艺圆环花饰
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.011, 6, 12), palette.ironMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(0, 0.23, 0);
      seg.add(ring);

      fg.add(seg);
    }
  }
  return fg;
}
