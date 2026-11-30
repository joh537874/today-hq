// 시작 화면. '이 게임이 만들어진 이유'를 위에서 아래로 읽는 긴 페이지다(Figma 3461:1092).
// 1920px 너비의 무대 안에서 세로로 스크롤한다. 맨 위 히어로에 표지 영상이 깔린다.
import { useEffect, useRef, useState } from 'react'
import HeroDepth from './HeroDepth.jsx'
import Footer from './Footer.jsx'

const BASE = import.meta.env.BASE_URL
const img = (name) => `${BASE}why/${name}`
const PLAY_NOW_COVER = `${BASE}ui/play-now-cover.jpg`
const PLAY_NOW_TITLE_MS = 2500
// 표지 영상 재생 속도. 1이 원래 속도이며, 0.6이면 한 번 왕복에 약 20초가 걸린다.
const TITLE_RATE = 0.6
// 장면 맞춤. 구획 하나를 화면 높이의 배수로 맞춰, 스페이스바 한 번에 정확히 한 화면씩 넘어가게 한다.
// SCENE_FILL은 사진·영상이 화면을 채우는 구획으로, 높이만 한 화면에 맞춘다(styles.css .why-scene-fill).
// 나머지 구획은 글 묶음을 화면 가운데에 놓는다. SCENE_BREAKS에서 다음 화면으로 넘긴다.
// 트레일러에 쓰는 구간(초). 프롤로그 영상에서 클로이가 길을 걷는 한 컷이다. 앞은 횡단보도 컷, 뒤는 남자가 들어오는 컷이다.
const TRAILER_CLIP = [13.2, 18.3]
const SCENE_FILL = '.why-hero, .why-prologue-scene, .why-kronos, .why-mirror, .why-world-pin, .why-ending-accordion, .why-cta'
const SCENE_BREAKS = '.why-case-twins, .why-humanity, .why-research-articles'

function ResearchIntro({ eyebrow = '', title, children }) {
  return (
    <header className="why-research-intro" data-rv=".why-prologue-head > *, :scope > p">
      <div className="why-prologue-head">
        {eyebrow && <span>{eyebrow}</span>}
        <h2>{title}</h2>
      </div>
      <p>{children}</p>
    </header>
  )
}

const FILM_CASES = [
  ['portfolio-case-1.png', '미키 17 (2025)'],
  ['portfolio-case-2-featured.png', '짱구는 못말려 로봇아빠의 역습(2014)'],
  ['portfolio-case-3-featured.png', '블랙 미러: 돌아올게 (2013)'],
]

const PHILOSOPHERS = [
  ['parfit', '데릭 파핏', '기억과 성격 등 심리적 연속성이\n이어진다면, 그 존재는\n나와 연결되어 있다.'],
  ['chalmers', '데이비드 채머스', '뇌의 기능적 구조가 이어진다면,\n의식도 이어질 수 있다.'],
  ['searle', '존 설', '기호를 다루는 능력만으로는\n진정한 이해를 증명할 수 없다.'],
  ['olson', '에릭 올슨', '인간은 기억이나 의식이 아니라,\n생물학적 유기체로 존재한다.'],
]

const RESEARCH_ARTICLES = [
  ['harari', 'Yuval Noah Harari, “An Honest Conversation on AI and Humanity”, WEF Annual Meeting Davos, 2026', '단어를 순서대로 놓는 일이라면, AI는 이미 인간을 앞선다.', '2026년 다보스 포럼에서 역사학자 유발 하라리는 인간을 ‘생각하는 존재’로 정의해 온 관점에 주목했다. 그는 언어를 다루는 능력에서 AI가 인간을 앞서게 된다면, 인간의 정체성도 흔들릴 수 있다고 경고했다.'],
  ['anthropic', 'Anthropic, Emotion Concepts and Their Function in a Large Language Model, 2026', 'Claude 내부에서 발견된 171가지 감정 관련 패턴', 'Anthropic 연구진은 Claude 내부에서 행복과 절망 등 감정 개념에 대응하는 신경 패턴 171가지를 확인했다. 이 패턴들은 모델의 응답과 선택에도 영향을 미쳤다. 다만 감정 패턴이 발견됐다는 사실이 AI가 감정을 실제로 경험한다는 뜻은 아니다.'],
]

// 네 결말(Figma 3717:2557의 순서). 사진 파일 이름은 결말 이름과 같다.
const ENDINGS = [
  ['ending-adapter-wide.jpg', 'E-03', 'AI 수용 · HQ 수용', 'The Adapter', 'AI와 공존하며, 기준에 맞춰 스스로를 바꿔 가는 사람.'],
  ['ending-insurgent-wide.jpg', 'E-02', 'AI 수용 · HQ 거부', 'The Insurgent', '인간을 규정하는 기준 자체를 무너뜨리려는 사람.'],
  ['ending-zealot-wide.jpg', 'E-01', 'AI 배척 · HQ 맹신', 'The Zealot', 'HQ를 신앙처럼 따르며, AI를 지워야 할 존재로 여기는 사람.'],
  ['ending-outlier-wide.jpg', 'E-04', 'AI 배척 · HQ 거부', 'The Outlier', '기준 바깥으로 밀려나, 점수 없이 살아가는 사람.'],
]

