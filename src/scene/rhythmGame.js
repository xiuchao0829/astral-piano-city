import * as THREE from 'three';
import { SONGS } from './songs.js';

const ORB_COLORS = ['#89cfe9', '#bba5e5', '#eaaaba', '#e7c187'];
const RHYTHM_HIT_WINDOW = 0.42;

function makeOrbMaterial(options) {
  const material = new THREE.MeshBasicMaterial({ toneMapped: false, ...options });
  material.userData.outlineParameters = { visible: false };
  return material;
}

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
    const star = new THREE.Shape();
    star.moveTo(0, 0.40);
    star.quadraticCurveTo(0.055, 0.065, 0.32, 0);
    star.quadraticCurveTo(0.055, -0.065, 0, -0.40);
    star.quadraticCurveTo(-0.055, -0.065, -0.32, 0);
    star.quadraticCurveTo(-0.055, 0.065, 0, 0.40);
    this.coreGeo = new THREE.ShapeGeometry(star);
    this.haloGeo = new THREE.PlaneGeometry(0.88, 0.88);
    this.waveGeo = new THREE.RingGeometry(0.365, 0.379, 48);
    this.tailGeo = this.coreGeo;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 96;
    const ctx = canvas.getContext('2d');
    const glow = ctx.createRadialGradient(43, 40, 0, 48, 48, 48);
    for (const [stop, alpha] of [[0, .96], [.45, .76], [.68, .49], [.74, .81], [.78, .28], [1, 0]]) {
      glow.addColorStop(stop, `rgba(255,255,255,${alpha})`);
    }
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 96, 96);
    const map = new THREE.CanvasTexture(canvas);
    const translucent = { transparent: true, depthWrite: false, side: THREE.DoubleSide };
    this.coreMaterial = makeOrbMaterial({ ...translucent, color: '#fff8ea', opacity: .93 });
    this.orbStyles = ORB_COLORS.map(color => ({
      halo: makeOrbMaterial({ ...translucent, color, map }),
      wave: makeOrbMaterial({ ...translucent, color }),
      tails: [.66, .43, .24].map(opacity => makeOrbMaterial({ ...translucent, color, opacity }))
    }));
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
      this._removeOrb(item);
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
    const core = new THREE.Mesh(this.coreGeo, this.coreMaterial);
    const style = this.orbStyles[item.data.key % this.orbStyles.length];
    const halo = new THREE.Mesh(this.haloGeo, style.halo);
    const wave = new THREE.Mesh(this.waveGeo, style.wave.clone());
    wave.raycast = () => {};
    g.add(wave);
    item.wave = wave;
    core.scale.setScalar(.45);
    core.renderOrder = 2;
    halo.renderOrder = 1;
    core.userData.rhythmNote = item;
    halo.userData.rhythmNote = item;
    core.position.z = 0.015;
    core.onBeforeRender = (renderer, scene, camera) => {
      g.quaternion.copy(camera.quaternion);
      g.updateMatrixWorld(true);
    };
    g.add(core, halo);

    // 3 颗由亮到暗的同色拖尾，让移动方向更容易辨认。
    const tails = [];
    for (let i = 0; i < style.tails.length; i++) {
      const tm = new THREE.Mesh(this.tailGeo, style.tails[i]);
      const s = 0.38 - i * 0.10;
      tm.userData.isNoteTrail = true;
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
      item.wave.material.dispose();
      item.wave = null;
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

  _tryRhythmHit(item) {
    if (!item || item.state !== 'active') return false;
    const timingError = Math.abs(this.songTime - item.data.time);
    if (timingError > RHYTHM_HIT_WINDOW) return false;
    this._registerHit(item, timingError <= 0.18 ? 'perfect' : 'great');
    return true;
  }

  handlePlayerOrbPress(item) {
    if (!this.playing || this.mode !== 'rhythm' || item.state !== 'active') return;
    if (this._tryRhythmHit(item)) return;
    if (this.songTime < item.data.time) {
      this.callbacks.onJudge?.('early', this.piano.whiteKeys[item.data.key].worldHitPos.clone().add(this.piano.root.position));
    }
  }

  reportWrongKey(keyIndex, pressedPosition) {
    if (!this.playing || (this.mode !== 'rhythm' && this.mode !== 'guide')) return false;
    const hitWindow = this.mode === 'guide' ? 0.55 : RHYTHM_HIT_WINDOW;
    const wrongTarget = this.activeNotes.find((item) => (
      item.state === 'active' && item.data.key !== keyIndex &&
      Math.abs(this.songTime - item.data.time) <= hitWindow
    ));
    if (!wrongTarget) return false;
    this.callbacks.onJudge?.('wrong', pressedPosition || this.piano.whiteKeys[keyIndex].worldHitPos.clone().add(this.piano.root.position));
    return true;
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
    } else if (this.mode === 'rhythm' && this._tryRhythmHit(best)) {
      return;
    }

    const wrongKey = this.reportWrongKey(keyIndex);
    if (!wrongKey && this.mode === 'rhythm' && best && this.songTime < best.data.time) {
      this.callbacks.onJudge?.('early', this.piano.whiteKeys[keyIndex].worldHitPos.clone().add(this.piano.root.position));
    }

    // 未命中也保留琴键发声，按错键时给按下的键加一层提示色。
    this.piano.triggerWhiteKey(keyIndex, wrongKey ? '#ff8c9e' : '#b5dcff');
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

    for (const item of this.activeNotes) {
      if (item.state === 'hit' || item.state === 'missed') continue;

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
        if (this.mode === 'rhythm' && this.songTime > item.data.time + RHYTHM_HIT_WINDOW) {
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
        const phase = (elapsed * .86 + item.id * .23) % 1;
        item.wave.scale.setScalar(.88 + phase * .98);
        item.wave.material.opacity = .62 * Math.sin(Math.PI * phase) * (1 - phase);

        // 拖尾沿轨迹后移（以局部偏移挂在 group 下）
        for (let tIdx = 0; tIdx < item.tails.length; tIdx++) {
          const backP = Math.max(0, clampedP - (tIdx + 1) * 0.055);
          this._evalNotePos(item.data.key, backP, tailPos);
          item.tails[tIdx].position.copy(tailPos).sub(tmpPos).applyQuaternion(item.group.quaternion.clone().invert());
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
    if (this.songTime >= song.duration || this.activeNotes.every(({ state }) => state === 'hit' || state === 'missed')) {
      const finalScore = this.score;
      const finalMaxCombo = this.maxCombo;
      const totalNotes = song.notes.length;
      const hitCount = this.activeNotes.filter((n) => n.state === 'hit').length;
      const accuracy = totalNotes > 0 ? Math.round((hitCount / totalNotes) * 100) : 100;
      const modeUsed = this.mode;
      this.city.spawnFirework(-2, 6.2, -1);
      this.city.spawnFirework(2, 6.4, -1);
      this.city.spawnFirework(0, 7.2, -2);
      this.stop();
      this.callbacks.onSongComplete?.({
        songId: song.id,
        songTitle: song.title,
        score: finalScore,
        maxCombo: finalMaxCombo,
        totalNotes,
        hitCount,
        accuracy,
        mode: modeUsed
      });
    }
  }
}
