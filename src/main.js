import { readHistory, savePerformance, songRanking } from './scoreHistory.js';
import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

import { createToonGradientMap } from './scene/toonStyle.js';
import { AudioEngine, WHITE_KEYS } from './scene/audioEngine.js';
import { createSkyAndClouds } from './scene/skyAndClouds.js';
import { createGrandPiano } from './scene/grandPiano.js';
import { createPianoCity } from './scene/pianoCity.js';
import { createPianoBench } from './scene/pianoBench.js';
import { RhythmGame } from './scene/rhythmGame.js';
import { SONGS } from './scene/songs.js';
import {
  getMiniToolForClient,
  detectFlexGapSupport,
  applyWindowSafeInsets,
  triggerLightHaptic,
  updateKeepScreenOn
} from './xhsBridge.js';

// 全景使用斜前上方的视线，横屏弹琴保留近景机位。
const OVERVIEW_DIRECTION = new THREE.Vector3(0.33, 0.36, 1).normalize();
const CAMERA_PRESETS = {
  play: {
    pos: new THREE.Vector3(0.0, 8.6, 11.4),
    target: new THREE.Vector3(0.0, 0.35, 1.55)
  }
};

const MODES = [
  { id: 'rhythm', label: '🎮 节奏 ▾', toast: '🎮 节奏模式：光球靠近金环时，点光球或对应琴键' },
  { id: 'guide', label: '🎼 跟弹 ▾', toast: '🎼 跟弹模式：音符悬停等你按，零压力弹完全曲' },
  { id: 'free', label: '🎹 自由 ▾', toast: '🎹 自由模式：点击或滑动刮奏琴键' },
  { id: 'auto', label: '✨ 自动 ▾', toast: '✨ 自动演奏：点击弹奏即可欣赏全曲' }
];

const DEFAULT_SKY = 'snow';
const SKY_THEMES = [
  { id: 'night', label: '🌌 月光', toast: '🌌 月光奏鸣' },
  { id: 'rain', label: '🌧️ 细雨', toast: '🌧️ 细雨小夜曲' },
  { id: 'snow', label: '❄️ 飘雪', toast: '❄️ 雪落琴岛' },
  { id: 'sunset', label: '🌇 暮光', toast: '🌇 暮光粉海' },
  { id: 'day', label: '☀️ 晴空', toast: '☀️ 晴空晨曲' }
];

const WONDER_TOASTS = {
  clocktower: '🕰️ 钟楼敲响暖钟，白鸽绕城起飞',
  cat: '🐱 白猫开心地晃了晃脚：“喵~”',
  balloon: '🎈 音符热气球点火升空',
  gazebo: '💃 音乐盒小恋人优雅共舞',
  sakura: '🌸 樱花瓣雨随风飘落',
  windmill: '🥐 风车木屋风叶加速旋转',
  lid: '🌅 琴盖泛起温柔星轨金光',
  sheet: '🎼 五线谱随微风轻轻翻页',
  hut: '🏠 小木屋驿站亮起暖灯',
  bridge: '🌉 悬索琴弦大桥悠扬共振',
  train: '🚂 复古蒸汽小火车呜呜鸣笛',
  chimes: '🎐 铜铃铛叮当作响',
  cloud: '☁️ 云海泛起柔和涟漪'
};

// 初始化兼容性检测与容器安全区避让
detectFlexGapSupport();
applyWindowSafeInsets();

// UI 引用
const appStage = document.getElementById('app-stage');
const rootEl = document.getElementById('canvas-root');
const startupOverlay = document.getElementById('startup-overlay');
const startupStatus = document.getElementById('startup-status');
const fallbackStage = document.getElementById('fallback-stage');
const fallbackReason = document.getElementById('fallback-reason');
const fallbackKeysEl = document.getElementById('fallback-keys');
const toastEl = document.getElementById('interact-toast');
const judgeLayer = document.getElementById('judge-layer');
const countdown = document.getElementById('performance-countdown');
const countdownDigit = document.getElementById('countdown-digit');
const comboPanel = document.getElementById('combo-panel');
const comboNumEl = document.getElementById('combo-num');
const scoreNumEl = document.getElementById('score-num');
const songProgressEl = document.getElementById('song-progress');
const playBtn = document.getElementById('btn-play-toggle');
const songSelect = document.getElementById('song-select');
const btnModeCycle = document.getElementById('btn-mode-cycle');
const modePopover = document.getElementById('mode-popover');
const modeBackdrop = document.getElementById('mode-backdrop');
const modeOptions = modePopover.querySelectorAll('.mode-opt');
const btnSkyCycle = document.getElementById('btn-sky-cycle');
const freeBar = document.getElementById('free-bar');
const chkPentatonic = document.getElementById('chk-pentatonic');
const celebrateModal = document.getElementById('celebrate-modal');
const celebrateRankEl = document.getElementById('celebrate-rank');
const celebrateSongEl = document.getElementById('celebrate-song');
const celebrateTitleEl = document.getElementById('celebrate-title');
const celebratePraiseEl = document.getElementById('celebrate-praise');
const celebrateScoreEl = document.getElementById('celebrate-score');
const celebrateComboEl = document.getElementById('celebrate-combo');
const celebrateAccEl = document.getElementById('celebrate-acc');
const btnCelebrateClose = document.getElementById('btn-celebrate-close');
const btnCelebrateReplay = document.getElementById('btn-celebrate-replay');
const btnCelebrateNext = document.getElementById('btn-celebrate-next');

const shareButton = document.getElementById('btn-share-result');
const fallbackShare = document.getElementById('fallback-share');
const shareStatus = document.getElementById('share-status');
const fallbackShareStatus = document.getElementById('fallback-share-status');
let sharing = false;

