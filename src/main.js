import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { OutlineEffect } from 'three/examples/jsm/effects/OutlineEffect.js';

import { createToonGradientMap } from './scene/toonStyle.js';
import { AudioEngine, WHITE_KEYS } from './scene/audioEngine.js';
import { createSkyAndClouds } from './scene/skyAndClouds.js';
import { createGrandPiano } from './scene/grandPiano.js';
import { createPianoCity } from './scene/pianoCity.js';
import { RhythmGame } from './scene/rhythmGame.js';

// 2 个核心一键平滑运镜机位（overview 为端庄钢琴正面全景，完整展示琴键、星河琴盖与全城）
const CAMERA_PRESETS = {
  overview: {
    pos: new THREE.Vector3(3.4, 7.2, 18.4),
    target: new THREE.Vector3(-0.1, 0.6, -1.0)
  },
  play: {
    pos: new THREE.Vector3(0.0, 9.4, 12.6),
    target: new THREE.Vector3(0.0, 0.4, 1.3)
  }
};

const FEVER_LABELS = [
  'Lv.0 静谧琴城',
  'Lv.1 暖风琴弦 ♪',
  'Lv.2 樱花协奏 🌸',
  'Lv.3 云端庆典 🎉'
];

const WONDER_TOASTS = {
  clocktower: '🕰️ 红瓦钟楼敲响了温暖钟声，白鸽绕城起飞！',
  cat: '🐱 坐在琴尾荡小脚的白猫开心地晃了晃腿：“喵~”',
  balloon: '🎈 暖金音符热气球点火升空，在暮光云海间巡航！',
  gazebo: '💃 音乐盒发条转动，手牵手的小恋人伴着琴声优雅共舞！',
  sakura: '🌸 轻摇琴尾粉色樱花树，花瓣雨随风飘落！',
  windmill: '🥐 风车木筋小屋的格栅风叶加速旋转，暖意融融～',
  lid: '🌅 轻触暮光星轨琴盖，晚霞弧线泛起温柔金光！',
  sheet: '🎼 雕花乐谱架上的五线谱随微风轻轻翻页！',
  hut: '🏠 琴键左端的小木屋驿站亮起了温暖灯火～',
  bridge: '🌉 金色悬索琴弦大桥微微共振，发出悠扬和弦！',
  train: '🚂 复古蒸汽小火车呜呜鸣笛，喷着白烟加速驶过悬索大桥！',
  chimes: '🎐 琴键下的小铜铃铛随风摇曳，叮当作响～',
  cloud: '☁️ 指尖拂过粉金大云海，泛起一圈柔和云涟漪！'
};

// 初始化渲染器 + OutlineEffect（绘本卡通轮廓线！）
const rootEl = document.getElementById('canvas-root');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
rootEl.appendChild(renderer.domElement);

const outlineEffect = new OutlineEffect(renderer, {
  defaultThickness: 0.004,
  defaultColor: [0.16, 0.12, 0.22],
  defaultAlpha: 0.85,
  defaultKeepAlive: true
});

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2('#20315c', 0.0105);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.2, 220);
camera.position.copy(CAMERA_PRESETS.overview.pos);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.target.copy(CAMERA_PRESETS.overview.target);
controls.minDistance = 7.5;
controls.maxDistance = 32;
controls.maxPolarAngle = Math.PI * 0.62;

// 绘本主光源组
const hemiLight = new THREE.HemisphereLight('#b8e2ff', '#f7d8b5', 0.95);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight('#fff6e5', 1.55);
sunLight.position.set(14, 20, 12);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 55;
sunLight.shadow.camera.left = -14;
sunLight.shadow.camera.right = 14;
sunLight.shadow.camera.top = 14;
sunLight.shadow.camera.bottom = -14;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

// 月光模式专属梦幻光效：小镇暖金点光源 + 冷月轮廓补光
const villageWarmLight = new THREE.PointLight('#ffbe66', 0.35, 22, 1.4);
villageWarmLight.position.set(-0.5, 3.6, -2.6);
scene.add(villageWarmLight);

const moonRimLight = new THREE.DirectionalLight('#9ec4ff', 0);
moonRimLight.position.set(-16, 14, -18);
scene.add(moonRimLight);

const lights = {
  sun: sunLight,
  hemi: hemiLight,
  villageWarm: villageWarmLight,
  moonRim: moonRimLight
};

