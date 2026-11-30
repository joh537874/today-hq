// 배경음·환경음(반복)과 효과음(한 번) 재생. 파일은 public/sound/ 아래 이름.mp3.
const BASE = import.meta.env.BASE_URL
const src = (name) => `${BASE}sound/${name}.mp3`
const VOL = { bgm: 0.35, amb: 0.22, sfx: 0.7, vib: 0.8 }
const FADE_MS = 1000
// 파일별 보정 배율. 측정 음량(LUFS)이 기준 -20보다 큰 음원만 기준에 맞춰 줄인다(2026-11-28 ebur128 측정).
// 예: vibrate -3.1 LUFS → 약 -17dB, call-connect -8.8 LUFS → 약 -11dB.
const LUFS = { vibrate: -3.1, 'call-connect': -8.8, 'child-cry': -9.4, phone: -16.9, news: -17.1, humeter: -18.4, living: -18.8, morning: -19.1, pen: -21.1 }
// 아이 울음은 기존 목표인 -14 LUFS에서 14dB 낮춰 재생 볼륨을 약 20%로 줄인다.
// 펜 긁는 소리(pen)는 귀에 거슬려 기준보다 12dB 작게 낸다(재생 음량 약 4분의 1).
const TARGET = { 'child-cry': -28, pen: -32 }
const gain = (name) => (LUFS[name] ? Math.pow(10, ((TARGET[name] ?? -20) - LUFS[name]) / 20) : 1)
let muted = false
export const isMuted = () => muted
const loops = [] // 현재 재생 중인 반복 음원 { audio, kind }

// 음량을 ms 동안 to까지 옮긴다. 끝나면 done을 부른다.
// 같은 음원에 새 변화가 시작되면 이전 변화는 멈춘다. 음량은 0~1 범위로 자른다.
function ramp(audio, to, ms, done) {
  const from = audio.volume
  const t0 = performance.now()
  const id = (audio._ramp = (audio._ramp || 0) + 1)
  const step = (t) => {
    if (audio._ramp !== id) return
    const k = Math.min(1, (t - t0) / ms)
    audio.volume = Math.min(1, Math.max(0, from + (to - from) * k))
    if (k < 1) requestAnimationFrame(step)
    else done?.()
  }
  requestAnimationFrame(step)
}

// 같은 종류의 반복 음원은 하나만 재생한다. 바뀌면 fade(기본 1초) 동안 겹쳐 넘어간다.
function makeLoop(kind, fade = FADE_MS) {
  let name = null
  let audio = null
  const set = (next) => {
    next = next || null
    if (next === name) return
    name = next
    if (audio) {
      const old = audio
      ramp(old, 0, fade, () => old.pause())
    }
    audio = null
    if (!next) return
    const a = new Audio(src(next))
    a.loop = true
    a.volume = 0
    a.play().catch(() => {})
    a._vol = VOL[kind] * gain(next)
    ramp(a, muted ? 0 : a._vol, fade)
    audio = a
  }
  loops.push(() => audio && ramp(audio, muted ? 0 : audio._vol, 300))
  return set
}

export const setBgm = makeLoop('bgm')
export const setAmb = makeLoop('amb')
// 휴대폰 진동. 전화를 받는 순간 바로 멈춰야 하므로 짧게 줄인다.
export const setVib = makeLoop('vib', 150)

// 효과음. 배열이면 0.35초 간격으로 차례로 낸다(예: 게이트 통과음 → 문 종소리).
export function sfx(name, fadeOutOnExit) {
  if (!name || muted) return
  if (Array.isArray(name)) { name.forEach((n, i) => setTimeout(() => sfx(n), i * 350)); return }
  const a = new Audio(src(name))
  a.volume = Math.min(1, VOL.sfx * gain(name))
  a.play().catch(() => {})
  if (fadeOutOnExit) {
    return () => {
      if (!a.paused && !a.ended) ramp(a, 0, fadeOutOnExit, () => a.pause())
    }
  }
}

export function stopAll() {
  setBgm(null)
  setAmb(null)
  setVib(null)
}

// 소리 끄기·켜기. 반복 음원은 0.3초에 걸쳐 줄이거나 되살린다.
export function setMuted(m) {
  muted = m
  loops.forEach((apply) => apply())
}

