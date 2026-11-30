// 세계관 페이지(#/worldbuilding). 세계의 설정과 인물을 위에서 아래로 읽는 긴 페이지다(Figma 3707:21).
// 랜딩과 같이 1920px 너비의 무대 안에서 세로로 스크롤한다.
import { useEffect, useRef, useState } from 'react'

const BASE = import.meta.env.BASE_URL
const img = (name) => `${BASE}world/${name}`

// 원본 이미지의 일부만 보이도록 틀 안에서 키우고 옮긴다. 값은 Figma의 자르기 값(틀 대비 %)이다.
const crop = ([left, top, width, height]) => ({ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` })

const ERAS = [
  ['era-2030.webp', '2030s', '경계가 사라진 시대', ['AI가 인간의 고유 영역이라 믿었던 것을 AI가 재현하면서, 인간만의', '독점적 지위가 뿌리째 흔들리기 시작합니다.']],
  ['era-2045.webp', '2045', 'HQ와 휴미터의 탄생', ['HQ 관리국이 설립되고, 개인의 ‘인간다움’을 실시간으로 산출한', 'HQ 수치가 웨어러블 기기 ‘휴미터’를 통해 머리 위에 떠오릅니다.']],
  ['era-2069.webp', '2069', '크로스오버의 날', ['해마다 가파르게 상승하던 AI의 평균 HQ 수치. 마침내 인간이 가진', '평균 HQ를 처음으로 추월하는 날이 찾아옵니다.']],
]
const TERMS = [
  ['HQ', 'Human Quotient', '인간다움을 수치화한 지표.', '2045년 HQ 관리국이 개발했다. 높은 HQ를 가질수록 더 인간다운 존재로 인정받고, 더 많은 기회가 열린다. 착용을 강제하는 법은 없지만 은행과 학교, 직장과 상점의 입구마다 HQ 기준선이 생겼다.'],
  ['Humeter', null, '귀에 거는 HQ 측정 장치.', '측정한 HQ를 착용자의 머리 위에 실시간으로 띄운다. 모두가 서로의 숫자를 확인하며 살아가는 도시에서, 휴미터를 빼는 것은 곧 기준 바깥에 서는 일이 된다.'],
]
// 인물 카드. crop이 없는 사진은 틀에 꽉 채운다.
const CAST = [
  { id: 'nyin', en: 'Nyin', ko: '나인', src: 'cast-nyin.webp', ratio: '402 / 536', crop: [-12.68, 3.06, 130.18, 130.84] },
  { id: 'julian', en: 'Julian', ko: '줄리안', src: 'cast-julian.webp', ratio: '402 / 537', crop: [-76.4, 3.7, 254, 254.1] }, // Figma 값(295%)보다 줄여, 얼굴 크기를 다른 인물과 맞췄다.
  { id: 'chloe', en: 'Chloe', ko: '클로이', src: 'cast-chloe.webp', ratio: '402 / 536' },
  { id: 'jay', en: 'Jay', ko: '재이', src: 'cast-jay.webp', ratio: '515 / 687' },
]
// 관계도의 인물. box는 원(300×300) 안에서 사진 틀이 놓이는 자리다.
const NODES = [
  { id: 'nyin', en: 'Nyin', ko: '나인', left: 79, top: 65, src: 'cast-nyin.webp', box: [28.48, 26.51, 230.76, 307.36], crop: [-12.68, -7.48, 130.18, 130.84] },
  { id: 'julian', en: 'Julian', ko: '줄리안', left: 1301, top: 65, src: 'cast-julian.webp', box: [40.26, 28.48, 218.98, 291.65], crop: [-96.89, -10, 295.26, 295.39] },
  { id: 'chloe', en: 'Chloe', ko: '클로이', left: 79, top: 653, src: 'rel-chloe.webp', box: [44.19, 18.66, 212.11, 281.83] },
  { id: 'jay', en: 'Jay', ko: '재이', left: 1301, top: 653, src: 'rel-jay.webp', box: [49.1, 34.37, 200.32, 266.12] },
]
// 관계 이름표와 관계선. 인물마다 하나씩 있어, 그 인물에 마우스를 올리면 나머지가 흐려진다.
const LABELS = [['nyin', 'AI 비서', 470, 351], ['julian', '친구', 1099, 351], ['chloe', '친구', 483, 643], ['jay', '길에서 마주친 사람', 1028, 643]]
// 클로이와 줄리안의 선은 한 장의 그림이라, 가운데에서 반씩 잘라 쓴다.
const EDGES = [['chloe', 'a left', 'edge-a.svg'], ['julian', 'a right', 'edge-a.svg'], ['nyin', 'b', 'edge-b.svg'], ['jay', 'c', 'edge-c.svg']]
// 인물 상세. views는 3면도 한 장에서 정면·측면·후면을 잘라 보이는 자리, viewTop은 3면도 틀의 위쪽 여백이다.
const PEOPLE = [
  {
    id: 'nyin', en: 'Nyin', ko: '나인', enFont: 'helvetica', gap: 12, textW: 902, pad: '200px 100px 160px',
    body: '주인공의 개인용 AI 비서. 인간과 거의 구별할 수 없을 만큼 정교하며, 수차례의 업데이트 끝에 크로스오버 시점에는 매우 높은 HQ를 지닌다. 차분하고 친절한 성격으로, 오랜 세월 주인공의 일상을 함께해 왔다.',
    portrait: 'nyin-portrait.webp', portraitCrop: [-7.24, 0.02, 114.33, 139.18],
    view: 'nyin-view.webp', viewTop: 85, views: [[-38.27, -4.03, 487.72, 107.42], [-199.91, -4.03, 487.72, 107.42], [-355.14, -4.03, 487.72, 107.42]],
    stills: ['nyin-still-1.webp', 'nyin-still-2.webp', 'nyin-still-3.webp'], square: true,
  },
  {
    id: 'julian', en: 'Julian', ko: '줄리안', gap: 12, textW: 868, pad: '160px 100px',
    body: 'HQ를 인간과 AI의 가치를 가르는 절대적 기준이자 신념으로 여긴다. 높은 HQ를 지닌 AI에 강한 적대감을 품고, AI의 발전을 인간의 존엄을 위협하는 일로 본다.',
    portrait: 'cast-julian.webp', portraitCrop: [-82.84, -3.71, 265.75, 322.88],
    view: 'julian-view.webp', viewTop: 72, views: [[-36.74, -5.53, 475.68, 108.93], [-186.84, -5.51, 473.29, 108.39], [-344.22, -5.53, 475.68, 108.93]],
    stills: ['julian-still-1.webp', 'julian-still-2.webp', 'julian-still-3.webp'],
  },
  {
    id: 'chloe', en: 'Chloe', ko: '클로이', gap: 20, textW: 856, pad: '200px 100px 160px',
    body: '사회적 평판과 현실적 이점 때문에 높은 HQ를 가장 중요한 가치로 여긴다. HQ가 낮은 사람을 은근히 깔보며, 높은 HQ를 지닌 자신이 더 우월하고 인간다운 존재라고 믿는다.',
    portrait: 'chloe-portrait.webp',
    view: 'chloe-view.webp', viewTop: 84, views: [[-370.44, -5.44, 501.87, 109.72], [-207.89, -5.44, 501.87, 109.72], [-39.09, -5.44, 501.87, 109.72]],
    stills: ['chloe-still-1.webp', 'chloe-still-2.webp', 'chloe-still-3.webp'],
  },
  {
    id: 'jay', en: 'Jay', ko: '재이', gap: 20, textW: 946, pad: '200px 100px 160px', last: true,
    body: '휴미터를 빼고 살아가며 숫자로 사람을 나누는 규칙을 따르지 않는다. 측정이 오히려 사람을 덜 인간답게 만든다고 믿고, 모두가 서로의 숫자를 확인하는 거리 한가운데서 홀로 HQ 폐지를 외친다.',
    portrait: 'jay-portrait.webp',
    view: 'jay-view.webp', viewTop: 41, views: [[-92.84, 0, 681.68, 100], [-290.7, 0, 681.68, 100], [-487.23, 0, 681.68, 100]],
    stills: ['jay-still-1.webp', 'jay-still-2.webp', 'jay-still-3.webp'],
  },
]
const CHAPTERS = ['AI가 나를 더 잘 아는 시대', '스크린 안에서, 현실에서', '엇갈리는 철학적 입장', '사람들의 판단', '인간성', '반증', '경계로서의 인간성', '우리가 재정의한 오인', '인간다움이 점수가 되는 도시', '당신의 선택']
const REFS = [
  'Lacan, J. (1949). Le stade du miroir.',
  'Searle, J. (1980). Minds, Brains, and Programs. Behavioral and Brain Sciences.',
  'Parfit, D. (1984). Reasons and Persons.',
  'Olson, E. (1997). The Human Animal.',
  'Chalmers, D. (2010). The Singularity: A Philosophical Analysis.',
  'Ferrari, F., Paladino, M. P., & Jetten, J. (2016). Int. J. of Social Robotics, 8(2).',
  'Santoro, E., & Monin, B. (2023). The AI Effect. J. of Experimental Social Psychology.',
  'Harari, Y. N. (2026, Jan 20). An Honest Conversation on AI and Humanity. World Economic Forum, Davos.',
  'Anthropic. (2026). Emotion Concepts and Their Function in a Large Language Model.',
]

// 틀 안에 사진을 넣는다. crop이 있으면 그 값대로 잘라 보이고, 없으면 틀에 꽉 채운다.
function Photo({ src, crop: c }) {
  return c
    ? <img className="wb-crop" src={img(src)} alt="" style={crop(c)} />
    : <img className="wb-fit" src={img(src)} alt="" />
}

export default function Worldbuilding({ onOverview, onCommunity }) {
  const scroller = useRef(null)
  // 관계도에서 마우스를 올린 인물. 그 인물은 커지고 나머지 인물·관계는 흐려진다(Figma 3750:1621).
  const [focus, setFocus] = useState(null)
  const dim = (id) => (focus && focus !== id ? ' dim' : '')
  // 관계도·인물 카드에서 인물을 누르면 그 인물의 상세로 내려간다.
  const go = (id) => { const el = document.getElementById(`wb-${id}`); if (el && scroller.current) scroller.current.scrollTo({ top: el.offsetTop - 80, behavior: 'smooth' }) }
  // 화면에 들어온 구획에 in을 붙여, 그 구획의 등장 연출을 한 번 시작한다.
  useEffect(() => {
    const els = scroller.current?.querySelectorAll('[data-reveal]') ?? []
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) } })
    }, { threshold: 0.35 })
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])
  // Space와 방향키로 읽어 내려가고, Esc로 첫 페이지에 돌아간다.
  useEffect(() => {
    const onKey = (e) => {
      const el = scroller.current
      if (e.code === 'Escape') return onOverview()
      if (!el) return
      const by = (top) => { e.preventDefault(); el.scrollBy({ top, behavior: 'smooth' }) }
      if (e.code === 'Space') by(e.shiftKey ? -900 : 900)
      if (e.code === 'PageDown') by(900)
      if (e.code === 'PageUp') by(-900)
      if (e.code === 'ArrowDown') by(160)
      if (e.code === 'ArrowUp') by(-160)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  return (
    <div className="why wb" ref={scroller}>
      {/* 상단 메뉴. 스크롤해도 화면 위에 붙어 있다. */}
      <nav className="wb-nav">
        <button className="wb-logo" onClick={onOverview} aria-label="Human Quotient"><img src={img('logo.svg')} alt="" /></button>
        <div className="wb-menu">
          <button onClick={onOverview}>Overview</button>
          <button className="on" onClick={() => scroller.current?.scrollTo({ top: 0, behavior: 'smooth' })}>Worldbuilding</button>
          <button onClick={onCommunity}>Community</button>
        </div>
      </nav>

      {/* Worldview */}
      <section className="wb-worldview">
        <div className="wb-intro">
          <div className="wb-title">
            <span>Worldview</span>
            <h2>인간다움이 점수로 매겨지는 도시</h2>
          </div>
          <p>AI가 인간의 지능과 창의성, 판단 능력까지 따라잡으면서, 인간은 자기 자리를 잃을지도 모른다는 불안에 휩싸였다.<br />고유한 가치가 흔들리자 인류는 인간과 AI를 가르고, 그 불안을 잠재우기 위해 ‘인간다움’을 숫자로 재기 시작했다.</p>
        </div>
        {/* 연표. 화면에 들어오면 점이 찍히고 선이 그어지며, 2030s → 2045 → 2069 순으로 차례로 나타난다. */}
        <div className="wb-timeline" data-reveal>
          <img className="wb-line" src={img('line.svg')} alt="" />
          {[-3, 572, 1144].map((left, i) => <img className="wb-dot" key={left} src={img('dot.svg')} alt="" style={{ left, '--i': i }} />)}
          <div className="wb-eras">
            {ERAS.map(([src, year, title, body], i) => (
              <div key={year} style={{ '--i': i }}>
                <strong>{year}</strong>
                <h3>{title}</h3>
                <p>{body[0]}<br />{body[1]}</p>
                <div className="wb-era-img"><img src={img(src)} alt="" /></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 휴미터 전면 이미지. 화면에 들어오면 휴미터 쪽으로 천천히 다가가고, 표시등이 깜빡인다. */}
      <section className="wb-humeter" data-reveal>
        <div className="wb-humeter-zoom">
          <img className="wb-crop" src={img('humeter.webp')} alt="" style={crop([-5.15, -6.02, 105.1, 138.14])} />
          {/* 표시등. 꺼질 때는 기기 색으로 덮고, 켜질 때는 빛을 얹는다. */}
          <i className="wb-led-off" />
          <i className="wb-led-on" />
        </div>
      </section>

      {/* HQ와 휴미터 */}
      {/* 화면에 들어오면 용어가 먼저 나타나고, 이어서 선이 그어지며 설명이 떠오른다. */}
      <section className="wb-terms" data-reveal>
        {TERMS.map(([term, sub, lead, body], i) => (
          <div key={term} style={{ '--i': i }}>
            <div className="wb-term"><strong>{term}</strong>{sub && <span>{sub}</span>}</div>
            <i />
            <div className="wb-term-body"><h3>{lead}</h3><p>{body}</p></div>
          </div>
        ))}
      </section>

      {/* 인물 */}
      <section className="wb-cast">
        <div className="wb-title">
          <span>Characters</span>
          <h2>숫자 위에서 살아가는 사람들</h2>
        </div>
        <div className="wb-cast-row">
          {CAST.map((c) => (
            <button key={c.id} onClick={() => go(c.id)}>
              <div className="wb-card" style={{ aspectRatio: c.ratio }}><Photo src={c.src} crop={c.crop} /></div>
              <div className="wb-cast-name"><strong>{c.en}</strong><span>{c.ko}</span></div>
            </button>
          ))}
        </div>
      </section>

      {/* 인물 관계도 */}
      <section className="wb-rel">
        <div className="wb-title">
          <span>Relationships</span>
          <h2>인물 관계도</h2>
        </div>
        <div className="wb-map">
          {EDGES.map(([id, cls, src]) => <img className={`wb-edge ${cls}${dim(id)}`} key={cls} src={img(src)} alt="" />)}
          <div className="wb-node player">
            <div className="wb-avatar">
              <div className="wb-photo" style={{ left: -256, top: -9, width: 812, height: 452 }}><Photo src="rel-player.webp" crop={[-49.99, -0.63, 200.21, 201.36]} /></div>
            </div>
            <strong>Player</strong>
          </div>
          {/* 인물 프로필에 마우스를 올리면 그 인물이 1.2배로 커지고, 나머지는 흐려진다. */}
          {NODES.map((n) => (
            <button className={`wb-node${focus === n.id ? ' on' : ''}${dim(n.id)}`} key={n.id} style={{ left: n.left, top: n.top }} onClick={() => go(n.id)}
              onMouseEnter={() => setFocus(n.id)} onMouseLeave={() => setFocus(null)} onFocus={() => setFocus(n.id)} onBlur={() => setFocus(null)}>
              <div className="wb-avatar">
                <div className="wb-photo" style={{ left: n.box[0], top: n.box[1], width: n.box[2], height: n.box[3] }}><Photo src={n.src} crop={n.crop} /></div>
              </div>
              <strong>{n.en}</strong>
              <span>{n.ko}</span>
            </button>
          ))}
          {LABELS.map(([id, text, left, top]) => <p className={`wb-label${dim(id)}`} key={id} style={{ left, top }}><span>{text}</span></p>)}
        </div>
      </section>

      {/* 인물 상세 */}
      {PEOPLE.map((p) => (
        <section className={`wb-person${p.last ? ' last' : ''}`} id={`wb-${p.id}`} key={p.id} style={{ padding: p.pad }}>
          <div className="wb-person-row">
            <div className="wb-portrait"><Photo src={p.portrait} crop={p.portraitCrop} /></div>
            <div className="wb-info">
              <div className="wb-info-text">
                <div className="wb-name" style={{ gap: p.gap }}>
                  <strong style={p.enFont ? { fontFamily: `var(--${p.enFont})` } : undefined}>{p.en}</strong><span>{p.ko}</span>
                </div>
                <p style={{ width: p.textW }}>{p.body}</p>
              </div>
              <div className="wb-panel">
                {p.views.map((v, i) => (
                  <div className="wb-view" key={i} style={{ left: [31, 380, 747][i], top: p.viewTop }}><img className="wb-crop" src={img(p.view)} alt="" style={crop(v)} /></div>
                ))}
              </div>
            </div>
          </div>
          <div className={`wb-stills${p.square ? ' square' : ''}`}>
            {p.stills.map((s) => <div key={s}><img src={img(s)} alt="" /></div>)}
          </div>
        </section>
      ))}

      {/* Footer */}
      <footer className="wb-footer">
        <div className="wb-brand">
          <strong>Human Quotient</strong>
          <p>HQ Research Archive — Vol. 2026.11<br />2026-2 AI 워크숍</p>
        </div>
        <div className="wb-index">
          <span>CHAPTERS</span>
          <div>{CHAPTERS.map((c, i) => <p key={c}>{`${String(i + 1).padStart(2, '0')}  ${c}`}</p>)}</div>
        </div>
        <div className="wb-refs">
          <span>REFERENCES</span>
          <div>{REFS.map((r) => <p key={r}>{r}</p>)}</div>
        </div>
      </footer>
    </div>
  )
}
