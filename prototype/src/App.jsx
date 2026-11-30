import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { BEATS, CHAPTERS, ENDINGS, ENDING_ORDER, WHO_EN, CHOICE_LABELS, CHOICE_MAP, NAME, NAME_MAX, DEFAULT_NAME, applyName } from './story.js'
import { useTypewriter } from './ui.jsx'
import Landing, { Gate } from './Landing.jsx'
import { setBgm, setAmb, setVib, sfx, stopAll, setMuted, isMuted, ui, charge } from './sound.js'
import Deck from './Slides.jsx'
import { isAdmin, PANEL_W, AdminPanel, buildState, defaultCfg, loadAdmin, saveAdmin } from './Admin.jsx'
import { setInstant as setTypeInstant } from './ui.jsx'
import Community from './Community.jsx'
import Worldbuilding from './Worldbuilding.jsx'
import { BASE_HQ, markPlayed, saveResult } from './community-store.js'

const ADMIN = isAdmin()
// 세계관 페이지의 주소.
// 발표용 판(#/presentation): 커뮤니티 맨 아래에 발표 장표로 가는 버튼이 하나 더 뜬다. 나머지는 같다.
// 세계관으로 오가며 해시가 바뀌어도 유지되도록 처음 열 때 한 번만 읽는다.
const isPresent = () => location.hash.replace(/\/$/, '') === '#/presentation'
const PRESENT = isPresent()
const WORLD_HASH = '#/worldbuilding'
const isWorld = () => location.hash.replace(/\/$/, '') === WORLD_HASH

const BASE = import.meta.env.BASE_URL

// @property를 JS로 등록 (Vite CSS 처리 우회)
try { CSS.registerProperty({ name: '--trace-angle', syntax: '<angle>', inherits: false, initialValue: '0deg' }) } catch (e) {}
const cut = (name) => `${BASE}cut/${name}.jpg`
const PASSIVE = ['narr', 'line']
const TITLE_BGM = 'night'

const initial = { started: false, idx: 0, ai: 0, hq: 0, picks: [], route: null, final: null, mine: null, replay: false, history: [] }
// 엔딩 영상의 첫 비트. 다른 결말을 고르면 여기서부터 그 결말을 재생한다(결과 화면은 건너뛴다).
// 이름에 따라 자막 페이지 수가 달라지므로 그때그때 찾는다.
const endingStart = () => BEATS.findIndex((b) => b.chapter === 5 && b.type !== 'result')

// from 위치부터 조건(when)이 맞는 첫 비트로 이동한다. route 비트에서 4장 루트를 정한다.
function enter(state, from) {
  const s = { ...state }
  let i = from
  while (i < BEATS.length) {
    const b = BEATS[i]
    if (b.type === 'route') {
      // AI축 합계의 부호. 합계가 0이면 마지막 AI축 선택 ⑧을 따른다.
      const last = [...s.picks].reverse().find((p) => p.axis === 'ai')
      // 관리자 화면에서 루트를 정해 두었으면 그 루트를 쓴다.
      s.route = s.forceRoute ?? ((s.ai !== 0 ? Math.sign(s.ai) : last?.sign ?? 1) > 0 ? 'A' : 'B')
      i += 1
      continue
    }
    if (b.when && !b.when(s)) { i += 1; continue }
    break
  }
  s.idx = i
  return s
}

const snap = ({ history, ...rest }) => rest

// 되돌리기는 플레이어가 눌러야 넘어가는 화면에서만 멈춘다.
// 저절로 넘어가는 화면(영상·검은 화면 나레이션·안내·컷·HQ 카드)에 멈추면 곧바로 다시 앞으로 넘어가 버리므로 그 앞까지 간다.
const AUTO_BEATS = ['cut', 'video', 'voice', 'notice', 'news', 'callvid', 'clip', 'after', 'credits']
const stopsAt = (s) => { const b = BEATS[s.idx]; return Boolean(b) && !AUTO_BEATS.includes(b.type) && !b.hud }
// 되돌아갈 자리(history 안의 순번). 없으면 -1.
function backIndex(history) {
  let k = history.length - 1
  while (k >= 0 && !stopsAt(history[k])) k -= 1
  return k
}

function reducer(state, a) {
  switch (a.type) {
    case 'START': return enter({ ...initial, started: true }, 0)
    case 'RESTART': return initial
    case 'BACK': {
      const k = backIndex(state.history)
      if (k < 0) return state
      return { ...state.history[k], history: state.history.slice(0, k) }
    }
    case 'NEXT': return enter({ ...state, history: [...state.history, snap(state)] }, state.idx + 1)
    case 'CHOOSE': {
      const beat = BEATS[state.idx]
      const opt = beat.options[a.index]
      return enter({
        ...state,
        history: [...state.history, snap(state)],
        ai: state.ai + (beat.axis === 'ai' ? opt.sign : 0),
        hq: state.hq + (beat.axis === 'hq' ? opt.sign : 0),
        picks: [...state.picks, { id: beat.id, num: beat.num, axis: beat.axis, sign: opt.sign, prompt: beat.prompt, text: opt.text }],
      }, state.idx + 1)
    }
    case 'FINAL': {
      const beat = BEATS[state.idx]
      const opt = beat.options[a.index]
      return enter({
        ...state,
        history: [...state.history, snap(state)],
        final: opt.key,
        mine: opt.key,
        picks: [...state.picks, { id: 'final', num: '최종', axis: 'final', prompt: null, text: opt.text }],
      }, state.idx + 1)
    }
    case 'SKIP': {
      // 남은 자막을 건너뛰고 다음 선택지(또는 엔딩 질문 화면)까지 간다.
      let s = { ...state, history: [...state.history, snap(state)] }
      do { s = enter(s, s.idx + 1) } while (s.idx < BEATS.length && PASSIVE.includes(BEATS[s.idx].type))
      return s
    }
    case 'JUMP': return a.state
    // 다른 결말은 영상만 본다. replay가 켜져 있으면 영상 뒤에 내 루트를 건너뛰고 결말 카드로 돌아온다.
    case 'REPLAY': return enter({ ...state, history: [...state.history, snap(state)], final: a.key, replay: true }, endingStart())
    case 'JUMP_ENDING': {
      // S키 어드민 전용: 선택 8개를 첫 번째 옵션으로 채우고 지정된 엔딩 결과 화면으로 바로 간다.
      const mockPicks = Object.entries(CHOICE_MAP).map(([id, b]) => ({
        id, num: b.num, axis: b.axis, sign: b.options[0].sign, prompt: b.prompt, text: b.options[0].text,
      }))
      mockPicks.push({ id: 'final', num: '최종', axis: 'final', prompt: null, text: '' })
      const resultIdx = BEATS.findIndex((b) => b.type === 'result')
      return { ...initial, started: true, idx: resultIdx, final: a.key, mine: a.key, picks: mockPicks, route: 'A', history: [] }
    }
    default: return state
  }
}

class ErrorBoundary extends React.Component {
  state = { error: null }
  static getDerivedStateFromError(e) { return { error: e } }
  render() {
    if (this.state.error) return <div style={{ color: 'red', padding: 40, fontSize: 24 }}>ERROR: {this.state.error.message}<br /><pre style={{ fontSize: 14 }}>{this.state.error.stack}</pre></div>
    return this.props.children
  }
}

export default function App() {
  return <ErrorBoundary><AppInner /></ErrorBoundary>
}