// 构建 3D 绘本世界
const gradientMap = createToonGradientMap([118, 204, 255]);
const audio = new AudioEngine();
const sky = createSkyAndClouds(scene, gradientMap, 'night');
const piano = createGrandPiano(scene, gradientMap);
const city = createPianoCity(piano.root, gradientMap);

// UI 引用
const toastEl = document.getElementById('interact-toast');
const judgeLayer = document.getElementById('judge-layer');
const comboPanel = document.getElementById('combo-panel');
const comboNumEl = document.getElementById('combo-num');
const scoreNumEl = document.getElementById('score-num');
const feverBadgeEl = document.getElementById('fever-badge');
const songProgressEl = document.getElementById('song-progress');
const playBtn = document.getElementById('btn-play-toggle');
const songBar = document.getElementById('song-bar');
const freeBar = document.getElementById('free-bar');
const chkPentatonic = document.getElementById('chk-pentatonic');
const btnSoftPedal = document.getElementById('btn-soft-pedal');
const btnReverb = document.getElementById('btn-reverb');
const btnOutline = document.getElementById('btn-outline');
const hudEl = document.getElementById('hud');
const btnRestoreUi = document.getElementById('btn-restore-ui');

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.textContent = '✨ 拖拽旋转视角 · 点击琴键或按键盘 A~; 弹奏 · 点击钟楼、白猫、樱花树、底部踏板探索奇观';
  }, 4200);
}

// 3D 世界坐标投影到屏幕并弹出判定飘字
function spawnJudgePopup(type, worldPos) {
  const projected = worldPos.clone().project(camera);
  const sx = (projected.x * 0.5 + 0.5) * window.innerWidth;
  const sy = (-projected.y * 0.5 + 0.5) * window.innerHeight - 28;

  const el = document.createElement('div');
  el.className = `judge-pop ${type}`;
  el.textContent = type === 'perfect' ? 'PERFECT ✨' : type === 'great' ? 'GREAT ♪' : 'MISS';
  el.style.left = `${sx}px`;
  el.style.top = `${sy}px`;
  judgeLayer.appendChild(el);
  setTimeout(() => el.remove(), 800);
}

// 初始化 3D 节奏大师引擎
const rhythm = new RhythmGame(piano, city, audio, {
  onJudge: (type, worldPos) => {
    spawnJudgePopup(type, worldPos);
  },
  onStateChange: ({ playing, combo, score, feverLevel, progress }) => {
    playBtn.textContent = playing ? '⏹ 停止演奏' : '▶ 开始演奏';
    playBtn.classList.toggle('playing', playing);
    comboPanel.classList.toggle('hidden', !playing);

    comboNumEl.textContent = String(combo);
    comboNumEl.classList.remove('pop');
    void comboNumEl.offsetWidth;
    if (combo > 0) comboNumEl.classList.add('pop');

    scoreNumEl.textContent = String(score);
    feverBadgeEl.textContent = FEVER_LABELS[feverLevel] || FEVER_LABELS[0];
    songProgressEl.style.width = `${Math.round(progress * 100)}%`;
  },
  onProgress: (p) => {
    songProgressEl.style.width = `${Math.round(p * 100)}%`;
  },
  onSongComplete: ({ songTitle, score, maxCombo }) => {
    showToast(`🎉 演奏完成《${songTitle}》！得分 ${score} · 最高连击 ${maxCombo} Combo！`);
  }
});

// 平滑运镜控制器
let camAnim = null;
function flyToPreset(key) {
  const preset = CAMERA_PRESETS[key];
  if (!preset) return;
  camAnim = {
    startPos: camera.position.clone(),
    endPos: preset.pos.clone(),
    startTarget: controls.target.clone(),
    endTarget: preset.target.clone(),
    t: 0,
    dur: 0.95
  };
  document.querySelectorAll('.cam-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.cam === key);
  });
}

// 射线交互（支持点击琴键、自由刮奏、10+ 城市奇观与底部踏板）
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDownPos = { x: 0, y: 0 };
let isGlissando = false;
let lastGlissKey = -1;

function setSoftPedalUI(enabled) {
  audio.setSoftPedal(enabled);
  btnSoftPedal.classList.toggle('active', enabled);
}

