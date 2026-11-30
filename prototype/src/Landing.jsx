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
// 스페이스바가 멈추는 자리. 무대 바로 아래의 구획들(위에 붙어 다니는 메뉴는 제외)과, 화면보다 긴 구획 안쪽의 덩어리들이다.
const STOPS = ':scope > :not(.why-nav-track), .why-case-twins, .why-survey-results, .why-humanity, .why-research-articles'
// 구획 안쪽 덩어리는 위에 이만큼 여백을 두고 멈춘다.
const STOP_LEAD = 120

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
  ['parfit', '데릭 파핏', '기억과 성격의 연속성이\n이어진다면, 그 또한 나다.'],
  ['chalmers', '데이비드 채머스', '뇌의 구조를 온전히 옮긴다면,\n의식 또한 이어진다.'],
  ['searle', '존 설', '이해 없이 기호를 다루는 것은\n흉내에 불과하다.'],
  ['olson', '에릭 올슨', '인간은 기억의 묶음이 아니라\n생물학적 유기체다.'],
]

const RESEARCH_ARTICLES = [
  ['harari', 'Yuval Noah Harari, “An Honest Conversation on AI and Humanity”, WEF Annual Meeting Davos, 2026', '단어를 순서대로 놓는 일이라면, AI는 이미 인간을 앞선다.', '2026년 다보스 포럼에서 역사학자 유발 하라리는 인간을 ‘생각하는 존재’로 정의해\n왔기에, 말로 사고하는 능력에서 AI가 앞서는 순간 인간의 정체성이 흔들릴 것이라고\n경고했다.'],
  ['anthropic', 'Anthropic, Emotion Concepts and Their Function in a Large Language Model, 2026', '‘행복’부터 ‘절망’까지, AI 안에서 발견된 171가지 감정의 패턴', 'Anthropic 연구진은 Claude 내부에서 감정 개념에 대응하는 신경 패턴 171가지를\n발견했다. 비슷한 감정일수록 패턴도 닮았으며, 이는 실제 Claude의 선택과 행동에도\n영향을 주었다.'],
]

const ENDINGS = [
  ['ending-insurgent-wide.jpg', 'E-02', 'AI 수용 · HQ 거부', 'The Insurgent', '인간을 규정하는 기준 자체를 무너뜨리려는 사람.'],
  ['ending-zealot-wide.jpg', 'E-01', 'AI 배척 · HQ 맹신', 'The Zealot', 'HQ를 신앙처럼 따르며, AI를 지워야 할 존재로 여기는 사람.'],
  ['ending-adapter-wide.jpg', 'E-03', 'AI 수용 · HQ 수용', 'The Adapter', 'AI와 공존하며, 기준에 맞춰 스스로를 바꿔 가는 사람.'],
  ['ending-outlier-wide.jpg', 'E-04', 'AI 배척 · HQ 거부', 'The Outlier', '기준 바깥으로 밀려나, 점수 없이 살아가는 사람.'],
]

