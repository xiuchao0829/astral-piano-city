import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const FPS = 60;
const DURATION_SEC = 34.5;
const TOTAL_FRAMES = Math.round(FPS * DURATION_SEC);

// 1280x720 CSS @ 1.5x DPR => 1920x1080 Full HD 60fps
const CSS_WIDTH = 1280;
const CSS_HEIGHT = 720;
const DPR = 1.5;

const ROOT_WORKSPACE = path.resolve(process.cwd(), '..');
const OUT_MP4 = path.join(ROOT_WORKSPACE, '音律浮城-真人交互一镜到底.mp4');
const TMP_WAV = path.join(process.cwd(), 'scripts', '.tmp_piano_soundtrack.wav');
const FFMPEG_BIN = '/Users/gao/anaconda3/bin/ffmpeg';
const CHROME_BIN = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 5176;
const TARGET_URL = `http://127.0.0.1:${PORT}/?record=human`;

// ============================================================================
// 34.5 秒 4 幕导演级真人一镜到底剧本（正面主视角 · 节奏舒缓 · 无剪辑 · 无额外文字）
// ============================================================================
const ACTIONS = [
  // ================= 第一幕：钢琴正面全景 → 推进 → 向右拖拽环视一周 (0.0s - 6.0s) =================
  // 0.00s - 1.15s: 钢琴正面全景端庄亮相（默认月光奏鸣）
  // 1.15s - 2.10s: 鼠标自然移到画面中心，滚轮丝滑向前推进拉近一点
  {
    type: 'wheelAt',
    tMove: 0.70,
    tStart: 1.15,
    tEnd: 2.05,
    point: { x: 640, y: 390 },
    ticks: [-120, -120, -110]
  },
  // 2.25s - 5.65s: 从左侧向右平稳拖拽 720px (= OrbitControls 精确 360° 环视钢琴一周回到正面！)
  {
    type: 'drag',
    tMove: 2.08,
    tStart: 2.30,
    tEnd: 5.65,
    p0: { x: 260, y: 390 },
    p1: { x: 980, y: 390 }
  },

  // ================= 第二幕：专心演示「暖光跟弹」真实弹琴功能 (6.0s - 16.5s) =================
  // 6.45s: 点击左上角「🎼 暖光跟弹」
  { type: 'click', tMove: 5.85, tClick: 6.45, target: { dom: '[data-mode="guide"]' }, arc: -18, sfx: 'ui' },
  // 7.25s: 点击「▶ 开始演奏」（镜头自动平滑切入正面演奏俯角，发光音符滑向琴键悬停等待）
  { type: 'click', tMove: 6.70, tClick: 7.25, target: { dom: '#btn-play-toggle' }, arc: 10, sfx: 'ui' },

  // 9.35s - 14.35s: 真人鼠标逐个点按亮起发光判定环的 3D 琴键，亲自弹完“一闪一闪亮晶晶”第一句！
  { type: 'click', tMove: 8.65, tClick: 9.35, target: { keyIndex: 0 }, arc: 18, sfx: 'key', keyIndex: 0 },
  { type: 'click', tMove: 9.75, tClick: 10.15, target: { keyIndex: 0 }, arc: 4, sfx: 'key', keyIndex: 0 },
  { type: 'click', tMove: 10.40, tClick: 10.95, target: { keyIndex: 4 }, arc: -16, sfx: 'key', keyIndex: 4 },
  { type: 'click', tMove: 11.35, tClick: 11.75, target: { keyIndex: 4 }, arc: 4, sfx: 'key', keyIndex: 4 },
  { type: 'click', tMove: 12.00, tClick: 12.55, target: { keyIndex: 5 }, arc: -10, sfx: 'key', keyIndex: 5 },
  { type: 'click', tMove: 12.95, tClick: 13.35, target: { keyIndex: 5 }, arc: 4, sfx: 'key', keyIndex: 5 },
  { type: 'click', tMove: 13.65, tClick: 14.20, target: { keyIndex: 4 }, arc: -10, sfx: 'key', keyIndex: 4 },

  // 15.35s: 点击「⏹ 停止演奏」结束跟弹演示
  { type: 'click', tMove: 14.75, tClick: 15.35, target: { dom: '#btn-play-toggle' }, arc: -16, sfx: 'ui' },
  // 16.15s: 点击底部「全景巡航」回到端庄钢琴正面全景
  { type: 'click', tMove: 15.55, tClick: 16.15, target: { dom: '[data-cam="overview"]' }, arc: 20, sfx: 'ui' },

  // ================= 第三幕：镜头推进特写 → 逐个点击建筑元素交互 (16.5s - 26.8s) =================
  // 16.90s - 17.55s: 滚轮向前推进拉近，准备近景互动
  {
    type: 'wheelAt',
    tMove: 16.60,
    tStart: 16.95,
    tEnd: 17.55,
    point: { x: 640, y: 360 },
    ticks: [-130, -130]
  },

  // 18.10s: 点击金色悬索桥上的「🚂 复古蒸汽小火车」-> 鸣笛 + 暖金探照灯 + 圆环白烟加速冲桥！
  { type: 'click', tMove: 17.65, tClick: 18.10, target: { wonder: 'train' }, arc: -12, sfx: 'train' },

  // 19.75s: 点击「🌸 粉色樱花树」-> 树冠发光摇曳 + 90 片螺旋粉色樱花瓣雨飘过整座钢琴！
  { type: 'click', tMove: 19.15, tClick: 19.75, target: { wonder: 'sakura' }, arc: -14, sfx: 'sakura' },

  // 21.35s: 点击右上方「🎈 音符热气球」-> 猛烈喷火升空绕城巡航 + 洒下两波暖金礼花雨！
  { type: 'click', tMove: 20.75, tClick: 21.35, target: { wonder: 'balloon' }, arc: -16, sfx: 'balloon' },

  // 23.05s: 点击「💃 双人圆舞曲音乐盒」-> 金色发条飞转，手牵手小恋人伴琴声优雅起舞！
  { type: 'click', tMove: 22.40, tClick: 23.05, target: { wonder: 'gazebo' }, arc: 14, sfx: 'gazebo' },

  // 24.65s: 点击右前琴沿「🐱 荡脚小白猫」-> 软萌喵~ + 欢快摇晃粉色肉垫小脚丫！
  { type: 'click', tMove: 24.05, tClick: 24.65, target: { wonder: 'cat' }, arc: 16, sfx: 'cat' },
  // 鼠标轻微移开，不挡住正在晃小脚的可爱白猫
  { type: 'drift', tStart: 24.85, tEnd: 25.45, dx: -90, dy: -40 },

  // ================= 第四幕：切回钢琴正面全景 → 逐个切换 4 档环境氛围 (26.0s - 34.5s) =================
  // 26.25s: 点击底部「全景巡航」稳稳回到端庄钢琴正面全景（展示 1/4：🌌 月光奏鸣）
  { type: 'click', tMove: 25.65, tClick: 26.25, target: { dom: '[data-cam="overview"]' }, arc: 12, sfx: 'ui' },

  // 27.95s: 点击右上角「🌧️ 细雨小夜曲」（展示 2/4：3D斜飘细雨丝 + 沙沙雨声 + 冷雨暖灯，停留 2.2s）
  { type: 'click', tMove: 27.20, tClick: 27.95, target: { dom: '[data-sky="rain"]' }, arc: -16, sfx: 'ui' },

  // 30.35s: 点击「🌇 暮光粉海」（展示 3/4：粉金晚霞云海 + 琥珀群青星河琴盖，停留 2.0s）
  { type: 'click', tMove: 29.75, tClick: 30.35, target: { dom: '[data-sky="sunset"]' }, arc: 10, sfx: 'ui' },

  // 32.50s: 点击「☀️ 晴空晨曲」（展示 4/4：清澈晴空蓝天白云，正面舒展收尾）
  { type: 'click', tMove: 31.95, tClick: 32.50, target: { dom: '[data-sky="day"]' }, arc: 10, sfx: 'ui' },

  // 32.80s - 33.60s: 鼠标优雅移到一旁空白处定格收尾
  { type: 'drift', tStart: 32.80, tEnd: 33.60, dx: -140, dy: 90 }
];