// ───────── 화면 효과음(음원 파일 없이 브라우저에서 합성한다)
// 내레이션 글자가 찍힐 때의 타자기 '타다닥', 대사가 시작될 때의 '띵'.
// 분명히 들리되 배경음(0.35)과 말소리를 가리지 않는 크기로 둔다.
let ctx = null
const ac = () => {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)() } catch { return null } }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}
// 사인파 하나를 짧게 울린다. f0에서 f1로 음높이가 옮겨 가고, 소리는 지수적으로 줄어든다.
function tone({ f0, f1 = f0, type = 'sine', vol, dur, at = 0 }) {
  const c = ac()
  if (!c || muted) return
  const t = c.currentTime + at
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.setValueAtTime(f0, t)
  o.frequency.exponentialRampToValueAtTime(f1, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(c.destination)
  o.start(t)
  o.stop(t + dur + 0.02)
}
// 타자기 글쇠 소리에 쓰는 흰 잡음(0.05초). 한 번 만들어 계속 쓴다.
let noiseBuf = null
const noise = (c) => {
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, Math.floor(c.sampleRate * 0.05), c.sampleRate)
    const d = noiseBuf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  return noiseBuf
}
// 타자기 글쇠 한 번. 날카로운 잡음 클릭(글쇠가 종이를 치는 소리)에 낮은 '톡'(몸통 울림)을 겹친다.
// 칠 때마다 음색·세기를 조금씩 흔들어 같은 소리가 반복되는 느낌을 줄인다.
// gain: 소리 크기 배율. 오프닝 영상의 HQ 숫자 굴림은 배경음악 위에서 나므로 더 크게 낸다.
function key(gain = 1) {
  const c = ac()
  if (!c || muted) return
  const t = c.currentTime
  const k = (0.8 + Math.random() * 0.4) * gain
  const n = c.createBufferSource()
  n.buffer = noise(c)
  const f = c.createBiquadFilter()
  f.type = 'bandpass'
  f.frequency.value = 2600 + Math.random() * 1400
  f.Q.value = 1.2
  const g = c.createGain()
  g.gain.setValueAtTime(TICK_VOL * k, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03)
  n.connect(f).connect(g).connect(c.destination)
  n.start(t)
  n.stop(t + 0.05)
  tone({ f0: 210 + Math.random() * 50, f1: 110, type: 'triangle', vol: TICK_VOL * 0.4 * k, dur: 0.04 })
}
// 합성음 크기. 이전 값은 띵 0.035, 타자 0.018로 배경음에 묻혀 거의 들리지 않았다.
const PING_VOL = 0.16
const TICK_VOL = 0.11
// HQ 카드가 떠오를 때의 부드러운 '띠이잉'. 음이 천천히 차올랐다가(0.12초) 길게 사라진다(1.6초).
// 맑은 음 셋(으뜸음·5도·옥타브)을 조금씩 어긋나게 겹쳐 유리 같은 울림을 낸다.
function chime() {
  const c = ac()
  if (!c || muted) return
  const t = c.currentTime
  ;[[784, 0.11, 0], [1175, 0.06, 0.05], [1568, 0.035, 0.1]].forEach(([f, vol, at]) => {
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(f, t + at)
    g.gain.setValueAtTime(0.0001, t + at)
    g.gain.exponentialRampToValueAtTime(vol, t + at + 0.12)
    g.gain.exponentialRampToValueAtTime(0.0001, t + at + 1.6)
    o.connect(g).connect(c.destination)
    o.start(t + at)
    o.stop(t + at + 1.7)
  })
}
export const ui = {
  chime,
  // 대사가 시작될 때 '띵' 한 번. 높은 음 두 개를 겹쳐 맑게, 0.6초 안에 사라진다.
  ping: () => { tone({ f0: 1320, vol: PING_VOL, dur: 0.6 }); tone({ f0: 1980, vol: PING_VOL * 0.35, dur: 0.35 }) },
  // 내레이션 글자가 찍힐 때의 타자기 글쇠 소리.
  tick: key,
}

// 스캐너를 꾹 누르는 동안 음이 천천히 올라간다. 돌려받은 함수로 멈춘다(done이면 짧게 '띵' 하고 끝낸다).
export function charge(ms) {
  const c = ac()
  if (!c || muted) return () => {}
  const t = c.currentTime
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = 'sine'
  o.frequency.setValueAtTime(420, t)
  o.frequency.exponentialRampToValueAtTime(1180, t + ms / 1000)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(0.03, t + 0.08)
  o.connect(g).connect(c.destination)
  o.start(t)
  return (done) => {
    const n = c.currentTime
    g.gain.cancelScheduledValues(n)
    g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), n)
    g.gain.exponentialRampToValueAtTime(0.0001, n + (done ? 0.05 : 0.12))
    o.stop(n + 0.15)
    if (done) tone({ f0: 1760, vol: 0.04, dur: 0.4, at: 0.02 })
  }
}

