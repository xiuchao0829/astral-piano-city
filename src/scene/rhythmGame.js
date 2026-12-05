import * as THREE from 'three';
import { SONGS } from './songs.js';

const NOTE_COLORS = ['#ffe073', '#ff9ec4', '#8ce8ff', '#c9a6ff'];

export class RhythmGame {
  constructor(piano, city, audio, callbacks = {}) {
    this.piano = piano;
    this.city = city;
    this.audio = audio;
    this.callbacks = callbacks;

    this.orbGroup = new THREE.Group();
    this.piano.root.add(this.orbGroup);

    this.mode = 'rhythm'; // 'rhythm' | 'guide' | 'free' | 'auto'
    this.songId = 'twinkle';
    this.playing = false;
    this.songTime = 0;

    this.combo = 0;
    this.score = 0;
    this.maxCombo = 0;
    this.feverLevel = 0;

    this.activeNotes = []; // { data, state, meshGroup, tailMeshes, color }

    // 共享几何体
    this.coreGeo = new THREE.SphereGeometry(0.24, 14, 12);
    this.haloGeo = new THREE.SphereGeometry(0.38, 12, 10);
    this.tailGeo = new THREE.SphereGeometry(0.14, 8, 8);
  }

  setMode(mode) {
    this.mode = mode;
    if (mode === 'free') {
      this.stop();
    } else if (this.playing) {
      // 保持继续
    }
  }

  setSong(songId) {
    if (SONGS[songId]) {
      this.songId = songId;
      if (this.playing) {
        this.start();
      }
    }
  }

  start() {
    this.stop();
    const song = SONGS[this.songId];
    if (!song) return;

    this.playing = true;
    this.songTime = 0;
    this.combo = 0;
    this.score = 0;
    this.maxCombo = 0;
    this._updateFever(0);

    // 准备音符实例池（按需激活）
    this.activeNotes = song.notes.map((n, idx) => ({
      id: idx,
      data: n,
      state: 'pending', // 'pending' | 'active' | 'hit' | 'missed'
      color: NOTE_COLORS[n.key % NOTE_COLORS.length],
      group: null,
      tails: null
    }));

    this.callbacks.onStateChange?.({
      playing: true,
      combo: 0,
      score: 0,
      feverLevel: 0,
      progress: 0
    });
  }

  stop() {
    this.playing = false;
    this.songTime = 0;
    for (const item of this.activeNotes) {
      if (item.group) {
        this.orbGroup.remove(item.group);
        item.group = null;
      }
    }
    this.activeNotes = [];
    this.combo = 0;
    this.score = 0;
    this._updateFever(0);
    this.callbacks.onStateChange?.({
      playing: false,
      combo: 0,
      score: 0,
      feverLevel: 0,
      progress: 0
    });
  }

  _spawnOrb(item) {
    const g = new THREE.Group();
    const coreMat = new THREE.MeshBasicMaterial({ color: '#fff8db' });
    coreMat.userData.outlineParameters = { visible: false };
    const core = new THREE.Mesh(this.coreGeo, coreMat);

    const haloMat = new THREE.MeshBasicMaterial({
      color: item.color,
      transparent: true,
      opacity: 0.55,
      depthWrite: false
    });
    haloMat.userData.outlineParameters = { visible: false };
    const halo = new THREE.Mesh(this.haloGeo, haloMat);

    g.add(core, halo);

    // 3 颗流光拖尾珠
    const tails = [];
    for (let i = 0; i < 3; i++) {
      const tMat = new THREE.MeshBasicMaterial({
        color: item.color,
        transparent: true,
        opacity: 0.52 - i * 0.14,
        depthWrite: false
      });
      tMat.userData.outlineParameters = { visible: false };
      const tm = new THREE.Mesh(this.tailGeo, tMat);
      const s = 1 - i * 0.22;
      tm.scale.set(s, s, s);
      g.add(tm);
      tails.push(tm);
    }

    this.orbGroup.add(g);
    item.group = g;
    item.tails = tails;
    item.state = 'active';
  }