export default function Landing({ onStart, onSkip, onCommunity, onWorld, muted, onMute }) {
  const scroller = useRef(null)
  const prologue = useRef(null)
  const researchArticles = useRef(null)
  const philosophy = useRef(null)
  const kronos = useRef(null)
  const kronosCopy = useRef(null)
  const trailer = useRef(null)
  const notes = useRef(null)
  const worldPin = useRef(null)
  useEffect(() => {
    const viewport = scroller.current
    const articles = researchArticles.current
    const update = () => {
      const bounds = viewport.getBoundingClientRect()
      const scene = prologue.current
      const stage = scene.firstElementChild
      const travel = scene.offsetHeight - stage.offsetHeight
      const progress = Math.max(0, Math.min(1, (viewport.scrollTop - scene.offsetTop) / Math.max(1, travel)))
      scene.style.setProperty('--prologue-progress', progress)
      const articleBounds = articles.getBoundingClientRect()
      const revealLine = bounds.bottom - Math.min(articleBounds.height, bounds.height) * 0.18
      articles.classList.toggle('visible', articleBounds.top <= revealLine)
      const philosophyBounds = philosophy.current.getBoundingClientRect()
      const philosophyRevealLine = bounds.bottom - Math.min(philosophyBounds.height, bounds.height) * 0.18
      philosophy.current.classList.toggle('visible', philosophyBounds.top <= philosophyRevealLine)
      kronosCopy.current.querySelectorAll('h2, p').forEach((element) => {
        const textBounds = element.getBoundingClientRect()
        const travel = Math.max(textBounds.height + 360, 520)
        const progress = Math.min(1, Math.max(0, (bounds.bottom - 100 - textBounds.top) / travel))
        element.style.setProperty('--scroll-reveal', progress)
      })
      // 세계관 글과 트레일러 묶음: 둘째 화면으로 넘어간 정도(0~1). 글이 위쪽 절반으로 올라가는 데 쓴다.
      const pin = worldPin.current
      pin.style.setProperty('--pin-p', Math.max(0, Math.min(1, (viewport.scrollTop - pin.offsetTop) / Math.max(1, viewport.clientHeight))).toFixed(4))
      const abilityGroups = notes.current.querySelector('.why-ability-groups')
      const threatChart = notes.current.querySelector('.why-threat-chart')
      const isInView = (element) => element.getBoundingClientRect().top <= bounds.bottom - 160
      abilityGroups.classList.toggle('visible', isInView(abilityGroups))
      threatChart.classList.toggle('visible', isInView(threatChart))
    }
    update()
    viewport.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      viewport.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])
  // 트레일러. 길을 걷는 장면(TRAILER_CLIP)을 제 속도로 되풀이한다. 화면에 보일 때만 재생하고, 들어올 때마다 처음부터 시작한다.
  // 스크롤 위치로 영상을 넘기던 방식은, 한 화면씩 멈추는 이동에서는 넘어가는 순간에만 움직여 끊겨 보였다.
  // 되돌아가는 자리는 잠깐 어둡게 가려(styles.css .why-trailer video.cut) 장면이 튀어 보이지 않게 한다.
  useEffect(() => {
    const video = trailer.current.querySelector('video')
    const [from, to] = TRAILER_CLIP
    let timer = 0
    const rewind = () => {
      video.classList.add('cut')
      timer = setTimeout(() => { video.currentTime = from; video.classList.remove('cut') }, 320)
    }
    const onTime = () => { if (video.currentTime >= to && !video.classList.contains('cut')) rewind() }
    const seen = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { video.currentTime = from; video.play().catch(() => {}) }
      else video.pause()
    }, { root: scroller.current, threshold: 0.25 })
    video.addEventListener('timeupdate', onTime)
    seen.observe(trailer.current)
    return () => { clearTimeout(timer); video.removeEventListener('timeupdate', onTime); seen.disconnect() }
  }, [])
  // 순차 등장. data-rv가 붙은 묶음이 화면에 들어오면 한 번만 in을 붙이고, 안의 항목이 --rv-i 순서대로 나타난다(styles.css .rv-item).
  // data-rv의 값은 항목을 고르는 선택자다. 비어 있으면 바로 아래 자식들이고, self이면 묶음 자신이 항목이다.
  // 철학자·연구 기사·크로노스·연구 노트 안쪽·트레일러는 위의 스크롤 연출이 맡으므로 여기서 다루지 않는다.
  useEffect(() => {
    const root = scroller.current
    const groups = [...root.querySelectorAll('[data-rv]')]
    groups.forEach((group) => {
      const pick = group.dataset.rv
      const items = pick === 'self' ? [group] : [...group.querySelectorAll(pick || ':scope > *')]
      items.forEach((item, i) => { item.classList.add('rv-item'); item.style.setProperty('--rv-i', i) })
      group.classList.add('rv')
    })
    const seen = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        entry.target.classList.add('in')
        // 등장이 끝난 뒤에 시작해야 하는 연출(영화 사례의 강조 순환)을 위해, 조금 뒤에 settled를 붙인다.
        setTimeout(() => entry.target.classList.add('settled'), 1500)
        seen.unobserve(entry.target)
      })
    }, { root, rootMargin: '0px 0px -12% 0px' })
    groups.forEach((group) => seen.observe(group))
    return () => seen.disconnect()
  }, [])
  // 손맛. 기존 연출 위에 얹는다: 커서를 따르는 시차, 버튼이 커서 쪽으로 끌리는 자석.
  // 값은 CSS 변수로만 넘기고 모양은 styles.css(.why 인터랙션)가 정한다. 움직임을 줄이도록 설정한 기기에서는 켜지 않는다.
  useEffect(() => {
    const root = scroller.current
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const hero = root.querySelector('.why-hero')
    let raf = 0
    const cur = { x: 0, y: 0 }, aim = { x: 0, y: 0 }
    let magnet = null
    const unit = () => root.getBoundingClientRect().width / root.offsetWidth   // 무대 배율(화면 px → 1920 기준 px)
    const frame = () => {
      cur.x += (aim.x - cur.x) * 0.08
      cur.y += (aim.y - cur.y) * 0.08
      root.style.setProperty('--mx', cur.x.toFixed(4))
      root.style.setProperty('--my', cur.y.toFixed(4))
      raf = Math.abs(aim.x - cur.x) + Math.abs(aim.y - cur.y) > 0.0005 ? requestAnimationFrame(frame) : 0
    }
    const release = (el) => { if (el) { el.style.removeProperty('--tx'); el.style.removeProperty('--ty') } }
    const onMove = (e) => {
      const b = root.getBoundingClientRect(), k = unit()
      aim.x = ((e.clientX - b.left) / b.width) * 2 - 1
      aim.y = ((e.clientY - b.top) / b.height) * 2 - 1
      if (!raf) raf = requestAnimationFrame(frame)
      // 자석: 버튼 안에서 커서 쪽으로 조금 끌려온다
      const m = e.target.closest?.('.why-playnow, .why-btn, .why-trailer-play')
      if (m !== magnet) { release(magnet); magnet = m }
      if (m) {
        const r = m.getBoundingClientRect()
        m.style.setProperty('--tx', `${((e.clientX - (r.left + r.width / 2)) / k) * 0.28}px`)
        m.style.setProperty('--ty', `${((e.clientY - (r.top + r.height / 2)) / k) * 0.36}px`)
      }
    }
    const onLeave = () => { aim.x = 0; aim.y = 0; if (!raf) raf = requestAnimationFrame(frame); release(magnet); magnet = null }
    const onScroll = () => {
      root.style.setProperty('--hero-p', Math.min(1, root.scrollTop / Math.max(1, hero.offsetHeight)).toFixed(4))
    }
    onScroll()
    root.addEventListener('pointermove', onMove)
    root.addEventListener('pointerleave', onLeave)
    root.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      root.removeEventListener('pointermove', onMove)
      root.removeEventListener('pointerleave', onLeave)
      root.removeEventListener('scroll', onScroll)
    }
  }, [])
  const [activeEnding, setActiveEnding] = useState(null)
  useEffect(() => {
    const cover = new Image()
    cover.src = PLAY_NOW_COVER
  }, [])
  const start = onStart
  const community = onCommunity
  // 상단 메뉴로 해당 챕터까지 부드럽게 내려간다.
  const go = (id) => { const el = document.getElementById(id)?.closest('.why-world-pin') ?? document.getElementById(id); if (el && scroller.current) scroller.current.scrollTo({ top: el.offsetTop, behavior: 'smooth' }) }
  // 장면 맞춤. 창 크기가 바뀌면 다시 잰다. 한 화면에 다 들어가지 않는 구획은 자식 단위로 나눠 화면을 더 쓴다.
  useEffect(() => {
    const el = scroller.current
    const layout = () => {
      const view = el.clientHeight
      el.style.setProperty('--scene-h', `${view}px`)
      // 마지막 구획(CTA)은 푸터 높이만큼 줄여, 마지막 화면에 푸터까지 함께 들어오게 한다(styles.css .why-cta.why-scene-fill).
      el.style.setProperty('--ft-h', `${el.querySelector(':scope > .ft')?.offsetHeight ?? 0}px`)
      // 위에 붙어 다니는 메뉴가 가리는 높이. 글 묶음은 메뉴 아래의 남은 높이(room) 안에서 가운데에 놓는다.
      const nav = el.querySelector('.why-nav-track')?.offsetHeight ?? 0
      const room = view - nav
      el.querySelectorAll(':scope > :not(.why-nav-track, .ft)').forEach((sec) => {
        if (sec.matches(SCENE_FILL)) return sec.classList.add('why-scene-fill')
        const kids = [...sec.children].filter((kid) => getComputedStyle(kid).position !== 'absolute')
        Object.assign(sec.style, { paddingTop: '0px', paddingBottom: '0px', minHeight: '0px', height: 'auto' })
        kids.forEach((kid) => { kid.style.marginTop = '' })
        // 자식을 위에서부터 한 화면에 들어가는 만큼 묶는다. SCENE_BREAKS는 늘 새 화면에서 시작한다.
        const starts = []
        let top = 0
        kids.forEach((kid, i) => {
          const fits = kid.offsetTop + kid.offsetHeight - top <= room
          if (i === 0 || kid.matches(SCENE_BREAKS) || !fits) { starts.push(kid); top = kid.offsetTop }
        })
        starts.slice(1).forEach((kid) => { kid.style.marginTop = '0px' })
        let base = 0
        starts.forEach((first, k) => {
          const end = k + 1 < starts.length ? kids.indexOf(starts[k + 1]) : kids.length
          const last = kids[end - 1]
          const height = last.offsetTop + last.offsetHeight - first.offsetTop
          const screens = Math.max(1, Math.ceil((height - 1) / room))
          // 메뉴는 평소에 숨어 있으므로 화면 전체의 한가운데를 기준으로 삼고, 눈에 가운데로 보이도록 조금(최대 28px) 올린다.
          // 내용이 길어 메뉴에 닿을 만큼 여유가 없을 때만 메뉴 아래 공간의 가운데에 놓는다.
          const mid = (screens * view - height) / 2
          const gap = mid >= nav + 28 ? mid - Math.min(28, mid * 0.1) : nav + (screens * view - nav - height) / 2
          const shift = base + gap - first.offsetTop
          if (k === 0) sec.style.paddingTop = `${Math.max(0, shift)}px`
          else first.style.marginTop = `${shift}px`
          base += screens * view
        })
        sec.style.height = `${base}px`
      })
    }
    layout()
    const watch = new ResizeObserver(layout)
    watch.observe(el)
    window.addEventListener('load', layout)
    return () => { watch.disconnect(); window.removeEventListener('load', layout) }
  }, [])
  // 상단 메뉴는 평소에 숨어 있다. 스크롤하거나 마우스가 화면 위쪽(메뉴 높이)에 오면 나타나고, 1.6초 동안 움직임이 없으면 다시 숨는다.
  // 마우스가 메뉴 위에 있는 동안에는 숨지 않는다.
  // 다만 Space·PageDown·PageUp으로 화면 단위 이동을 하는 동안(aim이 잡혀 있는 동안)에는 나타나지 않는다.
  const aim = useRef(null)
  const navEl = useRef(null)
  useEffect(() => {
    const el = scroller.current
    const nav = navEl.current
    let timer = 0
    let over = false
    const hide = () => { if (!over) nav.classList.remove('is-shown') }
    const show = () => {
      nav.classList.add('is-shown')
      clearTimeout(timer)
      timer = setTimeout(hide, 1600)
    }
    const onMove = (e) => {
      const was = over
      over = e.clientY <= nav.parentElement.getBoundingClientRect().bottom
      if (over || was) show()
    }
    const onLeave = () => { over = false; show() }
    const onScroll = () => { if (aim.current == null) show() }
    el.addEventListener('scroll', onScroll, { passive: true })
    el.addEventListener('mousemove', onMove, { passive: true })
    el.addEventListener('mouseleave', onLeave)
    return () => {
      clearTimeout(timer)
      el.removeEventListener('scroll', onScroll)
      el.removeEventListener('mousemove', onMove)
      el.removeEventListener('mouseleave', onLeave)
    }
  }, [])
  // Enter로 시작한다. Space와 PageDown은 다음 화면으로, Shift+Space와 PageUp은 이전 화면으로 간다. 방향키는 조금씩 움직인다.
  // 구획이 화면 높이의 배수로 맞춰져 있어, 한 화면씩 움직이면 늘 장면의 머리에 멈춘다.
  useEffect(() => {
    const el = scroller.current
    let revealFrame = 0
    const step = (dir) => {
      const view = el.clientHeight
      const max = el.scrollHeight - view
      const cur = aim.current ?? el.scrollTop
      const to = Math.min(max, Math.max(0, (Math.round(cur / view) + dir) * view))
      aim.current = to
      cancelAnimationFrame(revealFrame)
      const sceneStart = prologue.current.offsetTop
      if (dir > 0 && Math.abs(cur - sceneStart) < 2 && Math.abs(to - sceneStart - view) < 2) {
        const from = el.scrollTop
        const started = performance.now()
        const reveal = (now) => {
          const t = Math.min(1, (now - started) / 1550)
          const eased = t * t * (3 - 2 * t)
          el.scrollTop = from + (to - from) * eased
          if (t < 1) revealFrame = requestAnimationFrame(reveal)
          else release()
        }
        revealFrame = requestAnimationFrame(reveal)
      } else {
        revealFrame = 0
        el.scrollTo({ top: to, behavior: 'smooth' })
      }
    }
    // 이동 중에 다시 누르면 도착할 자리를 기준으로 다음 화면을 잡는다. 이동이 끝나거나 직접 스크롤하면 기준을 버린다.
    const release = () => {
      cancelAnimationFrame(revealFrame)
      revealFrame = 0
      aim.current = null
    }
    const onScrollEnd = () => { if (!revealFrame) release() }
    const onKey = (e) => {
      if (e.repeat && e.code !== 'ArrowDown' && e.code !== 'ArrowUp') return
      if (e.code === 'Enter') { e.preventDefault(); onStart() }
      if (e.code === 'KeyS') onSkip()
      const by = (top) => { e.preventDefault(); release(); el.scrollBy({ top, behavior: 'smooth' }) }
      if (e.code === 'Space') { e.preventDefault(); step(e.shiftKey ? -1 : 1) }
      if (e.code === 'PageDown') { e.preventDefault(); step(1) }
      if (e.code === 'PageUp') { e.preventDefault(); step(-1) }
      if (e.code === 'ArrowDown') by(160)
      if (e.code === 'ArrowUp') by(-160)
    }
    window.addEventListener('keydown', onKey)
    el.addEventListener('scrollend', onScrollEnd)
    el.addEventListener('wheel', release, { passive: true })
    el.addEventListener('touchstart', release, { passive: true })
    return () => {
      release()
      window.removeEventListener('keydown', onKey)
      el.removeEventListener('scrollend', onScrollEnd)
      el.removeEventListener('wheel', release)
      el.removeEventListener('touchstart', release)
    }
  })
  return (
    <div className="why" ref={scroller}>
      <div className="why-nav-track">
        <nav className="why-nav" ref={navEl}>
          <div className="why-menu">
            <button className="why-sound" onClick={onMute}>{muted ? 'Sound Off' : 'Sound On'}</button>
          </div>
          <div className="why-menu">
            <button onClick={() => go('why-overview')}>Overview</button>
            <button onClick={onWorld}>Worldbuilding</button>
            <button onClick={community}>Community</button>
          </div>
        </nav>
      </div>
      {/* Hero */}
      <section className="why-hero">
        {/* 표지 영상. 원본 1~7초를 정방향으로 붙이고 이어서 역방향으로 붙인 파일이라, 반복해도 끊기는 자리가 없다. 소리는 없다. */}
        {/* 깊이 맵을 합친 영상을 캔버스에 그려, 마우스를 따라 인물이 배경에서 떠 보이게 한다. */}
        <HeroDepth className="why-hero-video" rate={TITLE_RATE} poster={`${BASE}ui/title.jpg`} />
        <div className="why-hero-grad" />
        <div className="why-title">
          <div>
            <h1>Human Quotient</h1>
            <p>AI가 나를 닮아갈수록, 인간다움은 무엇으로 남을까?</p>
          </div>
          <button className="why-playnow" onClick={start}><img src={img('play-arrow.svg')} alt="" /><span>Play Now</span></button>
        </div>
      </section>

      {/* Ch.01 */}
      <section className="why-prologue-scene" id="why-overview" ref={prologue}>
        <div className="why-prologue-stage">
          <img className="why-prologue-image" src={img('portfolio-band.png')} alt="" />
          <div className="why-prologue-wash" aria-hidden="true" />
          <div className="why-prologue">
            <div className="why-prologue-head">
              <h2>‘AI가 재현한 나’를 나라고 할 수 있을까?</h2>
            </div>
            <div className="why-prologue-body">
              {/* 가운데 정렬(Figma 3497:3660). 줄바꿈도 Figma의 네 줄을 따른다. */}
              <p>취향을 읽어내고 말투와 행동을 모방하며, 축적된 기억까지 학습하는 AI.<br />기술이 발전하면서 AI는 단순한 보조 도구를 넘어 한 사람의 정체성과<br />삶을 닮아가는 존재가 되고 있다. 나의 기억과 취향을 공유하고,<br />때로는 나보다 나를 더 잘 이해하는 듯한 존재가 눈앞에 나타나고 있다.</p>
              <strong>나와 똑같은 존재는 과연 또 다른 ‘나’가 될 수 있을까?</strong>
            </div>
          </div>
        </div>
      </section>

      {/* Ch.02 */}
      <section className="why-cases">
        <div className="why-cases-intro" data-rv="">
          <h2>나를 닮은 존재에 대한 계속된 상상</h2>
          <p>영화와 문학은 오래전부터 자신과 똑같은 존재가 만들어진다면 어떤 일이 벌어질지 상상해 왔다.<br />몸과 기억, 행동과 성격까지 닮은 또 다른 나. 이러한 상상은 결국 ‘무엇이 나를 나답게 만드는가’라는 정체성의 질문으로 이어져 왔다.</p>
        </div>
        <div className="why-cases-row" data-rv="">
          {FILM_CASES.map(([src, title]) => (
            <div key={src}>
              <img src={img(src)} alt="" loading="lazy" />
              <span>{title}</span>
            </div>
          ))}
        </div>
        <div className="why-case-twins" data-rv="">
          <div>
            <h2>또 다른 나와 마주하는 시대</h2>
            <p>이제 그 상상은 현실의 사례로 이어지고 있다. 링크드인 공동 창업자 리드 호프먼은 20여 년간 축적한<br />글과 강연, 팟캐스트를 바탕으로 자신을 닮은 AI 트윈을 만들었다. 자신의 생각과 관점을 학습한 AI와<br />직접 대화를 나누며, 또 다른 자신을 대화의 상대로 마주한 것이다.</p>
          </div>
          {[['reid-ai.png', 'Reid AI'], ['reid-hoffman.png', 'Reid Hoffman']].map(([src, name]) => (
            <figure key={name}>
              <img src={img(src)} alt="" loading="lazy" />
              <figcaption>{name}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="why-research why-research-philosophy">
        <ResearchIntro title="AI 시대, ‘나’를 정의하는 기준은 무엇인가?">
          AI가 인간의 기억과 사고방식까지 닮아가는 시대, 인간과 인간을 닮은 존재를 가르는 기준은 무엇일까?<br />기억과 성격이 이어진다면 같은 사람일까? 반대로 몸과 의식이 다르다면 완전히 다른 존재일까?<br />철학자들은 기억, 의식, 신체 등 서로 다른 관점에서 인간의 정체성을 논의해 왔다.
        </ResearchIntro>
        <div ref={philosophy} className="why-philosophy-grid">
          {['AI를 나라고 볼 수 있다', 'AI를 나라고 볼 수 없다'].map((side, index) => (
            <div key={side}>
              <h3>{side}</h3>
              {PHILOSOPHERS.slice(index * 2, index * 2 + 2).map(([portrait, name, quote]) => (
                <figure key={name}>
                  <img src={img(`research-${portrait}.png`)} alt="" loading="lazy" />
                  <figcaption><strong>{name}</strong><p>{quote}</p></figcaption>
                </figure>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className="why-research why-research-survey">
        <ResearchIntro eyebrow="Interview" title="사람들은 AI를 어떻게 바라볼까?">
          67명의 응답자 가운데 다수는 AI가 아무리 인간과 닮고 비슷하게 행동하더라도, 인간과 같은 존재라기보다<br />도구적 존재로 인식했다. 그 이유로는 감정, 존엄성, 고유성 등 인간과 AI를 구분 짓는 여러 기준이 언급되었다.
        </ResearchIntro>
        <div className="why-survey-results" data-rv="">
          <div className="why-survey-total">
            <p>총 참여자</p>
            <strong aria-label="67명">
              <span className="why-survey-number" aria-hidden="true">
                {[6, 7].map((digit) => (
                  <span className="why-survey-digit" key={digit} style={{ '--digit': digit }}>
                    <span>{Array.from({ length: digit + 1 }, (_, value) => <span key={value}>{value}</span>)}</span>
                  </span>
                ))}
              </span><small aria-hidden="true">명</small>
            </strong>
          </div>
          <div>
            <div className="why-survey-dots" aria-hidden="true">
              {Array.from({ length: 67 }, (_, index) => <i key={index} className={index < 36 ? 'in-person' : ''} style={index < 36 ? { '--dot-index': index } : undefined} />)}
            </div>
            <p className="why-survey-legend"><span><i aria-hidden="true" />대면 게릴라 인터뷰　36명 · 54%</span><span><i aria-hidden="true" />챗봇 인터뷰　31명 · 46%</span></p>
          </div>
        </div>
        <div className="why-humanity" data-rv="">
          <span className="why-humanity-eyebrow">Hypothesis</span>
          <p className="why-humanity-question">AI로 재현된 존재를 우리는 어디까지 ‘그 사람’이라고 인정하는가?</p>
          <h3>인간과 AI는 다르다.</h3>
          <div className="why-humanity-equation">
            <div className="why-humanity-words" aria-label="감정, 변덕, 고유성, 직접 경험, 존엄성, 유일성">
              <span className="why-humanity-bracket" aria-hidden="true">[</span>
              <div className="why-humanity-reel-window" aria-hidden="true">
                <div className="why-humanity-reel">
                  {['감정', '변덕', '고유성', '직접 경험', '존엄성', '유일성', '감정'].map((word, index) => (
                    <span key={index} className={index === 3 ? 'compact' : undefined}>{word}</span>
                  ))}
                </div>
              </div>
              <span className="why-humanity-bracket" aria-hidden="true">]</span>
            </div>
            <b>=</b><strong>인간성</strong>
          </div>
          <p>사람들이 생각하는 ‘인간다움’을 여섯 가지로 정리했다.</p>
          <h3>그런데, 정말 이것이 인간성일까?</h3>
        </div>
      </section>

      <section className="why-research why-research-evidence">
        <ResearchIntro title="인간의 전유물이라 여겼던 것들이 AI에 의해 재현되고 있다.">
          생각하는 능력과 감정은 오랫동안 인간만의 영역으로 여겨졌다.<br />하지만 최근 연구에서는 AI가 언어를 다루고, 감정 개념에 대응하는 내부 패턴을 형성한다는 사실이 드러났다.<br />이것이 AI가 인간처럼 생각하거나 감정을 느낀다는 뜻은 아니다. 다만 인간만의 것이라 여겼던 영역의 경계가 흔들리고 있다.
        </ResearchIntro>
        <div ref={researchArticles} className="why-research-articles">
          {RESEARCH_ARTICLES.map(([photo, source, headline, description]) => (
            <article key={photo}>
              <img src={img(`research-${photo}.png`)} alt="" loading="lazy" />
              <cite>{source}</cite>
              <h3>{headline}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section ref={kronos} className="why-kronos why-research-kronos">
        <img src={img('kronos.jpg')} alt="" loading="lazy" />
        <div className="why-kronos-fade" />
        <header className="why-kronos-ask" data-rv="">
          <span>Question</span>
          <h2>AI와 구별되는 인간적인, 인간만의 가치가 있을까?</h2>
        </header>
        <div ref={kronosCopy} className="why-kronos-copy" data-rv="">
          <h2>인간성은 인간이 자신의 지위를 지키기 위해 그어온 경계일지도 모른다.</h2>
          <p>자신의 지위를 지키기 위해 자식마저 삼켰던 크로노스. 어쩌면 인간 역시 AI와의 차이를 증명하고,<br />인간만의 자리를 지키기 위해 ‘인간성’이라는 경계를 만들어낸 것은 아닐까?</p>
        </div>
      </section>

      <section ref={notes} className="why-research-notes">
        <div className="why-note-panels" data-rv="">
          <article>
            <h3>AI가 발전할수록 줄어드는 ‘인간다움’</h3>
            <p>AI가 해낼 수 있게 된 능력은 어느새 인간다움의 기준에서 하나씩 제외되었다.</p>
            <div className="why-ability-groups">
              {[['AI도 하게 된 것', '지능', '언어', '창의'], ['인간의 것으로 남은 것', '성격', '도덕', '관계']].map(([label, ...words]) => (
                <div key={label}><p>{label}</p><ul>{words.map(word => <li key={word}>{word}</li>)}</ul></div>
              ))}
            </div>
            <cite>Santoro &amp; Monin, Journal of Experimental Social Psychology, 2023</cite>
          </article>
          <article>
            <h3>AI가 인간을 닮을수록 커지는 위협감</h3>
            <p>로봇의 외형이 인간과 가까워질수록, 인간만의 고유성이 위협받는다고 느꼈다.</p>
            <div className="why-threat-chart" aria-label="기계형 로봇에서 안드로이드로 갈수록 위협 증가">
              {['기계형 로봇', '휴머노이드', '안드로이드'].map((label, index) => (
                <div key={label} style={{ '--bar-index': index }}><i /><span>{label}</span></div>
              ))}
            </div>
            <cite>Ferrari, Paladino &amp; Jetten, International Journal of Social Robotics, 2016</cite>
          </article>
        </div>
        <p data-rv="self">AI가 인간에 가까워질수록, 인간성의 경계도 그에 맞춰 다시 그어지고 있다.</p>
      </section>

      <section className="why-mirror why-research-mirror">
        <img src={img('research-mirror.png')} alt="" loading="lazy" />
        <div className="why-mirror-shade" />
        <div className="why-mirror-copy" data-rv="">
          <p>결국은 다시,</p>
          <h2>AI시대의 인간다움이란 무엇일까?</h2>
          <span className="why-mirror-dots" aria-hidden="true"><i /><i /><i /></span>
          <p>인간성은 AI가 할 수 있는지 없는지로 결정되지 않는다. 무엇을 선택하고,<br />무엇을 중요하게 여기며, 서로를 어떻게 이해하고 살아가는지에 관한 문제다.</p>
        </div>
      </section>

      {/* 글이 한 화면을 채운 뒤, 다음 걸음에서 글은 위쪽 절반으로 올라가 붙박이고 영상이 아래에서 올라와 아래쪽 절반을 채운다. */}
      <div className="why-world-pin" ref={worldPin}>
      <section className="why-portfolio-world" id="why-worldbuilding" data-rv="h2, :scope > p">
        <div className="why-prologue-head">
            <h2>인간다움이 점수로 매겨지는 도시</h2>
        </div>
        <p>2035년, ‘인간다움’마저 숫자로 증명해야 하는 도시. 시민들은 인간다움의 지표 HQ와 이를 측정하는 기기 ‘휴미터’의 기준 아래<br />살아간다. 인터랙티브 스토리 필름 〈Human Quotient〉는 이 세계의 일상 속으로 들어가 직접 선택하고 경험하도록 한다.</p>
      </section>
      <div ref={trailer} className="why-trailer">
        <video src={`${BASE}opening/prologue.mp4`} muted playsInline preload="auto" aria-hidden="true" />
      </div>
      </div>

      <section className="why-portfolio-world why-portfolio-endings" id="why-characters" data-rv="h2, :scope > p">
        <div className="why-prologue-head">
            <h2>당신은 어떤 사람이 되고 싶나요?</h2>
        </div>
        <p>AI를 인간과 동등한 존재로 받아들일 것인가, HQ가 정한 인간다움의 기준을 따를 것인가.<br />관객은 이야기 속에서 서로 충돌하는 두 기준 사이에서 선택을 거듭한다.<br />그 선택들이 쌓여 서사의 방향을 바꾸고, 마지막에는 네 가지 결말 중 하나와 마주하게 된다.</p>
      </section>
      <div className="why-ending-accordion" aria-label="네 가지 결말" data-rv="">
        {ENDINGS.map(([src, no, axis, name, body], index) => (
          <button key={no} type="button" className={index === activeEnding ? 'active' : ''}
            aria-label={name} aria-pressed={index === activeEnding} onClick={() => setActiveEnding(activeEnding === index ? null : index)}>
            <img src={img(src)} alt="" loading="lazy" />
            <span className="why-ending-details">
              <strong>{name}</strong>
              {index === activeEnding && <><em>{axis}</em><span>{body}</span></>}
            </span>
          </button>
        ))}
      </div>
      <section className="why-cta why-portfolio-cta" data-rv="">
        <p>당신의 선택은,<br />또 하나의 기록으로 남습니다.</p>
        <div>
          <button className="why-btn line" onClick={community}>Community</button>
          <button className="why-btn fill" onClick={start}><img src={img('play-arrow.svg')} alt="" />Play Now</button>
        </div>
      </section>

      {/* Footer */}
      <Footer dark />
    </div>
  )
}

// Play Now를 누르면 표지를 먼저 보여 주고, 제목이 나타나면 2.5초 뒤 프롤로그로 넘어간다.
export function Gate({ onStart, onBack, exiting }) {
  const [coverReady, setCoverReady] = useState(false)
  const [showTitle, setShowTitle] = useState(false)

  useEffect(() => {
    if (!coverReady) return
    const timer = setTimeout(() => setShowTitle(true), 300)
    return () => clearTimeout(timer)
  }, [coverReady])

  useEffect(() => {
    if (!showTitle) return
    const timer = setTimeout(onStart, PLAY_NOW_TITLE_MS)
    return () => clearTimeout(timer)
  }, [showTitle, onStart])

  useEffect(() => {
    const onKey = (e) => { if (e.code === 'Escape') onBack() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onBack])

  return (
    <div className={`gate${exiting ? ' exiting' : ''}`}
      onAnimationEnd={(event) => {
        if (exiting && event.target === event.currentTarget) onBack()
      }}>
      <div className="gate-art">
        <img className={`gate-cover${coverReady ? " ready" : ""}`} src={PLAY_NOW_COVER} alt=""
          onLoad={() => setCoverReady(true)} onError={() => setCoverReady(true)} />
        {showTitle && (
          <div className="gate-title">
            <h1>Human Quotient</h1>
            <p>우리는 얼마나 인간다운가요?</p>
          </div>
        )}
      </div>
    </div>
  )
}