function getHitFromEvent(e) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  return raycaster.intersectObjects(scene.children, true);
}

function findInteractId(obj) {
  let cur = obj;
  while (cur) {
    if (cur.userData?.interactId) return cur.userData.interactId;
    cur = cur.parent;
  }
  return null;
}

/**
 * 跳过萤火虫(Points)、雨丝(LineSegments)、月晕(Sprite)及无交互 ID 的特效粒子，
 * 返回射线命中的第一个真正可交互对象
 */
function pickInteractiveHit(hits) {
  for (const h of hits) {
    const o = h.object;
    if (o.isPoints || o.isLine || o.isLineSegments || o.isSprite) continue;
    if (o.userData?.isWhiteKey || o.userData?.isBlackKey) {
      return { hit: h, kind: 'key', id: null };
    }
    const id = findInteractId(o);
    if (id) {
      return { hit: h, kind: 'wonder', id };
    }
    // 碰到实心不可交互建筑/琴身（非透明特效）时停止穿透，避免误点背面云朵
    if (o.material && !o.material.transparent && o.visible) {
      return null;
    }
  }
  return null;
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  pointerDownPos = { x: e.clientX, y: e.clientY };
  camAnim = null;

  // 立即检测是否点中琴键（低延迟音游响应，自动穿透雨丝/萤火！）
  const picked = pickInteractiveHit(getHitFromEvent(e));
  if (picked && picked.kind === 'key') {
    const first = picked.hit.object;
    if (first.userData?.isWhiteKey) {
      const idx = first.userData.keyIndex;
      rhythm.handlePlayerKeyPress(idx, chkPentatonic.checked);
      if (rhythm.mode === 'free') {
        isGlissando = true;
        lastGlissKey = idx;
        controls.enabled = false;
      }
      return;
    }
    if (first.userData?.isBlackKey) {
      piano.triggerBlackKey(first.userData.blackIndex);
      audio.playFrequency(first.userData.freq, 0.8);
      return;
    }
  }
});

let hoverThrottle = 0;
renderer.domElement.addEventListener('pointermove', (e) => {
  if (isGlissando) {
    const picked = pickInteractiveHit(getHitFromEvent(e));
    if (picked && picked.kind === 'key' && picked.hit.object.userData?.isWhiteKey) {
      const idx = picked.hit.object.userData.keyIndex;
      if (idx !== lastGlissKey) {
        lastGlissKey = idx;
        rhythm.handlePlayerKeyPress(idx, chkPentatonic.checked);
      }
    }
    return;
  }

  // 轻量节流检测悬停，移到琴键或奇观上显示小手光标
  const now = performance.now();
  if (now - hoverThrottle > 80) {
    hoverThrottle = now;
    const picked = pickInteractiveHit(getHitFromEvent(e));
    renderer.domElement.style.cursor = picked && picked.id !== 'cloud' ? 'pointer' : 'grab';
  }
});

window.addEventListener('pointerup', (e) => {
  if (isGlissando) {
    isGlissando = false;
    lastGlissKey = -1;
    controls.enabled = true;
    return;
  }

  // 放宽手抖容差至 12px，连点奇观次次秒响
  const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  if (dist > 12) return;

  const picked = pickInteractiveHit(getHitFromEvent(e));
  if (!picked || picked.kind !== 'wonder') return;

  const id = picked.id;
  const hitPoint = picked.hit.point;

  if (id === 'pedal-left') {
    piano.triggerPedal(0);
    const nextSoft = !audio.softPedal;
    setSoftPedalUI(nextSoft);
    audio.playNote(523.25, 0.72);
    showToast(nextSoft ? '🎹 左踏板开启：轻柔弱音钢琴' : '🎹 左踏板关闭：标准清亮钢琴');
  } else if (id === 'pedal-mid') {
    piano.triggerPedal(1);
    piano.triggerWaterfallBurst();
    audio.playWonderSfx('waterfall');
    showToast('🎐 中踏板触发全排风铃齐鸣与暖金花瓣雨！');
  } else if (id === 'pedal-right') {
    piano.triggerPedal(2);
    const nextRev = !audio.reverbEnabled;
    audio.setReverb(nextRev);
    btnReverb.classList.toggle('active', nextRev);
    audio.playNote(392, 0.7);
    showToast(nextRev ? '💫 右踏板开启：大教堂长延音混响' : '💫 右踏板关闭：清脆原声');
  } else if (id === 'lid') {
    piano.triggerLidPulse();
    audio.playWonderSfx('lid');
    showToast(WONDER_TOASTS.lid);
  } else if (id === 'sheet') {
    piano.triggerPageFlip();
    audio.playWonderSfx('gazebo');
    showToast(WONDER_TOASTS.sheet);
  } else if (id === 'hut' || id === 'bridge') {
    audio.playWonderSfx('chimes');
    showToast(WONDER_TOASTS[id]);
  } else if (id === 'chimes') {
    piano.triggerChimes();
    audio.playWonderSfx('chimes');
    showToast(WONDER_TOASTS.chimes);
  } else if (id === 'cloud') {
    sky.spawnCloudRipple(hitPoint);
    audio.playWonderSfx('cloud');
    showToast(WONDER_TOASTS.cloud);
  } else {
    city.triggerWonder(id);
    audio.playWonderSfx(id);
    if (WONDER_TOASTS[id]) showToast(WONDER_TOASTS[id]);
  }
});