  _removeOrb(item) {
    if (item.group) {
      this.orbGroup.remove(item.group);
      item.group = null;
      item.tails = null;
    }
  }

  /**
   * 计算音符在进度 p ∈ [0, 1.15] 时的 3D 弧线坐标（从琴弦尾部优雅抛物滑向白键）
   */
  _evalNotePos(keyIndex, p, targetVec) {
    const str = this.piano.strings[keyIndex];
    const wk = this.piano.whiteKeys[keyIndex];
    if (!str || !wk) return targetVec.set(0, 1, 0);

    const start = str.end;
    const end = wk.worldHitPos;
    const t = THREE.MathUtils.clamp(p, 0, 1.15);

    const x = THREE.MathUtils.lerp(start.x, end.x, t);
    const z = THREE.MathUtils.lerp(start.z, end.z, t);
    // 柔美抛物线高度（起跳弧度 + 精准落入琴键上方）
    const arcY = Math.sin(Math.min(1, t) * Math.PI) * 1.45;
    const baseY = THREE.MathUtils.lerp(0.65, 0.56, Math.min(1, t));
    targetVec.set(x, baseY + arcY, z);
    return targetVec;
  }

  _updateFever(level) {
    if (level !== this.feverLevel) {
      this.feverLevel = level;
      this.piano.setFeverLevel(level);
      this.city.setFeverLevel(level);
    }
  }

  _registerHit(item, judge) {
    item.state = 'hit';
    this._removeOrb(item);

    this.combo += 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    const add = judge === 'perfect' ? 100 : 60;
    this.score += add + Math.min(50, this.combo * 2);

    const newFever = this.combo >= 30 ? 3 : this.combo >= 15 ? 2 : this.combo >= 5 ? 1 : 0;
    this._updateFever(newFever);

    const wk = this.piano.whiteKeys[item.data.key];
    const worldPos = wk ? wk.worldHitPos.clone().add(this.piano.root.position) : new THREE.Vector3();

    this.piano.triggerWhiteKey(item.data.key, judge === 'perfect' ? '#ffe073' : '#8ce8ff');
    this.city.pulseMusicDance?.();
    this.audio.playKeyIndex(item.data.key, 0.9, false);

    this.callbacks.onJudge?.(judge, worldPos, this.combo);
    this.callbacks.onStateChange?.({
      playing: this.playing,
      combo: this.combo,
      score: this.score,
      feverLevel: this.feverLevel,
      progress: this._getProgress()
    });
  }

  _registerMiss(item) {
    item.state = 'missed';
    this._removeOrb(item);
    this.combo = 0;
    this._updateFever(0);

    const wk = this.piano.whiteKeys[item.data.key];
    const worldPos = wk ? wk.worldHitPos.clone().add(this.piano.root.position) : new THREE.Vector3();
    this.callbacks.onJudge?.('miss', worldPos, 0);
    this.callbacks.onStateChange?.({
      playing: this.playing,
      combo: 0,
      score: this.score,
      feverLevel: 0,
      progress: this._getProgress()
    });
  }

  _getProgress() {
    const song = SONGS[this.songId];
    if (!song) return 0;
    return Math.min(1, this.songTime / song.duration);
  }

