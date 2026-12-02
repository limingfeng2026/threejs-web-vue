/**
 * 火箭音效：全部用 Web Audio 现场合成，不加载任何音频文件。
 *
 * 三层：
 *   1. 低频轰鸣：30~60Hz 正弦叠层 + 缓慢起伏，撑起"低频震撼"
 *   2. 宽频噪音：带通噪声做焰流咆哮，随推力提升打开
 *   3. 高频噼啪：高通噪声做燃烧裂响，点缀细节
 * 点火瞬间额外放一发低频爆响（下扫正弦 + 噪声冲击）。
 *
 * 用法：start() 点火 / setThrust(0~1) 跟随尾焰强度 / stop() 关机 / dispose() 释放。
 */

function makeNoiseBuffer(ctx, seconds = 3) {
  const len = Math.floor(ctx.sampleRate * seconds)
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const data = buf.getChannelData(0)
  // 棕色噪声：低频更厚，比纯白噪声更像燃烧
  let last = 0
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1
    last = (last + 0.02 * white) / 1.02
    data[i] = last * 3.2
  }
  return buf
}

export function createRocketAudio() {
  let ctx = null
  let master = null
  let bus = null // 焰流总线
  let proxGain = null // 距离衰减
  let prox = 1
  let rumbleGain = null
  let roarGain = null
  let crackleGain = null
  let roarFilter = null
  let crackleFilter = null
  let noiseSrc = null
  let crackleSrc = null
  let started = false
  let muted = false
  let disposed = false

  const now = () => ctx.currentTime

  function ensureCtx() {
    if (ctx || disposed) return ctx
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return null
    ctx = new AC()

    master = ctx.createGain()
    master.gain.value = 0
    // 距离衰减挂在 master 后面：总音量（点火/静音）和"离多远"各管一段，互不干扰
    proxGain = ctx.createGain()
    proxGain.gain.value = 1
    proxGain.connect(ctx.destination)
    master.connect(proxGain)

    bus = ctx.createGain()
    bus.gain.value = 1
    bus.connect(master)

    const noise = makeNoiseBuffer(ctx)

    // ---- 1. 低频轰鸣：几个不完全成谐波的低音叠在一起
    rumbleGain = ctx.createGain()
    rumbleGain.gain.value = 0
    const rumbleSum = ctx.createGain()
    rumbleSum.gain.value = 1
    rumbleSum.connect(rumbleGain)
    rumbleGain.connect(bus)

    const freqs = [31, 42, 57, 74]
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = f
      // 每层小幅漂移，避免听感上像纯电子音
      const drift = ctx.createOscillator()
      drift.frequency.value = 0.4 + i * 0.23
      const driftGain = ctx.createGain()
      driftGain.gain.value = 1.6 + i * 0.6
      drift.connect(driftGain)
      driftGain.connect(osc.frequency)
      drift.start()

      const g = ctx.createGain()
      g.gain.value = 0.45 / (i + 1)
      osc.connect(g)
      g.connect(rumbleSum)
      osc.start()
    })

    // ---- 2. 焰流咆哮：棕色噪声 → 带通 → 随推力开合
    roarFilter = ctx.createBiquadFilter()
    roarFilter.type = 'bandpass'
    roarFilter.frequency.value = 260
    roarFilter.Q.value = 0.8

    roarGain = ctx.createGain()
    roarGain.gain.value = 0
    roarGain.connect(bus)

    noiseSrc = ctx.createBufferSource()
    noiseSrc.buffer = noise
    noiseSrc.loop = true
    noiseSrc.connect(roarFilter)
    roarFilter.connect(roarGain)
    noiseSrc.start()

    // ---- 3. 燃烧噼啪：同一份噪声走高通，电平做缓慢抖动
    crackleFilter = ctx.createBiquadFilter()
    crackleFilter.type = 'highpass'
    crackleFilter.frequency.value = 2200
    crackleGain = ctx.createGain()
    crackleGain.gain.value = 0
    crackleGain.connect(bus)

    crackleSrc = ctx.createBufferSource()
    crackleSrc.buffer = noise
    crackleSrc.loop = true
    crackleSrc.playbackRate.value = 1.6
    crackleSrc.connect(crackleFilter)
    crackleFilter.connect(crackleGain)
    crackleSrc.start()

    return ctx
  }

  /** 点火那一发低频爆响：下扫正弦 + 噪声冲击 */
  function fireBoom() {
    // 稍微延后一点，让主增益先爬起来，爆响才不会被压掉
    const t = now() + 0.22

    // 下扫正弦：110Hz → 26Hz，带一点失谐
    ;[1, 0.62].forEach((detune) => {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(110 * detune, t)
      osc.frequency.exponentialRampToValueAtTime(26, t + 1.1)

      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.9 * detune, t + 0.08)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4)

      osc.connect(g)
      g.connect(master)
      osc.start(t)
      osc.stop(t + 1.5)
    })

    // 冲击噪声：短促一团，压住高频做出"轰"
    const burst = ctx.createBufferSource()
    burst.buffer = makeNoiseBuffer(ctx, 1.2)
    const bp = ctx.createBiquadFilter()
    bp.type = 'lowpass'
    bp.frequency.setValueAtTime(2400, t)
    bp.frequency.exponentialRampToValueAtTime(180, t + 0.6)
    const bg = ctx.createGain()
    bg.gain.setValueAtTime(0.0001, t)
    bg.gain.exponentialRampToValueAtTime(0.55, t + 0.05)
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.9)
    burst.connect(bp)
    bp.connect(bg)
    bg.connect(master)
    burst.start(t)
    burst.stop(t + 1.0)
  }

  return {
    /** 点火：创建/恢复音频上下文，起轰鸣并放一发爆响 */
    start() {
      if (disposed) return
      const c = ensureCtx()
      if (!c) return
      if (c.state === 'suspended') c.resume()
      if (started) return
      started = true

      const t = now()
      master.gain.cancelScheduledValues(t)
      master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), t)
      master.gain.exponentialRampToValueAtTime(muted ? 0.0001 : 0.6, t + 0.35)
      fireBoom()
      this.setThrust(0.15)
    },

    /** 推力 0~1：同时驱动低频轰鸣、咆哮、噼啪和远处感的滤波 */
    setThrust(p) {
      if (!ctx || !started) return
      const k = p < 0 ? 0 : p > 1 ? 1 : p
      const t = now()
      const ramp = 0.12

      rumbleGain.gain.setTargetAtTime(0.26 + 0.5 * k, t, ramp)
      roarGain.gain.setTargetAtTime(0.05 + 0.42 * k, t, ramp)
      crackleGain.gain.setTargetAtTime(0.02 + 0.14 * k * k, t, ramp)

      // 越往上飞，高频越少、低频越突出，听觉上像被距离压住
      roarFilter.frequency.setTargetAtTime(240 + 220 * k, t, ramp)
      crackleFilter.frequency.setTargetAtTime(2600 - 900 * k, t, ramp)
    },

    /** 关机：整体淡出 */
    stop() {
      if (!ctx || !started) return
      const t = now()
      master.gain.cancelScheduledValues(t)
      master.gain.setTargetAtTime(0.0001, t, 0.25)
      started = false
      rumbleGain.gain.setTargetAtTime(0, t, 0.2)
      roarGain.gain.setTargetAtTime(0, t, 0.2)
      crackleGain.gain.setTargetAtTime(0, t, 0.2)
    },

    /** 观测距离（场景单位，1 单位就是地球的 1 km 尺度下的相机距离）：
     *  近处轰鸣顶到满，越退越闷，退到听觉半径之外直接哑掉 */
    setProximity(d) {
      // 近景机位离箭体 20~30 单位时是"站在发射场里"，往外退到 190 单位就基本听不见了
      const NEAR = 26
      const FAR = 190
      const k = d <= NEAR ? 1 : d >= FAR ? 0 : Math.pow((FAR - d) / (FAR - NEAR), 1.5)
      prox = k
      if (!ctx || !proxGain) return
      proxGain.gain.setTargetAtTime(k, now(), 0.12)
    },

    getProximity() {
      return prox
    },

    setMuted(m) {
      muted = !!m
      if (!ctx || !master) return
      const t = now()
      if (muted) master.gain.setTargetAtTime(0.0001, t, 0.05)
      else if (started) master.gain.setTargetAtTime(0.6, t, 0.05)
    },

    dispose() {
      disposed = true
      try {
        noiseSrc && noiseSrc.stop()
        crackleSrc && crackleSrc.stop()
      } catch (e) {
        /* 已经停过就忽略 */
      }
      if (ctx) ctx.close()
      ctx = null
    },
  }
}