// 键盘快捷键弹奏（A S D F G H J K L ; 对应 C4..E5）
const codeToWhiteKey = new Map();
WHITE_KEYS.forEach((wk) => {
  if (wk.code) codeToWhiteKey.set(wk.code, wk.index);
});

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;

  if (codeToWhiteKey.has(e.code)) {
    const idx = codeToWhiteKey.get(e.code);
    rhythm.handlePlayerKeyPress(idx, chkPentatonic.checked);
  } else if (e.code === 'Space' && rhythm.mode !== 'free') {
    e.preventDefault();
    if (rhythm.playing) rhythm.stop();
    else {
      flyToPreset('play');
      rhythm.start();
    }
  }
});

// 绑定 HUD 按钮
document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.mode;
    document.querySelectorAll('.mode-btn').forEach((b) => b.classList.toggle('active', b === btn));
    rhythm.setMode(mode);

    const isFree = mode === 'free';
    songBar.classList.toggle('hidden', isFree);
    freeBar.classList.toggle('hidden', !isFree);

    if (mode === 'rhythm') {
      showToast('🎮 节奏大师模式：音符落入琴键金环时点按或敲键盘 A~;');
    } else if (mode === 'guide') {
      showToast('🌟 星光跟弹模式：音符会在琴键上等你，零压力弹完全曲！');
    } else if (mode === 'free') {
      showToast('🎹 自由弹奏模式：点击或按住鼠标在琴键上划过（刮奏）试试！');
    } else if (mode === 'auto') {
      showToast('✨ 幽灵自动演奏模式：点开始演奏，自由运镜欣赏大片～');
    }
  });
});

document.getElementById('song-select').addEventListener('change', (e) => {
  rhythm.setSong(e.target.value);
});

playBtn.addEventListener('click', () => {
  audio.ensureContext();
  if (rhythm.playing) {
    rhythm.stop();
  } else {
    if (rhythm.mode === 'rhythm' || rhythm.mode === 'guide') {
      flyToPreset('play');
    }
    rhythm.start();
  }
});

// 天光切换（默认月光奏鸣，新增细雨小夜曲与柔和雨声环境音）
let currentSkyKey = 'night';
document.querySelectorAll('[data-sky]').forEach((btn) => {
  btn.addEventListener('click', () => {
    currentSkyKey = btn.dataset.sky;
    sky.setTheme(currentSkyKey);
    piano.setTheme(currentSkyKey);
    document.body.className = `theme-${currentSkyKey}`;
    document.querySelectorAll('[data-sky]').forEach((b) => b.classList.toggle('active', b === btn));
    audio.setRainAmbience(currentSkyKey === 'rain');
    if (currentSkyKey === 'rain') {
      audio.ensureContext();
      showToast('🌧️ 已切换至细雨小夜曲：听着轻柔雨声弹一曲钢琴吧～');
    }
  });
});

// 柔音与延音混响踏板按钮
btnSoftPedal.addEventListener('click', () => {
  const next = !audio.softPedal;
  setSoftPedalUI(next);
  audio.playNote(523.25, 0.72);
});

btnReverb.classList.add('active');
btnReverb.addEventListener('click', () => {
  const next = !audio.reverbEnabled;
  audio.setReverb(next);
  btnReverb.classList.toggle('active', next);
});

