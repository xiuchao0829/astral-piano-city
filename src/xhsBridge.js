/**
 * 小红书小工具容器能力适配层（遵循小工具在线文档契约）
 * - getWindowInfo (9.49+ / 9.55+ 胶囊避让)
 * - vibrateShort (触感振动反馈)
 * - setKeepScreenOn (演奏期间保持屏幕常亮)
 * - Flexbox gap 布局行为检测（Chrome 61 兼容增强）
 */

function getMiniTool() {
  return window.xhs && window.xhs.miniTool ? window.xhs.miniTool : null;
}

function readBuildVersion(launchOptions) {
  const miniToolEnv = launchOptions && launchOptions.miniToolEnv;
  const value = miniToolEnv && miniToolEnv.buildVersion;
  if (typeof value !== 'number' && typeof value !== 'string') return 0;
  if (!/^[1-9]\d{6,}$/.test(String(value))) return 0;
  const version = Number(value);
  return Number.isSafeInteger(version) ? version : 0;
}

async function getClientVersion() {
  const xhs = window.xhs;
  let buildVersion = readBuildVersion(xhs && xhs.launchOptions);
  if (!buildVersion) {
    const miniTool = getMiniTool();
    if (miniTool && typeof miniTool.getLaunchOptions === 'function') {
      try {
        buildVersion = readBuildVersion(await miniTool.getLaunchOptions());
      } catch (e) {
        buildVersion = 0;
      }
    }
  }
  return Math.floor((Number(buildVersion) || 0) / 1000);
}

export async function getMiniToolForClient(minimumVersion, ...methods) {
  const api = getMiniTool();
  if (!api || !methods.every(method => typeof api[method] === 'function')) return null;
  return await getClientVersion() >= minimumVersion ? api : null;
}

/**
 * 探测真实 Flexbox gap 布局行为（Chrome 61 基线 + 增强）
 */
export function detectFlexGapSupport() {
  if (!document.body) return;
  try {
    const flex = document.createElement('div');
    flex.style.position = 'absolute';
    flex.style.visibility = 'hidden';
    flex.style.display = 'flex';
    flex.style.flexDirection = 'column';
    flex.style.rowGap = '1px';
    flex.appendChild(document.createElement('div'));
    flex.appendChild(document.createElement('div'));
    document.body.appendChild(flex);
    const supported = flex.scrollHeight === 1;
    flex.parentNode.removeChild(flex);
    if (supported) {
      document.documentElement.classList.add('supports-flex-gap');
    }
  } catch (e) {
    // 忽略检测异常，保留 margin 基线
  }
}

/**
 * 读取容器窗口与顶部胶囊信息，动态写入 CSS 变量以避让原生按钮
 */
export async function applyWindowSafeInsets() {
  const miniTool = getMiniTool();
  if (!miniTool || typeof miniTool.getWindowInfo !== 'function') return;

  try {
    const version = await getClientVersion();
    if (version && version < 9490) return;

    const info = await miniTool.getWindowInfo();
    if (!info) return;

    const rootStyle = document.documentElement.style;
    let topOffset = 0;

    if (info.safeArea && typeof info.safeArea.top === 'number') {
      topOffset = Math.max(topOffset, info.safeArea.top);
    } else if (typeof info.statusBarHeight === 'number') {
      topOffset = Math.max(topOffset, info.statusBarHeight);
    }

    // 9.55+ 胶囊新容器避让
    const capsule = info.menuButtons && info.menuButtons.capsule;
    if (capsule && typeof capsule.bottom === 'number') {
      topOffset = Math.max(topOffset, capsule.bottom + 6);
    }

    if (topOffset > 0) {
      rootStyle.setProperty('--xhs-top-offset', `${Math.round(topOffset)}px`);
    }

    if (info.safeArea && typeof info.windowHeight === 'number' && typeof info.safeArea.bottom === 'number') {
      const bottomInset = Math.max(0, info.windowHeight - info.safeArea.bottom);
      if (bottomInset > 0) {
        rootStyle.setProperty('--xhs-bottom-offset', `${Math.round(bottomInset)}px`);
      }
    }
  } catch (e) {
    // 旧客户端或模拟器不支持时静默降级至 CSS safe-area 变量
  }
}

let lastVibrateTs = 0;
/**
 * 轻触振动反馈（带最小节流避免高频触发）
 */
export function triggerLightHaptic() {
  const miniTool = getMiniTool();
  if (!miniTool || typeof miniTool.vibrateShort !== 'function') return;
  const now = Date.now();
  if (now - lastVibrateTs < 55) return;
  lastVibrateTs = now;
  try {
    const res = miniTool.vibrateShort({ type: 'light' });
    if (res && typeof res.catch === 'function') {
      res.catch(() => {});
    }
  } catch (e) {
    // 忽略不支持或失败
  }
}

let currentKeepScreenOn = false;
let wakeLock;
let screenQueue = Promise.resolve();

/** 演奏期间申请常亮，停止或页面隐藏后释放。 */
export function updateKeepScreenOn(keepScreenOn) {
  const next = Boolean(keepScreenOn);
  if (next === currentKeepScreenOn) return;
  currentKeepScreenOn = next;
  screenQueue = screenQueue.then(async () => {
    if (next !== currentKeepScreenOn) return;
    if (__MINITOOL__) {
      const api = await getMiniToolForClient(9550, 'setKeepScreenOn');
      if (api && next === currentKeepScreenOn) await api.setKeepScreenOn({ keepScreenOn: next });
    } else if (next && !document.hidden && navigator.wakeLock && (!wakeLock || wakeLock.released)) {
      wakeLock = await navigator.wakeLock.request('screen');
    } else if (!next && wakeLock) {
      const lock = wakeLock;
      wakeLock = null;
      await lock.release();
    }
  }).catch(() => {});
}