  /**
   * 玩家按下某个白键时调用（支持鼠标点击 / 键盘快捷键）
   */
  handlePlayerKeyPress(keyIndex, pentatonicLock = false) {
    if (!this.playing || this.mode === 'free' || this.mode === 'auto') {
      // 自由弹奏直接响，并唤醒双人音乐盒共舞
      this.piano.triggerWhiteKey(keyIndex);
      this.city.pulseMusicDance?.();
      this.audio.playKeyIndex(keyIndex, 0.85, this.mode === 'free' && pentatonicLock);
      return;
    }

    // 寻找当前该琴键上最接近判定线的活跃音符
    let best = null;
    let bestAbs = Infinity;
    for (const item of this.activeNotes) {
      if (item.state !== 'active') continue;
      if (item.data.key !== keyIndex) continue;
      const diff = Math.abs(this.songTime - item.data.time);
      if (diff < bestAbs) {
        bestAbs = diff;
        best = item;
      }
    }

    if (this.mode === 'guide') {
      // 零压力跟弹：只要点中正在等待或临近（0.55s内）的目标键即 PERFECT！
      if (best && bestAbs <= 0.55) {
        this._registerHit(best, 'perfect');
        return;
      }
    } else if (this.mode === 'rhythm') {
      if (best && bestAbs <= 0.18) {
        this._registerHit(best, 'perfect');
        return;
      }
      if (best && bestAbs <= 0.38) {
        this._registerHit(best, 'great');
        return;
      }
    }

    // 没踩到音符时也温柔发声并下压琴键，保证手感
    this.piano.triggerWhiteKey(keyIndex, '#b5dcff');
    this.audio.playKeyIndex(keyIndex, 0.72, false);
  }

  update(dt, elapsed) {
    if (!this.playing) return;
    const song = SONGS[this.songId];
    if (!song) return;

    // 星光跟弹模式下，检查是否有音符到达判定线正在等你按
    let waitingInGuide = false;
    if (this.mode === 'guide') {
      for (const item of this.activeNotes) {
        if (item.state === 'active' && this.songTime >= item.data.time) {
          waitingInGuide = true;
          this.piano.setGuideHighlight(item.data.key, 0.95);
          break;
        }
      }
    }

    if (!waitingInGuide) {
      this.songTime += dt;
    }

    const travel = song.travelTime;
    const tmpPos = new THREE.Vector3();
    const tailPos = new THREE.Vector3();
    let anyRemaining = false;

    for (const item of this.activeNotes) {
      if (item.state === 'hit' || item.state === 'missed') continue;
      anyRemaining = true;

      const spawnTime = item.data.time - travel;

      if (item.state === 'pending' && this.songTime >= spawnTime) {
        this._spawnOrb(item);
      }

      if (item.state === 'active') {
        const progress = (this.songTime - spawnTime) / travel;

        // 幽灵自动演奏模式：准点自动按下！
        if (this.mode === 'auto' && this.songTime >= item.data.time) {
          this._registerHit(item, 'perfect');
          continue;
        }

        // 节奏大师模式超时判 MISS
        if (this.mode === 'rhythm' && this.songTime > item.data.time + 0.42) {
          this._registerMiss(item);
          continue;
        }

        // 更新音符球与拖尾位置
        const clampedP = this.mode === 'guide' ? Math.min(1.0, progress) : progress;
        this._evalNotePos(item.data.key, clampedP, tmpPos);
        if (this.mode === 'guide' && clampedP >= 0.99) {
          // 悬停等待时上下轻柔弹跳
          tmpPos.y += Math.abs(Math.sin(elapsed * 6.5)) * 0.25;
        }
        item.group.position.copy(tmpPos);

        // 拖尾沿轨迹后移（以局部偏移挂在 group 下）
        for (let tIdx = 0; tIdx < item.tails.length; tIdx++) {
          const backP = Math.max(0, clampedP - (tIdx + 1) * 0.055);
          this._evalNotePos(item.data.key, backP, tailPos);
          item.tails[tIdx].position.copy(tailPos).sub(tmpPos);
        }

        // 临近琴键时点亮对应琴键的暖金判定环
        if (clampedP > 0.68) {
          const h = THREE.MathUtils.clamp((clampedP - 0.68) / 0.32, 0, 1);
          this.piano.setGuideHighlight(item.data.key, h);
        }
      }
    }

    this.callbacks.onProgress?.(this._getProgress());

    // 曲目结束
    if (!anyRemaining || this.songTime >= song.duration) {
      const finalScore = this.score;
      const finalMaxCombo = this.maxCombo;
      this.city.spawnFirework(-2, 6.2, -1);
      this.city.spawnFirework(2, 6.4, -1);
      this.stop();
      this.callbacks.onSongComplete?.({
        songTitle: song.title,
        score: finalScore,
        maxCombo: finalMaxCombo
      });
    }
  }
}
