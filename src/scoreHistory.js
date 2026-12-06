import { getMiniToolForClient } from './xhsBridge.js';

const KEY = 'piano-personal-scores-v1';
let pending = Promise.resolve();

async function readContainerData(api) {
  if (typeof api.getStorageInfo === 'function') {
    const { keys } = await api.getStorageInfo();
    if (Array.isArray(keys) && !keys.includes(KEY)) return null;
  }
  const { data } = await api.getStorage({ key: KEY });
  return data;
}

async function getContainerStorage() {
  const api = await getMiniToolForClient(9460, 'getStorage', 'setStorage');
  if (!api) throw new Error('storage unavailable');
  return api;
}

function parseRows(data) {
  const rows = data ? JSON.parse(data) : [];
  if (!Array.isArray(rows)) throw new Error('invalid scores');
  return rows;
}

export function readHistory() {
  return pending.then(async () => {
    if (__MINITOOL__) {
      return parseRows(await readContainerData(await getContainerStorage()));
    }
    return parseRows(window.localStorage.getItem(KEY));
  });
}

export function songRanking(rows, songId, mode = 'rhythm') {
  return rows.filter(row => row.songId === songId && row.mode === mode)
    .sort((a, b) => b.score - a.score || b.date - a.date);
}

export function savePerformance(record) {
  const save = pending.then(async () => {
    let api;
    let data;
    if (__MINITOOL__) {
      api = await getContainerStorage();
      data = await readContainerData(api);
    } else {
      data = window.localStorage.getItem(KEY);
    }
    const rows = parseRows(data);
    const previous = songRanking(rows, record.songId, record.mode)[0];
    rows.push(record);
    const serialized = JSON.stringify(rows);
    if (__MINITOOL__) {
      const result = await api.setStorage({ key: KEY, data: serialized });
      if (result?.errMsg !== 'setStorage:ok') throw new Error('save not confirmed');
    } else {
      window.localStorage.setItem(KEY, serialized);
    }
    return {
      best: Math.max(record.score, previous ? previous.score : 0),
      improved: Boolean(previous && record.score > previous.score)
    };
  });
  pending = save.catch(() => {});
  return save;
}