async function shareInvitation(event) {
  if (sharing) return;
  const button = event.currentTarget;
  const status = button === fallbackShare ? fallbackShareStatus : shareStatus;
  sharing = true;
  button.disabled = true;
  status.textContent = '';
  try {
    if (__MINITOOL__) {
      const api = await getMiniToolForClient(9530, 'share');
      if (!api) {
        status.textContent = '请在小红书 9.53 或更高版本中全屏打开后分享';
        return;
      }
      await api.share({ type: 'card' });
    } else {
      const url = new URL(window.location.pathname, window.location.origin).href;
      if (typeof navigator.share === 'function') {
        try {
          await navigator.share({ title: document.title, text: '一起在云上弹钢琴', url });
          return;
        } catch (error) {
          if (error.name === 'AbortError') return;
        }
      }
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        try {
          await navigator.clipboard.writeText(url);
          status.textContent = '邀请链接已复制';
          return;
        } catch {
          // 剪贴板不可用时仍可手动复制链接。
        }
      }
      status.textContent = '复制链接邀请好友：' + url;
    }
  } catch (err) {
    status.textContent = Number(err && err.errCode) === 15503
      ? '今天的分享次数已用完' : '请在小红书 App 全屏打开后重试';
  } finally {
    button.disabled = false;
    sharing = false;
  }
}
shareButton.addEventListener('click', shareInvitation);
fallbackShare.addEventListener('click', shareInvitation);

const SONG_IDS = Object.keys(SONGS);

function getCelebrationTier(accuracy, maxCombo, totalNotes) {
  const isFullCombo = totalNotes > 0 && maxCombo >= totalNotes;
  if (isFullCombo || accuracy >= 98) {
    return {
      rank: 'SSS',
      title: '👑 云端首席钢琴家',
      praise: '全城都在为你起立鼓掌！这首旋律在你指尖闪闪发光，樱花与星光全为你盛放✨'
    };
  }
  if (accuracy >= 85) {
    return {
      rank: 'SS',
      title: '🌟 星海浪漫演奏家',
      praise: '指尖流淌的音符温柔又动听，连坐在琴尾的白猫都听入迷啦～太棒了！'
    };
  }
  if (accuracy >= 65) {
    return {
      rank: 'S',
      title: '🎹 治愈系光影乐手',
      praise: '好听！一曲弹完整个琴城都亮堂起来了，你的节奏感越来越丝滑啦♪'
    };
  }
  return {
    rank: 'A',
    title: '🌸 浮城温暖拾音人',
    praise: '坚持弹完一整首曲子就已经超厉害啦！每一次敲响琴键都是最温柔的星光💛'
  };
}

function hideCelebrateModal() {
  if (celebrateModal) {
    celebrateModal.classList.add('hidden');
  }
}

const recordsModal = document.getElementById('records-modal');
const recordView = document.getElementById('record-view');
const recordList = document.getElementById('record-list');
const recordStatus = document.getElementById('record-status');
for (const option of songSelect.options) {
  recordView.add(new Option(option.textContent.replace(/^[★\s]+/, '') + ' · 节奏榜', option.value));
}
let historyRows = [];
function renderRecords() {
  const id = recordView.value;
  const rows = id ? songRanking(historyRows, id) : historyRows.slice().reverse();
  recordList.textContent = '';
  recordStatus.textContent = rows.length ? '' : (id ? '弹完这首的节奏模式，即可上榜' : '弹完一首后，成绩会记在这里');
  for (const row of rows) {
    const li = document.createElement('li');
    const title = document.createElement('strong');
    const detail = document.createElement('small');
    title.textContent = (id ? '' : (SONGS[row.songId]?.title.split(' · ')[0] || '曲目') + ' · ') + row.score + ' 分';
    detail.textContent = new Date(row.date).toLocaleString() + ' · ' + (row.mode === 'guide' ? '跟弹' : '节奏') +
      ' · 命中 ' + row.accuracy + '% · 连击 ' + row.maxCombo;
    li.appendChild(title);
    li.appendChild(detail);
    recordList.appendChild(li);
  }
}
recordView.addEventListener('change', renderRecords);
document.getElementById('open-records').addEventListener('click', async () => {
  recordsModal.classList.remove('hidden');
  recordView.value = '';
  recordView.disabled = true;
  recordList.textContent = '';
  recordStatus.textContent = '正在读取…';
  try {
    historyRows = await readHistory();
    renderRecords();
    recordView.disabled = false;
  } catch {
    recordStatus.textContent = '暂时无法读取本机成绩，请稍后重试';
  }
});
document.getElementById('close-records').addEventListener('click', () => recordsModal.classList.add('hidden'));

let finishedPerformance;

function showCelebrateModal({ songId, mode, songTitle, score, maxCombo, totalNotes = 0, accuracy = 100 }) {
  if (!celebrateModal) return;
  const result = {};
  finishedPerformance = result;
  shareStatus.textContent = '';
  const bestLabel = document.getElementById('personal-best');
  bestLabel.textContent = mode === 'auto' ? '自动演奏体验' : '正在保存成绩…';
  if (mode === 'rhythm' || mode === 'guide') {
    savePerformance({ songId, mode, score, accuracy, maxCombo, date: Date.now() })
      .then(({ best, improved }) => {
        if (finishedPerformance === result) bestLabel.textContent = (improved ? '新纪录！' : '') +
          (mode === 'guide' ? '跟弹' : '节奏') + '个人最高分 · ' + best;
      }).catch(() => {
        if (finishedPerformance === result) bestLabel.textContent = '本次成绩未能保存到本机';
      });
  }
  const tier = getCelebrationTier(accuracy, maxCombo, totalNotes);
  if (celebrateRankEl) celebrateRankEl.textContent = tier.rank;
  if (celebrateSongEl) celebrateSongEl.textContent = `《${songTitle}》演奏达成`;
  if (celebrateTitleEl) celebrateTitleEl.textContent = tier.title;
  if (celebratePraiseEl) celebratePraiseEl.textContent = tier.praise;
  if (celebrateScoreEl) celebrateScoreEl.textContent = String(score);
  if (celebrateComboEl) celebrateComboEl.textContent = `${maxCombo}`;
  if (celebrateAccEl) celebrateAccEl.textContent = `${accuracy}%`;

  celebrateModal.classList.remove('hidden');
  triggerLightHaptic();
}

