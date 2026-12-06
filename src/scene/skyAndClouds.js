import * as THREE from 'three';
import { makeToonMat } from './toonStyle.js';

export const SKY_THEMES = {
  // 默认 1:1 还原新效果图的温柔粉金暮光云海（Peach / Lavender / Warm Cream）
  sunset: {
    top: new THREE.Color('#c8a7b8'),
    mid: new THREE.Color('#f0cdb8'),
    bottom: new THREE.Color('#fff2d4'),
    fog: new THREE.Color('#eed3c3'),
    sunColor: new THREE.Color('#ffe4b8'),
    sunIntensity: 1.65,
    hemiSky: new THREE.Color('#f7d5c8'),
    hemiGround: new THREE.Color('#c4a2b4'),
    hemiIntensity: 1.0,
    cloudMain: new THREE.Color('#c8adc8'),
    cloudShade: new THREE.Color('#9889ab'),
    lampGlow: 0.95,
    nightFactor: 0.08
  },
  day: {
    top: new THREE.Color('#4fa4e2'),
    mid: new THREE.Color('#a4dbf8'),
    bottom: new THREE.Color('#85c9f2'),
    fog: new THREE.Color('#d2ecfc'),
    sunColor: new THREE.Color('#fff6e5'),
    sunIntensity: 1.62,
    hemiSky: new THREE.Color('#c2e7ff'),
    hemiGround: new THREE.Color('#b4ddf6'),
    hemiIntensity: 0.98,
    cloudMain: new THREE.Color('#a9d1e7'),
    cloudShade: new THREE.Color('#81aac8'),
    lampGlow: 0.35,
    nightFactor: 0.0
  },
  night: {
    top: new THREE.Color('#0f193b'),
    mid: new THREE.Color('#23386b'),
    bottom: new THREE.Color('#4d6196'),
    fog: new THREE.Color('#20315c'),
    sunColor: new THREE.Color('#c9e0ff'),
    sunIntensity: 1.15,
    hemiSky: new THREE.Color('#86aaf0'),
    hemiGround: new THREE.Color('#3c3259'),
    hemiIntensity: 0.88,
    cloudMain: new THREE.Color('#b4c8ec'),
    cloudShade: new THREE.Color('#778ec0'),
    lampGlow: 2.6,
    nightFactor: 1.0,
    rainFactor: 0.0
  },
  snow: {
    top: new THREE.Color('#477dc1'),
    mid: new THREE.Color('#86c3ee'),
    bottom: new THREE.Color('#639fd0'),
    fog: new THREE.Color('#bfdded'),
    sunColor: new THREE.Color('#fff2df'),
    sunIntensity: 1.38,
    hemiSky: new THREE.Color('#d5e9fc'),
    hemiGround: new THREE.Color('#9db1c9'),
    hemiIntensity: 0.96,
    cloudMain: new THREE.Color('#a8cde0'),
    cloudShade: new THREE.Color('#678cab'),
    lampGlow: 2.15,
    nightFactor: 0,
    snowFactor: 1
  },
  rain: {
    top: new THREE.Color('#1d2b40'),
    mid: new THREE.Color('#3d5472'),
    bottom: new THREE.Color('#738aa6'),
    fog: new THREE.Color('#455b78'),
    sunColor: new THREE.Color('#b6d2eb'),
    sunIntensity: 0.92,
    hemiSky: new THREE.Color('#8aaac9'),
    hemiGround: new THREE.Color('#3e4961'),
    hemiIntensity: 0.86,
    cloudMain: new THREE.Color('#9db2c9'),
    cloudShade: new THREE.Color('#697f99'),
    lampGlow: 2.75,
    nightFactor: 0.25,
    rainFactor: 1.0
  }
};