// 运镜切换
document.querySelectorAll('.cam-btn').forEach((btn) => {
  btn.addEventListener('click', () => flyToPreset(btn.dataset.cam));
});

// 描边开关（默认关闭，方便直观对比纯净微缩质感与手绘描边风格）
let outlineEnabled = false;
btnOutline.addEventListener('click', () => {
  outlineEnabled = !outlineEnabled;
  btnOutline.classList.toggle('active', outlineEnabled);
});

// 纯净模式
document.getElementById('btn-hide-ui').addEventListener('click', () => {
  hudEl.classList.add('ui-hidden');
  btnRestoreUi.classList.remove('hidden');
});
btnRestoreUi.addEventListener('click', () => {
  hudEl.classList.remove('ui-hidden');
  btnRestoreUi.classList.add('hidden');
});

// 窗口缩放
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  outlineEffect.setSize(window.innerWidth, window.innerHeight);
});

// 主渲染循环（正常浏览自动 rAF；?record=human 时支持确定性 60fps 逐帧步进）
const IS_RECORD_MODE = new URLSearchParams(window.location.search).get('record') === 'human';
const clock = new THREE.Clock();
let virtualElapsed = 0;

function stepFrame(dt) {
  virtualElapsed += dt;

  // 平滑运镜插值
  if (camAnim) {
    camAnim.t += dt / camAnim.dur;
    const ease = 1 - Math.pow(1 - Math.min(1, camAnim.t), 3);
    camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, ease);
    controls.target.lerpVectors(camAnim.startTarget, camAnim.endTarget, ease);
    if (camAnim.t >= 1) camAnim = null;
  }

  controls.update();

  const theme = sky.getTargetTheme();
  sky.update(dt, virtualElapsed, lights);
  piano.update(dt, virtualElapsed, currentSkyKey === 'night' || currentSkyKey === 'rain', theme.lampGlow);
  city.update(dt, virtualElapsed, theme.lampGlow);
  rhythm.update(dt, virtualElapsed);

  if (outlineEnabled) {
    outlineEffect.render(scene, camera);
  } else {
    renderer.render(scene, camera);
  }
}

// 供一镜到底录制脚本精准查询 3D 奇观与 DOM 按钮的实时屏幕坐标，以及 60fps 丝滑电影运镜
window.__recordStep = (dt) => stepFrame(dt);
window.__flyTo = (posArr, targetArr, dur = 1.2) => {
  camAnim = {
    startPos: camera.position.clone(),
    endPos: new THREE.Vector3(posArr[0], posArr[1], posArr[2]),
    startTarget: controls.target.clone(),
    endTarget: new THREE.Vector3(targetArr[0], targetArr[1], targetArr[2]),
    t: 0,
    dur
  };
};
window.__getTargetScreenPos = (target) => {
  if (target.dom) {
    const el = document.querySelector(target.dom);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, kind: 'dom' };
  }
  if (target.keyIndex !== undefined) {
    const wk = piano.whiteKeys[target.keyIndex];
    if (!wk) return null;
    const wp = wk.worldHitPos.clone().add(piano.root.position);
    const p = wp.project(camera);
    return {
      x: (p.x * 0.5 + 0.5) * window.innerWidth,
      y: (-p.y * 0.5 + 0.5) * window.innerHeight,
      kind: 'key'
    };
  }
  if (target.wonder) {
    // 遍历寻找该奇观的中心世界坐标
    const box = new THREE.Box3();
    let found = false;
    scene.traverse((obj) => {
      if (obj.userData?.interactId === target.wonder && obj.isMesh && obj.visible) {
        box.expandByObject(obj);
        found = true;
      }
    });
    if (!found) return null;
    const center = new THREE.Vector3();
    box.getCenter(center);
    const p = center.project(camera);
    return {
      x: (p.x * 0.5 + 0.5) * window.innerWidth,
      y: (-p.y * 0.5 + 0.5) * window.innerHeight,
      kind: 'wonder',
      hitId: target.wonder
    };
  }
  return null;
};

if (!IS_RECORD_MODE) {
  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    stepFrame(dt);
  }
  animate();
} else {
  // 录制模式下先渲染首帧
  stepFrame(1 / 60);
}
