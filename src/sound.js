import { voice } from './season'
import { phone } from './phone'
const files = {
  applause: 'fx/applause.mp3',
  boo: 'fx/boo.mp3',
  gasp: 'fx/gasp.mp3',
  cheer: 'fx/cheer.mp3',
  loop: phone ? 'phone/loop.mp3' : 'music/loop.wav',
  winStinger: 'music/win.mp3',
  loseStinger: 'music/lose.mp3',
  hit: 'music/hit.mp3',
  fill: 'music/fill.mp3',
}
// The phone's MP3 carries a quarter second of the loop on either side. Eight
// bars at 118 BPM from there repeat without a gap, whatever a decoder adds.
const LEAD = 0.25,
  BARS = (8 * 4 * 60) / 118
const db = (x) => Math.max(0.0001, x)
export class AudioDesk {
  constructor() {
    this.locked = new URLSearchParams(location.search).has('mute')
    this.ctx = null
    this.enabled = false
    this.paused = false
    this.buffers = new Map()
    this.line = 0
    this.level = 0
    this.voiced = false
  }
  power(on) {
    this.enabled = Boolean(!this.locked && on && window.AudioContext)
    if (this.enabled && !this.ctx) {
      const a = (this.ctx = new AudioContext()),
        master = (this.master = a.createGain())
      master.gain.value = 0
      const limiter = a.createDynamicsCompressor()
      limiter.threshold.value = -8
      limiter.ratio.value = 6
      limiter.knee.value = 6
      master.connect(limiter).connect(a.destination)
      this.musicGain = a.createGain()
      this.musicGain.gain.value = 0
      this.musicGain.connect(master)
      const noise = (this.noise = a.createBuffer(1, a.sampleRate, a.sampleRate))
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      this.preload([...Object.keys(files), 'intro', 'rules'])
      this.get('loop').then((buffer) => {
        if (!buffer) return
        this.band = this.play(buffer, 1, true)
        this.mix()
      })
    }
    if (this.ctx) {
      if (this.enabled && !this.paused) this.ctx.resume().catch(() => {})
      this.master.gain.setTargetAtTime(
        this.enabled ? 0.85 : 0,
        this.ctx.currentTime,
        0.016,
      )
    }
    return this.enabled
  }
  pause(yes) {
    this.paused = yes
    if (this.ctx) {
      if (yes) this.ctx.suspend().catch(() => {})
      else this.ctx.resume().catch(() => {})
    }
  }
  get(key) {
    if (!this.ctx) return Promise.resolve(null)
    if (!this.buffers.has(key)) {
      const bytes = files[key]
        ? fetch('./' + files[key]).then((r) => {
            if (!r.ok) throw Error(key)
            return r.arrayBuffer()
          })
        : voice(key)
      this.buffers.set(
        key,
        bytes
          .then((b) => (b ? this.ctx.decodeAudioData(b) : null))
          .catch(() => {
            this.buffers.delete(key)
            return null
          }),
      )
    }
    return this.buffers.get(key)
  }
  preload(ids) {
    if (this.ctx) ids.forEach((key) => this.get(key))
  }
  play(buffer, volume, loop = false) {
    const ctx = this.ctx
    if (!ctx || !buffer) return
    const source = ctx.createBufferSource(),
      gain = ctx.createGain()
    gain.gain.value = volume
    source.buffer = buffer
    source.loop = loop
    if (loop && phone) {
      source.loopStart = LEAD
      source.loopEnd = LEAD + BARS
    }
    source.connect(gain).connect(loop ? this.musicGain : this.master)
    if (loop && phone) source.start(0, LEAD)
    else source.start()
    return source
  }
  async fx(id, vol = 0.5) {
    if (!this.enabled) return
    const stamp = performance.now(),
      buffer = await this.get(id)
    if (performance.now() - stamp < 450) this.play(buffer, vol)
  }
  async say(id) {
    this.hush()
    if (!this.ctx) return
    const token = this.line,
      time = performance.now()
    const data = await this.get(id)
    if (!data || this.line !== token || performance.now() - time > 700) return
    this.voiced = true
    this.mix()
    this.actor = this.play(data, 1)
    this.actor.onended = () => {
      if (this.line === token) {
        this.voiced = false
        this.mix()
      }
    }
    // A spoken line is unpacked again if it returns, instead of staying around.
    if (phone) this.buffers.delete(id)
  }
  hush() {
    this.line++
    if (this.actor) {
      this.actor.stop()
      this.actor = null
    }
    this.voiced = false
    this.mix()
  }
  music(level) {
    this.level = level
    this.mix()
  }
  mix() {
    if (!this.ctx) return
    this.musicGain.gain.setTargetAtTime(
      this.voiced ? Math.min(0.16, this.level) : this.level,
      this.ctx.currentTime,
      0.052,
    )
  }
  slow(held) {
    if (this.band)
      this.band.playbackRate.setTargetAtTime(
        held ? 0.63 : 1,
        this.ctx.currentTime,
        0.062,
      )
  }
  blip(from, to, len, vol = 0.09, delay = 0, shape = 'sine') {
    if (!this.enabled) return
    const c = this.ctx,
      t = c.currentTime + delay,
      o = c.createOscillator(),
      g = c.createGain()
    o.type = shape
    o.frequency.setValueAtTime(from, t)
    o.frequency.exponentialRampToValueAtTime(to, t + len)
    g.gain.setValueAtTime(0.00001, t)
    g.gain.exponentialRampToValueAtTime(db(vol), t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + len)
    o.connect(g).connect(this.master)
    o.start(t)
    o.stop(t + len + 0.01)
  }
  flip(index = 0) {
    if (!this.enabled) return
    const c = this.ctx,
      o = c.createBufferSource(),
      g = c.createGain(),
      f = c.createBiquadFilter(),
      pan = c.createStereoPanner()
    const now = c.currentTime,
      sign = index % 2 ? 1 : -1
    f.type = 'bandpass'
    f.Q.value = 1.3
    o.buffer = this.noise
    f.frequency.setValueAtTime(420, now)
    f.frequency.exponentialRampToValueAtTime(3500, now + 0.14)
    f.frequency.exponentialRampToValueAtTime(380, now + 0.36)
    g.gain.setValueAtTime(0.001, now)
    g.gain.linearRampToValueAtTime(0.135, now + 0.13)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.4)
    pan.pan.setValueAtTime(-0.63 * sign, now)
    pan.pan.linearRampToValueAtTime(0.63 * sign, now + 0.3)
    o.connect(f).connect(pan).connect(g).connect(this.master)
    o.start(now)
    o.stop(now + 0.41)
    this.blip(164, 58, 0.16, 0.093)
  }
  bell(win) {
    if (win) {
      for (let i = 0; i < 3; i++) {
        const f = [659, 830.61, 987.76][i]
        this.blip(f, f, 0.71, 0.114, i * 0.086)
        this.blip(f * 2.004, f * 2.004, 0.25, 0.036, i * 0.086)
      }
    } else {
      this.blip(123, 107, 0.46, 0.13, 0, 'sawtooth')
      this.blip(118, 95, 0.65, 0.073, 0.12, 'triangle')
    }
  }
}