function createSoftGlowTexture(innerColor, outerColor) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, innerColor);
  g.addColorStop(0.45, outerColor);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyAndClouds(scene, gradientMap, initialTheme = 'sunset', rainSurfaces = []) {
  const group = new THREE.Group();
  scene.add(group);

  const init = SKY_THEMES[initialTheme] || SKY_THEMES.sunset;

  // 1. 温柔绘本三色渐变天空球
  const skyUniforms = {
    uTop: { value: init.top.clone() },
    uMid: { value: init.mid.clone() },
    uBottom: { value: init.bottom.clone() }
  };

  const skyGeo = new THREE.SphereGeometry(125, 32, 24);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uBottom;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = h > 0.0
          ? mix(uMid, uTop, pow(clamp(h, 0.0, 1.0), 0.72))
          : mix(uMid, uBottom, pow(clamp(-h * 2.0, 0.0, 1.0), 0.72));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  skyMat.userData.outlineParameters = { visible: false };
  group.add(new THREE.Mesh(skyGeo, skyMat));

  // 2. 月光模式专属大圆月 + 月晕 + 梦幻萤火微光
  const moonGroup = new THREE.Group();
  moonGroup.position.set(-4.5, 11.2, -26);
  group.add(moonGroup);

  const moonDiscMat = new THREE.MeshBasicMaterial({
    color: '#fff8dc',
    transparent: true,
    opacity: 0
  });
  moonDiscMat.userData.outlineParameters = { visible: false };
  moonGroup.add(new THREE.Mesh(new THREE.SphereGeometry(3.2, 24, 20), moonDiscMat));

  const moonHaloMat = new THREE.SpriteMaterial({
    map: createSoftGlowTexture('rgba(255, 246, 210, 0.92)', 'rgba(170, 206, 255, 0.32)'),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  moonHaloMat.userData.outlineParameters = { visible: false };
  const moonHalo = new THREE.Sprite(moonHaloMat);
  moonHalo.scale.set(22, 22, 1);
  moonGroup.add(moonHalo);

  // 月夜萤火微光
  const ffCount = 60;
  const ffBase = [];
  const ffPos = new Float32Array(ffCount * 3);
  for (let i = 0; i < ffCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 3.5 + Math.random() * 9.5;
    const bx = Math.cos(a) * r;
    const by = -2.0 + Math.random() * 8.5;
    const bz = Math.sin(a) * r - 1.0;
    ffBase.push({ x: bx, y: by, z: bz, phase: Math.random() * Math.PI * 2, spd: 0.5 + Math.random() * 0.7 });
    ffPos[i * 3] = bx;
    ffPos[i * 3 + 1] = by;
    ffPos[i * 3 + 2] = bz;
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const ffMat = new THREE.PointsMaterial({
    color: '#ffe89c',
    map: createSoftGlowTexture('rgba(255, 245, 200, 1)', 'rgba(255, 210, 120, 0.45)'),
    size: 0.6,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  ffMat.userData.outlineParameters = { visible: false };
  const fireflies = new THREE.Points(ffGeo, ffMat);
  group.add(fireflies);

  // 3. 承托钢琴修长琴腿的绵延绘本大云海（云床顶面刚好轻托在琴腿脚底 Y = -4.2 处）
  const mainCloudMat = makeToonMat(init.cloudMain, gradientMap, {
    outlineThickness: 0.0024,
    outlineColor: [0.52, 0.44, 0.56],
    outlineAlpha: 0.42
  });
  const subCloudMat = makeToonMat(init.cloudShade, gradientMap, {
    outlineThickness: 0.002,
    outlineColor: [0.52, 0.44, 0.56],
    outlineAlpha: 0.34
  });

  const mainCloudGroup = new THREE.Group();
  mainCloudGroup.userData.interactId = 'cloud';
  group.add(mainCloudGroup);

  const puffGeo = new THREE.SphereGeometry(1, 20, 16);
  const Y_SHIFT = -2.45;

  const heroPuffs = [
    [0.0, -3.55 + Y_SHIFT, -0.8, 8.8, 1.8, 8.2],
    [-5.0, -3.3 + Y_SHIFT, 3.0, 5.2, 1.65, 4.6],
    [5.1, -3.3 + Y_SHIFT, 3.0, 5.2, 1.65, 4.6],
    [-4.8, -3.2 + Y_SHIFT, -4.8, 5.4, 1.75, 4.8],
    [2.0, -3.25 + Y_SHIFT, -6.0, 5.2, 1.7, 4.7],
    [6.0, -3.3 + Y_SHIFT, -1.8, 4.8, 1.65, 4.4],
    [0.0, -3.4 + Y_SHIFT, 5.2, 5.4, 1.55, 4.0],

    [-9.4, -3.4 + Y_SHIFT, 1.6, 4.4, 1.85, 4.0],
    [-9.2, -3.35 + Y_SHIFT, -3.6, 4.5, 1.9, 4.2],
    [-6.0, -3.5 + Y_SHIFT, -8.8, 4.6, 1.9, 4.2],
    [-0.5, -3.45 + Y_SHIFT, -9.8, 4.8, 1.95, 4.4],
    [5.0, -3.5 + Y_SHIFT, -8.4, 4.4, 1.85, 4.0],
    [9.2, -3.45 + Y_SHIFT, -4.2, 4.5, 1.85, 4.0],
    [9.8, -3.4 + Y_SHIFT, 1.0, 4.6, 1.85, 4.0],
    [7.4, -3.55 + Y_SHIFT, 5.8, 4.2, 1.75, 3.8],
    [-7.4, -3.55 + Y_SHIFT, 5.8, 4.2, 1.75, 3.8],

    [0.0, -5.3 + Y_SHIFT, -0.6, 7.2, 2.4, 6.4],
    [-4.2, -5.0 + Y_SHIFT, 1.8, 4.6, 2.1, 4.2],
    [4.2, -5.0 + Y_SHIFT, 1.6, 4.5, 2.1, 4.1],
    [-3.0, -5.1 + Y_SHIFT, -4.4, 4.7, 2.15, 4.3],
    [2.8, -5.1 + Y_SHIFT, -4.2, 4.5, 2.1, 4.1]
  ];

  heroPuffs.forEach(([px, py, pz, sx, sy, sz], idx) => {
    const m = new THREE.Mesh(puffGeo, idx < 16 ? mainCloudMat : subCloudMat);
    m.position.set(px, py, pz);
    m.scale.set(sx, sy, sz);
    m.receiveShadow = true;
    m.userData.interactId = 'cloud';
    mainCloudGroup.add(m);
  });

  // 4. 远景绵延云海环（还原新效果图四周一望无际的柔软云海！）
  const distantClouds = [];
  const distantConfigs = [
    [-21, -4.2, -10, 1.7],
    [22, -3.8, -11, 1.8],
    [-20, -6.2, 10, 1.6],
    [21, -5.8, 9, 1.65],
    [0, -5.2, -22, 2.1],
    [-14, -4.6, -20, 1.85],
    [15, -4.4, -19, 1.85],
    [-12, -6.4, 17, 1.65],
    [13, -6.4, 16, 1.6]
  ];
  distantConfigs.forEach(([x, y, z, scale], idx) => {
    const cg = new THREE.Group();
    cg.position.set(x, y, z);
    cg.userData.interactId = 'cloud';
    [
      [0, 0, 0, 2.4, 1.25, 1.9],
      [-1.9, -0.25, 0.2, 1.6, 1.0, 1.4],
      [1.95, -0.2, -0.15, 1.7, 1.05, 1.45],
      [0.35, 0.72, -0.1, 1.4, 0.92, 1.25]
    ].forEach(([px, py, pz, sx, sy, sz]) => {
      const m = new THREE.Mesh(puffGeo, subCloudMat);
      m.position.set(px * scale, py * scale, pz * scale);
      m.scale.set(sx * scale, sy * scale, sz * scale);
      m.userData.interactId = 'cloud';
      cg.add(m);
    });
    group.add(cg);
    distantClouds.push({
      mesh: cg,
      baseY: y,
      phase: idx * 1.1,
      speed: 0.28 + (idx % 3) * 0.08
    });
  });

  // 5. 细雨小夜曲专属：320 道微风斜飘的 3D 纤细雨丝
  const rainCount = 320;
  const rainPositions = new Float32Array(rainCount * 6);
  const rainMeta = [];
  for (let i = 0; i < rainCount; i++) {
    const x = (Math.random() - 0.5) * 30;
    const y = -6 + Math.random() * 24;
    const z = (Math.random() - 0.5) * 28;
    const spd = 15 + Math.random() * 7;
    const len = 0.72 + Math.random() * 0.45;
    rainMeta.push({ x, y, z, spd, len });
    const idx = i * 6;
    rainPositions[idx] = x;
    rainPositions[idx + 1] = y;
    rainPositions[idx + 2] = z;
    rainPositions[idx + 3] = x - 0.16;
    rainPositions[idx + 4] = y - len;
    rainPositions[idx + 5] = z + 0.08;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: '#d4ecff',
    transparent: true,
    opacity: 0,
    depthWrite: false
  });
  rainMat.userData.outlineParameters = { visible: false };
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.visible = false;
  group.add(rainLines);

  const flakeCount = 960;
  const snowPositions = new Float32Array(flakeCount * 3);
  const flakeOrigins = Array.from({ length: flakeCount }, () => ({
    x: (Math.random() - 0.5) * 28, y: Math.random() * 21,
    z: (Math.random() - 0.5) * 24, speed: 1.1 + Math.random() * 1.55
  }));
  const snowGeo = new THREE.BufferGeometry();
  const snowAttr = new THREE.BufferAttribute(snowPositions, 3);
  snowGeo.setAttribute('position', snowAttr);
  const snowMat = new THREE.PointsMaterial({
    size: 0.33, map: createSoftGlowTexture('#fff', 'rgba(255,255,255,0.82)'),
    transparent: true, opacity: 0, depthWrite: false
  });
  const flakes = new THREE.Points(snowGeo, snowMat);
  flakes.visible = false;
  flakes.frustumCulled = false;
  group.add(flakes);

  // A few short reflections follow the actual surface hit by a moving rain tip.
  const glintMap = createSoftGlowTexture('#ffffff', 'rgba(206,237,255,0.38)');
  const glints = Array.from({ length: 5 }, () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glintMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    sprite.raycast = () => {};
    sprite.visible = false;
    return { sprite, age: 1 };
  });
  const rainRay = new THREE.Raycaster();
  const tip = new THREE.Vector3();
  const fall = new THREE.Vector3();
  let glintCooldown = 0;

  // 6. 云朵/雨滴涟漪
  const ripples = [];
  const rippleGeo = new THREE.RingGeometry(0.45, 0.72, 32);
  rippleGeo.rotateX(-Math.PI / 2);

  function spawnCloudRipple(point, scaleMult = 1.0, color = '#fff4d2') {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    mat.userData.outlineParameters = { visible: false };
    const ring = new THREE.Mesh(rippleGeo, mat);
    ring.position.copy(point);
    ring.position.y += 0.22;
    group.add(ring);
    ripples.push({ mesh: ring, age: 0, scaleMult });
  }

  let targetThemeKey = initialTheme;
  let rainDropTimer = 0;
  const currentTheme = {
    top: init.top.clone(),
    mid: init.mid.clone(),
    bottom: init.bottom.clone(),
    fog: init.fog.clone(),
    cloudMain: init.cloudMain.clone(),
    cloudShade: init.cloudShade.clone(),
    nightFactor: init.nightFactor ?? 0,
    snowFactor: init.snowFactor ?? 0,
    rainFactor: init.rainFactor ?? 0
  };

  function setTheme(key) {
    if (SKY_THEMES[key]) targetThemeKey = key;
  }

  function update(dt, elapsed, lights) {
    const target = SKY_THEMES[targetThemeKey];
    const lerpAlpha = Math.min(1, dt * 3.0);

    currentTheme.top.lerp(target.top, lerpAlpha);
    currentTheme.mid.lerp(target.mid, lerpAlpha);
    currentTheme.bottom.lerp(target.bottom, lerpAlpha);
    currentTheme.fog.lerp(target.fog, lerpAlpha);
    currentTheme.cloudMain.lerp(target.cloudMain, lerpAlpha);
    currentTheme.cloudShade.lerp(target.cloudShade, lerpAlpha);
    currentTheme.nightFactor += ((target.nightFactor ?? 0) - currentTheme.nightFactor) * lerpAlpha;
    currentTheme.rainFactor += ((target.rainFactor ?? 0) - currentTheme.rainFactor) * lerpAlpha;

    skyUniforms.uTop.value.copy(currentTheme.top);
    skyUniforms.uMid.value.copy(currentTheme.mid);
    skyUniforms.uBottom.value.copy(currentTheme.bottom);
    mainCloudMat.color.copy(currentTheme.cloudMain);
    subCloudMat.color.copy(currentTheme.cloudShade);

    currentTheme.snowFactor += ((target.snowFactor || 0) - currentTheme.snowFactor) * lerpAlpha;
    flakes.visible = currentTheme.snowFactor > 0.02;
    if (flakes.visible) {
      snowMat.opacity = 0.94 * currentTheme.snowFactor;
      for (let i = 0; i < flakeCount; i++) {
        const f = flakeOrigins[i];
        snowAttr.setXYZ(i, f.x + Math.sin(elapsed * 0.58 + i) * 0.92 + Math.sin(elapsed * 0.33) * 0.65,
          15 - (f.y + elapsed * f.speed) % 21,
          f.z + Math.cos(elapsed * 0.39 + i) * 0.35);
      }
      snowAttr.needsUpdate = true;
    }

    const nf = currentTheme.nightFactor;
    const rf = currentTheme.rainFactor;
    // 雨天隐藏月亮与萤火，保留干净诗意的细雨氛围
    const moonVis = Math.max(0, nf - rf * 0.9);
    moonDiscMat.opacity = moonVis;
    moonHaloMat.opacity = moonVis * (0.78 + Math.sin(elapsed * 1.4) * 0.08);
    moonGroup.visible = moonVis > 0.02;

    ffMat.opacity = moonVis * 0.85;
    fireflies.visible = moonVis > 0.02;

    // 3D 斜飘细雨丝更新 + 钢琴/云面随机小水花涟漪
    rainMat.opacity = rf * 0.42;
    rainLines.visible = rf > 0.02;
    glintCooldown -= dt;
    for (const glint of glints) {
      glint.age += dt;
      const t = glint.age / 0.30;
      glint.sprite.visible = t < 1 && rainLines.visible;
      if (!glint.sprite.visible) continue;
      glint.sprite.material.opacity = rf * Math.sin(Math.PI * t) * 0.85;
      glint.sprite.scale.set(0.24 + 0.24 * t, 0.10 + 0.06 * t, 1);
    }
    if (rainLines.visible) {
      const rAttr = rainGeo.getAttribute('position');
      for (let i = 0; i < rainCount; i++) {
        const rm = rainMeta[i];
        if (glintCooldown <= 0 && dt > 0 && Math.abs(rm.x) < 7 && Math.abs(rm.z) < 7 &&
            rm.y - rm.len > -0.2 && rm.y - rm.len < 9) {
          tip.set(rm.x - 0.16, rm.y - rm.len, rm.z + 0.08);
          fall.set(-2.2, -rm.spd, 1);
          rainRay.far = fall.length() * dt;
          rainRay.set(tip, fall.normalize());
          const hit = rainRay.intersectObjects(rainSurfaces, false)[0];
          if (hit) {
            const glint = glints.find(entry => entry.age >= 0.30);
            if (glint) {
              hit.object.add(glint.sprite);
              glint.sprite.position.copy(hit.object.worldToLocal(hit.point.addScaledVector(fall, -0.035)));
              glint.age = 0;
              glintCooldown = 0.16;
            }
          }
        }
        rm.y -= rm.spd * dt;
        rm.x -= 2.2 * dt;
        rm.z += 1.0 * dt;
        if (rm.y < -6.5) {
          rm.y = 16 + Math.random() * 4;
          rm.x = (Math.random() - 0.5) * 30;
          rm.z = (Math.random() - 0.5) * 28;
        }
        const idx = i * 6;
        rAttr.array[idx] = rm.x;
        rAttr.array[idx + 1] = rm.y;
        rAttr.array[idx + 2] = rm.z;
        rAttr.array[idx + 3] = rm.x - 0.16;
        rAttr.array[idx + 4] = rm.y - rm.len;
        rAttr.array[idx + 5] = rm.z + 0.08;
      }
      rAttr.needsUpdate = true;

      rainDropTimer += dt;
      if (rainDropTimer > 0.18) {
        rainDropTimer = 0;
        spawnCloudRipple(
          new THREE.Vector3((Math.random() - 0.5) * 14, -4.1, (Math.random() - 0.5) * 12),
          0.35,
          '#d8efff'
        );
      }
    }
    if (fireflies.visible) {
      const posAttr = ffGeo.getAttribute('position');
      for (let i = 0; i < ffCount; i++) {
        const b = ffBase[i];
        posAttr.setXYZ(
          i,
          b.x + Math.sin(elapsed * b.spd + b.phase) * 0.55,
          b.y + Math.cos(elapsed * b.spd * 0.8 + b.phase) * 0.45,
          b.z + Math.sin(elapsed * b.spd * 0.6 + b.phase) * 0.55
        );
      }
      posAttr.needsUpdate = true;
    }

    if (scene.fog) {
      scene.fog.color.copy(currentTheme.fog);
      scene.fog.density = 0.0105 - 0.0075 * currentTheme.snowFactor;
    }
    if (lights) {
      lights.sun.color.lerp(target.sunColor, lerpAlpha);
      lights.sun.intensity += (target.sunIntensity - lights.sun.intensity) * lerpAlpha;
      lights.hemi.color.lerp(target.hemiSky, lerpAlpha);
      lights.hemi.groundColor.lerp(target.hemiGround, lerpAlpha);
      lights.hemi.intensity += (target.hemiIntensity - lights.hemi.intensity) * lerpAlpha;

      lights.pianoAccent.intensity = 45 * currentTheme.snowFactor;
      if (lights.villageWarm) {
        lights.villageWarm.intensity = (0.45 + Math.max(nf, rf) * 3.6) * (0.94 + Math.sin(elapsed * 2.5) * 0.06);
      }
      if (lights.moonRim) {
        lights.moonRim.intensity = (nf * 1.45 + rf * 0.75 + currentTheme.snowFactor * 0.65);
      }
    }

    mainCloudGroup.position.y = Math.sin(elapsed * 0.72) * 0.16;

    for (const c of distantClouds) {
      c.mesh.position.y = c.baseY + Math.sin(elapsed * c.speed + c.phase) * 0.35;
    }

    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.age += dt;
      const t = r.age / 1.05;
      if (t >= 1) {
        group.remove(r.mesh);
        r.mesh.material.dispose();
        ripples.splice(i, 1);
      } else {
        const s = (0.6 + t * 4.2) * (r.scaleMult || 1.0);
        r.mesh.scale.set(s, s, s);
        r.mesh.material.opacity = (1 - t) * 0.75;
      }
    }
  }

  return {
    group,
    setTheme,
    spawnCloudRipple,
    getTargetTheme: () => SKY_THEMES[targetThemeKey],
    update
  };
}