// ============================================================================
// 48kHz 立体声同步配乐与音效合成（毫秒级对齐每一次点击与跟弹）
// ============================================================================
function generateSoundtrackWav(outPath) {
  const SR = 48000;
  const totalSamples = Math.floor(SR * DURATION_SEC);
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);
  const WHITE_FREQS = [261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25];

  function addPianoNote(startSec, freq, amp = 0.28, dur = 1.9, pan = 0) {
    const startIdx = Math.floor(startSec * SR);
    const len = Math.floor(dur * SR);
    const gL = Math.cos(((pan + 1) * Math.PI) / 4);
    const gR = Math.sin(((pan + 1) * Math.PI) / 4);
    for (let i = 0; i < len; i++) {
      const idx = startIdx + i;
      if (idx < 0 || idx >= totalSamples) continue;
      const t = i / SR;
      const attack = Math.min(1, t / 0.012);
      const env = attack * Math.exp(-t * 2.1);
      const s =
        (Math.sin(2 * Math.PI * freq * t) * 0.62 +
          Math.sin(2 * Math.PI * freq * 2 * t) * 0.25 * Math.exp(-t * 2.5) +
          Math.sin(2 * Math.PI * freq * 3 * t) * 0.1 * Math.exp(-t * 4.0)) *
        env *
        amp;
      left[idx] += s * gL;
      right[idx] += s * gR;
    }
  }

  function addUiClick(startSec) {
    addPianoNote(startSec, 880, 0.08, 0.16, 0.1);
  }

  function addTrainWhistle(startSec) {
    const startIdx = Math.floor(startSec * SR);
    const len = Math.floor(0.7 * SR);
    for (let i = 0; i < len; i++) {
      const idx = startIdx + i;
      if (idx < 0 || idx >= totalSamples) continue;
      const t = i / SR;
      const env = Math.min(1, t / 0.06) * (t < 0.36 ? 1 : Math.exp(-(t - 0.36) * 8));
      const s = (Math.sin(2 * Math.PI * 440 * t) + Math.sin(2 * Math.PI * 554.37 * t)) * 0.09 * env;
      left[idx] += s * 0.85;
      right[idx] += s * 0.7;
    }
    [523.25, 659.25, 783.99].forEach((f, i) => addPianoNote(startSec + 0.14 + i * 0.075, f, 0.18, 1.1, -0.15));
  }

  function addCatMeow(startSec) {
    const startIdx = Math.floor(startSec * SR);
    const len = Math.floor(0.42 * SR);
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const idx = startIdx + i;
      if (idx < 0 || idx >= totalSamples) continue;
      const t = i / SR;
      const freq = t < 0.15 ? 620 + (t / 0.15) * 260 : 880 - ((t - 0.15) / 0.27) * 320;
      phase += (2 * Math.PI * freq) / SR;
      const env = Math.min(1, t / 0.04) * Math.exp(-t * 5.2);
      const s = Math.sin(phase) * 0.16 * env;
      left[idx] += s * 0.6;
      right[idx] += s * 0.9;
    }
  }

  // 1. 柔和开场月光钢琴分解和弦（0.2s & 3.0s，陪衬第一幕正面环视）
  [261.63, 329.63, 392.0, 493.88, 523.25].forEach((f, i) => addPianoNote(0.2 + i * 0.22, f, 0.13, 3.2, -0.3 + i * 0.15));
  [220.0, 261.63, 329.63, 392.0].forEach((f, i) => addPianoNote(3.0 + i * 0.24, f, 0.11, 2.8, 0.2 - i * 0.15));

  // 2. 细雨小夜曲沙沙雨声（27.95s 切入细雨 -> 30.35s 切暮光淡出）
  {
    let b0 = 0, b1 = 0, b2 = 0;
    const rainStart = Math.floor(27.95 * SR);
    const rainEnd = Math.floor(30.9 * SR);
    for (let i = rainStart; i < rainEnd && i < totalSamples; i++) {
      const t = i / SR;
      const fadeIn = Math.min(1, (t - 27.95) / 0.45);
      const fadeOut = t > 30.3 ? Math.max(0, 1 - (t - 30.3) / 0.55) : 1;
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.099;
      b1 = 0.963 * b1 + w * 0.296;
      b2 = 0.57 * b2 + w * 1.05;
      const s = (b0 + b1 + b2) * 0.024 * fadeIn * fadeOut;
      left[i] += s;
      right[i] += s * 0.95;
    }
  }

  // 3. 所有点击互动与真人跟弹音符毫秒级同步！
  for (const act of ACTIONS) {
    if (act.type !== 'click') continue;
    if (act.sfx === 'key' && act.keyIndex !== undefined) {
      const f = WHITE_FREQS[act.keyIndex];
      addPianoNote(act.tClick, f, 0.3, 1.9, (act.keyIndex - 3.5) * 0.12);
      if (act.keyIndex === 0 || act.keyIndex === 4) {
        addPianoNote(act.tClick, f * 0.5, 0.1, 2.1, -0.2);
      }
    } else if (act.sfx === 'train') addTrainWhistle(act.tClick);
    else if (act.sfx === 'balloon') {
      [329.63, 392, 493.88, 659.25].forEach((f, i) => addPianoNote(act.tClick + i * 0.085, f, 0.18, 1.6, 0.2));
    } else if (act.sfx === 'sakura') {
      [392, 440, 523.25, 659.25, 783.99].forEach((f, i) => addPianoNote(act.tClick + i * 0.065, f, 0.17, 1.7, 0.0));
    } else if (act.sfx === 'cat') {
      addCatMeow(act.tClick);
    } else if (act.sfx === 'gazebo') {
      [261.63, 329.63, 392, 523.25, 659.25].forEach((f, i) => addPianoNote(act.tClick + i * 0.095, f, 0.19, 1.9, 0.25));
    } else if (act.sfx === 'ui') {
      addUiClick(act.tClick);
    }
  }

  // 4. 第四幕切到晴空晨曲时的温暖收尾和弦（32.6s）
  [261.63, 329.63, 392.0, 523.25].forEach((f, i) => addPianoNote(32.6 + i * 0.12, f, 0.14, 2.0, -0.2 + i * 0.15));

  // 柔和混响回声
  const delaySamples = Math.floor(0.24 * SR);
  for (let i = delaySamples; i < totalSamples; i++) {
    left[i] += right[i - delaySamples] * 0.22;
    right[i] += left[i - delaySamples] * 0.22;
  }

  const dataSize = totalSamples * 4;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);

  let offset = 44;
  for (let i = 0; i < totalSamples; i++) {
    const l = Math.max(-1, Math.min(1, Math.tanh(left[i] * 1.15)));
    const r = Math.max(-1, Math.min(1, Math.tanh(right[i] * 1.15)));
    buf.writeInt16LE(Math.round(l * 32767), offset);
    buf.writeInt16LE(Math.round(r * 32767), offset + 2);
    offset += 4;
  }
  fs.writeFileSync(outPath, buf);
}