if (btnCelebrateClose) {
  btnCelebrateClose.addEventListener('click', hideCelebrateModal);
}
if (celebrateModal) {
  celebrateModal.addEventListener('click', (e) => {
    if (e.target === celebrateModal) hideCelebrateModal();
  });
}

const audio = new AudioEngine();

let toastTimer = null;
function showToast(msg, durationMs = 2600) {
  if (!toastEl || !msg) return;
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.add('hidden');
  }, durationMs);
}

function dismissStartupOverlay() {
  if (!startupOverlay) return;
  startupOverlay.setAttribute('aria-busy', 'false');
  startupOverlay.classList.add('ready');
  setTimeout(() => {
    startupOverlay.classList.add('hidden');
  }, 360);
}

// 横屏舞台状态（竖屏设备进入弹琴模式时自动顺时针旋转 90° 进入横屏）
let wantLandscapePlay = false;
let isLandscapeRotated = false;
let stageWidth = window.innerWidth;
let stageHeight = window.innerHeight;

// Native viewport rotation and portrait-locked WebViews share one camera transition.
let rotationSign = 1;
let rotationRequest = null;
let rotationTracking = false;

function cancelRotationWatch() {
  rotationRequest = null;
}

function watchRotation(toLandscape, onTurn) {
  rotationRequest = { toLandscape, onTurn };
  if (rotationTracking) return;
  rotationTracking = true;
  const api = window.xhs?.miniTool;
  let nativeLandscape = window.innerWidth > window.innerHeight;
  let side = nativeLandscape ? rotationSign : 0;
  let angle = side * Math.PI / 2;
  let previousTime = null;
  let previousRate = 0;
  let nativeTimer;
  let sensorStarted = false;
  let sensorQueue = Promise.resolve();

  function report(next, native) {
    side = next;
    if (next) rotationSign = next;
    const request = rotationRequest;
    if (!document.hidden && request && request.toLandscape === Boolean(next)) {
      rotationRequest = null;
      request.onTurn();
    } else if (next && !native && isLandscapeRotated) {
      syncStageDimensions();
    }
  }

  function checkViewport() {
    const landscape = window.innerWidth > window.innerHeight;
    if (nativeLandscape === landscape) return;
    nativeLandscape = landscape;
    angle = landscape ? (side || rotationSign) * Math.PI / 2 : 0;
    previousTime = null;
    report(landscape ? Math.sign(angle) : 0, true);
  }

  function motion({ z }) {
    if (document.hidden || nativeLandscape || window.innerWidth > window.innerHeight || !Number.isFinite(z)) return;
    const now = performance.now();
    const dt = previousTime === null ? 0 : (now - previousTime) / 1000;
    previousTime = now;
    const rate = Math.abs(z) < .065 ? 0 : z;
    if (dt > 0 && dt <= .32) angle += (previousRate + rate) * .5 * dt;
    previousRate = rate;
    angle = Math.max(-Math.PI, Math.min(Math.PI, angle));
    if (!rate && dt > 0 && dt < .32) {
      // Correct small integration errors while the handset rests near a cardinal pose.
      const rest = side * Math.PI / 2;
      if (Math.abs(angle - rest) < .40) angle += (rest - angle) * Math.min(1, dt * 3);
    }
    const next = angle >= .96 ? 1 : angle <= -.96 ? -1 : Math.abs(angle) <= .52 ? 0 : side;
    if (next !== side) report(next, false);
  }

  function setSensor() {
    if (!api) return;
    sensorQueue = sensorQueue.then(async () => {
      const sensor = await getMiniToolForClient(9500,
        'onGyroscopeChange', 'offGyroscopeChange', 'startGyroscope', 'stopGyroscope');
      if (!sensor) return;
      previousTime = null;
      if (document.hidden && sensorStarted) {
        sensor.offGyroscopeChange(motion);
        sensorStarted = false;
        await sensor.stopGyroscope();
      } else if (!document.hidden && !sensorStarted) {
        sensor.onGyroscopeChange(motion);
        try {
          await sensor.startGyroscope({ interval: 'ui' });
          sensorStarted = true;
        } catch {
          sensor.offGyroscopeChange(motion);
        }
      }
    }).catch(() => {});
  }
  function onResize() {
    clearTimeout(nativeTimer);
    nativeTimer = setTimeout(checkViewport, 90);
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkViewport();
    setSensor();
  });
  setSensor();
}

function syncStageDimensions() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  isLandscapeRotated = wantLandscapePlay && vw < vh;

  if (isLandscapeRotated) {
    stageWidth = vh;
    stageHeight = vw;
    appStage.classList.add('landscape-rotated');
    appStage.style.width = `${stageWidth}px`;
    appStage.style.height = `${stageHeight}px`;
    appStage.style.transform = rotationSign > 0 ? `translateX(${vw}px) rotate(90deg)` : `translateY(${vh}px) rotate(-90deg)`;
  } else {
    stageWidth = vw;
    stageHeight = vh;
    appStage.classList.remove('landscape-rotated');
    appStage.style.width = '';
    appStage.style.height = '';
    appStage.style.transform = '';
  }
}

// 2D 钢琴兜底模式（WebGL 不可用或上下文反复丢失时启用）
let fallbackActive = false;
let fallbackSongTimer = null;
let fallbackSongPlaying = false;
const fallbackKeyButtons = [];

let returnToOverview = () => {
  wantLandscapePlay = false;
  syncStageDimensions();
};

function watchIdlePortrait() {
  if (wantLandscapePlay && !appStage.classList.contains('is-performing')) {
    watchRotation(false, () => {
      hideCelebrateModal();
      returnToOverview();
    });
  }
}

function updatePerformanceControls(playing) {
  const changed = appStage.classList.contains('is-performing') !== playing;
  document.getElementById('playing-song').textContent = playing
    ? songSelect.selectedOptions[0].textContent.replace(/^[★\s]+/, '')
    : '';
  appStage.classList.toggle('is-performing', playing);
  if (changed) {
    if (playing) cancelRotationWatch();
    else watchIdlePortrait();
  }
  playBtn.textContent = playing ? '⏹ 停止' : '▶ 弹奏';
  playBtn.classList.toggle('playing', playing);
  updateKeepScreenOn(playing);
}