export default function Landing({ onStart, onSkip, onCommunity, onWorld, muted, onMute }) {
  const scroller = useRef(null)
  const researchArticles = useRef(null)
  const philosophy = useRef(null)
  const kronos = useRef(null)
  const kronosCopy = useRef(null)
  const trailer = useRef(null)
  const notes = useRef(null)
  useEffect(() => {
    const viewport = scroller.current
    const articles = researchArticles.current
    const trailerVideo = trailer.current.querySelector('video')
    let trailerTargetTime = null
    let smoothedTrailerTime = null
    let trailerFrame = 0
    let previousFrameTime = 0
    let lastVideoSeek = 0
    const animateTrailer = (now) => {
      trailerFrame = 0
      if (trailerTargetTime === null || trailerVideo.readyState < 1) return
      if (smoothedTrailerTime === null) smoothedTrailerTime = trailerVideo.currentTime
      const elapsed = previousFrameTime ? Math.min(now - previousFrameTime, 50) : 16
      previousFrameTime = now
      const follow = 1 - Math.exp(-elapsed / 90)
      smoothedTrailerTime += (trailerTargetTime - smoothedTrailerTime) * follow
      if (now - lastVideoSeek >= 32 && Math.abs(trailerVideo.currentTime - smoothedTrailerTime) >= 0.045) {
        trailerVideo.currentTime = smoothedTrailerTime
        lastVideoSeek = now
      }
      if (Math.abs(trailerTargetTime - smoothedTrailerTime) > 0.012) {
        trailerFrame = requestAnimationFrame(animateTrailer)
      } else {
        smoothedTrailerTime = trailerTargetTime
        if (Math.abs(trailerVideo.currentTime - trailerTargetTime) > 0.04) trailerVideo.currentTime = trailerTargetTime
        previousFrameTime = 0
      }
    }
    const scheduleTrailerFrame = () => {
      if (!trailerFrame) trailerFrame = requestAnimationFrame(animateTrailer)
    }
    const update = () => {
      const bounds = viewport.getBoundingClientRect()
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
      const abilityGroups = notes.current.querySelector('.why-ability-groups')
      const threatChart = notes.current.querySelector('.why-threat-chart')
      const isInView = (element) => element.getBoundingClientRect().top <= bounds.bottom - 160
      abilityGroups.classList.toggle('visible', isInView(abilityGroups))
      threatChart.classList.toggle('visible', isInView(threatChart))
      if (trailerVideo.readyState >= 1) {
        const trailerBounds = trailer.current.getBoundingClientRect()
        const videoProgress = Math.min(1, Math.max(0, (bounds.bottom - trailerBounds.top) / (bounds.height + trailerBounds.height)))
        const clipStart = 12.8
        const clipEnd = 16.2
        trailerTargetTime = clipStart + (clipEnd - clipStart) * videoProgress
        scheduleTrailerFrame()
      }
    }
    update()
    trailerVideo.addEventListener('loadedmetadata', update)
    trailerVideo.addEventListener('loadeddata', update)
    viewport.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      viewport.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      trailerVideo.removeEventListener('loadedmetadata', update)
      trailerVideo.removeEventListener('loadeddata', update)
      if (trailerFrame) cancelAnimationFrame(trailerFrame)
    }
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
        seen.unobserve(entry.target)
      })
    }, { root, rootMargin: '0px 0px -12% 0px' })
    groups.forEach((group) => seen.observe(group))
    return () => seen.disconnect()
  }, [])
  const [activeEnding, setActiveEnding] = useState(null)
  useEffect(() => {
    const cover = new Image()
    cover.src = PLAY_NOW_COVER
  }, [])
  const start = onStart
  const community = onCommunity
  // 상단 메뉴로 해당 챕터까지 부드럽게 내려간다.
  const go = (id) => { const el = document.getElementById(id); if (el && scroller.current) scroller.current.scrollTo({ top: el.offsetTop, behavior: 'smooth' }) }
  // Enter로 시작한다. Space와 PageDown은 다음 정지점으로, Shift+Space와 PageUp은 이전 정지점으로 간다. 방향키는 조금씩 움직인다.
  // 정지점은 내용 덩어리(STOPS)의 시작 위치다. 이미 화면에 다 보이는 덩어리는 건너뛴다.
  // 다음 정지점이 화면 높이보다 멀면 그 거리를 같은 크기의 걸음으로 나눠, 창이 낮아도 지나치는 내용이 없다.
  const aim = useRef(null)
  useEffect(() => {
    const el = scroller.current
    const topOf = (node) => { let top = 0; for (let n = node; n && n !== el; n = n.offsetParent) top += n.offsetTop; return top }
    const step = (dir) => {
      const view = el.clientHeight
      const max = el.scrollHeight - view
      const cur = aim.current ?? el.scrollTop
      const blocks = [...el.querySelectorAll(STOPS)].map((node) => {
        const top = topOf(node)
        return { top: Math.max(0, top - (node.parentElement === el ? 0 : STOP_LEAD)), bottom: top + node.offsetHeight }
      }).sort((a, b) => a.top - b.top)
      let to
      if (dir > 0) {
        const next = blocks.find((b) => b.top > cur + 8 && b.bottom > cur + view + 8)
        const gap = Math.min(next ? next.top : max, max) - cur
        to = gap > 0 ? cur + gap / Math.ceil(gap / view) : cur
      } else {
        const prev = blocks.filter((b) => b.top < cur - 8).pop()
        const gap = cur - (prev ? prev.top : 0)
        to = gap > 0 ? cur - gap / Math.ceil(gap / view) : cur
      }
      aim.current = to
      el.scrollTo({ top: to, behavior: 'smooth' })
    }
    // 이동 중에 다시 누르면 도착할 자리를 기준으로 다음 정지점을 잡는다. 이동이 끝나거나 직접 스크롤하면 기준을 버린다.
    const release = () => { aim.current = null }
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
    el.addEventListener('scrollend', release)
    el.addEventListener('wheel', release, { passive: true })
    el.addEventListener('touchstart', release, { passive: true })
    return () => {
      window.removeEventListener('keydown', onKey)
      el.removeEventListener('scrollend', release)
      el.removeEventListener('wheel', release)
      el.removeEventListener('touchstart', release)
    }
  })
  return (
    <div className="why" ref={scroller}>
      <div className="why-nav-track">
        <nav className="why-nav">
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
            <p>AI가 나를 닮아 갈수록, 인간다움은 무엇으로 남을까?</p>
          </div>
          <button className="why-playnow" onClick={start}><img src={img('play-arrow.svg')} alt="" /><span>Play Now</span></button>
        </div>
      </section>

      {/* Ch.01 */}
      <section className="why-prologue" id="why-overview" data-rv="h2, .why-prologue-body > *">
        <div className="why-prologue-head">
          <h2>AI가 나보다 나를 더 잘 알게 된다면?</h2>
        </div>
        <div className="why-prologue-body">
          <p>취향을 정확히 읽어내고, 말투와 행동을 자연스럽게 모방하며, 지나온 기억마저 고스란히 이어받는 AI. 기술이 발전할수록 AI는 단순히 인간을 보조하는<br />존재를 넘어, 한 사람의 정체성과 삶을 정교하게 재현하는 존재로 나아가고 있다. 나보다 나를 더 잘 이해하는 듯한 존재, 나의 기억과 취향을 공유하고 나와 구별하기 어려울 만큼 닮아 있는 존재가 눈앞에 나타나고 있다.</p>
          <strong>나와 똑같은 존재는 과연 또 다른 ‘나’가 될 수 있을까?</strong>
        </div>
      </section>
      <section className="why-band" data-rv="img"><img src={img('portfolio-band.png')} alt="" /></section>

      {/* Ch.02 */}
      <section className="why-cases">
        <div className="why-cases-intro" data-rv="">
          <h2>나를 닮은 존재에 대한 오래된 상상</h2>
          <p>영화와 문학은 오래전부터 나와 똑같은 존재가 만들어진다면 어떤 일이 벌어질지 상상해 왔다. 몸과 기억은 물론, 행동과 성격까지 닮은 또 다른 나. 복제된 존재를 둘러싼 상상은 인간의 정체성과 고유성에 대한 질문으로 이어져 왔다.</p>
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
            <p>링크드인 공동 창업자 리드 호프먼의 AI 트윈 사례는 이러한 상상이 새로운 국면에 접어들었음을<br />보여준다. 그는 20여 년간 축적한 자신의 글과 강연, 팟캐스트를 바탕으로 자신을 닮은 AI 트윈을<br />만들고, 이를 통해 또 다른 자신과 직접 대화를 나누었다. 개인의 말과 생각, 지식과 관점을 학습한<br />AI가 독립적인 대화의 상대가 되는 시대가 열린 것이다.</p>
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
        <ResearchIntro title={<>도래한 AI 시대,<br /> 나를 정의하는 새로운 기준이 필요하다</>}>
          AI가 인간의 기억과 사고방식까지 닮아가는 시대, 인간과 인간을 닮은 존재 사이의 경계는 점점 모호해지고 있다. 기억이 같고 성격이 닮았다는 이유만으로 같은 사람이라고 할 수 있을까. 혹은 몸과 의식이 다르다는 이유만으로 완전히 다른 존재라고<br />구분할 수 있을까. 철학자들은 기억과 의식, 신체 등 서로 다른 관점에서 인간의 정체성을 탐구해 왔다.
        </ResearchIntro>
        <div ref={philosophy} className="why-philosophy-grid">
          {['YES', 'NO'].map((side, index) => (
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
        <ResearchIntro eyebrow="Interview" title={<>여러 의견에도 불구하고, 대다수의 사람들은<br /> AI를 나와 같은 존재로 보지 않는다</>}>
          대다수의 응답자는 AI가 아무리 인간과 닮고 비슷하게 행동하더라도, 인간을 대체할 수 없는 도구적 존재에<br />머무른다고 생각했다. 그 이유로는 감정, 존엄성, 고유성 등 인간과 AI를 구분 짓는 다양한 기준이 언급되었다.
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
          <p>이러한 응답을 바탕으로 사람들이 생각하는 ‘인간성’의 모습을 여섯 가지로 정리했다.</p>
          <h3>그런데.. 정말 이게 인간성일까?</h3>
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
        </div>
      </section>

      <section className="why-research why-research-evidence">
        <ResearchIntro title={<>인간의 전유물이라 여겨졌던 것들이<br /> AI에 의해 재현된다면?</>}>
          사람들이 인간만의 영역이라고 여겼던 생각하는 능력과 감정까지. 인간다움의 일부는 이제 AI에 의해 재현되고 있다.<br />관련 연구에서도 AI가 인간과 유사한 능력을 보인다는 결과가 잇따르고 있다. 그러나 능력이 닮았다고 해서 같은 존재로<br />받아들여지는 것은 아니다. 그렇다면 사람들은 여전히 AI와 인간 사이에 어떤 차이가 있다고 생각하는 것일까?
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
        <div ref={kronosCopy} className="why-kronos-copy">
          <h2>인간성은 인간의 지위를 지키기 위해<br /> 인간이 정한 경계선이 되었다</h2>
          <p>자신의 지위를 지키기 위해 자식마저 삼켰던 크로노스. 어쩌면 인간 역시 AI와의 차이를 증명하고, 인간만의 자리를 지키기 위해 ‘인간성’이라는 경계를 만들어낸 것은 아닐까?</p>
        </div>
      </section>

      <section ref={notes} className="why-research-notes">
        <div className="why-note-panels" data-rv="">
          <article>
            <h3>AI가 늘수록 줄어드는 ‘인간다움’</h3>
            <p>AI가 잘하게 된 능력은, ‘인간다움’의 목록에서 조용히 빠졌다.</p>
            <div className="why-ability-groups">
              {[['AI도 하게 된 것', '지능', '언어', '창의'], ['인간의 것으로 남은 것', '성격', '도덕', '관계']].map(([label, ...words]) => (
                <div key={label}><p>{label}</p><ul>{words.map(word => <li key={word}>{word}</li>)}</ul></div>
              ))}
            </div>
            <cite>Santoro &amp; Monin, Journal of Experimental Social Psychology, 2023</cite>
          </article>
          <article>
            <h3>사람과 닮을수록 커지는 위협</h3>
            <p>사람을 닮을수록, ‘인간의 고유함’을 빼앗길 것 같은 불안도 커졌다.</p>
            <div className="why-threat-chart" aria-label="기계형 로봇에서 안드로이드로 갈수록 위협 증가">
              {['기계형 로봇', '휴머노이드', '안드로이드'].map((label, index) => (
                <div key={label} style={{ '--bar-index': index }}><i /><span>{label}</span></div>
              ))}
            </div>
            <cite>Ferrari, Paladino &amp; Jetten, International Journal of Social Robotics, 2016</cite>
          </article>
        </div>
        <p data-rv="self">AI가 다가설 때마다, 인간성의 경계는 한 걸음씩 물러나고 있다</p>
      </section>

      <section className="why-mirror why-research-mirror">
        <img src={img('research-mirror.png')} alt="" loading="lazy" />
        <div className="why-mirror-shade" />
        <div className="why-mirror-copy" data-rv="">
          <p>AI 시대의 오인이란?</p>
          <h2>AI가 재현한 ‘나’를 마주하며<br /> 그와 구별되는 인간성을 다시 정의하는 과정이다.</h2>
          <span className="why-mirror-dots" aria-hidden="true"><i /><i /><i /></span>
          <p>인간성은 AI가 할 수 없는 무엇이 아니라,<br /> 살아가기 위해 필요한 선택과 지향, 그리고 이해다.</p>
        </div>
      </section>

      <section className="why-portfolio-world" id="why-worldbuilding" data-rv="h2, :scope > p, dl > div">
        <div className="why-prologue-head">
            <h2>인간다움이 점수로 매겨지는 도시</h2>
        </div>
        <p>2045년, ‘인간다움’마저 숫자로 증명해야 하는 도시. 모든 시민이 지표 HQ와 측정 기기 ‘휴미터’의 기준 아래 살아갑니다.<br />인터랙티브 스토리 필름 〈Human Quotient〉는 이 세계의 일상을 직접 경험하고 선택하게 만듭니다.</p>
        <dl>
          <div><dt>Format</dt><dd>Interactive Story Film</dd></div>
          <div><dt>Period</dt><dd>2026. 09 – 2026. 11</dd></div>
          <div><dt>Director</dt><dd>정아린, 권지민, 이민석, 윤유빈, 조효진</dd></div>
        </dl>
      </section>
      <div ref={trailer} className="why-trailer">
        <video src={`${BASE}opening/prologue.mp4`} muted playsInline preload="auto" aria-hidden="true" />
      </div>

      <section className="why-portfolio-world why-portfolio-endings" id="why-characters" data-rv="h2, :scope > p">
        <div className="why-prologue-head">
            <h2>당신은 어떤 사람이 되고 싶나요?</h2>
        </div>
        <p>AI를 받아들일 것인가, HQ를 믿을 것인가. 이야기가 흐르는 동안 관객은 끊임없이 엇갈리는 두 기준 앞에 서게 됩니다.<br />매 순간 내린 작은 판단들이 쌓여 전혀 다른 방향의 서사를 만들고, 그 끝에서 네 가지 결말과 마주하게 됩니다.</p>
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