// ───────── 박수 (발표 장표의 마지막 감사 인사). 음원 없이 합성한다.
// 손뼉 한 번은 아주 짧은 잡음을 공명 필터에 통과시킨 것이다. 예순 명이 저마다의 음색·빠르기·자리로 치는 것을
// 한 버퍼에 미리 섞고, 홀의 잔향을 입혀 크게 낸다. 처음에 와르르 차오르고, 끝에서는 한 사람씩 멈추며 잦아든다.
// 돌려주는 함수를 부르면 1초에 걸쳐 잦아든다.
let clapBuf = null
function renderApplause(c, sec) {
  const sr = c.sampleRate
  const n = Math.floor(sr * sec)
  const buf = c.createBuffer(2, n, sr)
  const L = buf.getChannelData(0)
  const R = buf.getChannelData(1)
  const clapLen = Math.floor(sr * 0.045)
  for (let p = 0; p < 60; p++) {
    const gap = 0.19 + Math.random() * 0.12                  // 사람마다 손뼉 간격(초)
    const f = 1000 + Math.random() * 1700                    // 손 모양에 따른 음색
    const tau = sr * (0.004 + Math.random() * 0.006)
    const vol = 0.35 + Math.random() * 0.65
    const pan = Math.random()
    const gl = Math.cos(pan * Math.PI / 2), gr = Math.sin(pan * Math.PI / 2)
    const start = Math.random() * Math.random() * 1.1        // 대부분 곧바로, 몇은 늦게 따라 친다
    const stop = sec * (0.62 + Math.random() * 0.33)         // 한 사람씩 멈춘다
    // 2차 공명 필터 계수
    const w = 2 * Math.PI * f / sr, q = 1.4
    const alpha = Math.sin(w) / (2 * q)
    const b0 = alpha / (1 + alpha), a1 = -2 * Math.cos(w) / (1 + alpha), a2 = (1 - alpha) / (1 + alpha)
    for (let t = start; t < stop; t += gap * (0.88 + Math.random() * 0.24)) {
      const at = Math.floor(t * sr)
      const g = vol * (0.75 + Math.random() * 0.25)
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0
      for (let i = 0; i < clapLen && at + i < n; i++) {
        const x = (Math.random() * 2 - 1) * Math.exp(-i / tau)
        const y = b0 * x - b0 * x2 - a1 * y1 - a2 * y2
        x2 = x1; x1 = x; y2 = y1; y1 = y
        L[at + i] += y * g * gl
        R[at + i] += y * g * gr
      }
    }
  }
  let peak = 0
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]))
  const k = 0.9 / (peak || 1)
  for (let i = 0; i < n; i++) { L[i] *= k; R[i] *= k }
  return buf
}
// 홀의 잔향: 지수적으로 줄어드는 잡음을 임펄스 응답으로 쓴다
function hall(c, sec = 1.8) {
  const n = Math.floor(c.sampleRate * sec)
  const ir = c.createBuffer(2, n, c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch)
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3)
  }
  const v = c.createConvolver()
  v.buffer = ir
  return v
}
const CLAP_VOL = 0.4                                         // 박수의 전체 크기(이전 1)
export function applause(sec = 10) {
  const c = ac()
  if (!c || muted) return () => {}
  if (!clapBuf || clapBuf.sampleRate !== c.sampleRate) clapBuf = renderApplause(c, sec)
  const t0 = c.currentTime + 0.03
  const src = c.createBufferSource()
  src.buffer = clapBuf
  const master = c.createGain()
  // 1.5초에 걸쳐 차오르고(페이드 인), 끝의 3.5초 동안 잦아든다(페이드 아웃). 가장 클 때의 크기는 CLAP_VOL이다.
  master.gain.setValueAtTime(0, t0)
  master.gain.linearRampToValueAtTime(CLAP_VOL, t0 + 1.5)
  master.gain.setValueAtTime(CLAP_VOL, t0 + sec - 3.5)
  master.gain.linearRampToValueAtTime(0, t0 + sec)
  const dry = c.createGain(); dry.gain.value = 1.3
  const wet = c.createGain(); wet.gain.value = 0.5
  const comp = c.createDynamicsCompressor()                  // 크게 올려도 찢어지지 않게 눌러 준다
  comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.15
  src.connect(dry).connect(comp)
  src.connect(hall(c)).connect(wet).connect(comp)
  comp.connect(master).connect(c.destination)
  src.start(t0)
  return () => {
    const t = c.currentTime
    master.gain.cancelScheduledValues(t)
    master.gain.setValueAtTime(master.gain.value, t)
    master.gain.linearRampToValueAtTime(0, t + 1)
    setTimeout(() => { try { src.stop() } catch {} master.disconnect() }, 1150)
  }
}