let countdownTimer = null;

function cancelPerformanceCountdown() {
  if (countdownTimer === null) return false;
  clearTimeout(countdownTimer);
  countdownTimer = null;
  countdown.classList.add('hidden');
  updatePerformanceControls(false);
  return true;
}

function showCountdownBeat(seconds) {
  countdown.dataset.beat = String(seconds);
  countdownDigit.textContent = String(seconds);
}

function startPerformanceCountdown(startSong) {
  cancelRotationWatch();
  cancelPerformanceCountdown();
  let seconds = 3;
  updatePerformanceControls(true);
  showCountdownBeat(seconds);
  countdown.classList.remove('hidden');

  function tick() {
    seconds -= 1;
    if (seconds === 0) {
      countdownTimer = null;
      countdown.classList.add('hidden');
      startSong();
      return;
    }
    showCountdownBeat(seconds);
    countdownTimer = setTimeout(tick, 1000);
  }

  countdownTimer = setTimeout(tick, 1000);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) cancelPerformanceCountdown();
  if (fallbackSongPlaying) updateKeepScreenOn(!document.hidden);
});

function stopFallbackSong() {
  if (fallbackSongTimer) {
    clearTimeout(fallbackSongTimer);
    fallbackSongTimer = null;
  }
  fallbackSongPlaying = false;
  updatePerformanceControls(false);
}

function startFallbackSong() {
  stopFallbackSong();
  const songId = songSelect ? songSelect.value : 'twinkle';
  const song = SONGS[songId] || SONGS.twinkle;
  if (!song || !song.notes || !song.notes.length) return;

  audio.ensureContext();
  fallbackShare.classList.add('hidden');
  fallbackShareStatus.textContent = '';
  fallbackSongPlaying = true;
  updatePerformanceControls(true);

  let idx = 0;
  const startTime = performance.now();

  function tickNext() {
    if (!fallbackSongPlaying) return;
    if (idx >= song.notes.length) {
      stopFallbackSong();
      fallbackShare.classList.remove('hidden');
      showToast(`🎉 演奏完成《${song.title}》`);
      return;
    }
    const note = song.notes[idx];
    const elapsedSec = (performance.now() - startTime) / 1000;
    const waitMs = Math.max(0, Math.round((note.time - elapsedSec) * 1000));
    fallbackSongTimer = setTimeout(() => {
      if (!fallbackSongPlaying) return;
      audio.playKeyIndex(note.key, 0.86, false);
      const btn = fallbackKeyButtons[note.key];
      if (btn) {
        btn.classList.add('pressed');
        setTimeout(() => btn.classList.remove('pressed'), 220);
      }
      idx += 1;
      tickNext();
    }, waitMs);
  }
  tickNext();
}

function activateFallbackMode(reasonText) {
  if (fallbackActive) return;
  fallbackActive = true;
  if (fallbackReason && reasonText) {
    fallbackReason.textContent = reasonText;
  }
  if (fallbackStage) {
    fallbackStage.classList.remove('hidden');
  }
  btnModeCycle.classList.add('hidden');
  if (fallbackKeysEl && fallbackKeyButtons.length === 0) {
    WHITE_KEYS.forEach((wk) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fallback-key';
      btn.setAttribute('aria-label', wk.note);
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (countdownTimer !== null) return;
        audio.ensureContext();
        audio.playKeyIndex(wk.index, 0.85, chkPentatonic && chkPentatonic.checked);
        triggerLightHaptic();
        btn.classList.add('pressed');
        setTimeout(() => btn.classList.remove('pressed'), 180);
      });
      fallbackKeysEl.appendChild(btn);
      fallbackKeyButtons.push(btn);
    });
  }
  if (playBtn) {
    playBtn.addEventListener('click', () => {
      if (cancelPerformanceCountdown()) return;
      if (fallbackSongPlaying) {
        stopFallbackSong();
      } else {
        audio.ensureContext();
        wantLandscapePlay = true;
        syncStageDimensions();
        startPerformanceCountdown(startFallbackSong);
      }
    });
  }
  dismissStartupOverlay();
}

// 检测并初始化 WebGL（默认 DPR <= 1.5 且像素数 <= 200 万）
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'default'
  });
} catch (err) {
  renderer = null;
}