function dragEase(u) {
  const c = Math.max(0, Math.min(1, u));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function evalArc(p0, p1, u, arc = 14) {
  const e = dragEase(u);
  const mx = (p0.x + p1.x) * 0.5;
  const my = (p0.y + p1.y) * 0.5 - arc;
  const inv = 1 - e;
  return {
    x: inv * inv * p0.x + 2 * inv * e * mx + e * e * p1.x,
    y: inv * inv * p0.y + 2 * inv * e * my + e * e * p1.y
  };
}

async function main() {
  console.log('🎵 正在生成 48kHz 同步音轨...');
  generateSoundtrackWav(TMP_WAV);

  console.log('🚀 启动 Chrome 进行 1920x1080 @ 60fps 导演版一镜到底录制...');
  const browser = await chromium.launch({
    executablePath: CHROME_BIN,
    headless: true,
    args: [
      '--use-gl=angle',
      '--use-angle=metal',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--no-sandbox'
    ]
  });

  const context = await browser.newContext({
    viewport: { width: CSS_WIDTH, height: CSS_HEIGHT },
    deviceScaleFactor: DPR
  });
  const page = await context.newPage();

  await page.goto(TARGET_URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);

  // 注入逼真 macOS 虚拟鼠标箭头 + 点击波纹
  await page.evaluate(() => {
    const style = document.createElement('style');
    style.textContent = `
      #virtual-cursor {
        position: fixed;
        top: 0;
        left: 0;
        width: 28px;
        height: 28px;
        pointer-events: none;
        z-index: 99999;
        transform: translate3d(-100px, -100px, 0);
        filter: drop-shadow(0 3px 5px rgba(0, 0, 0, 0.35));
      }
      .cursor-ripple {
        position: fixed;
        width: 14px;
        height: 14px;
        border-radius: 50%;
        border: 2.5px solid rgba(255, 224, 130, 0.95);
        pointer-events: none;
        z-index: 99998;
        transform: translate(-50%, -50%) scale(0.5);
        animation: cRipple 0.55s ease-out forwards;
      }
      @keyframes cRipple {
        0% { opacity: 0.95; transform: translate(-50%, -50%) scale(0.5); }
        100% { opacity: 0; transform: translate(-50%, -50%) scale(3.2); }
      }
    `;
    document.head.appendChild(style);

    const cursor = document.createElement('div');
    cursor.id = 'virtual-cursor';
    cursor.innerHTML = `
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M5 3L5 22L10.2 17.2L13.8 24.4L16.6 23L13 15.8L20 15.8L5 3Z" fill="#18181b" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>
      </svg>
    `;
    document.body.appendChild(cursor);

    window.__updateCursor = (x, y, pressed) => {
      cursor.style.transform = `translate3d(${x - 4}px, ${y - 2}px, 0) scale(${pressed ? 0.86 : 1})`;
    };
    window.__spawnCursorRipple = (x, y) => {
      const r = document.createElement('div');
      r.className = 'cursor-ripple';
      r.style.left = `${x}px`;
      r.style.top = `${y}px`;
      document.body.appendChild(r);
      setTimeout(() => r.remove(), 580);
    };
  });

  const ffmpeg = spawn(FFMPEG_BIN, [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'png',
    '-r', String(FPS),
    '-i', 'pipe:0',
    '-i', TMP_WAV,
    '-c:v', 'libx264',
    '-preset', 'medium',
    '-crf', '18',
    '-pix_fmt', 'yuv420p',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-shortest',
    OUT_MP4
  ]);
  ffmpeg.stderr.on('data', () => {});

  const client = await context.newCDPSession(page);

  let curX = 760;
  let curY = 440;
  let isMouseDown = false;
  let pressFlash = 0;

  const actState = new Map();
  const firedEvents = new Set();

  await page.mouse.move(curX, curY);
  console.log(`🎬 正在录制 ${TOTAL_FRAMES} 帧 (${DURATION_SEC}s @ ${FPS}fps)...`);

  for (let frame = 0; frame < TOTAL_FRAMES; frame++) {
    const t = frame / FPS;

    for (let idx = 0; idx < ACTIONS.length; idx++) {
      const act = ACTIONS[idx];

      if (act.type === 'wheelAt') {
        const tMove = act.tMove ?? act.tStart;
        if (t >= tMove && t < act.tStart) {
          if (!actState.has(idx)) actState.set(idx, { start: { x: curX, y: curY } });
          const st = actState.get(idx);
          const u = (t - tMove) / Math.max(0.01, act.tStart - tMove);
          const pos = evalArc(st.start, act.point, u, 8);
          curX = pos.x;
          curY = pos.y;
          await page.mouse.move(curX, curY);
        } else if (t >= act.tStart && t <= act.tEnd) {
          const span = Math.max(0.01, act.tEnd - act.tStart);
          const n = act.ticks.length;
          for (let ti = 0; ti < n; ti++) {
            const tickTime = act.tStart + (ti / n) * span;
            if (t >= tickTime && !firedEvents.has(`wheel_${idx}_${ti}`)) {
              firedEvents.add(`wheel_${idx}_${ti}`);
              curX = act.point.x;
              curY = act.point.y;
              await page.mouse.move(curX, curY);
              await page.mouse.wheel(0, act.ticks[ti]);
            }
          }
        }
      } else if (act.type === 'drag') {
        const tMove = act.tMove ?? act.tStart;
        if (t >= tMove && t < act.tStart) {
          if (!actState.has(idx)) actState.set(idx, { start: { x: curX, y: curY } });
          const st = actState.get(idx);
          const u = (t - tMove) / Math.max(0.01, act.tStart - tMove);
          const pos = evalArc(st.start, act.p0, u, 10);
          curX = pos.x;
          curY = pos.y;
          await page.mouse.move(curX, curY);
        } else if (t >= act.tStart && t <= act.tEnd) {
          if (!isMouseDown) {
            curX = act.p0.x;
            curY = act.p0.y;
            await page.mouse.move(curX, curY);
            await page.mouse.down();
            isMouseDown = true;
            actState.set(idx, { active: true });
          }
          const u = dragEase((t - act.tStart) / (act.tEnd - act.tStart));
          curX = act.p0.x + (act.p1.x - act.p0.x) * u;
          curY = act.p0.y + (act.p1.y - act.p0.y) * u - Math.sin(u * Math.PI) * 14;
          await page.mouse.move(curX, curY);
        } else if (t > act.tEnd && actState.get(idx)?.active && !firedEvents.has(`up_${idx}`)) {
          firedEvents.add(`up_${idx}`);
          if (isMouseDown) {
            await page.mouse.up();
            isMouseDown = false;
          }
        }
      } else if (act.type === 'click') {
        const tArrive = Math.max(act.tMove + 0.06, act.tClick - 0.08);
        if (t >= act.tMove && t <= act.tClick + 0.04) {
          if (!actState.has(idx)) {
            const dest = await page.evaluate((s) => window.__getTargetScreenPos(s), act.target);
            actState.set(idx, { start: { x: curX, y: curY }, dest });
          }
          const st = actState.get(idx);
          if ((act.target.wonder || act.target.keyIndex !== undefined) && frame % 3 === 0) {
            st.dest = await page.evaluate((s) => window.__getTargetScreenPos(s), act.target);
          }
          if (st.dest) {
            if (t < tArrive) {
              const u = (t - act.tMove) / Math.max(0.01, tArrive - act.tMove);
              const pos = evalArc(st.start, st.dest, u, act.arc ?? 12);
              curX = pos.x;
              curY = pos.y;
            } else {
              curX = st.dest.x;
              curY = st.dest.y;
            }
            await page.mouse.move(curX, curY);
          }
          if (t >= act.tClick && !firedEvents.has(`click_${idx}`)) {
            firedEvents.add(`click_${idx}`);
            const fresh = await page.evaluate((s) => window.__getTargetScreenPos(s), act.target);
            if (fresh) {
              curX = fresh.x;
              curY = fresh.y;
            }
            await page.mouse.move(curX, curY);
            await page.mouse.down();
            await page.mouse.up();
            pressFlash = 0.12;
            await page.evaluate(({ x, y }) => window.__spawnCursorRipple(x, y), { x: curX, y: curY });
          }
        }
      } else if (act.type === 'drift') {
        if (t >= act.tStart && t <= act.tEnd) {
          if (!actState.has(idx)) actState.set(idx, { start: { x: curX, y: curY } });
          const st = actState.get(idx);
          const u = dragEase((t - act.tStart) / (act.tEnd - act.tStart));
          curX = st.start.x + act.dx * u;
          curY = st.start.y + act.dy * u;
          await page.mouse.move(curX, curY);
        }
      }
    }

    pressFlash = Math.max(0, pressFlash - 1 / FPS);
    await page.evaluate(
      ({ x, y, pressed, dt }) => {
        window.__updateCursor(x, y, pressed);
        window.__recordStep(dt);
      },
      { x: curX, y: curY, pressed: isMouseDown || pressFlash > 0, dt: 1 / FPS }
    );

    const { data } = await client.send('Page.captureScreenshot', { format: 'png' });
    const pngBuf = Buffer.from(data, 'base64');
    if (!ffmpeg.stdin.write(pngBuf)) {
      await new Promise((r) => ffmpeg.stdin.once('drain', r));
    }

    if (frame % 200 === 0 || frame === TOTAL_FRAMES - 1) {
      console.log(`   进度: ${Math.round(((frame + 1) / TOTAL_FRAMES) * 100)}% (${frame + 1}/${TOTAL_FRAMES})`);
    }
  }

  ffmpeg.stdin.end();
  await new Promise((resolve) => ffmpeg.on('close', resolve));
  await browser.close();
  if (fs.existsSync(TMP_WAV)) fs.unlinkSync(TMP_WAV);

  console.log(`✅ 录制完成！已导出至: ${OUT_MP4}`);
}

main().catch((err) => {
  console.error('❌ 录制失败:', err);
  process.exit(1);
});
