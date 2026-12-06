import * as THREE from 'three';
import { makeToonMat } from './toonStyle.js';
import {
  createCraftPalette,
  createRecessedArchWindow,
  createIronBalcony,
  createBrassWallLamp,
  buildWroughtIronFence
} from './craftMaterials.js';

/**
 * 高精度微缩工艺品级「音律浮城」小镇（参考《星海漂流城》细节密度）：
 * - 表面自带程序化石砖拼接缝、层叠红陶瓦、手工抹灰与木纹微纹理；
 * - 真 3D 立面进深：内凹拱窗 + 精细木质窗棂 + 百叶窗 + 迷你阳台花箱 + 镂空铁艺栏杆 + 黄铜壁挂灯 + 3D 脊瓦与木椽；
 * - 1:1 保持新效果图左低右高黄金错位布局与双人圆舞曲音乐盒。
 */
export function createPianoCity(pianoRoot, gradientMap) {
  const cityGroup = new THREE.Group();
  pianoRoot.add(cityGroup);

  const P = createCraftPalette(gradientMap);
  const lampBulbs = [];
  const roofSnow = [];
  const snowMaterial = new THREE.MeshStandardMaterial({
    color: '#f7fbff', emissive: '#324559', emissiveIntensity: 0.35, roughness: 0.94, side: THREE.DoubleSide, transparent: true, opacity: 0
  });
  snowMaterial.userData.outlineParameters = { visible: false };

  // Sample from the ridge downwards. Vary the melt line and taper the lip into the tiles.
  function addRoofSnow(roof, sample, columns, phase) {
    const positions = [];
    const indices = [];
    const rows = 6;
    for (let row = 0; row <= rows; row++) {
      const v = row / rows;
      for (let col = 0; col <= columns; col++) {
        const u = col / columns;
        const angle = 2 * Math.PI * u + phase;
        const drift = 0.72 + 0.14 * Math.sin(angle) + 0.09 * Math.cos(3 * angle)
          + 0.045 * Math.sin(5 * angle);
        const thickness = (0.018 + 0.028 * Math.sin(Math.PI * v)) * (1 - 0.75 * v ** 4);
        positions.push(...sample(u, v * drift, thickness));
        if (row && col) {
          const i = row * (columns + 1) + col;
          indices.push(i - columns - 2, i - 1, i, i - columns - 2, i, i - columns - 1);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const cap = new THREE.Mesh(geometry, snowMaterial);
    cap.visible = false;
    cap.receiveShadow = true;
    roof.add(cap);
    roofSnow.push(cap);
  }

  function addSpireSnow(roof) {
    const { radius, height, radialSegments } = roof.geometry.parameters;
    addRoofSnow(roof, (u, reach, thickness) => {
      const segment = u * radialSegments;
      const step = 2 * Math.PI / radialSegments;
      const angle = Math.floor(segment) * step;
      const t = segment % 1;
      const r = radius * reach;
      return [
        r * THREE.MathUtils.lerp(Math.sin(angle), Math.sin(angle + step), t),
        height * (0.5 - reach) + thickness * radius,
        r * THREE.MathUtils.lerp(Math.cos(angle), Math.cos(angle + step), t)
      ];
    }, radialSegments * 8, height * 3);
  }

  // 辅助：精致复古铁艺落地灯笼路灯
  function createLanternLamp(x, y, z, scale = 1, rotY = 0) {
    const lg = new THREE.Group();
    lg.position.set(x, y, z);
    lg.rotation.y = rotY;
    lg.scale.setScalar(scale);

    const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.11, 0.16, 8), P.ironMat);
    lBase.position.y = 0.08;
    const lCollar = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.016, 6, 12), P.brassMat);
    lCollar.rotation.x = Math.PI / 2;
    lCollar.position.y = 0.18;
    const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.038, 1.15, 6), P.ironMat);
    lPost.position.y = 0.66;
    const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.11, 6), P.brassMat);
    lCap.position.set(0, 1.32, 0);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: '#fff4c4',
      emissive: '#ffbc47',
      emissiveIntensity: 0.75
    });
    bulbMat.userData.outlineParameters = { visible: false };
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.056, 0.18, 6), bulbMat);
    lantern.position.set(0, 1.18, 0);

    lg.add(lBase, lCollar, lPost, lCap, lantern);
    cityGroup.add(lg);
    lampBulbs.push(bulbMat);
    return lg;
  }

  // 辅助：高精度双坡层叠瓦片屋顶（含 3D 立体屋脊瓦 + 出挑木椽子 + 博风板）
  function buildCraftGableRoof(width, depth, ridgeH) {
    const rg = new THREE.Group();

    // 山墙三角
    const gable = new THREE.Shape();
    gable.moveTo(-width / 2, 0);
    gable.lineTo(width / 2, 0);
    gable.lineTo(0, ridgeH);
    gable.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gable, { depth, bevelEnabled: false });
    gableGeo.translate(0, 0, -depth / 2);
    const gableMesh = new THREE.Mesh(gableGeo, P.creamWallMat);
    gableMesh.castShadow = true;
    rg.add(gableMesh);

    const slopeLen = Math.hypot(width / 2 + 0.16, ridgeH + 0.06);
    const slopeAng = Math.atan2(ridgeH, width / 2);
    const overDepth = depth + 0.28;

    // 左右双坡瓦片板（带层叠红陶瓦微纹理）
    const slopeGeo = new THREE.BoxGeometry(slopeLen, 0.09, overDepth);
    [-1, 1].forEach((side) => {
      const slope = new THREE.Mesh(slopeGeo, P.roofMat);
      slope.position.set(side * (width * 0.27), ridgeH * 0.48, 0);
      slope.rotation.z = -side * slopeAng;
      slope.castShadow = true;
      rg.add(slope);
      addRoofSnow(slope, (u, reach, thickness) => [
        side * slopeLen * (reach - 0.5),
        0.046 + thickness,
        overDepth * (u - 0.5) * (0.97 + 0.02 * Math.sin(reach * 7))
      ], 24, width + side);

      // 前后两道深木博风板（明确错出屋顶板外侧 0.022，彻底杜绝屋檐 Z-fighting 闪烁！）
      [-1, 1].forEach((endDir) => {
        const barge = new THREE.Mesh(new THREE.BoxGeometry(slopeLen + 0.04, 0.1, 0.036), P.timberMat);
        barge.position.set(side * (width * 0.27), ridgeH * 0.45, endDir * (overDepth / 2 + 0.02));
        barge.rotation.z = -side * slopeAng;
        rg.add(barge);
      });

      // 檐下整齐出挑的 3D 木椽子（Rafters）
      for (let r = -2; r <= 2; r++) {
        const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.05), P.timberMat);
        rafter.position.set(side * (width / 2 + 0.05), -0.02, (r / 2.2) * (depth * 0.44));
        rg.add(rafter);
      }
    });

    // 3D 立体圆弧屋脊瓦
    const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, overDepth + 0.06, 8), P.roofDarkMat);
    ridge.rotation.x = Math.PI / 2;
    ridge.position.set(0, ridgeH + 0.05, 0);
    rg.add(ridge);
    return rg;
  }

  // =========================================================================
  // 1. 琴键最左端「童话精品红瓦驿站小屋」（阁楼圆窗 + 条纹雨棚 + 老虎窗 + 音符招牌 + 花盆）
  // =========================================================================
  const leftHut = new THREE.Group();
  leftHut.position.set(-6.45, 0.62, 2.60);
  leftHut.rotation.y = 0.16;
  leftHut.userData.interactId = 'hut';
  cityGroup.add(leftHut);

  const hutBase = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.16, 1.46), P.stoneMat);
  hutBase.position.y = 0.08;
  const hutWall = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.86, 0.98), P.creamWallMat);
  hutWall.position.set(0, 0.59, -0.06);
  hutWall.castShadow = true;
  hutWall.userData.interactId = 'hut';

  // 凸出温暖木筋立柱与腰梁（与石裙脚深度明确错开，彻底 0 Z-fighting！）
  const hBeam = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.065, 1.07), P.timberMat);
  hBeam.position.set(0, 1.0, -0.06);
  const hSkirt = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.13, 1.06), P.stoneDarkMat);
  hSkirt.position.set(0, 0.23, -0.06);
  [-0.53, 0.53].forEach((bx) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.72, 1.02), P.timberMat);
    col.position.set(bx, 0.65, -0.06);
    leftHut.add(col);
  });

  // 高精细层叠瓦片双坡屋顶 + 砖砌烟囱与石烟囱帽
  const hutRoof = buildCraftGableRoof(1.06, 0.98, 0.58);
  hutRoof.position.set(0, 1.02, -0.06);
  const hutChim = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.46, 0.18), P.stoneMat);
  hutChim.position.set(-0.28, 1.42, -0.24);
  const hutChimCap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.24), P.roofDarkMat);
  hutChimCap.position.set(-0.28, 1.66, -0.24);

  // 右坡迷你红瓦老虎窗（Dormer Window）
  const dormer = new THREE.Group();
  dormer.position.set(0.32, 1.24, -0.06);
  dormer.rotation.y = Math.PI / 2;
  const dBody = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.26), P.creamWallMat);
  const dRoof = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 4), P.roofMat);
  dRoof.position.y = 0.2;
  dRoof.rotation.y = Math.PI / 4;
  const dWin = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.18), P.windowGlowMat);
  dWin.position.set(0, 0, 0.135);
  addSpireSnow(dRoof);
  dormer.add(dBody, dRoof, dWin);

  leftHut.add(hutBase, hutWall, hBeam, hSkirt, hutRoof, hutChim, hutChimCap, dormer);

  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = haloCanvas.height = 64;
  const haloContext = haloCanvas.getContext('2d');
  const haloGradient = haloContext.createRadialGradient(32, 32, 0, 32, 32, 32);
  haloGradient.addColorStop(0, 'rgba(255,235,171,0.95)');
  haloGradient.addColorStop(0.32, 'rgba(255,186,93,0.48)');
  haloGradient.addColorStop(1, 'rgba(255,161,70,0)');
  haloContext.fillStyle = haloGradient;
  haloContext.fillRect(0, 0, 64, 64);
  const rainLampHalo = new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(haloCanvas), transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending
  });
  function addRainHalo(parent, position, size, offsetZ) {
    const halo = new THREE.Sprite(rainLampHalo);
    halo.position.copy(position);
    halo.position.z += offsetZ;
    halo.scale.set(size, size, 1);
    halo.raycast = () => {};
    parent.add(halo);
  }

  // 正面山墙：暖金发光阁楼圆窗（带木框与十字窗棂）
  const atticGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.04, 16), P.windowGlowMat);
  atticGlass.rotation.x = Math.PI / 2;
  atticGlass.position.set(0, 1.25, 0.44);
  const atticRim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 8, 18), P.timberMat);
  atticRim.position.set(0, 1.25, 0.46);
  const atticCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.28, 0.03), P.timberMat);
  atticCrossV.position.set(0, 1.25, 0.465);
  const atticCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.022, 0.03), P.timberMat);
  atticCrossH.position.set(0, 1.25, 0.465);
  addRainHalo(leftHut, atticGlass.position, 0.88, 0.04);
  leftHut.add(atticGlass, atticRim, atticCrossV, atticCrossH);

  // 精致木门 + 金门把 + 红白条纹帆布咖啡屋小雨棚 + 门前两盆小花盆
  const hDoorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.54, 0.06), P.stoneMat);
  hDoorFrame.position.set(-0.14, 0.43, 0.43);
  const hDoor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.49, 0.07), P.timberMat);
  hDoor.position.set(-0.14, 0.42, 0.44);
  const hKnob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), P.goldMat);
  hKnob.position.set(-0.04, 0.42, 0.485);
  leftHut.add(hDoorFrame, hDoor, hKnob);

  // 红白条纹小雨棚
  const stripeRed = makeToonMat('#d85b48', gradientMap, { outlineThickness: 0.002 });
  const stripeCream = makeToonMat('#fff7e8', gradientMap, { outlineThickness: 0.002 });
  for (let s = 0; s < 5; s++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.045, 0.26), s % 2 === 0 ? stripeRed : stripeCream);
    st.position.set(-0.14 + (s - 2) * 0.095, 0.74, 0.54);
    st.rotation.x = 0.34;
    leftHut.add(st);
  }

  // 正面右侧迷你暖光花窗 + 门旁弯钩黄铜壁挂灯
  const hFrontWin = createRecessedArchWindow(P, 0.26, 0.34, { shutters: false, flowerBox: true });
  hFrontWin.position.set(0.26, 0.58, 0.44);
  const hSconce = createBrassWallLamp(P, lampBulbs);
  hSconce.position.set(-0.38, 0.68, 0.44);
  leftHut.add(hFrontWin, hSconce);

  // 门前两盆迷你暖陶花盆
  [-0.36, 0.08].forEach((px, idx) => {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.09, 8), P.roofDarkMat);
    pot.position.set(px, 0.21, 0.54);
    const bush = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), P.grassMat);
    bush.position.set(px, 0.28, 0.54);
    const fl = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 6, 6),
      new THREE.MeshBasicMaterial({ color: idx === 0 ? '#ff94b2' : '#ffe070' })
    );
    fl.material.userData.outlineParameters = { visible: false };
    fl.position.set(px, 0.34, 0.55);
    leftHut.add(pot, bush, fl);
  });

  // 侧面内凹拱窗（带绿百叶和迷你花箱）+ 悬挑金色音符小招牌
  const hSideWin = createRecessedArchWindow(P, 0.34, 0.44, { shutters: true, flowerBox: true });
  hSideWin.position.set(0.54, 0.62, -0.06);
  hSideWin.rotation.y = Math.PI / 2;
  const signArm = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.025, 0.025), P.ironMat);
  signArm.position.set(0.64, 0.92, 0.34);
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.03), P.woodLightMat);
  signBoard.position.set(0.68, 0.82, 0.34);
  const signNote = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), P.goldMat);
  signNote.position.set(0.68, 0.82, 0.365);
  leftHut.add(hSideWin, signArm, signBoard, signNote);

  // 石阶朝外接到驿站平台，避开最左侧琴键。
  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.16), P.stoneMat);
    step.position.set(-0.17, 0.10 - s * 0.04, 0.69 + s * 0.12);
    leftHut.add(step);
  }
  const hutLanding = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.2, 2.16), P.stoneDarkMat);
  hutLanding.position.set(-6.23, 0.52, 2.76);
  cityGroup.add(hutLanding);
  createLanternLamp(-7.02, 0.62, 3.32, 0.68, 0);
  createLanternLamp(-5.72, 0.62, 3.32, 0.68, 0);

  // =========================================================================
  // 2. 跨越琴腹的「金色悬索琴弦大桥」（温暖木纹桥面 + 双金塔 + 悬链拉索）
  // =========================================================================
  const bridgeGroup = new THREE.Group();
  bridgeGroup.userData.interactId = 'bridge';
  cityGroup.add(bridgeGroup);

  const bStart = new THREE.Vector3(-3.65, 0.56, 0.85);
  const bEnd = new THREE.Vector3(-0.55, 0.62, -4.65);
  const bDir = bEnd.clone().sub(bStart);
  const bLen = bDir.length();
  const bMid = bStart.clone().lerp(bEnd, 0.5);
  const bYaw = Math.atan2(bDir.x, bDir.z);

  const bLocal = new THREE.Group();
  bLocal.position.copy(bMid);
  bLocal.rotation.y = bYaw;
  bridgeGroup.add(bLocal);

  const segs = 15;
  for (let i = 0; i < segs; i++) {
    const t = (i + 0.5) / segs;
    const z = (t - 0.5) * bLen;
    const archY = Math.sin(t * Math.PI) * 0.42;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.07, bLen / segs + 0.025), P.woodLightMat);
    plank.position.set(0, archY, z);
    plank.userData.interactId = 'bridge';
    bLocal.add(plank);
  }

  // 桥面双轨铁轨（细腻金属轨道）
  [-0.18, 0.18].forEach((rx) => {
    const railPts = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      railPts.push(new THREE.Vector3(rx, Math.sin(t * Math.PI) * 0.42 + 0.05, (t - 0.5) * bLen));
    }
    const rCurve = new THREE.CatmullRomCurve3(railPts);
    bLocal.add(new THREE.Mesh(new THREE.TubeGeometry(rCurve, 24, 0.015, 5, false), P.ironMat));
  });

  // =========================================================================
  // 2B. 悬索大桥上的「复古迷你蒸汽小火车」（蒸汽车头 + 2 节客车厢 + 动态白烟！）
  // =========================================================================
  const trainCopperMat = makeToonMat('#d67c52', gradientMap, { outlineThickness: 0.0024 });
  const trainCarMat = makeToonMat('#c87f54', gradientMap, { outlineThickness: 0.0024 });
  const trainRoofMat = makeToonMat('#856352', gradientMap, { outlineThickness: 0.0022 });
  const wheelMat = makeToonMat('#6b5349', gradientMap, { outlineThickness: 0.002 });
  const steamMat = new THREE.MeshBasicMaterial({ color: '#fffaf2', transparent: true, opacity: 0.85 });
  steamMat.userData.outlineParameters = { visible: false };

  function createSteamLocomotive() {
    const loco = new THREE.Group();
    loco.userData.interactId = 'train';
    // 底盘
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.78), P.ironMat);
    chassis.position.y = 0.1;
    // 圆柱锅炉 + 金色蒸汽穹顶 + 喇叭口烟囱
    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.44, 12), trainCopperMat);
    boiler.rotation.x = Math.PI / 2;
    boiler.position.set(0, 0.24, 0.14);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), P.goldMat);
    dome.position.set(0, 0.36, 0.08);
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.042, 0.24, 10), P.ironMat);
    chimney.position.set(0, 0.44, 0.26);
    // 驾驶室 + 暖光车窗 + 车顶
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.32), trainCarMat);
    cab.position.set(0, 0.3, -0.2);
    const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.055, 0.38), trainRoofMat);
    cabRoof.position.set(0, 0.49, -0.2);
    const cabWin = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.13, 0.18), P.windowGlowMat);
    cabWin.position.set(0, 0.34, -0.2);
    // 前置暖光车灯 + 点击加速时亮起的暖金探照光束锥！
    const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), P.windowGlowMat);
    headlight.position.set(0, 0.24, 0.38);
    addRainHalo(loco, headlight.position, 0.58, 0.055);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#ffe599',
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    beamMat.userData.outlineParameters = { visible: false };
    const headBeam = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.35, 12, 1, true), beamMat);
    headBeam.rotation.x = -Math.PI / 2;
    headBeam.position.set(0, 0.24, 1.06);
    loco.userData.beamMat = beamMat;

    // 隐形宽容点击盒，保证任意视角都能轻松点中小火车
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.7, 1.0),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.set(0, 0.3, 0);

    // 6 个车轮
    [-0.19, 0.19].forEach((wx) => {
      [-0.24, 0.0, 0.24].forEach((wz) => {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 10), wheelMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.075, wz);
        loco.add(w);
      });
    });

    loco.add(chassis, boiler, dome, chimney, cab, cabRoof, cabWin, headlight, headBeam, hitBox);
    loco.traverse((c) => {
      if (c.isMesh) c.userData.interactId = 'train';
    });
    return loco;
  }

  function createTrainCarriage() {
    const car = new THREE.Group();
    car.userData.interactId = 'train';
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.66), P.ironMat);
    chassis.position.y = 0.09;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, 0.62), trainCarMat);
    body.position.y = 0.26;
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.66, 10, 1, false, 0, Math.PI), trainRoofMat);
    roof.rotation.z = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    roof.position.y = 0.39;
    // 两侧三扇暖光小车窗
    [-0.18, 0, 0.18].forEach((wz) => {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.11), P.windowGlowMat);
      win.position.set(0, 0.28, wz);
      car.add(win);
    });
    [-0.18, 0.18].forEach((wx) => {
      [-0.2, 0.2].forEach((wz) => {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.036, 10), wheelMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.068, wz);
        car.add(w);
      });
    });
    car.add(chassis, body, roof);
    car.traverse((c) => {
      if (c.isMesh) c.userData.interactId = 'train';
    });
    return car;
  }

  const trainCars = [createSteamLocomotive(), createTrainCarriage(), createTrainCarriage()];
  trainCars.forEach((c) => bLocal.add(c));

  const steamPuffs = [];
  const steamGeo = new THREE.SphereGeometry(0.09, 8, 6);
  const steamRingGeo = new THREE.TorusGeometry(0.11, 0.032, 6, 14);
  steamRingGeo.rotateX(Math.PI / 2);

  function spawnTrainSteam(localPos, burst = false) {
    const count = burst ? 9 : 1;
    for (let i = 0; i < count; i++) {
      const mat = steamMat.clone();
      mat.userData.outlineParameters = { visible: false };
      const isRing = burst && i % 2 === 0;
      const m = new THREE.Mesh(isRing ? steamRingGeo : steamGeo, mat);
      m.position.copy(localPos);
      m.position.y += 0.56 + i * 0.09;
      m.position.x += (Math.random() - 0.5) * 0.1;
      bLocal.add(m);
      steamPuffs.push({
        mesh: m,
        vy: (burst ? 0.85 : 0.48) + Math.random() * 0.32,
        vx: (Math.random() - 0.5) * 0.22,
        vz: (Math.random() - 0.5) * 0.22,
        age: 0,
        maxAge: burst ? 1.8 : 1.25 + Math.random() * 0.4
      });
    }
  }

  [-bLen * 0.24, bLen * 0.24].forEach((tz) => {
    const towerH = 1.68;
    [-0.4, 0.4].forEach((tx) => {
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.058, towerH, 8), P.goldMat);
      pylon.position.set(tx, towerH / 2 + 0.2, tz);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.018, 6, 12), P.brassMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(tx, towerH + 0.14, tz);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), P.goldMat);
      finial.position.set(tx, towerH + 0.26, tz);
      bLocal.add(pylon, collar, finial);
    });
    const cross1 = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.07, 0.07), P.goldMat);
    cross1.position.set(0, towerH - 0.04, tz);
    const cross2 = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.055, 0.055), P.brassMat);
    cross2.position.set(0, towerH * 0.62, tz);
    bLocal.add(cross1, cross2);
  });

  [-0.4, 0.4].forEach((sideX) => {
    const cablePts = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const z = (t - 0.5) * bLen;
      let y;
      if (t < 0.26) {
        y = THREE.MathUtils.lerp(0.32, 1.85, Math.pow(t / 0.26, 0.85));
      } else if (t > 0.74) {
        y = THREE.MathUtils.lerp(0.32, 1.85, Math.pow((1 - t) / 0.26, 0.85));
      } else {
        y = 1.85 - Math.sin(((t - 0.26) / 0.48) * Math.PI) * 0.88;
      }
      cablePts.push(new THREE.Vector3(sideX, y, z));
      if (i > 1 && i < 19 && i % 2 === 0) {
        const deckY = Math.sin(t * Math.PI) * 0.42;
        const h = Math.max(0.12, y - deckY);
        const susp = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, h, 4), P.goldMat);
        susp.position.set(sideX, deckY + h / 2, z);
        bLocal.add(susp);
      }
    }
    const curve = new THREE.CatmullRomCurve3(cablePts);
    bLocal.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.024, 6, false), P.goldMat));
  });

  // =========================================================================
  // 3. 右后 S 型大弧湾「石砖拼接露台 + 镂空铁艺花园栏杆」
  // =========================================================================
  const rightTerraceShape = new THREE.Shape();
  rightTerraceShape.moveTo(1.6, -1.65);
  rightTerraceShape.lineTo(5.35, -1.65);
  rightTerraceShape.bezierCurveTo(5.45, -0.2, 4.9, 1.0, 4.05, 1.7);
  rightTerraceShape.bezierCurveTo(2.45, 3.05, 2.2, 5.5, 0.6, 6.9);
  rightTerraceShape.bezierCurveTo(-0.7, 7.9, -2.6, 7.9, -3.1, 6.6);
  rightTerraceShape.bezierCurveTo(-2.1, 5.2, -0.3, 4.6, 0.8, 3.1);
  rightTerraceShape.bezierCurveTo(1.75, 1.75, 1.8, 0.1, 1.6, -1.65);
  rightTerraceShape.closePath();

  const rtGeo = new THREE.ExtrudeGeometry(rightTerraceShape, {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 36
  });
  rtGeo.rotateX(-Math.PI / 2);
  const rtMesh = new THREE.Mesh(rtGeo, [P.grassMat, P.stoneMat]);
  rtMesh.position.y = 0.08;
  rtMesh.receiveShadow = true;
  cityGroup.add(rtMesh);

  const TERRACE_Y = 0.48;

  // 沿右弧湾内侧装上精致的「镂空铁艺 + 石柱金球」花园护栏！
  const gardenFence = buildWroughtIronFence(
    P,
    [
      [1.72, 1.42],
      [1.82, 0.2],
      [1.68, -1.05],
      [1.18, -2.25],
      [0.42, -3.35]
    ],
    TERRACE_Y
  );
  cityGroup.add(gardenFence);

  // 奶油石板步道
  [
    [2.1, 1.0], [2.3, 0.0], [2.15, -1.1], [1.85, -2.3],
    [1.35, -3.5], [0.85, -4.6], [0.2, -5.6], [-0.4, -6.3]
  ].forEach(([px, pz], idx) => {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.06, 8), P.stoneMat);
    st.position.set(px, TERRACE_Y + 0.02, pz);
    st.rotation.y = idx * 0.5;
    cityGroup.add(st);
  });

  // =========================================================================
  // 4. 右前段：高精细「浪漫双人圆舞曲」音乐盒凉亭（石砖阶 + 镂空铁艺护栏 + 层叠瓦穹顶）
  // =========================================================================
  const gazeboGroup = new THREE.Group();
  gazeboGroup.position.set(3.25, TERRACE_Y, 0.35);
  gazeboGroup.userData.interactId = 'gazebo';
  cityGroup.add(gazeboGroup);

  const gzStep1 = new THREE.Mesh(new THREE.CylinderGeometry(1.24, 1.34, 0.18, 12), P.stoneDarkMat);
  gzStep1.position.y = 0.09;
  const gzGoldRing = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.048, 8, 24), P.goldMat);
  gzGoldRing.rotation.x = Math.PI / 2;
  gzGoldRing.position.y = 0.2;
  const gzStep2 = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.14, 0.16, 12), P.stoneMat);
  gzStep2.position.y = 0.26;
  gzStep2.userData.interactId = 'gazebo';
  gazeboGroup.add(gzStep1, gzGoldRing, gzStep2);

  // 侧面旋转金色大发条钥匙
  const windupKey = new THREE.Group();
  windupKey.position.set(1.28, 0.18, 0.2);
  windupKey.rotation.y = 0.18;
  const kStem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.28, 8), P.goldMat);
  kStem.rotation.z = Math.PI / 2;
  const kEar1 = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.036, 8, 14), P.goldMat);
  kEar1.position.set(0.2, 0.12, 0);
  const kEar2 = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.036, 8, 14), P.goldMat);
  kEar2.position.set(0.2, -0.12, 0);
  windupKey.add(kStem, kEar1, kEar2);
  gazeboGroup.add(windupKey);

  // 6 根带柱础柱头的雕花柱 + 亭间镂空铁艺矮栏杆
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a) * 0.92;
    const cz = Math.sin(a) * 0.92;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.12, 8), P.stoneDarkMat);
    base.position.set(cx, 0.4, cz);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 1.32, 8), P.creamWallMat);
    col.position.set(cx, 1.06, cz);
    col.userData.interactId = 'gazebo';
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.06, 0.1, 8), P.goldMat);
    cap.position.set(cx, 1.74, cz);
    gazeboGroup.add(base, col, cap);

    // 亭间镂空铁艺护栏（留出正面入口 i === 1）
    if (i !== 1) {
      const na = ((i + 1) / 6) * Math.PI * 2;
      const nx = Math.cos(na) * 0.92;
      const nz = Math.sin(na) * 0.92;
      const span = Math.hypot(nx - cx, nz - cz);
      const rg = new THREE.Group();
      rg.position.set((cx + nx) / 2, 0.36, (cz + nz) / 2);
      rg.rotation.y = Math.atan2(nx - cx, nz - cz);
      // 亭间浅香槟暖金镂空护栏（轻盈通透，与音乐盒浑然一体）
      const topR = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, span), P.goldMat);
      topR.position.y = 0.28;
      rg.add(topR);
      for (let b = -2; b <= 2; b++) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.26, 5), P.goldMat);
        bar.position.set(0, 0.15, (b / 3) * span);
        rg.add(bar);
      }
      gazeboGroup.add(rg);
    }
  }

  // 层叠红陶瓦 12 瓣攒尖穹顶 + 6 道 3D 瓦脊肋条
  const gzEave = new THREE.Mesh(new THREE.CylinderGeometry(1.14, 1.14, 0.12, 12), P.stoneMat);
  gzEave.position.y = 1.84;
  const gzRoof = new THREE.Mesh(new THREE.ConeGeometry(1.26, 0.94, 12), P.roofMat);
  gzRoof.position.y = 2.36;
  gzRoof.castShadow = true;
  gzRoof.userData.interactId = 'gazebo';
  for (let r = 0; r < 6; r++) {
    const a = (r / 6) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 1.56, 6), P.roofDarkMat);
    rib.position.set(Math.cos(a) * 0.62, 2.36, Math.sin(a) * 0.62);
    rib.rotation.z = Math.cos(a) * 0.93;
    rib.rotation.x = -Math.sin(a) * 0.93;
    gazeboGroup.add(rib);
  }
  const gzFinial = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), P.goldMat);
  gzFinial.position.y = 2.88;
  addSpireSnow(gzRoof);
  gazeboGroup.add(gzEave, gzRoof, gzFinial);

  // 中心转盘 + 手办级精雕「浪漫双人圆舞曲」小恋人（面对面华尔兹舞姿！）
  const dancerStage = new THREE.Group();
  dancerStage.position.y = 0.36;
  dancerStage.userData.interactId = 'gazebo';
  gazeboGroup.add(dancerStage);

  const stageDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.76, 0.07, 24), P.goldMat);
  const stageInlay = new THREE.Mesh(
    new THREE.CylinderGeometry(0.64, 0.64, 0.08, 24),
    makeToonMat('#fff5e0', gradientMap, { noOutline: true })
  );
  dancerStage.add(stageDisc, stageInlay);

  const skinMat = makeToonMat('#ffe5d2', gradientMap, { outlineThickness: 0.0018 });
  const blushMat = makeToonMat('#ff9eb2', gradientMap, { noOutline: true });
  const dressMainMat = makeToonMat('#f79ab6', gradientMap, { outlineThickness: 0.002 });
  const dressLaceMat = makeToonMat('#fff2f6', gradientMap, { outlineThickness: 0.0018 });
  const ribbonMat = makeToonMat('#e26286', gradientMap, { outlineThickness: 0.0018 });
  const suitMat = makeToonMat('#34466c', gradientMap, { outlineThickness: 0.002 });
  const shirtMat = makeToonMat('#fffdf8', gradientMap, { outlineThickness: 0.0016 });
  const bowtieMat = makeToonMat('#c9424b', gradientMap, { outlineThickness: 0.0016 });
  const shoeMat = makeToonMat('#3a2722', gradientMap, { outlineThickness: 0.0016 });
  const hairDarkMat = makeToonMat('#523424', gradientMap, { outlineThickness: 0.0018 });
  const hairHoneyMat = makeToonMat('#d59a50', gradientMap, { outlineThickness: 0.0018 });

  // ---------- 1. 精雕小淑女（面对 +X 方向的小绅士） ----------
  const lady = new THREE.Group();
  lady.position.set(-0.24, 0.04, 0);
  lady.rotation.y = Math.PI / 2; // 正面朝向小绅士

  // 双腿 + 粉色芭蕾舞鞋
  [-0.048, 0.048].forEach((lx, idx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.02, 0.24, 8), skinMat);
    leg.position.set(lx, 0.13, idx === 0 ? 0.02 : -0.02);
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), ribbonMat);
    shoe.scale.set(0.85, 0.65, 1.45);
    shoe.position.set(lx, 0.025, idx === 0 ? 0.04 : 0.0);
    lady.add(leg, shoe);
  });

  // 三层蓬松蕾丝礼服裙（内衬白纱 + 主体玫瑰粉大摆裙 + 上层波浪裙摆）
  const petticoat = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.36, 18), dressLaceMat);
  petticoat.position.y = 0.3;
  const mainSkirt = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.4, 18), dressMainMat);
  mainSkirt.position.y = 0.34;
  const peplum = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.16, 14), dressLaceMat);
  peplum.position.y = 0.5;

  // 纤细束腰 + 丝绸腰带 + 背后立体大蝴蝶结与飘带
  const bodice = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.052, 0.24, 10), dressMainMat);
  bodice.position.y = 0.63;
  const collarLace = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.018, 6, 14), dressLaceMat);
  collarLace.rotation.x = Math.PI / 2;
  collarLace.position.y = 0.74;
  const waistBelt = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.018, 6, 14), ribbonMat);
  waistBelt.rotation.x = Math.PI / 2;
  waistBelt.position.y = 0.52;
  const bowL = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), ribbonMat);
  bowL.scale.set(1.3, 0.7, 0.5);
  bowL.position.set(-0.045, 0.52, -0.085);
  const bowR = bowL.clone();
  bowR.position.x = 0.045;
  const tailRibbonL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.16, 0.012), ribbonMat);
  tailRibbonL.position.set(-0.028, 0.42, -0.1);
  tailRibbonL.rotation.z = -0.22;
  tailRibbonL.rotation.x = 0.22;
  const tailRibbonR = tailRibbonL.clone();
  tailRibbonR.position.x = 0.028;
  tailRibbonR.rotation.z = 0.22;

  // 精致双肩泡泡袖
  [-0.085, 0.085].forEach((sx) => {
    const puffSleeve = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), dressLaceMat);
    puffSleeve.position.set(sx, 0.71, 0);
    lady.add(puffSleeve);
  });

  // 精致头部 + 五官（灵动双眸 + 柔粉腮红）+ 浪漫金褐盘发 + 金色小皇冠
  const lNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.07, 8), skinMat);
  lNeck.position.y = 0.77;
  const lHead = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), skinMat);
  lHead.position.y = 0.87;

  [-0.036, 0.036].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), P.ironMat);
    eye.position.set(ex, 0.875, 0.095);
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.017, 6, 6), blushMat);
    blush.scale.set(1.2, 0.65, 0.3);
    blush.position.set(ex * 1.45, 0.845, 0.088);
    lady.add(eye, blush);
  });

  const lHairCap = new THREE.Mesh(new THREE.SphereGeometry(0.112, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), hairHoneyMat);
  lHairCap.position.y = 0.88;
  const lHairBack = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), hairHoneyMat);
  lHairBack.position.set(0, 0.84, -0.055);
  const lBun = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), hairHoneyMat);
  lBun.position.set(0, 0.99, -0.045);
  const lTiara = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.012, 6, 14, Math.PI), P.goldMat);
  lTiara.position.set(0, 0.96, 0.025);
  lTiara.rotation.x = -0.25;

  // 华尔兹双臂：左臂轻搭绅士肩头，右臂微扬牵手
  const lArmLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.017, 0.28, 8), skinMat);
  lArmLeft.position.set(0.1, 0.72, 0.14);
  lArmLeft.rotation.x = Math.PI / 2 - 0.15;
  lArmLeft.rotation.z = 0.12;
  const lArmRight = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.017, 0.3, 8), skinMat);
  lArmRight.position.set(-0.14, 0.74, 0.14);
  lArmRight.rotation.x = Math.PI / 2 - 0.32;
  lArmRight.rotation.z = -0.25;

  lady.add(
    petticoat, mainSkirt, peplum, bodice, collarLace, waistBelt,
    bowL, bowR, tailRibbonL, tailRibbonR, lNeck, lHead,
    lHairCap, lHairBack, lBun, lTiara, lArmLeft, lArmRight
  );

  // ---------- 2. 精雕小绅士（面对 -X 方向的小淑女） ----------
  const gent = new THREE.Group();
  gent.position.set(0.24, 0.04, 0);
  gent.rotation.y = -Math.PI / 2; // 正面朝向小淑女

  // 修身双腿 + 小皮鞋
  [-0.052, 0.052].forEach((lx, idx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.36, 8), suitMat);
    leg.position.set(lx, 0.2, idx === 0 ? 0.02 : -0.02);
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), shoeMat);
    shoe.scale.set(0.85, 0.65, 1.5);
    shoe.position.set(lx, 0.028, idx === 0 ? 0.05 : 0.01);
    gent.add(leg, shoe);
  });

  // 燕尾礼服上身 + 白衬衫 V 领 + 酒红领结 + 双排金扣 + 燕尾后摆 + 金肩章
  const gTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.34, 10), suitMat);
  gTorso.position.y = 0.56;
  const gShirt = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.22, 0.03), shirtMat);
  gShirt.position.set(0, 0.6, 0.072);
  const gBowtie = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.028, 0.025), bowtieMat);
  gBowtie.position.set(0, 0.71, 0.082);
  // 双排金色纽扣
  [-0.03, 0.03].forEach((bx) => {
    [0.52, 0.59].forEach((by) => {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), P.goldMat);
      btn.position.set(bx, by, 0.085);
      gent.add(btn);
    });
  });
  // 双片燕尾服后摆
  [-0.036, 0.036].forEach((tx) => {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.24, 0.022), suitMat);
    tail.position.set(tx, 0.33, -0.078);
    tail.rotation.x = 0.14;
    gent.add(tail);
  });
  // 双肩金色肩章
  [-0.095, 0.095].forEach((sx) => {
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.022, 0.055), P.goldMat);
    ep.position.set(sx, 0.73, 0);
    gent.add(ep);
  });

  // 头部 + 五官 + 立体侧分深栗色短发
  const gNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.07, 8), skinMat);
  gNeck.position.y = 0.76;
  const gHead = new THREE.Mesh(new THREE.SphereGeometry(0.106, 14, 12), skinMat);
  gHead.position.y = 0.87;
  [-0.036, 0.036].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), P.ironMat);
    eye.position.set(ex, 0.875, 0.095);
    gent.add(eye);
  });
  const gHairCap = new THREE.Mesh(new THREE.SphereGeometry(0.114, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), hairDarkMat);
  gHairCap.position.y = 0.885;
  const gHairQuiff = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), hairDarkMat);
  gHairQuiff.scale.set(1.4, 0.75, 0.9);
  gHairQuiff.position.set(0.025, 0.955, 0.065);

  // 华尔兹双臂：右臂扶腰，左臂优雅牵住小淑女的手
  const gArmRight = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.3, 8), suitMat);
  gArmRight.position.set(-0.1, 0.64, 0.15);
  gArmRight.rotation.x = Math.PI / 2 + 0.12;
  gArmRight.rotation.z = -0.12;
  const gArmLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.32, 8), suitMat);
  gArmLeft.position.set(0.14, 0.73, 0.14);
  gArmLeft.rotation.x = Math.PI / 2 - 0.32;
  gArmLeft.rotation.z = 0.25;
  // 牵在一起的暖色小手
  const claspedHand = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), skinMat);
  claspedHand.position.set(0.18, 0.8, 0.24);

  gent.add(
    gTorso, gShirt, gBowtie, gNeck, gHead,
    gHairCap, gHairQuiff, gArmRight, gArmLeft, claspedHand
  );

  dancerStage.add(lady, gent);
  dancerStage.traverse((c) => {
    if (c.isMesh) c.userData.interactId = 'gazebo';
  });

  const gzHaloMat = new THREE.MeshBasicMaterial({
    color: '#ffda75',
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide
  });
  gzHaloMat.userData.outlineParameters = { visible: false };
  const gzHalo = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 24), gzHaloMat);
  gzHalo.rotation.x = -Math.PI / 2;
  gzHalo.position.y = 0.41;
  gazeboGroup.add(gzHalo);

  // =========================================================================
  // 5. 右中段：高精度「风车木筋小屋」（石砖基座 + 内凹拱窗百叶 + 铁艺阳台 + 黄铜挂灯 + 层叠瓦顶）
  // =========================================================================
  const windmillGroup = new THREE.Group();
  windmillGroup.position.set(2.35, TERRACE_Y, -2.55);
  windmillGroup.rotation.y = -0.35;
  windmillGroup.userData.interactId = 'windmill';
  cityGroup.add(windmillGroup);

  const millBase = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.28, 1.36), P.stoneMat);
  millBase.position.y = 0.14;
  const millWall = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.18, 1.26), P.creamWallMat);
  millWall.position.y = 0.85;
  millWall.castShadow = true;
  millWall.userData.interactId = 'windmill';

  // 凸出木筋框架（横梁、立柱、斜撑）
  const mBeamTop = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.075, 1.34), P.timberMat);
  mBeamTop.position.y = 1.41;
  const mBeamMid = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.065, 1.32), P.timberMat);
  mBeamMid.position.y = 0.82;
  [-0.75, 0.75].forEach((bx) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.085, 1.18, 1.31), P.timberMat);
    col.position.set(bx, 0.85, 0);
    windmillGroup.add(col);
  });

  // 高精细层叠红陶瓦双坡屋顶（含木椽与博风板）
  const millRoof = buildCraftGableRoof(1.5, 1.26, 0.76);
  millRoof.position.y = 1.44;
  windmillGroup.add(millBase, millWall, mBeamTop, mBeamMid, millRoof);

  // 拱形木门 + 雨棚 + 门口黄铜壁挂灯
  const mDoor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.62, 0.08), P.timberMat);
  mDoor.position.set(0.24, 0.56, 0.64);
  const mDoorCanopy = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.065, 0.28), P.roofDarkMat);
  mDoorCanopy.position.set(0.24, 0.92, 0.75);
  mDoorCanopy.rotation.x = 0.26;
  const mSconce = createBrassWallLamp(P, lampBulbs);
  mSconce.position.set(0.56, 0.84, 0.64);
  windmillGroup.add(mDoor, mDoorCanopy, mSconce);

  // 正面内凹拱窗（配复古绿百叶窗扇 + 迷你花箱）
  const mWinFront = createRecessedArchWindow(P, 0.36, 0.46, { shutters: true, flowerBox: true });
  mWinFront.position.set(-0.34, 0.88, 0.64);
  windmillGroup.add(mWinFront);

  // 侧面迷你镂空铁艺阳台 + 拱窗（左内侧）& 外侧内凹拱窗 + 黄铜挂灯（确保 360° 无死角精工细节！）
  const mSideBalcony = createIronBalcony(P, 0.66, 0.3);
  mSideBalcony.position.set(-0.76, 0.86, 0);
  mSideBalcony.rotation.y = -Math.PI / 2;
  const mSideWin = createRecessedArchWindow(P, 0.34, 0.44, { flowerBox: false });
  mSideWin.position.set(-0.76, 1.12, 0);
  mSideWin.rotation.y = -Math.PI / 2;

  const mOuterWin = createRecessedArchWindow(P, 0.38, 0.48, { shutters: true, flowerBox: true });
  mOuterWin.position.set(0.76, 0.9, 0);
  mOuterWin.rotation.y = Math.PI / 2;
  const mOuterLamp = createBrassWallLamp(P, lampBulbs);
  mOuterLamp.position.set(0.76, 1.08, 0.36);
  mOuterLamp.rotation.y = Math.PI / 2;
  windmillGroup.add(mSideBalcony, mSideWin, mOuterWin, mOuterLamp);

  // 精致格栅帆布风车叶（加水平主轴伸出至 z=0.92，彻底避开屋檐博风板与雨棚，0 闪烁！）
  const millAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.42, 10), P.timberMat);
  millAxle.rotation.x = Math.PI / 2;
  millAxle.position.set(0, 1.98, 0.72);
  windmillGroup.add(millAxle);

  const millHub = new THREE.Group();
  millHub.position.set(0, 1.98, 0.92);
  windmillGroup.add(millHub);

  const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.18, 10), P.goldMat);
  hubCap.rotation.x = Math.PI / 2;
  hubCap.position.z = 0.04;
  millHub.add(hubCap);

  for (let i = 0; i < 4; i++) {
    const bg = new THREE.Group();
    bg.rotation.z = (i / 4) * Math.PI * 2;
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.24, 0.05), P.timberMat);
    spar.position.set(0, 0.64, 0);
    spar.userData.interactId = 'windmill';
    const sail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.92, 0.018), P.sailMat);
    sail.position.set(0.16, 0.74, -0.024);
    sail.userData.interactId = 'windmill';
    bg.add(spar, sail);
    for (let r = 0; r < 4; r++) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.032, 0.036), P.woodLightMat);
      rung.position.set(0.16, 0.34 + r * 0.25, 0.016);
      bg.add(rung);
    }
    millHub.add(bg);
  }

  // =========================================================================
  // 6. 右后段：高精度欧式红瓦钟楼（石砖基座 + 内凹拱窗 + 镂空铁艺小阳台 + 黄铜挂灯 + 层叠瓦顶）
  // =========================================================================
  const clockGroup = new THREE.Group();
  clockGroup.position.set(1.25, TERRACE_Y, -4.65);
  clockGroup.rotation.y = -0.25;
  clockGroup.userData.interactId = 'clocktower';
  cityGroup.add(clockGroup);

  const tPlinth = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.68, 1.44), P.stoneMat);
  tPlinth.position.y = 0.34;
  const tShaft = new THREE.Mesh(new THREE.BoxGeometry(1.24, 2.62, 1.24), P.creamWallMat);
  tShaft.position.y = 1.98;
  tShaft.castShadow = true;
  tShaft.userData.interactId = 'clocktower';
  const tBelt = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.14, 1.38), P.stoneDarkMat);
  tBelt.position.y = 1.76;
  const tCornice = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.16, 1.48), P.stoneMat);
  tCornice.position.y = 3.32;
  clockGroup.add(tPlinth, tShaft, tBelt, tCornice);

  // 檐下 12 个精细石托架（Corbels）
  for (let s = 0; s < 4; s++) {
    for (let k = -1; k <= 1; k++) {
      const corb = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.12), P.stoneDarkMat);
      const ang = (s * Math.PI) / 2;
      corb.position.set(
        Math.sin(ang) * 0.66 + Math.cos(ang) * (k * 0.36),
        3.2,
        Math.cos(ang) * 0.66 - Math.sin(ang) * (k * 0.36)
      );
      clockGroup.add(corb);
    }
  }

  // 四角倒角石砖线脚（Quoins）
  [[-0.62, -0.62], [0.62, -0.62], [-0.62, 0.62], [0.62, 0.62]].forEach(([qx, qz]) => {
    for (let k = 0; k < 4; k++) {
      const q = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.24, 0.13), P.stoneDarkMat);
      q.position.set(qx, 0.94 + k * 0.58, qz);
      clockGroup.add(q);
    }
  });

  // 钟楼正面二层：真·内凹拱窗 + 镂空铁艺迷你阳台花箱 + 两侧黄铜壁挂灯！
  const tArchWin = createRecessedArchWindow(P, 0.38, 0.52, { shutters: true, flowerBox: false });
  tArchWin.position.set(0, 1.26, 0.63);
  const tBalcony = createIronBalcony(P, 0.78, 0.32);
  tBalcony.position.set(0, 0.96, 0.62);
  const tLampL = createBrassWallLamp(P, lampBulbs);
  tLampL.position.set(-0.46, 1.42, 0.63);
  const tLampR = createBrassWallLamp(P, lampBulbs);
  tLampR.position.set(0.46, 1.42, 0.63);
  clockGroup.add(tArchWin, tBalcony, tLampL, tLampR);

  // 金边大钟盘 + 12 整点刻度 + 立体指针
  const clockRim = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.052, 8, 24), P.goldMat);
  clockRim.position.set(0, 2.54, 0.64);
  const clockFace = new THREE.Mesh(
    new THREE.CylinderGeometry(0.41, 0.41, 0.06, 24),
    makeToonMat('#fffdf6', gradientMap, { noOutline: true })
  );
  clockFace.rotation.x = Math.PI / 2;
  clockFace.position.set(0, 2.54, 0.63);
  clockFace.userData.interactId = 'clocktower';
  clockGroup.add(clockRim, clockFace);

  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * Math.PI * 2;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.075, 0.03), P.ironMat);
    tick.position.set(Math.sin(a) * 0.32, 2.54 + Math.cos(a) * 0.32, 0.67);
    tick.rotation.z = -a;
    clockGroup.add(tick);
  }
  const clockHandMin = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.29, 0.04), P.ironMat);
  clockHandMin.position.set(0, 2.54, 0.69);
  const clockHandHour = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.19, 0.04), P.roofDarkMat);
  clockHandHour.position.set(0, 2.54, 0.7);
  clockGroup.add(clockHandMin, clockHandHour);

  // 层叠红陶瓦尖顶 + 4 道 3D 脊瓦肋条 + 金色风向标
  const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(1.14, 1.62, 4), P.roofMat);
  towerRoof.position.y = 4.2;
  towerRoof.rotation.y = Math.PI / 4;
  towerRoof.castShadow = true;
  towerRoof.userData.interactId = 'clocktower';
  const finialPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 6), P.goldMat);
  finialPole.position.y = 5.18;
  const finialBall = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), P.goldMat);
  finialBall.position.y = 5.05;
  const vane = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.03), P.goldMat);
  vane.position.y = 5.38;
  addSpireSnow(towerRoof);
  clockGroup.add(towerRoof, finialPole, finialBall, vane);

  // =========================================================================
  // 7. 尾部粉色樱花树 + 坐琴尾荡脚软萌白猫 + 右上 12 瓣音符热气球
  // =========================================================================
  const sakuraGroup = new THREE.Group();
  sakuraGroup.position.set(-0.65, TERRACE_Y, -6.55);
  sakuraGroup.userData.interactId = 'sakura';
  cityGroup.add(sakuraGroup);

  const treePlanter = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.24, 10), P.stoneMat);
  treePlanter.position.y = 0.12;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.28, 1.68, 8), P.timberMat);
  trunk.position.y = 0.92;
  trunk.castShadow = true;
  trunk.userData.interactId = 'sakura';
  const branchL = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.13, 0.9, 6), P.timberMat);
  branchL.position.set(-0.36, 1.62, 0.1);
  branchL.rotation.z = 0.62;
  const branchR = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.12, 0.88, 6), P.timberMat);
  branchR.position.set(0.35, 1.58, -0.1);
  branchR.rotation.z = -0.6;
  sakuraGroup.add(treePlanter, trunk, branchL, branchR);

  const sakuraMat1 = makeToonMat('#ffb3cb', gradientMap, {
    outlineThickness: 0.002,
    outlineColor: [0.58, 0.28, 0.4],
    outlineAlpha: 0.48
  });
  const sakuraMat2 = makeToonMat('#ffc9db', gradientMap, {
    outlineThickness: 0.002,
    outlineColor: [0.58, 0.28, 0.4],
    outlineAlpha: 0.48
  });
  const sakuraMat3 = makeToonMat('#ffe0eb', gradientMap, {
    outlineThickness: 0.0018,
    outlineColor: [0.58, 0.28, 0.4],
    outlineAlpha: 0.4
  });
  [
    [0, 2.25, 0, 1.08, sakuraMat1],
    [-0.85, 1.98, 0.25, 0.8, sakuraMat2],
    [0.85, 2.02, -0.2, 0.84, sakuraMat2],
    [0.12, 2.75, 0.25, 0.7, sakuraMat3],
    [-0.38, 2.52, -0.45, 0.74, sakuraMat2],
    [0.45, 2.48, 0.45, 0.64, sakuraMat3]
  ].forEach(([bx, by, bz, br, mat]) => {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(br, 1), mat);
    puff.position.set(bx, by, bz);
    puff.scale.set(1.12, 0.82, 1.05);
    puff.castShadow = true;
    puff.userData.interactId = 'sakura';
    sakuraGroup.add(puff);
  });

  // 坐在右前金色琴沿（音乐盒右前方拐角）荡着小脚丫的「手办级精雕软萌小白猫」
  const catGroup = new THREE.Group();
  catGroup.position.set(5.42, 0.28, 1.85);
  catGroup.rotation.y = 0.72;
  catGroup.userData.interactId = 'cat';
  cityGroup.add(catGroup);

  const whiteCatMat = makeToonMat('#ffffff', gradientMap, { outlineThickness: 0.0028 });
  const catCreamMat = makeToonMat('#fff5e4', gradientMap, { noOutline: true });
  const pinkNoseMat = makeToonMat('#ff94ae', gradientMap, { noOutline: true });
  const scarfMat = makeToonMat('#df5648', gradientMap, { outlineThickness: 0.002 });
  const eyeShineMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  eyeShineMat.userData.outlineParameters = { visible: false };

  // 圆润坐姿身体 + 软乎乎奶油小肚皮
  const catBody = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 14), whiteCatMat);
  catBody.scale.set(0.95, 1.08, 1.02);
  catBody.position.y = 0.27;
  const catBelly = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), catCreamMat);
  catBelly.scale.set(0.88, 1.0, 0.72);
  catBelly.position.set(0, 0.26, 0.14);

  // 乖巧扶在琴沿上的两只胖小前爪
  [-0.12, 0.12].forEach((px) => {
    const frontArm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.24, 8), whiteCatMat);
    frontArm.position.set(px, 0.26, 0.21);
    frontArm.rotation.x = 0.35;
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), whiteCatMat);
    paw.scale.set(1.0, 0.72, 1.15);
    paw.position.set(px, 0.14, 0.26);
    catGroup.add(frontArm, paw);
  });

  // 精致红色围巾 + 围巾小垂尾 + 胸前圆滚滚金色小铃铛！
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.048, 8, 18), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.set(0, 0.46, 0.03);
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.18, 0.032), scarfMat);
  scarfTail.position.set(0.08, 0.37, 0.19);
  scarfTail.rotation.z = 0.22;
  scarfTail.rotation.x = -0.25;
  const catBell = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), P.goldMat);
  catBell.position.set(0, 0.42, 0.22);

  // 圆润嘟嘟猫头（单独挂在 catHead 组里，方便一起歪头卖萌！）
  const catHead = new THREE.Group();
  catHead.position.set(0, 0.64, 0.05);
  catGroup.add(catHead);

  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.245, 16, 14), whiteCatMat);
  headSphere.scale.set(1.08, 0.96, 0.98);
  catHead.add(headSphere);

  // 立体猫耳（外白内粉，微微外撇更软萌）
  [-1, 1].forEach((side) => {
    const earOuter = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.18, 6), whiteCatMat);
    earOuter.position.set(side * 0.15, 0.22, 0.0);
    earOuter.rotation.z = -side * 0.24;
    const earInner = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.11, 6), pinkNoseMat);
    earInner.position.set(side * 0.15, 0.21, 0.035);
    earInner.rotation.z = -side * 0.24;
    catHead.add(earOuter, earInner);
  });

  // 灵动大眼（带白色高光反光点！）+ 柔粉腮红
  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 10), P.ironMat);
    eye.position.set(side * 0.095, 0.02, 0.225);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), eyeShineMat);
    shine.position.set(side * 0.095 + 0.012, 0.032, 0.252);
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), pinkNoseMat);
    blush.scale.set(1.25, 0.65, 0.25);
    blush.position.set(side * 0.155, -0.035, 0.195);
    catHead.add(eye, shine, blush);

    // 左右各 3 根立体小猫胡须
    [-1, 0, 1].forEach((wIdx) => {
      const whisker = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.003, 0.13, 4), P.ironMat);
      whisker.position.set(side * 0.22, -0.025 + wIdx * 0.026, 0.17);
      whisker.rotation.z = Math.PI / 2 - side * (wIdx * 0.16);
      whisker.rotation.y = -side * 0.22;
      catHead.add(whisker);
    });
  });

  // 粉红小三角鼻 + 可爱 w 形小嘴
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.028, 3), pinkNoseMat);
  nose.rotation.x = Math.PI;
  nose.position.set(0, -0.022, 0.245);
  catHead.add(nose);
  [-1, 1].forEach((side) => {
    const mouthArc = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 6, 10, Math.PI), P.ironMat);
    mouthArc.rotation.z = Math.PI;
    mouthArc.position.set(side * 0.024, -0.048, 0.24);
    catHead.add(mouthArc);
  });

  // 悬空在琴沿外侧摇晃的两条肉嘟嘟小短腿 + 粉白小脚掌！
  function createCatDangleLeg(lx) {
    const lg = new THREE.Group();
    lg.position.set(lx, 0.12, 0.22);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.046, 0.24, 10), whiteCatMat);
    thigh.position.y = -0.11;
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), whiteCatMat);
    foot.scale.set(0.95, 0.72, 1.3);
    foot.position.set(0, -0.23, 0.03);
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), pinkNoseMat);
    pad.position.set(0, -0.245, 0.065);
    lg.add(thigh, foot, pad);
    return lg;
  }
  const catLegL = createCatDangleLeg(-0.105);
  const catLegR = createCatDangleLeg(0.105);

  // 优雅弯曲的 S 形毛茸茸猫尾巴
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.18, -0.2),
    new THREE.Vector3(0, 0.24, -0.4),
    new THREE.Vector3(0.05, 0.44, -0.46),
    new THREE.Vector3(0.02, 0.62, -0.36)
  ]);
  const catTail = new THREE.Group();
  const tailMesh = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 16, 0.044, 8, false), whiteCatMat);
  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), whiteCatMat);
  tailTip.position.set(0.02, 0.62, -0.36);
  catTail.add(tailMesh, tailTip);

  catGroup.add(catBody, catBelly, scarf, scarfTail, catBell, catLegL, catLegR, catTail);
  catGroup.traverse((c) => {
    if (c.isMesh) c.userData.interactId = 'cat';
  });

  // 12 瓣暖金奶油音符热气球
  const balloonGroup = new THREE.Group();
  balloonGroup.position.set(0.25, 6.2, -6.9);
  balloonGroup.userData.interactId = 'balloon';
  cityGroup.add(balloonGroup);

  const bCreamMat = makeToonMat('#fff3da', gradientMap, { outlineThickness: 0.0028 });
  const bPeachMat = makeToonMat('#f5c592', gradientMap, { outlineThickness: 0.0028 });
  for (let i = 0; i < 12; i++) {
    const startPhi = (i / 12) * Math.PI * 2;
    const goreGeo = new THREE.SphereGeometry(1.06, 8, 16, startPhi, (Math.PI * 2) / 12);
    const gore = new THREE.Mesh(goreGeo, i % 2 === 0 ? bCreamMat : bPeachMat);
    gore.scale.set(1, 1.18, 1);
    gore.userData.interactId = 'balloon';
    balloonGroup.add(gore);
  }
  const bTopCap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.32, 0.18, 12), P.goldMat);
  bTopCap.position.y = 1.24;
  const bSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.32, 0.26, 14), P.goldMat);
  bSkirt.position.y = -1.16;

  const nHead = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), P.goldMat);
  nHead.position.set(-0.08, -0.05, 1.06);
  nHead.scale.set(1.2, 0.88, 0.35);
  const nStem = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.07), P.goldMat);
  nStem.position.set(0.12, 0.32, 1.06);
  const nFlag = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.07), P.goldMat);
  nFlag.position.set(0.26, 0.62, 1.06);
  nFlag.rotation.z = -0.35;

  const flameMat = new THREE.MeshBasicMaterial({ color: '#ffae42' });
  flameMat.userData.outlineParameters = { visible: false };
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 8), flameMat);
  flame.position.y = -1.36;
  const burnerLight = new THREE.PointLight('#ffaa44', 0, 7, 1.5);
  burnerLight.position.y = -1.25;
  balloonGroup.add(bTopCap, bSkirt, nHead, nStem, nFlag, flame, burnerLight);

  [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]].forEach(([rx, rz]) => {
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.82, 6), P.timberMat);
    rope.position.set(rx, -1.52, rz);
    balloonGroup.add(rope);
  });
  const basket = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.42, 0.58), P.woodLightMat);
  basket.position.y = -2.0;
  basket.userData.interactId = 'balloon';
  balloonGroup.add(basket);

  // 右弧湾复古铁艺落地路灯
  createLanternLamp(2.05, TERRACE_Y, 0.95, 0.88, 0);
  createLanternLamp(1.9, TERRACE_Y, -1.25, 0.88, 0);
  createLanternLamp(0.85, TERRACE_Y, -3.45, 0.88, 0);
  createLanternLamp(0.15, TERRACE_Y, -5.45, 0.88, 0);

  // 花瓣、白鸽、庆典彩纸粒子
  const petals = [];
  const petalGeo = new THREE.PlaneGeometry(0.22, 0.14);
  const petalColors = ['#ffb3cd', '#ffcce0', '#ffe4ee', '#ff99bc'];

  function spawnSakuraPetals(count = 24, storm = false) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: petalColors[i % petalColors.length],
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.94
      });
      mat.userData.outlineParameters = { visible: false };
      const m = new THREE.Mesh(petalGeo, mat);
      m.position.set(
        sakuraGroup.position.x + (Math.random() - 0.5) * (storm ? 3.2 : 2.3),
        sakuraGroup.position.y + 1.6 + Math.random() * 1.9,
        sakuraGroup.position.z + (Math.random() - 0.5) * (storm ? 3.2 : 2.3)
      );
      const sc = 0.75 + Math.random() * 0.7;
      m.scale.set(sc, sc, sc);
      cityGroup.add(m);
      petals.push({
        mesh: m,
        vx: (storm ? (Math.random() - 0.35) * 2.2 : 0.5 + Math.random() * 0.75),
        vy: -0.45 - Math.random() * 0.55,
        vz: (storm ? 1.2 + Math.random() * 1.9 : 0.45 + Math.random() * 0.85),
        swirl: (Math.random() - 0.5) * 2.2,
        spin: (Math.random() - 0.5) * 7,
        age: 0,
        maxAge: storm ? 4.4 + Math.random() * 1.6 : 3.4 + Math.random() * 1.4
      });
    }
  }

  const birds = [];
  const birdMat = makeToonMat('#ffffff', gradientMap, { noOutline: true });
  function spawnDoves() {
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.32, 4), birdMat);
      b.rotation.x = Math.PI / 2;
      cityGroup.add(b);
      birds.push({
        mesh: b,
        angle: i * 0.75,
        radius: 1.5 + i * 0.35,
        height: 4.4 + i * 0.25,
        age: 0
      });
    }
  }

  const fireworks = [];
  const fwGeo = new THREE.CircleGeometry(0.14, 8);
  const fwColors = ['#ffd460', '#ff92b4', '#86d9f5', '#ffb36b'];

  function spawnFirework(cx = (Math.random() - 0.5) * 6, cy = 5.6 + Math.random() * 2.2, cz = -2.5 + (Math.random() - 0.5) * 3.5) {
    const col = fwColors[Math.floor(Math.random() * fwColors.length)];
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide
      });
      mat.userData.outlineParameters = { visible: false };
      const m = new THREE.Mesh(fwGeo, mat);
      m.position.set(cx, cy, cz);
      cityGroup.add(m);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      const spd = 1.8 + Math.random() * 2.0;
      fireworks.push({
        mesh: m,
        vx: Math.sin(phi) * Math.cos(theta) * spd,
        vy: Math.cos(phi) * spd + 1.0,
        vz: Math.sin(phi) * Math.sin(theta) * spd,
        age: 0,
        maxAge: 1.15 + Math.random() * 0.4
      });
    }
  }

  let clockSpinBoost = 0;
  let catHappy = 0;
  let balloonTour = 0; // 热气球升空绕城巡航进度 (0 -> 1)
  let danceEnergy = 0;
  let sakuraShake = 0;
  let windmillBoost = 0;
  let trainT = 0.22;
  let trainDir = 1;
  let trainBoost = 0;
  let trainSteamTimer = 0;
  let feverLevel = 0;
  let feverFireworkTimer = 0;
  let petalAutoTimer = 0;

  function triggerWonder(id) {
    if (id === 'clocktower') {
      clockSpinBoost = 1.0;
      spawnDoves();
    } else if (id === 'cat') {
      catHappy = 1.0;
    } else if (id === 'balloon') {
      balloonTour = 1.0;
      // 热气球升空同时洒下两波暖金礼花雨！
      spawnFirework(balloonGroup.position.x, balloonGroup.position.y - 1.2, balloonGroup.position.z);
      setTimeout(() => {
        spawnFirework(balloonGroup.position.x + 0.8, balloonGroup.position.y - 0.8, balloonGroup.position.z + 0.8);
      }, 320);
    } else if (id === 'gazebo') {
      danceEnergy = 1.0;
    } else if (id === 'sakura') {
      sakuraShake = 1.0;
      // 90 片浪漫螺旋樱花瓣雨飘过整座钢琴城！
      spawnSakuraPetals(55, true);
      setTimeout(() => spawnSakuraPetals(35, true), 380);
    } else if (id === 'windmill') {
      windmillBoost = 1.0;
    } else if (id === 'train') {
      trainBoost = 1.0;
      spawnTrainSteam(trainCars[0].position, true);
      // 车轮旁蹦出一小波暖金火花！
      const wp = new THREE.Vector3();
      trainCars[0].getWorldPosition(wp);
      pianoRoot.worldToLocal(wp);
      spawnFirework(wp.x, wp.y + 0.5, wp.z);
    }
  }

  function pulseMusicDance() {
    danceEnergy = Math.min(1.0, danceEnergy + 0.45);
  }

  function setFeverLevel(level) {
    if (level > feverLevel && level === 3) {
      spawnFirework(-1, 6.2, -3);
      spawnFirework(2.5, 6.5, -3);
    }
    feverLevel = level;
  }

  function update(dt, elapsed, lampTargetGlow = 0.6, rainFactor = 0, snowFactor = 0) {
    snowMaterial.opacity += (snowFactor - snowMaterial.opacity) * Math.min(1, dt * 3);
    for (const cap of roofSnow) cap.visible = snowMaterial.opacity > 0.015;
    rainLampHalo.opacity += (0.85 * rainFactor - rainLampHalo.opacity) * Math.min(1, dt * 3);
    clockSpinBoost = Math.max(0, clockSpinBoost - dt * 0.45);
    clockHandMin.rotation.z = -(elapsed * 0.35 + clockSpinBoost * 16);
    clockHandHour.rotation.z = -(elapsed * 0.08 + clockSpinBoost * 3.5);

    catHappy = Math.max(0, catHappy - dt * 1.4);
    const kickSpd = 3.2 + catHappy * 8.0 + feverLevel * 1.8;
    const kickAmp = 0.24 + catHappy * 0.38;
    catLegL.rotation.x = Math.sin(elapsed * kickSpd) * kickAmp;
    catLegR.rotation.x = -Math.sin(elapsed * kickSpd) * kickAmp;
    catTail.rotation.z = Math.sin(elapsed * (3.0 + catHappy * 4)) * 0.38;
    catHead.rotation.z = Math.sin(elapsed * 1.8) * 0.08;

    // 热气球：点击后猛烈喷火升空 + 绕城优雅画圆弧巡航一圈！
    balloonTour = Math.max(0, balloonTour - dt * 0.16);
    const tourPhase = (1 - balloonTour) * Math.PI * 2;
    const tourAmp = Math.sin(balloonTour * Math.PI);
    const targetX = 0.25 + Math.sin(tourPhase) * 3.4 * tourAmp;
    const targetZ = -6.9 + (1 - Math.cos(tourPhase)) * 2.2 * tourAmp;
    const targetH = 6.2 + tourAmp * 2.6 + (feverLevel >= 3 ? 1.2 : 0);

    balloonGroup.position.x += (targetX - balloonGroup.position.x) * Math.min(1, dt * 3.2);
    balloonGroup.position.z += (targetZ - balloonGroup.position.z) * Math.min(1, dt * 3.2);
    balloonGroup.position.y += (targetH + Math.sin(elapsed * 1.1) * 0.32 - balloonGroup.position.y) * Math.min(1, dt * 3.2);
    balloonGroup.rotation.y = Math.sin(elapsed * 0.55) * 0.28 + tourPhase * 0.5 * tourAmp;
    flame.scale.setScalar(0.9 + Math.sin(elapsed * 18) * 0.18 + tourAmp * 1.15);
    burnerLight.intensity = tourAmp * 3.2;

    danceEnergy = Math.max(0, danceEnergy - dt * 0.26);
    const activeDance = Math.max(danceEnergy, feverLevel > 0 ? 0.5 + feverLevel * 0.2 : 0);
    if (activeDance > 0.01) {
      dancerStage.rotation.y += dt * (2.6 * activeDance);
      windupKey.rotation.x += dt * (3.2 * activeDance);
      lady.position.y = 0.04 + Math.abs(Math.sin(elapsed * 5.2)) * 0.06 * activeDance;
      gent.position.y = 0.04 + Math.abs(Math.sin(elapsed * 5.2 + 0.5)) * 0.04 * activeDance;
    } else {
      lady.position.y += (0.04 - lady.position.y) * Math.min(1, dt * 4);
      gent.position.y += (0.04 - gent.position.y) * Math.min(1, dt * 4);
    }
    gzHaloMat.opacity = 0.22 + activeDance * 0.65;

    sakuraShake = Math.max(0, sakuraShake - dt * 0.9);
    sakuraGroup.rotation.z = Math.sin(elapsed * 16) * sakuraShake * 0.09;
    sakuraGroup.scale.setScalar(1 + Math.sin(sakuraShake * Math.PI) * 0.045);
    sakuraMat1.emissive.setHex(0xff7fa8);
    sakuraMat1.emissiveIntensity = sakuraShake * 0.42;
    sakuraMat2.emissive.setHex(0xff9ebe);
    sakuraMat2.emissiveIntensity = sakuraShake * 0.38;
    if (feverLevel >= 2) {
      petalAutoTimer += dt;
      if (petalAutoTimer > 0.45) {
        petalAutoTimer = 0;
        spawnSakuraPetals(5);
      }
    }

    windmillBoost = Math.max(0, windmillBoost - dt * 0.4);
    millHub.rotation.z -= dt * (0.85 + windmillBoost * 5.2 + feverLevel * 1.1);

    // 悬索桥复古蒸汽小火车沿桥拱弧线优雅往返行驶 + 喷吐白烟 + 暖金车头探照光束！
    trainBoost = Math.max(0, trainBoost - dt * 0.32);
    if (trainCars[0].userData.beamMat) {
      trainCars[0].userData.beamMat.opacity = 0.14 + rainLampHalo.opacity * 0.09 + trainBoost * 0.48;
    }
    const trainSpeed = 0.085 + trainBoost * 0.26 + feverLevel * 0.035;
    trainT += dt * trainSpeed * trainDir;
    if (trainT > 0.84) {
      trainT = 0.84;
      trainDir = -1;
    } else if (trainT < 0.16) {
      trainT = 0.16;
      trainDir = 1;
    }

    const carSpacing = 0.135;
    trainCars.forEach((car, idx) => {
      const ct = THREE.MathUtils.clamp(trainT - idx * carSpacing * trainDir, 0.04, 0.96);
      const cz = (ct - 0.5) * bLen;
      const cy = Math.sin(ct * Math.PI) * 0.42 + 0.055;
      // 桥拱切线俯仰角
      const slope = (Math.PI * Math.cos(ct * Math.PI) * 0.42) / bLen;
      car.position.set(0, cy, cz);
      car.rotation.y = trainDir > 0 ? 0 : Math.PI;
      car.rotation.x = trainDir > 0 ? -Math.atan(slope) : Math.atan(slope);
    });

    trainSteamTimer += dt;
    if (trainSteamTimer > (trainBoost > 0.1 ? 0.14 : 0.36)) {
      trainSteamTimer = 0;
      spawnTrainSteam(trainCars[0].position, false);
    }
    for (let i = steamPuffs.length - 1; i >= 0; i--) {
      const sp = steamPuffs[i];
      sp.age += dt;
      const t = sp.age / sp.maxAge;
      if (t >= 1) {
        bLocal.remove(sp.mesh);
        sp.mesh.material.dispose();
        steamPuffs.splice(i, 1);
      } else {
        sp.mesh.position.x += sp.vx * dt;
        sp.mesh.position.y += sp.vy * dt;
        sp.mesh.position.z += sp.vz * dt;
        const sc = 1 + t * 2.2;
        sp.mesh.scale.set(sc, sc, sc);
        sp.mesh.material.opacity = (1 - t) * 0.8;
      }
    }

    const finalGlow = lampTargetGlow + feverLevel * 0.35;
    P.windowGlowMat.emissiveIntensity += (finalGlow - P.windowGlowMat.emissiveIntensity) * Math.min(1, dt * 3);
    for (const bm of lampBulbs) {
      bm.emissiveIntensity += (finalGlow * 1.2 - bm.emissiveIntensity) * Math.min(1, dt * 3);
    }

    if (feverLevel >= 3) {
      feverFireworkTimer += dt;
      if (feverFireworkTimer > 1.45) {
        feverFireworkTimer = 0;
        spawnFirework();
      }
    }

    for (let i = petals.length - 1; i >= 0; i--) {
      const p = petals[i];
      p.age += dt;
      const t = p.age / p.maxAge;
      if (t >= 1) {
        cityGroup.remove(p.mesh);
        p.mesh.material.dispose();
        petals.splice(i, 1);
      } else {
        p.mesh.position.x += (p.vx + Math.sin(elapsed * 2.8 + i) * 0.45 * (p.swirl || 1)) * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += p.spin * dt;
        p.mesh.rotation.y += p.spin * 0.7 * dt;
        p.mesh.material.opacity = t > 0.7 ? (1 - t) / 0.3 * 0.94 : 0.94;
      }
    }

    for (let i = birds.length - 1; i >= 0; i--) {
      const b = birds[i];
      b.age += dt;
      if (b.age > 4.2) {
        cityGroup.remove(b.mesh);
        birds.splice(i, 1);
      } else {
        b.angle += dt * 2.1;
        b.radius += dt * 0.65;
        b.height += dt * 0.55;
        b.mesh.position.set(
          clockGroup.position.x + Math.cos(b.angle) * b.radius,
          b.height,
          clockGroup.position.z + Math.sin(b.angle) * b.radius
        );
        b.mesh.rotation.y = -b.angle;
      }
    }

    for (let i = fireworks.length - 1; i >= 0; i--) {
      const fw = fireworks[i];
      fw.age += dt;
      const t = fw.age / fw.maxAge;
      if (t >= 1) {
        cityGroup.remove(fw.mesh);
        fw.mesh.material.dispose();
        fireworks.splice(i, 1);
      } else {
        fw.mesh.position.x += fw.vx * dt;
        fw.mesh.position.y += fw.vy * dt;
        fw.mesh.position.z += fw.vz * dt;
        fw.vy -= 3.6 * dt;
        fw.mesh.rotation.x += dt * 5;
        fw.mesh.rotation.y += dt * 4;
        fw.mesh.material.opacity = 1 - t;
        const sc = 1 - t * 0.55;
        fw.mesh.scale.set(sc, sc, sc);
      }
    }
  }

  return {
    cityGroup,
    triggerWonder,
    pulseMusicDance,
    setFeverLevel,
    spawnFirework,
    update
  };
}