if (!renderer) {
  activateFallbackMode('已切换至轻量 2D 钢琴模式，支持全部 15 首曲目弹奏');
} else {
  let qualityTier = 'default';

  function computeConstrainedDpr(width, height, tier) {
    const maxDpr = tier === 'low' ? 1.0 : 1.5;
    const maxPixels = tier === 'low' ? 1000000 : 2000000;
    const nativeDpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const safeArea = Math.max(1, width * height);
    const budgetDpr = Math.sqrt(maxPixels / safeArea);
    return Math.max(0.75, Math.min(nativeDpr, budgetDpr));
  }

  function applyRendererBudget() {
    const dpr = computeConstrainedDpr(stageWidth, stageHeight, qualityTier);
    renderer.setPixelRatio(dpr);
    renderer.setSize(stageWidth, stageHeight, false);
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  rootEl.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#20315c', 0.0105);

  const camera = new THREE.PerspectiveCamera(42, stageWidth / stageHeight, 0.2, 220);

  syncStageDimensions();
  camera.aspect = stageWidth / stageHeight;
  camera.updateProjectionMatrix();
  applyRendererBudget();

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.minDistance = 7.5;
  controls.maxDistance = 32;
  controls.maxPolarAngle = Math.PI * 0.62;

  // 绘本主光源组
  const hemiLight = new THREE.HemisphereLight('#b8e2ff', '#f7d8b5', 0.95);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#fff6e5', 1.55);
  sunLight.position.set(14, 20, 12);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 55;
  sunLight.shadow.camera.left = -14;
  sunLight.shadow.camera.right = 14;
  sunLight.shadow.camera.top = 14;
  sunLight.shadow.camera.bottom = -14;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  const villageWarmLight = new THREE.PointLight('#ffbe66', 0.35, 22, 1.4);
  villageWarmLight.position.set(-0.5, 3.6, -2.6);
  scene.add(villageWarmLight);

  const moonRimLight = new THREE.DirectionalLight('#9ec4ff', 0);
  moonRimLight.position.set(-16, 14, -18);
  scene.add(moonRimLight);

  const pianoAccent = new THREE.SpotLight(0xffe7ca, 0, 17, Math.PI / 5, 0.75, 2);
  pianoAccent.position.set(-4, 6, 7);
  pianoAccent.target.position.set(0, 0.5, 2);
  scene.add(pianoAccent, pianoAccent.target);

  const lights = {
    pianoAccent,
    sun: sunLight,
    hemi: hemiLight,
    villageWarm: villageWarmLight,
    moonRim: moonRimLight
  };

  // 构建 3D 绘本世界
  const gradientMap = createToonGradientMap([118, 204, 255]);
  const piano = createGrandPiano(scene, gradientMap);
  const sky = createSkyAndClouds(scene, gradientMap, DEFAULT_SKY, piano.rainSurfaces);
  const overviewRight = new THREE.Vector3().crossVectors(camera.up, OVERVIEW_DIRECTION).normalize();
  const overviewUp = new THREE.Vector3().crossVectors(OVERVIEW_DIRECTION, overviewRight);
  const overviewPoints = [];
  const viewBounds = new THREE.Box3();
  piano.root.updateMatrixWorld(true);
  piano.root.traverse((part) => {
    if (!part.isMesh || !part.visible) return;
    const positions = part.geometry.getAttribute('position');
    const worldPoint = new THREE.Vector3();
    const viewPoint = new THREE.Vector3();
    // 用琴身实际轮廓取景，避免整体包围盒的空角把镜头推远。
    for (let i = 0; i < positions.count; i += 1) {
      worldPoint.fromBufferAttribute(positions, i).applyMatrix4(part.matrixWorld);
      viewPoint.set(worldPoint.dot(overviewRight), worldPoint.dot(overviewUp), worldPoint.dot(OVERVIEW_DIRECTION));
      viewBounds.expandByPoint(viewPoint);
      overviewPoints.push(viewPoint.x, viewPoint.y, viewPoint.z);
    }
  });
  const overviewCenter = viewBounds.getCenter(new THREE.Vector3());
  const city = createPianoCity(piano.root, gradientMap);
  const bench = createPianoBench(piano.root, gradientMap);

  function framePianoOverview() {
    const target = new THREE.Vector3()
      .addScaledVector(overviewRight, overviewCenter.x)
      .addScaledVector(overviewUp, overviewCenter.y)
      .addScaledVector(OVERVIEW_DIRECTION, overviewCenter.z);
    const halfHeight = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const usableWidth = halfHeight * camera.aspect * 0.92;
    const usableHeight = halfHeight * 0.72;
    let distance = controls.minDistance;

    for (let i = 0; i < overviewPoints.length; i += 3) {
      const depth = overviewPoints[i + 2] - overviewCenter.z;
      distance = Math.max(distance, depth + Math.max(
        Math.abs(overviewPoints[i] - overviewCenter.x) / usableWidth,
        Math.abs(overviewPoints[i + 1] - overviewCenter.y) / usableHeight
      ));
    }

    controls.maxDistance = Math.max(32, distance * 1.15);
    return { pos: target.clone().addScaledVector(OVERVIEW_DIRECTION, distance), target };
  }

  const firstView = framePianoOverview();
  camera.position.copy(firstView.pos);
  controls.target.copy(firstView.target);
  controls.update();

  function updateStageAndCamera() {
    syncStageDimensions();
    camera.aspect = stageWidth / stageHeight;
    camera.updateProjectionMatrix();
    applyRendererBudget();
  }

  const timingFeedback = {
    early: '早',
    wrong: '偏',
    miss: '漏'
  };
  let inputFeedbackAt = -Infinity;

  // 3D 世界坐标投影到当前舞台（自动适配横屏/竖屏）
  function spawnJudgePopup(type, worldPos) {
    const errorLabel = timingFeedback[type];
    if (errorLabel) {
      const now = performance.now();
      if (now - inputFeedbackAt < 720) return;
      inputFeedbackAt = now;
      judgeLayer.querySelector('.timing-feedback')?.remove();
    }
    const projected = worldPos.clone().project(camera);
    const sx = (projected.x * 0.5 + 0.5) * stageWidth;
    const sy = (-projected.y * 0.5 + 0.5) * stageHeight - 24;

    const el = document.createElement('div');
    el.className = `judge-pop ${errorLabel ? 'timing-feedback' : type}`;
    el.textContent = errorLabel || (type === 'perfect' ? 'PERFECT ✨' : 'GREAT ♪');
    el.style.left = `${sx}px`;
    el.style.top = `${sy}px`;
    judgeLayer.appendChild(el);
    setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 780);
  }

  // 初始化 3D 节奏大师引擎
  const rhythm = new RhythmGame(piano, city, audio, {
    onJudge: (type, worldPos) => {
      spawnJudgePopup(type, worldPos);
      if (type === 'perfect') {
        triggerLightHaptic();
      }
    },
    onStateChange: ({ playing, combo, score, progress }) => {
      updatePerformanceControls(playing);
      comboPanel.classList.toggle('hidden', !playing);
      if (!playing) {
        inputFeedbackAt = -Infinity;
        const feedback = judgeLayer.querySelector('.timing-feedback');
        if (feedback) feedback.remove();
      }

      comboNumEl.textContent = String(combo);
      comboNumEl.classList.remove('pop');
      void comboNumEl.offsetWidth;
      if (combo > 0) comboNumEl.classList.add('pop');

      scoreNumEl.textContent = String(score);
      songProgressEl.style.width = `${Math.round(progress * 100)}%`;
    },
    onProgress: (p) => {
      songProgressEl.style.width = `${Math.round(p * 100)}%`;
    },
    onSongComplete(result) {
      showCelebrateModal(result);
    }
  });

  const overviewHint = document.getElementById('overview-hint');
  let overviewHintTimer = null;
  let overviewHintShown = false;

  function resetOverviewHint() {
    clearTimeout(overviewHintTimer);
    overviewHint.classList.add('hidden');
    if (overviewHintShown || wantLandscapePlay || document.hidden || fallbackActive || isContextLost || IS_RECORD_MODE) return;
    overviewHintTimer = setTimeout(() => {
      if (!modePopover.classList.contains('hidden')) return;
      overviewHintShown = true;
      overviewHint.classList.remove('hidden');
      overviewHintTimer = setTimeout(() => overviewHint.classList.add('hidden'), 4400);
    }, 6500);
  }

  // 平滑运镜 + 横竖屏联动
  let camAnim = null;
  function flyToPreset(key) {
    if (key !== 'overview' && !CAMERA_PRESETS[key]) return;
    cancelRotationWatch();

    if (key === 'overview' && rhythm.mode === 'free') applyModeById(modeBeforeFree, false);
    if (wantLandscapePlay && key === 'overview') overviewHintShown = false;
    wantLandscapePlay = key === 'play';
    resetOverviewHint();
    updateStageAndCamera();
    const preset = key === 'overview' ? framePianoOverview() : CAMERA_PRESETS[key];

    // 横屏弹琴时锁定拖拽避免误触旋转，全景模式恢复自由拖拽
    controls.enableRotate = !isLandscapeRotated;

    camAnim = {
      startPos: camera.position.clone(),
      endPos: preset.pos.clone(),
      startTarget: controls.target.clone(),
      endTarget: preset.target.clone(),
      t: 0,
      dur: 0.8
    };
    document.querySelectorAll('.cam-btn[data-cam]').forEach((b) => {
      b.classList.toggle('active', b.dataset.cam === key);
    });
    if (key === 'overview') watchLandscapeEntry();
    else watchIdlePortrait();
  }

  returnToOverview = () => {
    if (fallbackActive) {
      wantLandscapePlay = false;
      syncStageDimensions();
    } else flyToPreset('overview');
  };

  function watchLandscapeEntry() {
    if (!wantLandscapePlay && !document.hidden && !fallbackActive && !IS_RECORD_MODE &&
        (navigator.maxTouchPoints > 0 || window.xhs?.miniTool)) {
      watchRotation(true, () => flyToPreset('play'));
    }
  }

  // 射线交互（精准支持竖屏与 90° 横屏旋转坐标映射）
  const raycaster = new THREE.Raycaster();
  const keyEdgeGeometry = new THREE.BoxGeometry(1.12, 0.40, 2.86);
  const keyEdgeMaterial = new THREE.MeshBasicMaterial({ visible: false });
  const keyEdges = piano.whiteKeys.map(({ mesh, pivot }) => {
    const hitArea = new THREE.Mesh(keyEdgeGeometry, keyEdgeMaterial);
    hitArea.position.copy(mesh.position);
    hitArea.position.z += 0.13;
    hitArea.userData = mesh.userData;
    pivot.add(hitArea);
    return hitArea;
  });
  const pointer = new THREE.Vector2();
  let pointerDownPos = null;
  let isGlissando = false;
  let lastGlissKey = -1;

  function getHitFromEvent(e) {
    if (isLandscapeRotated) {
      const localX = rotationSign > 0 ? e.clientY : window.innerHeight - e.clientY;
      const localY = rotationSign > 0 ? window.innerWidth - e.clientX : e.clientX;
      pointer.x = (localX / stageWidth) * 2 - 1;
      pointer.y = -(localY / stageHeight) * 2 + 1;
    } else {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    }
    raycaster.setFromCamera(pointer, camera);
    return raycaster.intersectObjects(scene.children, true).filter(({ object }) => object.material !== keyEdgeMaterial);
  }

  function findInteractId(obj) {
    let cur = obj;
    while (cur) {
      if (cur.userData && cur.userData.interactId) return cur.userData.interactId;
      cur = cur.parent;
    }
    return null;
  }

  function pickInteractiveHit(hits, allowKeyEdges = false) {
    let blockerDistance = Infinity;
    for (const h of hits) {
      const o = h.object;
      if (o.isPoints || o.isLine || o.isLineSegments || o.isSprite || o.userData.isNoteTrail) continue;
      const note = o.userData.rhythmNote;
      if (note) {
        if (allowKeyEdges && rhythm.playing && rhythm.mode === 'rhythm') {
          return { hit: h, kind: 'note', note };
        }
        continue;
      }
      if (o.userData && (o.userData.isWhiteKey || o.userData.isBlackKey)) {
        return { hit: h, kind: 'key', id: null };
      }
      const id = findInteractId(o);
      if (id) {
        return { hit: h, kind: 'wonder', id };
      }
      if (o.material && !o.material.transparent && o.visible) {
        blockerDistance = h.distance;
        break;
      }
    }
    if (allowKeyEdges) {
      const edge = raycaster.intersectObjects(keyEdges, false)[0];
      if (edge && edge.distance <= blockerDistance + 0.10) {
        return { hit: edge, kind: 'key', id: null };
      }
    }
    return null;
  }

  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (countdownTimer !== null) return;
    pointerDownPos = { x: e.clientX, y: e.clientY };
    camAnim = null;

    const picked = pickInteractiveHit(getHitFromEvent(e), true);
    if (picked && picked.kind === 'note') {
      pointerDownPos = null;
      rhythm.handlePlayerOrbPress(picked.note);
      return;
    }
    if (picked && picked.kind === 'key') {
      const first = picked.hit.object;
      if (first.userData && first.userData.isWhiteKey) {
        const idx = first.userData.keyIndex;
        rhythm.handlePlayerKeyPress(idx, chkPentatonic.checked);
        triggerLightHaptic();
        if (rhythm.mode === 'free') {
          isGlissando = true;
          lastGlissKey = idx;
          controls.enabled = false;
        }
        return;
      }
      if (first.userData && first.userData.isBlackKey) {
        rhythm.reportWrongKey(undefined, first.getWorldPosition(new THREE.Vector3()));
        piano.triggerBlackKey(first.userData.blackIndex);
        audio.playFrequency(first.userData.freq, 0.8);
        triggerLightHaptic();
        return;
      }
    }
  });

  let hoverThrottle = 0;
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (isGlissando) {
      const picked = pickInteractiveHit(getHitFromEvent(e), true);
      if (picked && picked.kind === 'key' && picked.hit.object.userData && picked.hit.object.userData.isWhiteKey) {
        const idx = picked.hit.object.userData.keyIndex;
        if (idx !== lastGlissKey) {
          lastGlissKey = idx;
          rhythm.handlePlayerKeyPress(idx, chkPentatonic.checked);
          triggerLightHaptic();
        }
      }
      return;
    }

    if (e.pointerType === 'mouse') {
      const now = performance.now();
      if (now - hoverThrottle > 80) {
        hoverThrottle = now;
        const picked = pickInteractiveHit(getHitFromEvent(e), true);
        renderer.domElement.style.cursor = picked && picked.id !== 'cloud' ? 'pointer' : 'grab';
      }
    }
  });

  window.addEventListener('pointerup', (e) => {
    if (countdownTimer !== null) return;
    if (isGlissando) {
      isGlissando = false;
      lastGlissKey = -1;
      controls.enabled = true;
      return;
    }

    if (!pointerDownPos) return;
    const dx = e.clientX - pointerDownPos.x;
    const dy = e.clientY - pointerDownPos.y;
    pointerDownPos = null;
    if (Math.sqrt(dx * dx + dy * dy) > 12) return;

    const picked = pickInteractiveHit(getHitFromEvent(e));
    if (!picked || picked.kind !== 'wonder') return;

    const id = picked.id;
    const hitPoint = picked.hit.point;
    triggerLightHaptic();

    if (id === 'pedal-left') {
      piano.triggerPedal(0);
      const nextSoft = !audio.softPedal;
      audio.setSoftPedal(nextSoft);
      audio.playNote(523.25, 0.72);
      showToast(nextSoft ? '🎹 柔音踏板已开启' : '🎹 柔音踏板已关闭');
    } else if (id === 'pedal-mid') {
      piano.triggerPedal(1);
      piano.triggerWaterfallBurst();
      audio.playWonderSfx('waterfall');
      showToast('🎐 风铃齐鸣与花瓣雨');
    } else if (id === 'pedal-right') {
      piano.triggerPedal(2);
      const nextRev = !audio.reverbEnabled;
      audio.setReverb(nextRev);
      audio.playNote(392, 0.7);
      showToast(nextRev ? '💫 大教堂混响已开启' : '💫 混响已关闭');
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

  // 键盘快捷键弹奏（A S D F G H J K L ;）
  const codeToWhiteKey = new Map();
  WHITE_KEYS.forEach((wk) => {
    if (wk.code) codeToWhiteKey.set(wk.code, wk.index);
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat || !modePopover.classList.contains('hidden')) return;
    if (e.target && (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON')) return;

    if (codeToWhiteKey.has(e.code) && countdownTimer === null) {
      const idx = codeToWhiteKey.get(e.code);
      rhythm.handlePlayerKeyPress(idx, chkPentatonic.checked);
    } else if (e.code === 'Space' && rhythm.mode !== 'free') {
      e.preventDefault();
      togglePerformance();
    }
  });

  // 轻量模式选择小弹窗
  function setModePopoverOpen(open) {
    modePopover.classList.toggle('hidden', !open);
    modeBackdrop.classList.toggle('hidden', !open);
    btnModeCycle.setAttribute('aria-expanded', String(open));
    const focusTarget = open ? modePopover.querySelector('.mode-opt.active') : btnModeCycle;
    focusTarget.focus();
  }

  let modeBeforeFree = 'rhythm';
  const exitFreePlay = document.getElementById('exit-free-play');
  exitFreePlay.addEventListener('click', () => flyToPreset('overview'));

  function applyModeById(modeId, announce = true) {
    const m = MODES.find((item) => item.id === modeId) || MODES[0];
    btnModeCycle.textContent = m.label;
    if (m.id === 'free' && rhythm.mode !== 'free') modeBeforeFree = rhythm.mode;
    rhythm.setMode(m.id);

    modeOptions.forEach((opt) => {
      const selected = opt.dataset.mode === m.id;
      opt.classList.toggle('active', selected);
      opt.setAttribute('aria-pressed', String(selected));
    });

    const isFree = m.id === 'free';
    appStage.classList.toggle('free-playing', isFree);
    exitFreePlay.classList.toggle('hidden', !isFree);
    songSelect.classList.toggle('hidden', isFree);
    playBtn.classList.toggle('hidden', isFree);
    freeBar.classList.toggle('hidden', !isFree);
    if (isFree) {
      flyToPreset('play');
    }
    setModePopoverOpen(false);
    if (announce) showToast(m.toast);
  }

  btnModeCycle.addEventListener('click', () => {
    setModePopoverOpen(modePopover.classList.contains('hidden'));
  });

  modeOptions.forEach((opt) => {
    opt.addEventListener('click', () => applyModeById(opt.dataset.mode));
  });

  modeBackdrop.addEventListener('click', () => setModePopoverOpen(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modePopover.classList.contains('hidden')) {
      setModePopoverOpen(false);
    }
  });

  songSelect.addEventListener('change', (e) => {
    rhythm.setSong(e.target.value);
  });

  function preparePerformance() {
    audio.ensureContext();
    hideCelebrateModal();
    flyToPreset('play');
    startPerformanceCountdown(() => rhythm.start());
  }

  function togglePerformance() {
    if (cancelPerformanceCountdown()) return;
    if (rhythm.playing) rhythm.stop();
    else preparePerformance();
  }

  playBtn.addEventListener('click', togglePerformance);

  if (btnCelebrateReplay) {
    btnCelebrateReplay.addEventListener('click', preparePerformance);
  }

  if (btnCelebrateNext) {
    btnCelebrateNext.addEventListener('click', () => {
      const curIdx = SONG_IDS.indexOf(rhythm.songId);
      const nextId = SONG_IDS[(curIdx + 1) % SONG_IDS.length];
      if (songSelect) songSelect.value = nextId;
      rhythm.setSong(nextId);
      preparePerformance();
    });
  }

  // 单键循环切换天光
  let currentSkyKey = DEFAULT_SKY;
  let skyIdx = SKY_THEMES.findIndex((item) => item.id === currentSkyKey);
  piano.setTheme(currentSkyKey);
  audio.setRainAmbience(currentSkyKey === 'rain');
  btnSkyCycle.addEventListener('click', () => {
    skyIdx = (skyIdx + 1) % SKY_THEMES.length;
    const item = SKY_THEMES[skyIdx];
    currentSkyKey = item.id;
    btnSkyCycle.textContent = item.label;
    sky.setTheme(currentSkyKey);
    piano.setTheme(currentSkyKey);
    SKY_THEMES.forEach(({ id }) => document.body.classList.toggle(`theme-${id}`, id === currentSkyKey));
    audio.setRainAmbience(currentSkyKey === 'rain');
    if (currentSkyKey === 'rain') {
      audio.ensureContext();
    }
    showToast(item.toast);
  });

  // 底部视角 / 横竖屏切换（仅绑定带 data-cam 的按钮，不影响同行的环境切换按钮）
  document.querySelectorAll('.cam-btn[data-cam]').forEach((btn) => {
    btn.addEventListener('click', () => flyToPreset(btn.dataset.cam));
  });

  // 窗口缩放
  window.addEventListener('resize', () => {
    updateStageAndCamera();
    controls.enableRotate = !isLandscapeRotated;
  });

  // 动态画质降档与前后台生命周期管理
  let rafId = null;
  let contextLostCount = 0;
  let isContextLost = false;
  let slowFrameCount = 0;

  function stepDownQuality() {
    if (qualityTier === 'low') return;
    qualityTier = 'low';
    renderer.shadowMap.enabled = false;
    sunLight.castShadow = false;
    applyRendererBudget();
  }

  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    cancelPerformanceCountdown();
    isContextLost = true;
    resetOverviewHint();
    contextLostCount += 1;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    updateKeepScreenOn(false);
    if (contextLostCount >= 2) {
      activateFallbackMode('已切换至轻量 2D 钢琴模式继续弹奏');
    } else if (startupOverlay && startupStatus) {
      startupStatus.textContent = '3D 画布恢复中…';
      startupOverlay.classList.remove('hidden', 'ready');
    }
  });

  renderer.domElement.addEventListener('webglcontextrestored', () => {
    isContextLost = false;
    resetOverviewHint();
    stepDownQuality();
    dismissStartupOverlay();
    clock.getDelta();
    if (!IS_RECORD_MODE && !document.hidden) {
      scheduleNextFrame();
    }
  });

  // 主渲染循环
  const IS_RECORD_MODE = window.location.search.indexOf('record=human') !== -1;
  const clock = new THREE.Clock();
  let virtualElapsed = 0;

  function stepFrame(dt) {
    virtualElapsed += dt;

    if (camAnim) {
      camAnim.t += dt / camAnim.dur;
      const raw = Math.min(1, camAnim.t);
      const ease = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;
      camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, ease);
      controls.target.lerpVectors(camAnim.startTarget, camAnim.endTarget, ease);
      if (camAnim.t >= 1) camAnim = null;
    }

    controls.update();

    const theme = sky.getTargetTheme();
    sky.update(dt, virtualElapsed, lights);
    piano.update(dt, virtualElapsed, currentSkyKey === 'night' || currentSkyKey === 'rain', theme.lampGlow);
    bench.update(dt, !wantLandscapePlay);
    city.update(dt, virtualElapsed, theme.lampGlow, theme.rainFactor, theme.snowFactor);
    rhythm.update(dt, virtualElapsed);

    renderer.render(scene, camera);
  }

  function animate() {
    rafId = null;
    if (document.hidden || isContextLost || fallbackActive) return;

    const rawDt = clock.getDelta();
    if (qualityTier === 'default' && rawDt > 0.048) {
      slowFrameCount += 1;
      if (slowFrameCount >= 60) {
        stepDownQuality();
      }
    } else if (slowFrameCount > 0) {
      slowFrameCount -= 1;
    }

    const dt = Math.min(rawDt, 0.05);
    stepFrame(dt);
    scheduleNextFrame();
  }

  function scheduleNextFrame() {
    if (rafId === null && !document.hidden && !isContextLost && !fallbackActive) {
      rafId = requestAnimationFrame(animate);
    }
  }

  appStage.addEventListener('pointerdown', resetOverviewHint, true);
  appStage.addEventListener('wheel', resetOverviewHint, { passive: true });
  window.addEventListener('keydown', resetOverviewHint);
  controls.addEventListener('end', resetOverviewHint);

  document.addEventListener('visibilitychange', () => {
    resetOverviewHint();
    if (document.hidden) {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      updateKeepScreenOn(false);
      if (audio.ctx && audio.ctx.state === 'running' && typeof audio.ctx.suspend === 'function') {
        audio.ctx.suspend();
      }
    } else if (!IS_RECORD_MODE && !isContextLost && !fallbackActive) {
      clock.getDelta();
      if (audio.ctx && audio.ctx.state === 'suspended' && typeof audio.ctx.resume === 'function') {
        audio.ctx.resume();
      }
      if (rhythm.playing) {
        updateKeepScreenOn(true);
      }
      scheduleNextFrame();
    }
  });

  // 供录制脚本查询坐标
  window.__recordStep = (dt) => stepFrame(dt);
  window.__triggerAllWonders = () => {
    ['train', 'sakura', 'balloon', 'clocktower', 'gazebo', 'windmill', 'cat'].forEach((id) => {
      city.triggerWonder(id);
    });
    piano.triggerChimes();
    piano.triggerLidPulse();
    piano.triggerPageFlip();
    piano.triggerWaterfallBurst();
  };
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

  stepFrame(1 / 60);
  dismissStartupOverlay();
  resetOverviewHint();
  watchLandscapeEntry();

  if (!IS_RECORD_MODE) {
    clock.getDelta();
    scheduleNextFrame();
  }
}