function AppInner() {
  // 관리자 화면에서는 마지막으로 보던 비트에서 다시 시작한다.
  const boot = ADMIN ? loadAdmin() : null
  const [cfg, setCfg] = useState(() => boot?.cfg ?? defaultCfg())
  const [state, dispatch] = useReducer(reducer, initial, () => (boot ? buildState(boot.idx, boot.cfg) : initial))
  const [instant, setInstant] = useState(false)
  setTypeInstant(ADMIN && instant)
  useEffect(() => { if (ADMIN && state.started) saveAdmin(state.idx, cfg) }, [state.idx, cfg])
  useEffect(() => {
    const onHash = () => { if (isAdmin() !== ADMIN || (isPresent() && !PRESENT)) location.reload() }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const beat = BEATS[state.idx]

  // 커뮤니티(Community.jsx). comm: null | 'home'(열람) | 'compose'(나의 선택 화면 위에, 분기 트리가 나오기 전에 뜨는 의견 작성 창).
  // asked: 이번 플레이에서 의견 작성 창을 이미 띄웠는지. 창은 플레이마다 한 번만 뜬다.
  const [comm, setComm] = useState(null)
  // 세계관 페이지(Worldbuilding.jsx). 주소(#/worldbuilding)와 맞물려, 주소를 공유하거나 뒤로 가기로 드나들 수 있다.
  const [world, setWorld] = useState(isWorld)
  // 발표 장표(Slides.jsx). 발표용 판의 커뮤니티 맨 아래 버튼으로 연다.
  const [deck, setDeck] = useState(false)
  useEffect(() => {
    const onHash = () => setWorld(isWorld())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const openWorld = useCallback(() => { location.hash = WORLD_HASH }, [])
  const closeWorld = useCallback(() => { history.pushState(null, '', location.pathname + location.search); setWorld(false) }, [])
  // 시작 직전 화면(Gate). 첫 페이지의 [Play Now]로 들어오고, 게임이 시작되면 닫힌다.
  const [gate, setGate] = useState(false)
  const startGame = useCallback(() => dispatch({ type: 'START' }), [dispatch])
  const closeGate = useCallback(() => setGate(false), [])
  // 웹사이트 화면(랜딩·세계관·커뮤니티 열람)은 창의 가로를 꽉 채우고, 게임 화면은 16:9 무대를 창 안에 맞춘다.
  // 발표 장표는 16:9 한 장이므로 떠 있는 동안에는 창을 채우지 않고 1920×1080 무대로 맞춘다(세로로 긴 창에서 장표 아래로 뒤 화면이 비치지 않게).
  const fill = !ADMIN && !state.started && !gate && !deck
  const { scale, x, y, h } = useStageScale(ADMIN ? PANEL_W : 0, fill)
  useEffect(() => { if (state.started && state.idx !== 0) setGate(false) }, [state.started, state.idx])
  const [asked, setAsked] = useState(false)
  useEffect(() => { if (!state.started) setAsked(false) }, [state.started])
  // 결과 화면까지 온 브라우저는 엔딩을 본 것으로 기억해, 커뮤니티의 글을 가리지 않는다.
  useEffect(() => { if (!ADMIN && state.started && beat?.type === 'result') markPlayed() }, [state.started, state.idx])
  const myEnding = state.mine ?? state.final
  const me = state.started && myEnding ? { ending: myEnding, hq: myEnding === 'outlier' ? null : BASE_HQ + state.hq } : null
  // 결과 화면까지 온 플레이의 결말을 기억해 둔다. 게임을 끝낸 뒤에도 커뮤니티에서 그 결말로 의견을 남길 수 있다.
  useEffect(() => { if (!ADMIN && me && beat?.type === 'result') saveResult(me) }, [state.started, state.idx])
  if (state.started && !beat) return <div className="viewport"><p style={{ color: 'red', padding: 40 }}>beat {state.idx} not found (총 {BEATS.length}개)</p></div>

  // 소리 끄기. 선택은 이 브라우저에 기억한다(저장이 막혀 있어도 동작한다).
  const [muted, setMutedState] = useState(() => { try { return localStorage.getItem('hq-muted') === '1' } catch { return false } })
  useEffect(() => {
    setMuted(muted)
    try { localStorage.setItem('hq-muted', muted ? '1' : '0') } catch {}
  }, [muted])
  useEffect(() => {
    const onKey = (e) => { if (e.code === 'KeyM' && !isTyping(e)) setMutedState((m) => !m) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // 장면이 바뀌면 그 장면의 배경음·환경음으로 맞추고, 효과음이 있으면 한 번 낸다.
  // 오프닝 영상·검은 화면 나레이션·엔딩 화면에는 따로 깔지 않는다(컷에 bgm이 없으면 꺼진다).
  useEffect(() => {
    if (!state.started) {
      stopAll()
      // 타이틀 배경음. 브라우저는 첫 입력 전에는 소리를 막으므로, 첫 클릭·키 입력에 맞춰 서서히 올린다.
      // 시작하면 바로 오프닝 영상으로 넘어가며 줄어든다.
      const on = () => setBgm(TITLE_BGM)
      window.addEventListener('pointerdown', on, { once: true })
      window.addEventListener('keydown', on, { once: true })
      return () => { window.removeEventListener('pointerdown', on); window.removeEventListener('keydown', on) }
    }
    setBgm(beat.bgm)
    setAmb(beat.amb)
    setVib(beat.vib ? 'vibrate' : null)
    // HQ 카드가 뜨는 비트의 효과음은 카드가 뜨는 순간에 낸다(Hud)
    if (!beat.hud) return sfx(beat.sfx, beat.sfxFadeOutOnExit)
  }, [state.started, state.idx])

  // 이름 입력 중에는 ← 키를 글자 지우기로 쓰므로 버튼을 두지 않는다. 영상·나레이션은 되돌리기가 없다.
  // 되돌아갈 자리가 있는 화면에는 모두 Back을 띄운다(영상 중에도 된다). 결과 정리 화면은 안쪽 단계를 되돌리므로 늘 띄운다.
  const canBack = state.started && (backIndex(state.history) >= 0 || beat.type === 'recap')
  return (
    <>
    {ADMIN && <AdminPanel state={state} cfg={cfg} setCfg={setCfg} dispatch={dispatch} instant={instant} setInstant={setInstant} />}
    <div className="viewport" style={ADMIN ? { left: PANEL_W } : undefined}>
      <div className="stage" style={{ left: x, top: y, height: h, '--stage-h': `${h}px`, transform: `scale(${scale})` }}>
        {!state.started && !comm && !gate && world && <Worldbuilding onOverview={closeWorld} onCommunity={() => setComm('home')} />}
        {!state.started && !comm && !gate && !world && <Landing onWorld={openWorld} onStart={() => setGate(true)} onSkip={() => dispatch({ type: 'JUMP_ENDING', key: 'adapter' })} onCommunity={() => setComm('home')} muted={muted} onMute={() => setMutedState((m) => !m)} />}
        {!comm && gate && state.idx === 0 && <Gate exiting={state.started} onStart={startGame} onBack={closeGate} />}
        {state.started && beat.type === 'after' && <After key={state.final} state={state} dispatch={dispatch} />}
        {state.started && beat.type === 'credits' && <Credits key={state.idx} dispatch={dispatch} />}
        {state.started && beat.type === 'result' && <Result key={state.final} state={state} dispatch={dispatch} />}
        {state.started && beat.type === 'recap' && <Recap key={state.final} state={state} dispatch={dispatch} asked={asked} composing={comm === 'compose'} onOpinion={() => { setAsked(true); setComm('compose') }} />}
        {state.started && beat.type === 'video' && <OpeningVideo coverExiting={gate && state.idx === 0} key={state.idx} beat={beat} dispatch={dispatch} muted={muted} />}
        {state.started && beat.type === 'news' && <NewsVideo key={state.idx} beat={beat} dispatch={dispatch} muted={muted} />}
        {state.started && beat.type === 'notice' && <Notice key={state.idx} beat={beat} dispatch={dispatch} />}
        {state.started && beat.type === 'voice' && <VoiceOver key={state.idx} beat={beat} dispatch={dispatch} muted={muted} />}
        {/* 관리자 뷰어는 비트 순번을 기본 이름 기준으로 계산해 두므로, 이름을 바꾸지 않고 넘어가기만 한다. */}
        {state.started && beat.type === 'name' && <NameEntry key={state.idx} beat={beat} onDone={(name) => { if (!ADMIN) applyName(name); dispatch({ type: 'NEXT' }) }} />}
        <div className={`top-ctrl ${state.started ? '' : comm ? 'at-title' : 'at-landing'}`}>
          {/* 되돌리기. 화면마다 ← 키 처리가 다르므로(결과 화면은 안쪽 단계부터 되돌린다) 같은 키 입력을 보낸다. */}
          {canBack && (
            <button className="top-btn back" onClick={(e) => { e.stopPropagation(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' })) }} aria-label="뒤로 가기">
              <span>Back</span><em>←</em>
            </button>
          )}
          <button className={`top-btn mute ${muted ? 'off' : ''}`} onClick={(e) => { e.stopPropagation(); setMutedState((m) => !m) }} aria-label={muted ? '소리 켜기' : '소리 끄기'}>
            <span>{muted ? 'Sound Off' : 'Sound On'}</span><em>M</em>
          </button>
        </div>
        {state.started && !['after', 'credits', 'result', 'recap', 'video', 'voice', 'name', 'notice', 'news'].includes(beat.type) && <Film state={state} beat={beat} dispatch={dispatch} />}
        {comm && (
          <Community
            // 이번 플레이에서 결말을 본 뒤에만 글을 연다. 예전에 플레이한 브라우저라도 시작 화면에서 열면 스포일러 방지가 켜져 있다.
            entry={comm} played={Boolean(me)} me={me}
            onClose={() => setComm(null)}
            onStart={() => { setComm(null); dispatch({ type: 'START' }) }}
            onPosted={() => setComm(null)}
            onDeck={PRESENT ? () => setDeck(true) : undefined} deckOpen={deck}
          />
        )}
        {deck && <Deck onClose={() => setDeck(false)} />}
      </div>
      <Cursor scale={scale} minX={ADMIN ? PANEL_W : 0} />
    </div>
    </>
  )
}

// 1920×1080 무대를 창에 맞춘다. 무대 높이와 위치를 정수 픽셀에 맞춰 가장자리에 반 픽셀짜리 줄이 생기지 않게 한다.
// fill이면 가로를 창에 꽉 채우고, 무대의 높이를 창 높이에 맞춰 늘이거나 줄인다(세로로 스크롤하는 웹사이트 화면용).
function useStageScale(offset = 0, fill = false) {
  const [fit, setFit] = useState({ scale: 1, x: 0, y: 0, h: 1080 })
  useEffect(() => {
    const update = () => {
      const W = window.innerWidth - offset
      const H = window.innerHeight
      if (fill) {
        const scale = W / 1920
        return setFit({ scale, x: 0, y: 0, h: Math.ceil(H / scale) })
      }
      const h = Math.floor(Math.min(W / 1920, H / 1080) * 1080)
      const scale = h / 1080
      setFit({ scale, x: Math.round((W - 1920 * scale) / 2), y: Math.round((H - h) / 2), h: 1080 })
    }
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [fill])
  return fit
}

// 입력란에서 글자를 치는 중이면 단축키를 쓰지 않는다.
const isTyping = (e) => e.target instanceof HTMLInputElement

// 키보드 공통 처리. Space·Enter로 진행, 숫자로 선택, ←·Backspace로 되돌리기.
function useKeys(handler) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.repeat || isTyping(e)) return
      if (e.code === 'Space' || e.code === 'Enter') e.preventDefault()
      handler(e)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
}

const PRESS_MS = 1000
// 누르면 동작은 바로 실행하고, 버튼의 빛 효과(테두리 트레이스·플래시)만 1초 동안 남긴다.
// 효과가 끝나기를 기다렸다가 실행하면 빠르게 연달아 누를 때 앞 입력이 취소되어 넘어가지 않는다.
function usePress() {
  const [pressed, setPressed] = useState(null)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  const press = (id, fn) => {
    setPressed(id)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setPressed(null), PRESS_MS)
    fn()
  }
  return [pressed, press]
}

// 마우스로 누른 경우 그 자리를 원이 퍼지는 중심으로 정한다. 키보드로 누르면 버튼 가운데에서 퍼진다.
function origin(e) {
  const el = e.currentTarget
  const r = el.getBoundingClientRect()
  if (!e.clientX && !e.clientY) return
  el.style.setProperty('--x', `${((e.clientX - r.left) / r.width) * 100}%`)
  el.style.setProperty('--y', `${((e.clientY - r.top) / r.height) * 100}%`)
  setTimeout(() => { el.style.removeProperty('--x'); el.style.removeProperty('--y') }, PRESS_MS + 100)
}

// 자막이 다 찍힌 뒤 다음으로 넘어가기까지의 여유(ms)
const AUTO_MS = 500
// 선택지를 고른 뒤 다음 장면으로 넘어가기까지의 시간(ms)
const CHOICE_MS = 900

/* ───────── 화면 공통 요소 */

// 사진 한 장이 화면 전체를 덮는다. 컷이 바뀌면 이전 컷 위로 새 컷이 서서히 겹쳐 올라온다.
// overlay는 지금 컷 층 안에 함께 그린다(스캐너 표시처럼 사진 속 위치에 붙어 같이 움직여야 하는 것).
// vid는 그 컷 위에 까는 배경 영상이다. 영상을 컷 층 안에 넣어, 다음 컷으로 넘어갈 때 영상의 마지막 장면이 이전 층으로 남아
// 새 컷과 겹쳐 바뀌게 한다. 영상을 층 밖에 따로 두면 비트가 바뀌는 순간 영상만 먼저 사라져, 새 컷이 올라오는 1.2초 동안
// 아래에 깔린 포스터 컷(도시 영상의 경우 밤 컷)이 다시 드러난다.
function Photo({ name, overlay = null, vid = null, onVidEnd }) {
  const [layers, setLayers] = useState([name])
  // 컷 이름 → 그 컷에 깔았던 영상. 이전 층이 사라질 때까지 영상을 붙들어 두는 데 쓴다.
  const vids = useRef({})
  vids.current[name] = vid
  useEffect(() => {
    setLayers((l) => (l[l.length - 1] === name ? l : [...l.slice(-1), name]))
    const t = setTimeout(() => setLayers((l) => l.slice(-1)), 1300)
    return () => clearTimeout(t)
  }, [name])
  return layers.map((n, i) => (
    <div key={n} className={`photo ${i === layers.length - 1 && layers.length > 1 ? 'photo-new' : ''}`} style={{ backgroundImage: `url(${cut(n)})` }}>
      {vids.current[n] && <BgVideo key={vids.current[n]} src={vids.current[n]} onEnd={n === name ? onVidEnd : undefined} />}
      {/* 거실 TV의 뉴스 화면은 사진 한 장처럼 사진과 함께 나타나야 하므로 같은 층에 넣는다 */}
      {TV_CUTS.includes(n) && <TvStill />}
      {SHINE[n] && <Shine {...SHINE[n]} />}
      {n === name && overlay}
    </div>
  ))
}

// 컷 위에 까는 배경 영상. 한 번 재생하고 마지막 장면에서 멈춘다. 소리는 장면 배경음을 쓰므로 끈다.
// 자막이 여러 쪽으로 나뉘어도 같은 영상이면 처음부터 다시 틀지 않는다(key가 영상 경로).
// 자막 없는 영상 컷(type: 'clip')은 영상이 끝나면 다음으로 넘어간다.
function BgVideo({ src, onEnd }) {
  return <video className="photo photo-video" src={`${BASE}${src}`} autoPlay muted playsInline preload="auto" onEnded={onEnd} />
}

// 컷 속 손글씨 위로 빛이 한 번씩 훑고 지나간다. 컷 이름 → 글자 자리(1920×1080 컷 기준 중심 cx·cy, 폭 w, 높이 h, 기울기 deg).
// 컷 층 안에 그려 사진의 확대·등장 움직임을 함께 따른다. 스캐너(overlay)와는 별도 요소다.
// s2-letter-write: 편지 마지막 줄의 오타 'birthay'(①번 선택의 대상). 사진을 확대해 측정했다.
const SHINE = {
  's2-letter-write': { x: 835, y: 620, w: 220, h: 126, mask: 'ui/birthay-mask.png' },
}
// mask는 컷에서 글자 획만 뽑아 낸 그림이다. 빛이 사각형이 아니라 글자의 선을 따라 지나간다.
function Shine({ x, y, w, h, mask }) {
  const m = `url(${BASE}${mask})`
  return <div className="shine" style={{ left: x, top: y, width: w, height: h }}><i style={{ WebkitMaskImage: m, maskImage: m }} /></div>
}

// 좌상단 "01 | Prologue"
function ChapterTag({ chapter }) {
  const c = CHAPTERS[chapter - 1]
  return (
    <div className="chapter-tag">
      <span>{String(c.id).padStart(2, '0')}</span>
      <img src={`${BASE}ui/divider.svg`} alt="" width="1" height="18" />
      <span>{c.en}</span>
    </div>
  )
}

// 스캐너 표시. 사진 속 스캐너 테두리(타원) 위로 흰 빛 한 줄이 계속 돌고, 누르고 있으면 테두리가 흰색으로 차오른다.
// cx·cy·rx·ry는 1920×1080 컷 기준 좌표다(story.js의 scan).
const SCAN_MS = 1100
// 누르는 동안 차오르는 선은 흰색에서 블루민트(#adeaed, 결과 화면 강조색)로 바뀐다.
const MINT = [173, 234, 237]
const mint = (p) => `rgb(${MINT.map((c) => Math.round(255 + (c - 255) * Math.min(1, p * 1.4))).join(',')})`
function Scanner({ cx, cy, rx, ry, p, done, onDown }) {
  const color = mint(p)
  return (
    <svg className={`scan ${done ? 'done' : ''} ${p > 0 ? 'holding' : ''}`} viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
      {/* 누를 곳을 알리는 깜빡이는 원: 가운데 점에서 테두리 밖으로 번지는 원 둘. 누르는 동안과 완료 뒤에는 CSS로 감춘다. */}
      <ellipse className="scan-pulse" cx={cx} cy={cy} rx={rx} ry={ry} />
      <ellipse className="scan-pulse late" cx={cx} cy={cy} rx={rx} ry={ry} />
      <circle className="scan-dot" cx={cx} cy={cy} r={Math.max(9, Math.min(rx, ry) * 0.16)} />
      <ellipse className="scan-orbit" cx={cx} cy={cy} rx={rx} ry={ry} pathLength="100" />
      {p > 0 && <ellipse className="scan-fill" cx={cx} cy={cy} rx={rx} ry={ry} pathLength="100" strokeDasharray={`${p * 100} 100`}
        style={{ stroke: color, filter: `drop-shadow(0 0 ${8 + p * 10}px ${color}) drop-shadow(0 0 4px ${color})` }} />}
      {/* 누르라는 안내 글자. 스캐너 아래에 두고, 화면 아래쪽에 가까우면 위에 둔다. 누르는 동안에는 차오르는 선과 같은 색이 된다. */}
      <text className="scan-label" x={cx} y={cy + ry + 64 > 860 ? cy - ry - 40 : cy + ry + 64} style={p > 0 ? { fill: color } : undefined}>Press</text>
      <ellipse className="scan-hit" cx={cx} cy={cy} rx={rx + 50} ry={ry + 50}
        onPointerDown={(e) => { e.stopPropagation(); onDown() }} onClick={(e) => e.stopPropagation()} />
    </svg>
  )
}

function ContinueButton({ label = '계속하기', hint = 'Space', ghost = false, onClick, on = false }) {
  return (
    <button className={`continue ${ghost ? 'ghost' : ''} ${on ? 'on' : ''}`} onClick={(e) => { e.stopPropagation(); origin(e); onClick() }}>
      <span>{label}</span><em>{hint}</em>
    </button>
  )
}

// 하단 자막. 내레이션은 가운데 또는 좌측, 대사는 화자 이름과 함께 좌측에 놓인다.
function Caption({ item, typing }) {
  if (!item) return null
  const text = typing ? typing.text : item.text
  const center = item.type === 'narr' && item.center
  return (
    <div className={`caption ${center ? 'center' : 'left'} ${item.type}`}>
      {item.type === 'line' && (
        <div className="who">
          <span>{item.who}</span>
          {(item.whoEn ?? WHO_EN[item.who]) && <em>{item.whoEn ?? WHO_EN[item.who]}</em>}
          {item.via && <em>· {item.via}</em>}
        </div>
      )}
      <p className="ko"><Sentences full={item.text} shown={text.length} /></p>
    </div>
  )
}

// 자막 줄 나눔. story.js에서 넣은 '\n'을 기준으로 줄을 나눈다. 조각 길이의 합은 원문 길이와 같다.
function splitSentences(t) {
  const out = []
  let last = 0
  for (let i = 0; i < t.length; i++) if (t[i] === '\n') { out.push(t.slice(last, i + 1)); last = i + 1 }
  if (last < t.length) out.push(t.slice(last))
  return out
}

// 줄마다 한 줄씩 놓는다. 타이핑 중에는 아직 찍히지 않은 글자를 투명하게 남겨 줄 배치가 흔들리지 않게 한다.
function Sentences({ full, shown = full.length }) {
  let offset = 0
  return splitSentences(full).map((s, i) => {
    const seg = s.trimEnd()
    const v = Math.max(0, Math.min(seg.length, shown - offset))
    offset += s.length
    return (
      <span className="sent" key={i}>
        {seg.slice(0, v)}
        {v < seg.length && <span className="ghost">{seg.slice(v)}</span>}
      </span>
    )
  })
}

// 휴미터 알림. 대본의 '(▼9) · 관리국 기준 갱신' 같은 화면 표시를 대사 대신 화면 가운데 유리 카드로 띄운다.
// 방 컷이 뜨기 시작하고 곧바로(HUD_DELAY) 부드러운 '띠이잉' 소리와 함께 떠오른다. 그 비트의 효과음(휴미터)도 같이 낸다.
// 카드는 계속하기를 누르지 않아도 HUD_AUTO 뒤에 스스로 사라지고 다음 자막으로 넘어간다(styles.css .hud의 시간과 같은 값).
const HUD_DELAY = 500
const HUD_AUTO = 3700
function Hud({ hq, delta, note, sound }) {
  useEffect(() => {
    const t = setTimeout(() => { ui.chime(); sfx(sound) }, HUD_DELAY)
    return () => clearTimeout(t)
  }, [])
  return (
    <div className="hud">
      <span className="hud-label">HQ</span>
      <b>{hq}</b>
      {(delta || note) && (
        <div className="hud-sub">
          {delta ? <span className={`hud-delta ${delta < 0 ? 'down' : 'up'}`}>{delta < 0 ? '▼' : '▲'}{Math.abs(delta)}</span> : null}
          {note && <em>{note}</em>}
        </div>
      )}
    </div>
  )
}

/* ───────── 영상 (버튼 없이 재생만 한다. 자막은 영상에 굽지 않고 cues로 얹는다.
   흰 배경 구간의 자막은 cue에 tone: 'dark'를 주어 어두운 글씨로 띄운다) */

// 결말 영상(beat.ending)은 자막을 띄우지 않고, 끝의 END_FADE초 동안 화면과 소리를 함께 검은 화면으로 줄인다.
// 결말 영상의 cues는 관리자 뷰어의 문장 순번(FIELDS)을 유지하려고 story.js에 남겨 두었다.
const END_FADE = 1.6
// 오프닝 영상의 HQ 숫자 굴림 소리 배율. 타자 소리(1배)보다 1.4배(약 +3dB) 크게 낸다.
const TICK_ROLL_GAIN = 1.4
function OpeningVideo({ beat, dispatch, muted, coverExiting }) {
  const ref = useRef(null)
  const enteredFromCover = useRef(coverExiting)
  const black = useRef(null)
  const cues = beat.ending ? null : beat.cues
  const [cue, setCue] = useState(-1)
  const [dark, setDark] = useState(false)
  const lastTick = useRef(0)
  const next = () => dispatch({ type: 'NEXT' })
  useEffect(() => {
    const v = ref.current
    // 영상마다 소리 크기를 따로 줄 수 있다(beat.vol, 기본 1).
    v.volume = beat.vol ?? 1
    // 소리 재생이 막히면 음소거로라도 재생한다.
    v.play().catch(() => { v.muted = true; v.play().catch(() => {}) })
    if (!cues && !beat.ending) return
    // 영상 시간에 맞춰 자막을 바꾼다.
    let raf = 0
    const tick = () => {
      const t = v.currentTime
      if (cues) {
        const k = cues.findIndex((c) => t >= c.at && t < c.to)
        setCue(k)
        // 어두운 글씨: 자막 전체(tone: 'dark')이거나, 자막이 밝은 배경에 걸친 시간대(dark: [시작, 끝])일 때.
        const q = cues[k]
        setDark(!!q && (q.tone === 'dark' || (!!q.dark && t >= q.dark[0] && t < q.dark[1])))
      }
      // 숫자가 올라가는 구간(beat.ticks: [시작, 끝])에서는 타자기 글쇠 소리를 촘촘히 낸다. 끝의 0.7초 동안 간격이 벌어진다.
      if (beat.ticks && !v.paused && t >= beat.ticks[0] && t < beat.ticks[1]) {
        const left = beat.ticks[1] - t
        const gap = left > 0.7 ? 55 : 55 + (1 - left / 0.7) * 110
        const now = performance.now()
        if (now - lastTick.current >= gap) { lastTick.current = now; ui.tick(TICK_ROLL_GAIN) }
      }
      // 결말 영상의 끝: 남은 시간에 맞춰 화면은 검게, 소리는 0으로 줄인다. 다 어두워진 뒤(영상 종료) 다음 화면으로 넘어간다.
      if (beat.ending && isFinite(v.duration)) {
        const p = Math.min(1, Math.max(0, 1 - (v.duration - t) / END_FADE))
        if (black.current) black.current.style.opacity = p
        if (!v.muted) v.volume = 1 - p
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  const c = cues && cue >= 0 ? cues[cue] : null
  // 영상은 Space로 넘어가지 않는다(자막을 넘기던 Space에 영상까지 넘어가는 일을 막는다). Enter와 클릭으로만 넘긴다.
  useKeys((e) => {
    if (coverExiting) return
    if (e.code === 'Enter') next()
    if (e.key === 'ArrowLeft' || e.key === 'Backspace') dispatch({ type: 'BACK' })
    if (e.code === 'KeyS') dispatch({ type: 'JUMP_ENDING', key: 'adapter' })
  })
  return (
    <div className={`opening${beat.src === "opening/prologue.mp4" ? " prologue" : ""}${enteredFromCover.current ? " from-cover" : ""}`} onClick={next}>
      {/* 오프닝 영상은 검은 화면 1.6초로 시작해 흐림에서 풀리며 들어온다(2026-12-01 2차 교체). 표지가 흐려지며 사라지는 1.8초와 맞물리므로 처음부터 그대로 튼다. */}
      <video ref={ref} src={`${BASE}${beat.src}`} playsInline preload="auto" muted={muted} onEnded={next} />
      {/* 자막 뒤 딤(오프닝 영상만). 밝은 배경 구간에서는 깔지 않는다. */}
      {cues && beat.src === 'opening/prologue.mp4' && <div className={`video-dim${c && !dark ? ' on' : ''}`} />}
      {c && (
        <div key={cue} className={`video-cue${dark ? ' dark' : ''}`}>
          <p className="ko">{c.text.split('\n').map((l, i) => <span key={i}>{l}</span>)}</p>
        </div>
      )}
      {beat.ending && <div className="video-black" ref={black} />}
    </div>
  )
}

/* ───────── 1장 뉴스. 화면 전체로 시작해 세 번째 문장에서 거실(p-call-bg) 벽걸이 TV로 줌아웃한다.
   거실 사진과 TV 화면에 같은 사각형을 향하는 원근 변환을 걸어, 줌아웃 내내 영상이 사진 속 TV에 붙어 있게 한다. */

// 거실 사진(1920×1080) 속 TV 화면의 네 꼭짓점(좌상·우상·우하·좌하). 사진을 확대해 측정했다.
const TV_QUAD = [[456, 403], [781, 423], [781, 600], [455, 605]]
// 줌아웃 시작 때 화면을 꽉 채우는 TV 안쪽의 16:9 사각형. 여기서 시작해 TV_QUAD로 옮겨 간다.
const TV_R0 = { x: 461, y: 423, w: 314, h: 176.6 }
// 두 번째 문장 끝(15.0초) 무렵 시작해 6초 동안 천천히 빠진다. 영상(22초)이 끝나기 약 1초 전에 TV에 자리 잡는다.
const NEWS_ZOOM_AT = 14.8 // 줌아웃 시작(영상 초)
const NEWS_ZOOM_MS = 6000

// 단위 정사각형 → 사각형 사영 변환(3×3, 행 우선).
function unitToQuad(q) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3
  const den = dx1 * dy2 - dx2 * dy1
  const g = (dx3 * dy2 - dx2 * dy3) / den
  const k = (dx1 * dy3 - dx3 * dy1) / den
  return [x1 - x0 + g * x1, x3 - x0 + k * x3, x0, y1 - y0 + g * y1, y3 - y0 + k * y3, y0, g, k, 1]
}
const mul3 = (a, b) => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]))
// 수반 행렬. 사영 변환은 상수배가 같으므로 행렬식으로 나누지 않아도 역변환으로 쓸 수 있다.
const adj3 = ([a, b, c, d, e, f, g, h, i]) => [e * i - f * h, c * h - b * i, b * f - c * e, f * g - d * i, a * i - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d]
const css3 = ([a, b, c, d, e, f, g, h, i]) => `matrix3d(${a / i},${d / i},0,${g / i},${b / i},${e / i},0,${h / i},0,0,1,0,${c / i},${f / i},0,1)`
// 1920×1080 요소를 네 꼭짓점에 맞추는 원근 변환(matrix3d).
function quadMatrix(q, w = 1920, h = 1080) {
  const m = unitToQuad(q)
  return css3([m[0] / w, m[1] / h, m[2], m[3] / w, m[4] / h, m[5], m[6] / w, m[7] / h, 1])
}
// 사각형 from을 사각형 to로 옮기는 원근 변환(matrix3d). from이 그려진 층 전체에 건다.
const quadToQuad = (from, to) => css3(mul3(unitToQuad(to), adj3(unitToQuad(from))))
// 처음엔 천천히, 가운데서 빠르게 빠졌다가, 끝에서 길게 감속한다.
// 앞 35% 구간에서 절반을 가속해 빠지고, 남은 절반은 65% 구간에 걸쳐 감속한다. 두 식은 p=0.35에서 0.5로 만난다.
const zoomEase = (p) => (p < 0.35 ? 0.5 * Math.pow(p / 0.35, 2.2) : 1 - 0.5 * Math.pow(1 - (p - 0.35) / 0.65, 3.2))

// 뉴스 화면 위의 생방송 표시와 제목 띠. 영상 재생 중과 거실 TV 정지 화면이 같은 것을 쓴다.
function NewsUi() {
  return (
    <>
      <div className="news-live"><i />LIVE<span>2069.03.14 22:41</span></div>
      <div className="news-lower"><em>BREAKING</em><b>AI NOW SCORES MORE HUMAN THAN HUMANS</b></div>
    </>
  )
}

// 거실 컷(p-call-bg)의 TV에 새 뉴스 화면을 얹는다. 사진 속 TV에는 예전 앵커가 그려져 있기 때문이다.
// 뉴스 영상의 마지막 프레임(cut/news-still.jpg)을 써서, 영상이 끝나고 넘어가도 TV 화면이 이어진다.
const TV_MATRIX = quadMatrix(TV_QUAD)
// TV가 같은 자리에 찍힌 거실 컷들. 통화가 끝난 뒤 나인이 돌아보는 컷(p-home-nine)도 구도가 같다.
const TV_CUTS = ['p-call-bg', 'p-home-nine']
function TvStill() {
  return (
    <div className="news-tv still" style={{ transform: TV_MATRIX, filter: 'brightness(0.85)' }}>
      <img src={cut('news-still')} alt="" />
      <NewsUi />
    </div>
  )
}

function NewsVideo({ beat, dispatch, muted }) {
  const ref = useRef(null)
  const room = useRef(null)
  const tv = useRef(null)
  const [cue, setCue] = useState(-1)
  const [zoomed, setZoomed] = useState(false)
  const next = () => dispatch({ type: 'NEXT' })
  useEffect(() => {
    const v = ref.current
    v.play().catch(() => { v.muted = true; v.play().catch(() => {}) })
    const c = [TV_R0.x + TV_R0.w / 2, TV_R0.y + TV_R0.h / 2]
    const S0 = 1920 / TV_R0.w
    const r0 = [[TV_R0.x, TV_R0.y], [TV_R0.x + TV_R0.w, TV_R0.y], [TV_R0.x + TV_R0.w, TV_R0.y + TV_R0.h], [TV_R0.x, TV_R0.y + TV_R0.h]]
    let raf = 0
    let started = false
    const tick = () => {
      if (!room.current || !tv.current) return // 화면이 바뀐 직후의 마지막 프레임
      const t = v.currentTime
      setCue(beat.cues.findIndex((q) => t >= q.at && t < q.to))
      const p = Math.min(1, Math.max(0, (t - NEWS_ZOOM_AT) / (NEWS_ZOOM_MS / 1000)))
      const e = p === 0 ? 0 : p === 1 ? 1 : zoomEase(p)
      // 배율을 로그 척도로 줄여 일정한 속도로 멀어지는 느낌을 낸다. 중심은 TV에서 화면 가운데로 옮겨 간다.
      const s = Math.pow(S0, 1 - e)
      const cx = 960 + (c[0] - 960) * e, cy = 540 + (c[1] - 540) * e
      const toScreen = ([x, y]) => [(x - c[0]) * s + cx, (y - c[1]) * s + cy]
      // TV 화면이 놓일 자리. 화면 전체(e=0)에서 출발해 사진 속 TV(TV_QUAD, e=1)로 옮겨 간다.
      const quad = r0.map((pt, i) => toScreen([pt[0] + (TV_QUAD[i][0] - pt[0]) * e, pt[1] + (TV_QUAD[i][1] - pt[1]) * e]))
      // 거실 사진에는 사진 속 TV를 그 자리로 보내는 변환을, 영상에는 그 자리에 맞추는 변환을 건다.
      // 두 변환이 같은 사각형을 향하므로 줌아웃 내내 영상과 사진 속 TV의 네 꼭짓점이 겹친다.
      room.current.style.transform = quadToQuad(TV_QUAD, quad)
      tv.current.style.transform = quadMatrix(quad)
      tv.current.style.filter = `brightness(${1 - 0.15 * e})`
      // TV 속 소리처럼 들리게 줄이고, 거실 음악과 바깥 소리를 올린다.
      if (!v.muted) v.volume = 1 - 0.45 * e
      if (p > 0 && !started) { started = true; setZoomed(true); setBgm('living'); setAmb('street') }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  // 영상은 Space로 넘어가지 않는다. Enter와 클릭으로만 넘긴다.
  useKeys((e) => {
    if (e.code === 'Enter') next()
    if (e.key === 'ArrowLeft' || e.key === 'Backspace') dispatch({ type: 'BACK' })
  })
  const c = cue >= 0 ? beat.cues[cue] : null
  return (
    <div className="news" onClick={next}>
      <div className="news-room" ref={room} style={{ backgroundImage: `url(${cut(beat.img)})` }} />
      <div className="news-tv" ref={tv}>
        <video ref={ref} src={`${BASE}${beat.src}`} playsInline preload="auto" muted={muted} onEnded={() => setTimeout(next, 400)} />
        <NewsUi />
      </div>
      <div className="news-dim" />
      {zoomed && <ChapterTag chapter={1} />}
      {c && (
        <div className="video-cue" key={cue}>
          <p className="ko">{c.text.split('\n').map((l, i) => <span key={i}>{l}</span>)}</p>
        </div>
      )}
    </div>
  )
}

// 영상이 끝난 뒤 검은 화면에 나레이션 목소리와 가운데 자막만 이어진다. 배경음은 음원에 섞여 있다.
function VoiceOver({ beat, dispatch, muted }) {
  const ref = useRef(null)
  const [i, setI] = useState(-1)
  const next = () => dispatch({ type: 'NEXT' })
  useEffect(() => {
    const a = ref.current
    let raf = 0
    let start = performance.now()
    let blocked = false
    a.play().catch(() => { blocked = true; start = performance.now() })
    // 음원 시간에 맞춰 자막을 바꾼다. 재생이 막힌 경우에는 시계로 대신한다.
    const tick = () => {
      const t = blocked ? (performance.now() - start) / 1000 : a.currentTime
      let k = -1
      beat.cues.forEach((c, j) => { if (t >= c.at) k = j })
      setI(k)
      if (blocked && t > beat.cues[beat.cues.length - 1].at + 6) { next(); return }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); a.pause() }
  }, [])
  useKeys((e) => {
    // 영상에 이어지는 나레이션이다. 영상과 같이 Space로는 넘어가지 않고, Enter와 클릭으로만 넘긴다.
    if (e.code === 'Enter') next()
    if (e.key === 'ArrowLeft' || e.key === 'Backspace') dispatch({ type: 'BACK' })
    if (e.code === 'KeyS') dispatch({ type: 'JUMP_ENDING', key: 'adapter' })
  })
  const c = i >= 0 ? beat.cues[i] : null
  return (
    <div className="voice" onClick={next}>
      <audio ref={ref} src={`${BASE}${beat.audio}`} preload="auto" muted={muted} onEnded={() => setTimeout(next, 600)} />
      {c && (
        <div className="voice-cue" key={i}>
          <p className="ko">{c.text.split('\n').map((l, j) => <span key={j}>{l}</span>)}</p>
        </div>
      )}
    </div>
  )
}

// 검은 화면 안내. 정해진 시간이 지나면 넘어가고, 클릭·Space·Enter로 바로 넘길 수 있다.
function Notice({ beat, dispatch }) {
  const [out, setOut] = useState(false)
  const next = () => dispatch({ type: 'NEXT' })
  // 글자가 먼저 사라진 뒤(0.7초) 넘어간다. 다음 화면(이름 입력)도 검은 화면이라 끊김 없이 이어진다.
  const leave = () => { setOut(true); setTimeout(next, 700) }
  useEffect(() => {
    const t = setTimeout(leave, (beat.ms ?? 5000) - 700)
    return () => clearTimeout(t)
  }, [])
  useKeys((e) => {
    if ((e.code === 'Space' || e.code === 'Enter') && !out) leave()
    if ((e.key === 'ArrowLeft' || e.key === 'Backspace') && !out) dispatch({ type: 'BACK' })
  })
  return (
    <div className={`notice ${out ? 'out' : ''}`} onClick={() => !out && leave()}>
      <div className="notice-body">
        <h2>{beat.title}</h2>
        <p>{beat.lines.map((l, i) => <span key={i}>{l}</span>)}</p>
      </div>
    </div>
  )
}

// 주인공 이름 입력. 오프닝 나레이션 다음, 진의 뒷모습 위에 놓인다.
// 빈칸으로 두고 확정하면 기본 이름('진')을 쓴다. 다시 시작해 돌아오면 앞서 정한 이름이 채워져 있다.
// 입력란에 초점이 있는 동안 전역 단축키(Space·M·숫자·←·Backspace)는 isTyping에서 걸러진다. 빈 곳을 누르면 입력란으로 돌아간다.
function NameEntry({ beat, onDone }) {
  const [pressed, press] = usePress()
  const [name, setName] = useState(NAME === DEFAULT_NAME ? '' : NAME)
  const ref = useRef(null)
  const sent = useRef(false)
  useEffect(() => { ref.current?.focus(); ref.current?.select() }, [])
  const done = () => {
    if (sent.current) return
    sent.current = true
    press('ok', () => onDone(name))
  }
  // 한글 조합 중의 Enter는 글자를 확정하는 입력이므로 넘기지 않는다(Safari는 isComposing 대신 keyCode 229로 알린다).
  const onKeyDown = (e) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.keyCode === 229) return
    e.preventDefault()
    done()
  }
  return (
    <div className="name-entry" onClick={() => ref.current?.focus()}>
      <p className="name-q">당신의 이름을 알려 주세요.</p>
      <img className="name-fig" src={`${BASE}${beat.bg}`} alt="" />
      <input
        ref={ref} className="name-input" value={name} maxLength={NAME_MAX}
        spellCheck={false} autoComplete="off" aria-label="이름"
        onChange={(e) => setName(e.target.value)} onKeyDown={onKeyDown}
      />
    </div>
  )
}

/* ───────── 장면 (Figma 2245 · 2249 · 2251) */

function Film({ state, beat, dispatch }) {
  const passive = PASSIVE.includes(beat.type)
  const typing = useTypewriter(passive ? beat.text : '', state.idx)
  const [pressed, press] = usePress()

  // 대사와 내레이션을 귀로 구분한다.
  // 대사(선택지 앞 질문이 대사인 경우 포함)는 시작할 때 '띵' 한 번만 내고 타자음은 없다. 같은 사람이 이어 말해도 매번 낸다.
  // 내레이션은 글자가 찍히는 동안 두 글자마다 타자기 소리를 낸다(공백은 건너뛴다).
  const isLine = beat.type === 'line' || beat.prompt?.type === 'line'
  const isNarr = beat.type === 'narr'
  useEffect(() => {
    if (isLine && !beat.hud) ui.ping()
  }, [state.idx])
  const shown = typing.text.length
  useEffect(() => {
    if (!isNarr || typing.done || shown === 0 || shown % 2) return
    if (beat.text[shown - 1]?.trim()) ui.tick()
  }, [shown])

  // 스캐너 비트(beat.scan): 스캐너를 꾹 눌러야(또는 Space를 누르고 있어야) 넘어간다. SCAN_MS 전에 떼면 처음으로 돌아간다.
  const scan = beat.scan
  const [scanP, setScanP] = useState(0)
  const [scanned, setScanned] = useState(false)
  const holdRef = useRef(null)
  const cancelScan = () => {
    const h = holdRef.current
    if (!h) return
    cancelAnimationFrame(h.raf); h.stop(false); holdRef.current = null
    setScanP(0)
  }
  const startScan = () => {
    if (!scan || scanned || holdRef.current) return
    typing.finish()
    const t0 = performance.now()
    const h = { stop: charge(SCAN_MS), raf: 0 }
    const tick = () => {
      const p = Math.min(1, (performance.now() - t0) / SCAN_MS)
      setScanP(p)
      if (p < 1) { h.raf = requestAnimationFrame(tick); return }
      h.stop(true); holdRef.current = null
      setScanned(true)
      setTimeout(() => dispatch({ type: 'NEXT' }), 450)
    }
    h.raf = requestAnimationFrame(tick)
    holdRef.current = h
  }
  useEffect(() => {
    setScanP(0); setScanned(false)
    const up = () => cancelScan()
    const keyUp = (e) => { if (e.code === 'Space' || e.code === 'Enter') cancelScan() }
    window.addEventListener('pointerup', up)
    window.addEventListener('keyup', keyUp)
    return () => { cancelScan(); window.removeEventListener('pointerup', up); window.removeEventListener('keyup', keyUp) }
  }, [state.idx])

  // 선택 비트의 hold: 질문 대사가 먼저 뜨고, 계속하기를 한 번 누른 뒤에 선택지가 뜬다.
  // 선택지를 띄운 비트의 번호를 적어 두므로, 되돌리기로 다시 들어오면 대사부터 다시 시작한다.
  const [revealedAt, setRevealedAt] = useState(-1)
  const waiting = beat.type === 'choice' && !!beat.hold && revealedAt !== state.idx
  const advance = () => {
    if (beat.type === 'clip') { dispatch({ type: 'NEXT' }); return }
    if (waiting) { press('next', () => setRevealedAt(state.idx)); return }
    if (!passive) return
    if (!typing.done) typing.finish()
    else if (scan) startScan()
    else press('next', () => dispatch({ type: 'NEXT' }))
  }
  // 같은 컷 안의 자막(대사·내레이션)은 다 찍힌 뒤 0.5초 있다가 스스로 넘어간다.
  // 컷·선택·장이 바뀌기 직전의 자막만 '계속하기'를 눌러야 넘어간다.
  const next = BEATS[enter(state, state.idx + 1).idx]
  const cutEnds = !next || (next.type !== 'narr' && next.type !== 'line') || next.img !== beat.img || next.chapter !== beat.chapter
  const hold = passive && cutEnds
  // 자동 넘김 제거 — 항상 계속하기를 눌러야 다음으로 넘어간다
  // 고른 선택지는 흰색으로 남고 나머지는 흐려진 뒤, 잠깐 머물렀다가 다음으로 넘어간다.
  const [chosen, setChosen] = useState(null)
  useEffect(() => setChosen(null), [state.idx])
  const pick = (index) => {
    if (chosen !== null) return
    setChosen(index)
    sfx('dong')
    setTimeout(() => dispatch({ type: beat.type === 'final' ? 'FINAL' : 'CHOOSE', index }), CHOICE_MS)
  }

  useKeys((e) => {
    // 영상 컷(clip)은 Space로 넘어가지 않는다. Enter와 클릭으로만 넘긴다.
    if (e.code === 'Enter' || (e.code === 'Space' && beat.type !== 'clip')) advance()
    if (e.key === 'ArrowLeft' || e.key === 'Backspace') dispatch({ type: 'BACK' })
    // S키: 어드민용 — adapter 엔딩으로 바로 이동
    if (e.code === 'KeyS') {
      dispatch({ type: 'JUMP_ENDING', key: 'adapter' })
    }
    const i = Number(e.key) - 1
    if ((beat.type === 'choice' || beat.type === 'final') && !waiting && beat.options[i]) pick(i)
  })

  // HQ 카드 비트는 카드가 떴다가 사라지면 저절로 넘어간다. 계속하기 버튼은 다음 자막부터 보인다.
  useEffect(() => {
    if (!beat.hud) return
    const t = setTimeout(() => dispatch({ type: 'NEXT' }), HUD_AUTO)
    return () => clearTimeout(t)
  }, [state.idx])

  // 컷만 잠깐 보여 주는 비트는 정해진 시간 뒤 저절로 넘어간다.
  useEffect(() => {
    if (beat.type !== 'cut') return
    const t = setTimeout(() => dispatch({ type: 'NEXT' }), beat.ms ?? 700)
    return () => clearTimeout(t)
  }, [state.idx])

  const isFinal = beat.type === 'final'
  return (
    <div className="film" onClick={beat.type === 'clip' ? advance : undefined}>
      <Photo name={beat.img} overlay={scan && <Scanner key={state.idx} {...scan} p={scanP} done={scanned} onDown={startScan} />}
        vid={beat.vid} onVidEnd={beat.type === 'clip' ? () => setTimeout(() => dispatch({ type: 'NEXT' }), 600) : undefined} />
      {/* 배경 영상(beat.vid)은 Photo의 컷 층 안에서 그린다(다음 컷으로 넘어갈 때 마지막 장면을 유지) */}
      {/* 최종 선택(Figma 3372:924): 컷을 흐리고 아래로 어두워지는 막을 덮은 뒤, 가운데에 Fin.과 선택지 두 개를 나란히 둔다 */}
      {isFinal && <img className="final-shade" src={`${BASE}ui/final-shade.png`} alt="" />}
      <ChapterTag chapter={beat.chapter} />

      {beat.hud && <Hud key={state.idx} {...beat.hud} sound={beat.sfx} />}
      {(beat.type === 'call' || beat.call) && <CallCard key="call" beat={beat} idx={state.idx} dispatch={dispatch} />}
      {(beat.type === 'choice' || isFinal) && !waiting && <Options key={state.idx} final={isFinal} at={beat.at} options={beat.options} chosen={chosen} onPick={pick} />}

      {/* 지시문(내레이션) 형태의 선택 질문은 자막으로 띄우지 않고 화면(컷)으로 보여 준다 */}
      {!isFinal && (passive || beat.prompt?.type === 'line') && (
        <footer className={`caption-bar ${beat.hud ? 'no-text' : ''}`}>
          <Caption key={state.idx} item={passive ? beat : beat.prompt} typing={passive ? typing : null} />
          {(passive || waiting) && (
            <div className="caption-actions">
              {/* 스캐너 비트에는 버튼을 두지 않는다. 컷 위의 깜빡이는 원이 누를 곳을 알린다(Space·Enter를 누르고 있어도 스캔된다). */}
              {!scan && !beat.hud && <ContinueButton on={pressed === 'next'} onClick={advance} />}
            </div>
          )}
        </footer>
      )}
    </div>
  )
}

/* ───────── 클로이의 전화 (Figma 3233:1078 수신 · 3233:1089 밀어서 받기 · 3233:1100 통화 중)
   피그마 프레임(162×190)을 화면 폭에 맞춰 3.549배로 키운 크기다. */

const CALL = `${BASE}ui/call/`
// 받기 버튼을 막대의 이 비율 이상 밀면 전화를 받는다.
const ANSWER_AT = 0.8

function CallCard({ beat, idx, dispatch }) {
  const [answered, setAnswered] = useState(false)
  const [drag, setDrag] = useState(0) // 받기 버튼 위치 0~1
  const [dragging, setDragging] = useState(false)
  const [since, setSince] = useState(null) // 통화 시작 시각
  const [cue, setCue] = useState(null) // 통화 영상 자막
  const [, tick] = useState(0)
  const track = useRef(null)
  const start = useRef(null)
  const on = answered || beat.call === 'on'

  // 전화 비트로 (다시) 들어오면 처음 상태로 돌린다.
  useEffect(() => {
    if (beat.type !== 'call') return
    setAnswered(false); setDrag(0); setSince(null)
  }, [idx])
  // 통화 시간
  useEffect(() => {
    if (!on) return
    setSince((t) => t ?? performance.now())
    const id = setInterval(() => tick((n) => n + 1), 500)
    return () => clearInterval(id)
  }, [on])

  const answer = () => {
    if (answered || beat.type !== 'call') return
    setAnswered(true)
    setDrag(1)
    setVib(null)
    sfx('call-connect')
    setTimeout(() => dispatch({ type: 'NEXT' }), 700)
  }
  useKeys((e) => {
    if (e.code === 'Space' || e.code === 'Enter' || e.key === 'ArrowRight') answer()
  })

  // 받기 버튼 끌기. 놓았을 때 ANSWER_AT을 넘었으면 받고, 아니면 제자리로 돌아간다.
  const max = () => {
    const el = track.current
    const knob = el.firstElementChild
    const pad = parseFloat(getComputedStyle(el).paddingLeft)
    return el.clientWidth - pad * 2 - knob.offsetWidth
  }
  const onDown = (e) => {
    if (answered) return
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    start.current = e.clientX
    setDragging(true)
  }
  const onMove = (e) => {
    if (!dragging) return
    // 무대가 축소되어 있으므로 화면 거리를 무대 거리로 바꾼다.
    const scale = track.current.getBoundingClientRect().width / track.current.offsetWidth
    setDrag(Math.min(1, Math.max(0, (e.clientX - start.current) / scale / max())))
  }
  const onUp = () => {
    if (!dragging) return
    setDragging(false)
    if (drag >= ANSWER_AT) answer()
    else setDrag(0)
  }

  const secs = since ? Math.floor((performance.now() - since) / 1000) : 0
  const time = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`
  return (
    <>
    {beat.type === 'callvid' && cue && (
      <div className="video-cue">
        <p className="ko">{cue.text.split('\n').map((l, i) => <span key={i}>{l}</span>)}</p>
      </div>
    )}
    <div className={`call-card ${on ? 'on' : 'ring'}`}>
      {on && beat.callVid
        ? <CallVideo key="callvid" src={beat.callVid} play={beat.type === 'callvid'} cues={beat.cues} onCue={setCue} onEnd={() => dispatch({ type: 'NEXT' })}
            fallback={<img className="call-face" src={`${CALL}chloe.png`} alt="" />} />
        : <img className="call-face" src={`${CALL}chloe.png`} alt="" />}
      <div className="call-shade" />
      {/* 받기 전에는 이름과 '전화 거는 중', 통화 중에는 통화 시간만 작게 보인다 */}
      <div className="call-name">
        {!on && <p>Chloe</p>}
        <p className="call-status">{on ? time : 'calling...'}</p>
      </div>
      {!on || (answered && beat.type === 'call') ? (
        <div className="call-track" ref={track} style={{ '--p': drag }}>
          <button
            className={`call-knob ${dragging ? 'dragging' : ''}`}
            style={{ transform: `translateX(calc(var(--p) * var(--max)))` }}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
            onClick={(e) => e.stopPropagation()}
            aria-label="전화 받기"
          >
            <img src={`${CALL}call-answer.svg`} alt="" />
          </button>
          <span className="call-hint">slide to answer</span>
        </div>
      ) : (
        <div className="call-actions">
          <span className="call-btn small"><img src={`${CALL}volume-up.svg`} alt="" /></span>
          <span className="call-btn end"><img src={`${CALL}call-end.svg`} alt="" /></span>
          <span className="call-btn small"><img src={`${CALL}mic-off.svg`} alt="" /></span>
        </div>
      )}
    </div>
    </>
  )
}

// 배경이 투명한 영상은 브라우저마다 형식이 다르다. 사파리는 애플 형식(HEVC), 그 밖은 웹엠(VP9).
const SAFARI = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent)
const alphaVideo = (base) => `${BASE}${base}${SAFARI ? '-hevc.mp4' : '.webm'}`

// 통화 카드 속 클로이 영상. play일 때 재생하며 자막을 알리고, 끝나면 onEnd.
// 이어지는 통화 대사에서는 마지막 장면에 멈춰 둔다.
// 영상이 바뀔 때는 영상마다 층을 따로 두고, 새 영상이 첫 장면을 그리면 0.35초 동안 겹쳐 바꾼다(빈 화면·튐 방지).
// 첫 영상이 준비되기 전까지는 통화 사진(fallback)을 그대로 둔다.
function CallVideo({ src, play, cues, onCue, onEnd, fallback }) {
  const [layers, setLayers] = useState([src])
  const [ready, setReady] = useState(false)
  useEffect(() => { setLayers((l) => (l[l.length - 1] === src ? l : [...l.filter((s) => s !== src), src].slice(-2))) }, [src])
  const shown = (s) => {
    setReady(true)
    setTimeout(() => setLayers((l) => (l.includes(s) ? [s] : l)), 400)
  }
  return (
    <>
      {!ready && fallback}
      {layers.map((s) => (
        <CallVideoLayer key={s} src={s} active={s === src} play={play && s === src} cues={s === src ? cues : null}
          onCue={onCue} onEnd={onEnd} onShown={() => shown(s)} />
      ))}
    </>
  )
}

function CallVideoLayer({ src, active, play, cues: cueList, onCue, onEnd, onShown }) {
  const ref = useRef(null)
  const cues = useRef([])
  const [shown, setShown] = useState(false)
  cues.current = cueList ?? []
  const show = () => { if (active && !shown) { setShown(true); onShown() } }
  useEffect(() => {
    if (!active) return
    const v = ref.current
    if (!play) {
      onCue(null)
      const toEnd = () => { v.pause(); if (isFinite(v.duration)) v.currentTime = Math.max(0, v.duration - 0.05) }
      if (v.readyState >= 1) toEnd(); else v.addEventListener('loadedmetadata', toEnd, { once: true })
      return
    }
    v.currentTime = 0
    v.muted = isMuted()
    v.play().catch(() => { v.muted = true; v.play().catch(() => {}) })
    let raf = 0
    const tick = () => {
      const t = v.currentTime
      onCue(cues.current.find((c) => t >= c.at && t < c.to) ?? null)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [play, active])
  return (
    <video ref={ref} className={`call-face call-vid ${shown ? 'in' : ''}`} src={alphaVideo(src)} playsInline preload="auto"
      onPlaying={show} onSeeked={show}
      onEnded={() => { if (play) setTimeout(onEnd, 500) }} />
  )
}

// 우측 선택지. 반투명 박스에 번호와 문장을 둔다.
// at: [left, top, side] — 인물을 가리지 않는 자리(1920×1080 기준). side는 선택지가 인물의 어느 쪽에 있는지('left'·'right')로,
// 인물 쪽에서 작게 튀어나오듯 등장한다. at이 없으면 기존 자리(오른쪽)에 뜬다.
function Options({ options, onPick, chosen = null, final = false, at = null }) {
  const [hover, setHover] = useState(null)
  const style = at ? { left: at[0], top: at[1], '--from': at[2] === 'left' ? '28px' : '-28px' } : undefined
  return (
    <div className={`options ${final ? 'final' : ''} ${at ? 'placed' : ''} ${chosen !== null ? 'picked' : ''} ${final && hover !== null ? 'has-hover' : ''}`} style={style}>
      {final && <p className="fin">Final Choice</p>}
      <div className="options-list">
        {options.map((o, i) => (
          <button key={i}
            className={`option ${chosen === i ? 'on' : ''} ${final && hover === i ? 'hovered' : ''} ${final && hover !== null && hover !== i ? 'dimmed' : ''}`}
            onClick={(e) => { e.stopPropagation(); origin(e); onPick(i) }}
            onPointerEnter={final ? () => setHover(i) : undefined}
            onPointerLeave={final ? () => setHover(null) : undefined}
          >
            <span className="num">{i + 1}</span>
            {final ? (
              <span className="txt-wrap">
                <span className="txt">{o.text}</span>
                {o.sub && <span className="sub">'{o.sub}'</span>}
              </span>
            ) : (
              <span className="txt">{o.text}</span>
            )}
          </button>
        ))}
      </div>
    </div>
  )
}

/* ───────── 엔딩 영상이 끝난 뒤의 질문 (Figma 2255) */

function After({ state, dispatch }) {
  const end = ENDINGS[state.final]
  const [pressed, press] = usePress()
  const next = () => press('next', () => dispatch({ type: 'NEXT' }))
  useEffect(() => {
    dispatch({ type: 'NEXT' })
  }, [])
  useKeys((e) => {
    if (e.code === 'Space' || e.code === 'Enter') next()
    if (e.key === 'ArrowLeft' || e.key === 'Backspace') dispatch({ type: 'BACK' })
  })
  return (
    <div className="after" onClick={next}>
      <Photo name={end.last} />
      <ChapterTag chapter={5} />
      <footer className="caption-bar after-bar">
        <p className="after-q">{end.question}</p>
      </footer>
    </div>
  )
}

/* ───────── 엔딩 크레딧 (Figma 3603:4214). 결말 영상 바로 뒤에 나온다.
   표지 영상 위에 딤이 깔리고, 크레딧 한 줄기가 화면 아래에서 올라온다. 위아래 끝에서는 서서히 흐려진다.
   마지막 구획(Thanks to)이 화면 가운데에 멈추면 나머지는 사라지고, 그 구획만 크게 커졌다가 사라진 뒤 내 루트로 넘어간다.
   시간 배분은 styles.css의 .credits-* 애니메이션에 있다. */

// 인터뷰 참여자 14명(Figma 3603:4626의 13명에 박도울 추가). 다섯 명씩 끊어 5·5·4로 세 줄에 놓는다.
const INTERVIEWEES = ['홍진하', '배다빈', '권소정', '이유리', '이상연', '신채연', '김민주', '조자영', '정윤서', '박재우', '임기주', '이경훈', '윤소연', '박도울']
const PRODUCERS = [['정아린', 'Arin Jung'], ['권지민', 'Jimin Kwon'], ['윤유빈', 'Yubin Yoon'], ['이민석', 'Minsuk Lee'], ['조효진', 'Hyojin Jo']]

function CreditGroup({ title, rows, children, className = '', onAnimationEnd }) {
  return (
    <section className={`credits-group ${className}`} onAnimationEnd={onAnimationEnd}>
      <h2>{title}</h2>
      <div className="credits-rows">
        {rows?.map(([ko, en]) => <p key={ko}><span>{ko}</span>{en && <em>{en}</em>}</p>)}
        {children}
      </div>
    </section>
  )
}

function Credits({ dispatch }) {
  const done = useRef(false)
  const next = () => {
    if (done.current) return
    done.current = true
    dispatch({ type: 'NEXT' })
  }
  useKeys((e) => {
    // 엔딩 크레딧도 영상과 같이 Space로는 넘어가지 않는다.
    if (e.code === 'Enter') next()
    if (e.key === 'Escape' || e.key === 'ArrowLeft' || e.key === 'Backspace') dispatch({ type: 'BACK' })
  })
  const cast = [[NAME, 'Player'], ...['나인', '클로이', '줄리안', '재이'].map((k) => [k, WHO_EN[k]])]
  return (
    <div className="credits" onClick={next}>
      <video className="credits-video" src={`${BASE}ui/title.mp4`} poster={`${BASE}ui/title.jpg`} autoPlay loop muted playsInline />
      <div className="credits-dim" />
      <ChapterTag chapter={7} />
      <div className="credits-window">
      <div className="credits-roll">
        <header className="credits-head">
          <h1>Human Quotient</h1>
          <p>우리는 얼마나 인간다운가요?</p>
        </header>
        <div className="credits-groups">
          <CreditGroup title="Character" rows={cast} />
          <CreditGroup title="Producer" rows={PRODUCERS} />
          <CreditGroup title="Interviewee">
            {[0, 5, 10].map((k) => (
              <div className="credits-names" key={k}>
                {INTERVIEWEES.slice(k, k + 5).map((n, i) => <span key={i}>{n}</span>)}
              </div>
            ))}
          </CreditGroup>
          <CreditGroup title="AI Workshop (2)" rows={[['R725']]} />
          <CreditGroup title="Thanks to" rows={[['김혜수', 'Advisor']]} className="credits-final"
            onAnimationEnd={(e) => { if (e.target === e.currentTarget) next() }} />
        </div>
      </div>
      </div>
    </div>
  )
}

/* ───────── 결과 화면 (Figma 2262). 이어서 엔딩 영상이 나온다. */

function ResultBack({ end }) {
  const ps = end.portraitStyle
  return (
    <>
      <div className="result-photo-wrap" style={ps ? { width: ps.width, height: ps.height, left: ps.left, top: ps.top } : undefined}>
        <img className="result-photo" src={`${BASE}ending/${end.portrait}.jpg`} alt="" />
      </div>
      <div className="result-tint" />
      <div className="result-fade" />
    </>
  )
}

const resultVars = (end) => ({ '--tint': end.tint, '--base': end.base, '--base-t': end.base.replace('rgb(', 'rgba(').replace(')', ',0)') })

function Result({ state, dispatch }) {
  const [pressed, press] = usePress()
  const end = ENDINGS[state.final]
  const next = () => press('next', () => dispatch({ type: 'NEXT' }))
  useKeys((e) => {
    if (e.key === 'Escape' || e.key === 'ArrowLeft' || e.key === 'Backspace') dispatch({ type: 'BACK' })
    if (e.code === 'Space' || e.code === 'Enter') next()
  })
  return (
    <div className="result" style={resultVars(end)}>
      <ResultBack end={end} />
      <ChapterTag chapter={5} />
      <footer className="caption-bar result-bar">
        <div className="result-text">
          <h1>{end.name}</h1>
          <p>{end.desc}</p>
        </div>
        <ContinueButton on={pressed === 'next'} onClick={next} />
      </footer>
    </div>
  )
}

/* ───────── 엔딩 영상 뒤: 내 루트(나의 선택 → 분기 트리) → 다른 결말 보기 (2263~2266)
   다른 결말 영상을 보고 돌아온 경우(state.replay)에는 내 루트를 건너뛰고 결말 카드부터 연다.
   내 루트는 방금 본 결말(final)이 아니라 내가 고른 결말(mine)을 기준으로 그린다. */

function Recap({ state, dispatch, asked, composing, onOpinion }) {
  const [view, setView] = useState(state.replay ? 'cards' : 'choices')
  // 나의 선택에서 계속하기를 누르면 분기 트리(내 루트)가 나오기 전에 의견 작성 창을 바로 띄운다 (Figma 3597:1723). 플레이마다 한 번만.
  // 창을 닫거나 글을 남기면 그때 분기 트리로 넘어간다. 이미 창을 본 플레이에서는 바로 넘어간다.
  const [pending, setPending] = useState(false)
  const toBranches = () => {
    if (composing) return
    if (asked) return setView('branches')
    setPending(true)
    onOpinion()
  }
  useEffect(() => {
    if (pending && !composing) { setPending(false); setView('branches') }
  }, [pending, composing])
  const mine = { ...state, final: state.mine ?? state.final }
  const end = ENDINGS[mine.final]
  useKeys((e) => {
    // 의견 작성 창이 떠 있는 동안에는 뒤 화면을 움직이지 않는다.
    if (composing) return
    if (e.key === 'Escape' || e.key === 'ArrowLeft' || e.key === 'Backspace') {
      if (view === 'cards') setView('branches')
      else if (view === 'branches') setView('choices')
      else dispatch({ type: 'BACK' })
    }
  })
  if (view === 'cards') return <Cards state={state} dispatch={dispatch} />
  return (
    <div className="result" style={resultVars(end)}>
      <ResultBack end={end} />
      <div className="mychoices">
        <div className="mychoices-overlay" />
        <ChapterTag chapter={6} />
        <div className="mychoices-slider" style={{ transform: view === 'branches' ? 'translateX(-1920px)' : undefined }}>
          <div className="mychoices-page"><Choices state={mine} sliding={view === 'branches'} onNext={toBranches} /></div>
          <div className="mychoices-page"><BranchTree state={mine} dispatch={dispatch} onRestart={() => dispatch({ type: 'RESTART' })} onCards={() => setView('cards')} /></div>
        </div>
      </div>
    </div>
  )
}

/* ───────── 나의 선택 (Figma 3098-2322) — 8개의 분기 선택을 4×2 카드로 보여 준다 */

function Choices({ state, sliding, onNext }) {
  const end = ENDINGS[state.final]
  const [pressed, press] = usePress()
  const go = () => press('next', onNext)
  useKeys((e) => {
    if (e.code === 'Space' || e.code === 'Enter') go()
  })
  // 선택 8개(c1~c8)를 모두 표시한다. 최종 선택(final)은 제외.
  // 발표용 판에서 묻지 않은 선택(③·⑤·⑧)은 고른 쪽 표시 없이 카드만 나온다.
  const picks = Object.keys(CHOICE_MAP).map((id) => state.picks.find((p) => p.id === id) ?? { id })
  return (
    <div className="choices">
      <p className="choices-step">{'STEP 1  ·  8번의 선택'}</p>
      <div className="choices-grid">
        {picks.map((pick, i) => {
          const beat = CHOICE_MAP[pick.id]
          if (!beat) return null
          const label = CHOICE_LABELS[pick.id]
          const num = String(i + 1).padStart(2, '0')
          return (
            <div className="choice-card" key={pick.id}>
              <div className="choice-media">
                <img src={cut(beat.img || 'p-fog')} alt="" />
                <div className="choice-shade" />
                <span className="choice-label"><span className="choice-label-num">{num}</span><span className="choice-label-name">{label}</span></span>
              </div>
              <div className="choice-options">
                {beat.options.map((opt, j) => {
                  const selected = opt.text === pick.text
                  return (
                    <div className={`choice-opt ${selected ? 'selected' : ''}`} key={j}>
                      <span className="choice-opt-text">{opt.text}</span>
                      <span className="choice-opt-sign">{opt.sign > 0 ? '+1' : '−1'}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
      <footer className="caption-bar choices-bar" style={sliding ? { opacity: 0, transition: 'opacity 0.3s ease' } : { transition: 'opacity 0.3s ease' }}>
        <ContinueButton on={pressed === 'next'} onClick={go} />
      </footer>
    </div>
  )
}

/* ───────── STEP 2+3 결말 분기 트리 (Figma 471:206) */

const FINAL_CHOICES = [
  { key: 'adapter', text: 'HQ를 높이기 위해 시도한다', route: 'A' },
  { key: 'insurgent', text: '돌아선다', route: 'A' },
  { key: 'zealot', text: '어떻게든 들어간다', route: 'B' },
  { key: 'outlier', text: 'HQ 제도에 회의를 느낀다', route: 'B' },
]

function BranchTree({ state, dispatch, onRestart, onCards }) {
  const end = ENDINGS[state.final]
  const [pressed, press] = usePress()
  const isA = state.route === 'A'
  useKeys((e) => {
    if (e.code === 'Space' || e.code === 'Enter') press('cards', onCards)
  })
  const choiceY = [238, 427, 603, 772]
  const endingY = [206, 395, 571, 740]
  return (
    <div className="branches">
      <div className="branches-content">

      {/* 컬럼 헤더 */}
      <p className="branches-step" style={{ left: 395, top: 152 }}>{'STEP 2  ·  AI 축 판정'}</p>
      <p className="branches-step" style={{ left: 1017, top: 152 }}>{'STEP 3  ·  마지막 선택'}</p>
      <p className="branches-step" style={{ left: 1477, top: 152 }}>결말</p>

      {/* SVG 연결선 */}
      <svg className="branches-paths" viewBox="0 0 1920 1080" fill="none">
        {/* 왼쪽: 중앙 → 분기+ */}
        <path d="M0 536 H200 V313 H395" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="1" />
        <path d="M0 536 H200 V313 H395" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="2" style={{ opacity: isA ? 1 : 0 }} />
        {/* 왼쪽: 중앙 → 분기- */}
        <path d="M0 536 H200 V716 H395" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="1" />
        <path d="M0 536 H200 V716 H395" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="2" style={{ opacity: isA ? 0 : 1 }} />
        {/* 중간: 분기+ → 선택1,2 */}
        <path d="M817 313 H917 V266 H1017" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="1" />
        <path d="M817 313 H917 V266 H1017" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="2" style={{ opacity: state.final === 'adapter' ? 1 : 0 }} />
        <path d="M817 313 H917 V455 H1017" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="1" />
        <path d="M817 313 H917 V455 H1017" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="2" style={{ opacity: state.final === 'insurgent' ? 1 : 0 }} />
        {/* 중간: 분기- → 선택3,4 */}
        <path d="M817 716 H917 V631 H1017" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="1" />
        <path d="M817 716 H917 V631 H1017" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="2" style={{ opacity: state.final === 'zealot' ? 1 : 0 }} />
        <path d="M817 716 H917 V800 H1017" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="1" />
        <path d="M817 716 H917 V800 H1017" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="2" style={{ opacity: state.final === 'outlier' ? 1 : 0 }} />
        {/* 오른쪽: 수평 연결선 (초상화 중심 y = endingY + 60) */}
        {ENDING_ORDER.map((k, i) => {
          const cy = endingY[i] + 60
          return (
            <React.Fragment key={k}>
              <line x1={1357} y1={cy} x2={1477} y2={cy} stroke="rgba(255,255,255,0.15)" strokeWidth="1" />
              <line x1={1357} y1={cy} x2={1477} y2={cy} stroke="rgba(255,255,255,0.4)" strokeWidth="2" style={{ opacity: state.final === k ? 1 : 0 }} />
            </React.Fragment>
          )
        })}
      </svg>

      {/* 분기+ (AI 인정) */}
      <div className="branch-group" style={{ top: 194, opacity: isA ? 1 : 0.38 }}>
        <div className="branch-label">
          <span className="branch-axis" style={{ color: isA ? '#adeaed' : 'rgba(255,255,255,0.6)' }}>AI 축 합계 +</span>
          <span className="branch-name">AI를 인정한 사람들</span>
        </div>
        <div className="branch-scene"><img src={cut('s4-jin-a')} alt="" /></div>
      </div>

      {/* 분기- (AI 거부) */}
      <div className="branch-group" style={{ top: 547, opacity: isA ? 0.38 : 1 }}>
        <div className="branch-label">
          <span className="branch-axis" style={{ color: isA ? 'rgba(255,255,255,0.6)' : '#adeaed' }}>AI 축 합계 −</span>
          <span className="branch-name">AI를 거부한 사람들</span>
        </div>
        <div className="branch-scene"><img src={cut('s4-julian-b')} alt="" /></div>
      </div>

      {/* STEP 3: 마지막 선택 4개 */}
      {FINAL_CHOICES.map((c, i) => {
        const isMine = c.key === state.final
        return (
          <div key={c.key} className={`branch-choice ${isMine ? 'mine' : ''}`} style={{ top: choiceY[i] }}>
            <span>{c.text}</span>
          </div>
        )
      })}

      {/* 결말 4개 */}
      {ENDING_ORDER.map((k, i) => {
        const e = ENDINGS[k]
        const isMine = k === state.final
        return (
          <div key={k} className="branch-ending" style={{ top: endingY[i], opacity: isMine ? 1 : 0.3 }}>
            {/* 내 결말의 썸네일만 결말 카드와 같은 색(e.card)을 띠고, 나머지는 흰 바탕의 흑백으로 둔다 */}
            <div className="branch-portrait" style={isMine ? { background: e.card } : undefined}>
              <div style={e.photoGradientOpen ? undefined : { mixBlendMode: 'luminosity', overflow: 'hidden', position: 'absolute', inset: 0 }}>
                {e.photoGradientOpen && <div style={{ position: 'absolute', inset: 0, mixBlendMode: 'luminosity', backgroundImage: e.photoGradient }} />}
                <img src={`${BASE}ending/${e.cardPortrait || e.portrait}.jpg`} alt="" style={e.photoGradientOpen ? { mixBlendMode: 'luminosity', objectFit: 'cover', objectPosition: 'bottom', width: '100%', height: '100%' } : undefined} />
              </div>
            </div>
            <span className="branch-ending-name" style={{ color: isMine ? '#adeaed' : '#fff' }}>{e.name}</span>
          </div>
        )
      })}

      {/* 하단 바 */}
      <footer className="caption-bar branches-bar">
        <div className="branch-result-line">
          <span>이 선택들이 당신을</span>
          <span className="branch-result-name">{end.name}</span>
          <span>로 이끌었습니다.</span>
        </div>
        <div className="branch-buttons">
          {/* 끝내기. 누르면 웹사이트의 첫 페이지로 돌아간다. */}
          <button className={`continue ${pressed === 'restart' ? 'on' : ''}`} onClick={(e) => { origin(e); press('restart', onRestart) }}><span className="en">The end.</span></button>
          <button className={`continue ${pressed === 'cards' ? 'on' : ''}`} onClick={(e) => { origin(e); press('cards', onCards) }}><span>다른 결말 보기</span></button>
        </div>
      </footer>
      </div>
    </div>
  )
}

// 카드별 이미지 초점 위치 (objectPosition)
const CARD_POS = {
  adapter: '48% 30%',
  insurgent: '55% 45%',
  zealot: '58% 35%',
  outlier: '42% 28%',
}
// 네 결말 카드. 누른 카드가 넓게 펼쳐지고, 내가 고른 결말에는 '내가 선택한 엔딩'이 붙는다.
// 다른 결말을 펼친 상태에서 '이 엔딩 보기'를 누르면 그 결말 영상부터 재생한다.
function Cards({ state, dispatch }) {
  const [open, setOpen] = useState(state.final)
  const [pressed, press] = usePress()
  useKeys((e) => {
    const k = ENDING_ORDER[Number(e.key) - 1]
    if (k) setOpen(k)
  })
  return (
    <div className="cards">
      {ENDING_ORDER.map((k) => {
        const end = ENDINGS[k]
        const on = open === k
        const pos = CARD_POS[k] || 'center center'
        // 열린 카드: fade 배열에서 그라데이션 조립 [시작색, ...중간색, 시작위치]
        const openFade = (() => {
          const a = [...end.fade]; const p = a.pop()
          return `linear-gradient(180deg, ${a[0]} ${p}, ${a.slice(1).join(', ')})`
        })()
        // 펼친(선택된) 카드만 색을 띠고, 접힌 카드는 어둡게 가라앉는다(Figma 카드 디자인 그대로).
        const lit = on
        return (
          <div
            key={k}
            className={`card ${on ? 'open' : ''}`}
            style={{ background: lit ? '#0c0e12' : (end.dim || '#0c0e12') }}
            onClick={() => setOpen(k)}
          >
            <div className="card-photo-wrap">
            <div className="card-photo" style={lit ? undefined : { mixBlendMode: 'luminosity', opacity: 0.65 }}>
              <img src={`${BASE}ending/${end.portrait}.jpg`} alt=""
                style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos }}
              />
            </div>
            </div>
            <div className="card-fade" style={{ backgroundImage: lit
              ? openFade
              : `linear-gradient(180deg, transparent 20%, rgba(12,14,18,0.4) 50%, ${end.dim || '#0c0e12'} 85%)`
            }} />
            {on ? (
              <div className="card-head">
                {k === state.mine ? (
                  <span className="continue static"><span>내가 선택한 엔딩</span></span>
                ) : (
                  <button
                    className={`continue ${pressed === k ? 'on' : ''}`}
                    onClick={(e) => { e.stopPropagation(); origin(e); press(k, () => dispatch({ type: 'REPLAY', key: k })) }}
                  >
                    <span>이 엔딩 보기</span>
                  </button>
                )}
                <div className="card-text">
                  <h2>{end.name}</h2>
                  <p>{end.desc}</p>
                </div>
              </div>
            ) : (
              <div className="card-label">
                <h3>{end.name}</h3>
                <i />
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

/* ───────── 커서: 흰 원, 아래 화면의 색을 반전한다 (Figma Ellipse 6, mix-blend-mode: difference) */

function Cursor({ scale, minX = 0 }) {
  const [pos, setPos] = useState(null)
  const [down, setDown] = useState(false)
  const [hot, setHot] = useState(false)
  useEffect(() => {
    // 랜딩에서 누를 수 있는 것 위에 오면 커서가 커진다(hot).
    const HOT = '.why button, .why a, .why-survey-dots i'
    const move = (e) => { setPos({ x: e.clientX, y: e.clientY }); setHot(!!e.target.closest?.(HOT)) }
    const leave = () => setPos(null)
    const press = () => setDown(true)
    const release = () => setDown(false)
    window.addEventListener('pointermove', move)
    document.documentElement.addEventListener('pointerleave', leave)
    window.addEventListener('pointerdown', press)
    window.addEventListener('pointerup', release)
    return () => {
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', leave)
      window.removeEventListener('pointerdown', press)
      window.removeEventListener('pointerup', release)
    }
  }, [])
  if (!pos || pos.x < minX) return null
  const size = 58 * scale // SVG 82px 기준 원 58px → 표시 원 약 41px
  return (
    <img
      className={`cursor ${down ? 'down' : ''} ${hot ? 'hot' : ''}`}
      src={`${BASE}ui/cursor.svg`}
      alt=""
      width="82"
      height="82"
      style={{ width: size, height: size, left: pos.x - size / 2, top: pos.y - size / 2 }}
    />
  )
}
