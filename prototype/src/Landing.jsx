// 시작 화면. '이 게임이 만들어진 이유'를 위에서 아래로 읽는 긴 페이지다(Figma 3461:1092).
// 1920px 너비의 무대 안에서 세로로 스크롤한다. 맨 위 히어로에 표지 영상이 깔린다.
import { useEffect, useRef, useState } from 'react'
import HeroDepth from './HeroDepth.jsx'

const BASE = import.meta.env.BASE_URL
const img = (name) => `${BASE}why/${name}`
const PLAY_NOW_COVER = `${BASE}ui/play-now-cover.jpg`
const PLAY_NOW_TITLE_MS = 2500
// 표지 영상 재생 속도. 1이 원래 속도이며, 0.6이면 한 번 왕복에 약 20초가 걸린다.
const TITLE_RATE = 0.6

// 챕터 머리. left는 글 묶음의 왼쪽 여백, w는 글 묶음의 너비, h는 머리 영역의 높이(Figma의 row).
function Head({ eyebrow, title, body, meta = [], left = 0, w = 1360, h = 501, dark }) {
  return (
    <div className="why-head">
      <div className="why-rule" />
      <div className="why-row" style={{ height: h, paddingLeft: left }}>
        <div className="why-text" style={{ width: w }}>
          <p className="why-eyebrow">{eyebrow}</p>
          <h2>{title}</h2>
          <p className="why-body">{body}</p>
          <div className="why-meta">
            {meta.map(([k, v]) => (
              <div key={k}><span>{k}</span><p>{v}</p></div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

const YES = 'YES — ‘나’로 볼 수 있다'
const NO = 'NO — ‘나’로 볼 수 없다'
const POSITIONS = [
  ['parfit.jpg', YES, '데릭 파핏', '심리적 연속성', '기억과 성격의 연속성이 이어진다면, 그 또한 나다.', 'Reasons and Persons, 1984'],
  ['chalmers.jpg', YES, '데이비드 채머스', '마음 업로딩', '뇌의 구조를 온전히 옮긴다면, 의식 또한 이어진다.', 'The Singularity, 2010'],
  ['searle.jpg', NO, '존 설', '중국어 방 논증', '이해 없이 기호를 다루는 것은 흉내에 불과하다.', 'Minds, Brains, and Programs, 1980'],
  ['olson.jpg', NO, '에릭 올슨', '동물주의', '인간은 기억의 묶음이 아니라 생물학적 유기체다.', 'The Human Animal, 1997'],
]
const TILES = [['67', '총 응답자 (명)'], ['36', '대면 게릴라 인터뷰 (명)'], ['31', '챗봇 인터뷰 (명)']]
const RANKS = [
  ['나의 감정이 담기지 않았다', '관계 안에서 오간 감정은 트윈의 것이지, 나의 것이 아니다.'],
  ['나의 의지와 진심이 담기지 않았다', '내가 선택하지 않은 말과 행동은 나의 진심이 될 수 없다.'],
  ['관계의 맥락과 상황을 알 수 없다', '나는 그 관계를 바깥에서 전해 들을 뿐, 직접 겪지 않았다.'],
]
const WORDS = [['감정', '변덕', '고유성'], ['직접 경험', '존엄성', '유일성']]
const EVIDENCE = [
  ['EMPATHY — 공감', '9.8×', '환자 질문 195건에 대한 답변 평가에서 ‘공감적’ 이상으로 평가된 비율은 챗봇 45.1%, 의사 4.6%였다.', 'Ayers et al., JAMA Internal Medicine, 2023'],
  ['HUMANLIKENESS — 인간다움', '73%', '3자 튜링 테스트에서 GPT-4.5는 73%의 비율로 ‘인간’으로 판정되었다. 실제 인간 참가자보다 높은 수치다.', 'Jones & Bergen, Large Language Models Pass the Turing Test, 2025'],
  ['CREATIVITY — 창의성', '3 / 3', '세 가지 확산적 사고 과제 모두에서 GPT-4는 인간 참가자 151명보다 더 독창적이고 정교한 응답을 내놓았다.', 'Hubert, Awa & Zabelina, Scientific Reports, 2024'],
  ['CONSCIOUSNESS — 의식', 'No barrier', '현재의 AI에는 의식이 없다. 그러나 의식의 지표를 충족하는 AI를 만드는 데 명백한 기술적 장벽은 없다.', 'Butlin, Long et al., Consciousness in Artificial Intelligence, 2023'],
]
const NOTES = [
  ['NOTE 7-a — THE AI EFFECT', 'N = 5,111', ['기계가 다가올수록,', '인간의 정의는 좁아진다'], 'AI의 발전에 관한 글을 읽은 참가자들은 성격·도덕·관계처럼 AI와 구별되는 속성을 ‘인간에게 더 본질적인 것’으로 평가했다. 인간다움의 기준이 기계가 갖지 못한 쪽으로 이동한 것이다.', 'Santoro & Monin, Journal of Experimental Social Psychology, 2023'],
  ['NOTE 7-b — DISTINCTIVENESS THREAT', 'Android', ['닮을수록,', '위협으로 느껴진다'], '인간을 닮은 로봇일수록 ‘인간 고유성’을 위협하는 존재로 인식되었다. 인간의 신체를 완벽히 복제한 안드로이드가 가장 큰 우려를 낳았고, 휴머노이드와 기계형 로봇이 그 뒤를 이었다.', 'Ferrari, Paladino & Jetten, International Journal of Social Robotics, 2016'],
]
const ERAS = [
  ['era-2030.jpg', '2030s', '구분할 수 없는 시대', 'AI가 인간의 지능과 창의성, 판단 능력까지 모방하며 대화 상대가 사람인지조차 확신할 수 없게 된다.'],
  ['era-2045.jpg', '2045', 'HQ와 휴미터', 'HQ 관리국이 설립되고, 귀에 거는 측정 장치 ‘휴미터’가 HQ를 머리 위에 실시간으로 표시한다. 높은 HQ는 더 많은 기회를 뜻한다.'],
  ['trailer.jpg', '2069. 3. 14', '크로스오버의 날', '해마다 오르던 AI의 평균 HQ가 마침내 인간을 넘어선다. AI 82, 인간 81. 그렇다면 기준은 누가 정하는가.'],
]
const ENDINGS = [
  ['zealot.jpg', 'E-01', 'AI 배척 · HQ 맹신', 'The Zealot', 'HQ를 신앙처럼 따르며, AI를 지워야 할 존재로 여기는 사람.'],
  ['insurgent.jpg', 'E-02', 'AI 수용 · HQ 거부', 'The Insurgent', '인간을 규정하는 기준 자체를 무너뜨리려는 사람.'],
  ['adapter.jpg', 'E-03', 'AI 수용 · HQ 수용', 'The Adapter', 'AI와 공존하며, 기준에 맞춰 스스로를 바꿔 가는 사람.'],
  ['outlier.jpg', 'E-04', 'AI 배척 · HQ 거부', 'The Outlier', '기준 바깥으로 밀려나, 점수 없이 살아가는 사람.'],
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
  'Ayers, J. W. et al. (2023). JAMA Internal Medicine, 183(6).',
  'Butlin, P., Long, R. et al. (2023). Consciousness in Artificial Intelligence.',
  'Hubert, K. F., Awa, K. N., & Zabelina, D. L. (2024). Scientific Reports, 14.',
  'Jones, C. R., & Bergen, B. K. (2025). Large Language Models Pass the Turing Test.',
]

export default function Landing({ onStart, onSkip, onCommunity, muted, onMute }) {
  const scroller = useRef(null)
  useEffect(() => {
    const cover = new Image()
    cover.src = PLAY_NOW_COVER
  }, [])
  const start = onStart
  const community = onCommunity
  // 상단 메뉴로 해당 챕터까지 부드럽게 내려간다.
  const go = (id) => { const el = document.getElementById(id); if (el && scroller.current) scroller.current.scrollTo({ top: el.offsetTop, behavior: 'smooth' }) }
  // Enter로 시작한다. Space와 방향키는 페이지를 읽어 내려가는 데 쓴다.
  useEffect(() => {
    const onKey = (e) => {
      const el = scroller.current
      if (e.repeat && e.code !== 'ArrowDown' && e.code !== 'ArrowUp') return
      if (e.code === 'Enter') { e.preventDefault(); onStart() }
      if (e.code === 'KeyS') onSkip()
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
    <div className="why" ref={scroller}>
      {/* Hero */}
      <section className="why-hero">
        {/* 표지 영상. 원본 1~7초를 정방향으로 붙이고 이어서 역방향으로 붙인 파일이라, 반복해도 끊기는 자리가 없다. 소리는 없다. */}
        {/* 깊이 맵을 합친 영상을 캔버스에 그려, 마우스를 따라 인물이 배경에서 떠 보이게 한다. */}
        <HeroDepth className="why-hero-video" rate={TITLE_RATE} poster={`${BASE}ui/title.jpg`} />
        <div className="why-hero-grad" />
        {/* 상단 메뉴. 히어로를 지나는 동안에는 화면 위에 붙어 있다. */}
        <div className="why-nav-track">
          <nav className="why-nav">
            {/* 소리 켜기·끄기. 로고 자리(왼쪽)에 메뉴와 같은 글자 모양으로 둔다. */}
            <div className="why-menu">
              <button className="why-sound" onClick={onMute}>{muted ? 'Sound Off' : 'Sound On'}</button>
            </div>
            <div className="why-menu">
              <button onClick={() => go('why-overview')}>Overview</button>
              <button onClick={() => go('why-characters')}>Characters</button>
              <button onClick={community}>Community</button>
            </div>
          </nav>
        </div>
        <div className="why-title">
          <div>
            <h1>Human Quotient</h1>
            <p>AI가 나를 닮아 갈수록, 인간다움은 무엇으로 남을까?</p>
          </div>
          <button className="why-playnow" onClick={start}><img src={img('play-arrow.svg')} alt="" /><span>Play Now</span></button>
        </div>
      </section>

      {/* Ch.01 */}
      <section className="why-prologue" id="why-overview">
        <div className="why-prologue-head">
          <span>Prologue</span>
          <h2>AI가 나보다 나를 더 잘 알게 된다면?</h2>
        </div>
        <div className="why-prologue-body">
          <p>
            취향을 정확히 읽어 내고, 말투와 행동을 자연스럽게 모방하며, 지나온 기억마저 고스란히 이어받는 AI.<br />
            기술이 발전할수록 AI는 단순히 인간을 보조하는 존재를 넘어, 한 사람의 정체성과 삶을 정교하게 재현하는 존재로<br />
            나아가고 있다. 나보다 나를 더 잘 이해하는 듯한 존재, 나의 기억과 취향을 공유하고 나와 구별하기 어려울 만큼<br />
            닮아 있는 존재가  눈앞에 나타난다면 어떨까? 그 존재를 여전히 나와 다른 타인이라고 말할 수 있을까?
          </p>
          <strong>나와 똑같은 존재는 과연 또 다른 ‘나’가 될 수 있을까?</strong>
        </div>
      </section>
      <section className="why-band"><img src={img('band.jpg')} alt="" /></section>

      {/* Ch.02 */}
      <section className="why-cases">
        <p>영화와 문학은 오래전부터 나와 똑같은 존재가 만들어진다면 어떤 일이 벌어질지 상상해 왔다. 몸, 기억, 행동, 성격 등.<br />한때는 허구 속 이야기로 여겨졌던 이러한 상상은 이제 현실의 기술을 통해 구체화되고 있다.</p>
        <div className="why-cases-row">
          <div style={{ width: 752 }}><img src={img('case-a.jpg')} alt="" style={{ left: '-7.85%', width: '115.64%' }} /></div>
          <div style={{ width: 836 }}><img src={img('case-b.jpg')} alt="" /></div>
          <div style={{ width: 835 }}><img src={img('case-c.jpg')} alt="" /></div>
        </div>
      </section>

      {/* Ch.03 */}
      <section className="why-sec light why-philo">
        <div className="why-philo-head">
          <span>Research</span>
          <h2>그럼 ‘나’를 규정짓는 기준?</h2>
        </div>
        <div className="why-head">
          <div className="why-rule" />
          <div className="why-row" style={{ height: 367 }}>
            <div className="why-text" style={{ width: 1360 }}>
              <p className="why-eyebrow">DESK RESEARCH — PHILOSOPHY</p>
              <p className="why-body">기억과 성격이 이어지면 나라고 할 수 있을까? 뇌를 그대로 옮겨도, 몸이 달라지면 다른 존재일까? 철학자들은 기억, 의식, 몸처럼 서로 다른 기준으로 이 질문에 답해 왔다.</p>
            </div>
          </div>
        </div>
        <div className="why-positions">
          {POSITIONS.map(([src, side, name, view, quote, book]) => (
            <div key={name}>
              <span>{side}</span>
              <div className="why-who"><img src={img(src)} alt="" /><div><strong>{name}</strong><em>{view}</em></div></div>
              <p>{quote}</p>
              <cite>{book}</cite>
            </div>
          ))}
        </div>
      </section>

      {/* Ch.04 */}
      <section className="why-sec dark">
        <Head left={360} w={1120} eyebrow="FIELD RESEARCH — DATA" title="AI 트윈은 왜 ‘나’로 인정받지 못했을까"
          body="직접 사람들에게 물었다. 2026년 10월, 67명의 답을 모았다. 많은 응답자는 AI 트윈을 자신과 다른 존재로 봤다. 닮은 기억보다 중요했던 건 감정과 의지, 그리고 관계를 직접 겪었는지였다."
          meta={[['PERIOD', '2026. 10. 15 – 10. 16'], ['METHOD', '2인 1조 게릴라 인터뷰 · 챗봇 인터뷰'], ['SAMPLE', 'N = 67']]} />
        <div className="why-chart">
          <div className="why-tiles">
            {TILES.map(([n, label]) => <div key={n}><strong>{n}</strong><p>{label}</p></div>)}
          </div>
          <div className="why-bar"><i style={{ width: 902, background: '#fff' }} /><i style={{ width: 776, background: '#8a9aa1' }} /></div>
          <div className="why-bar-labels"><p>■ 대면 인터뷰  36명 · 54%</p><p>챗봇 인터뷰  31명 · 46% ■</p></div>
        </div>
        <div className="why-ranks">
          <div className="why-ranks-head"><h3>‘나의 관계’가 아니라고 답한 이유</h3><span>RANKED BY MENTIONS</span></div>
          {RANKS.map(([t, d], i) => (
            <div className="why-rank" key={t}><b>{i + 1}</b><h3>{t}</h3><p>{d}</p></div>
          ))}
        </div>
      </section>

      {/* Ch.05 */}
      <section className="why-sec light why-oneline">
        <Head eyebrow="FINDINGS — HUMANITY" title={'왜냐면, AI는 “인간성”이 없기 때문!'}
          body="응답자들은 AI가 따라 하기 어렵다고 느낀 감정, 변덕, 고유성, 직접 경험, 존엄성, 유일성을 꼽았다. 우리는 이 답변을 바탕으로 사람들이 말하는 ‘인간다움’의 모습을 여섯 가지로 정리했다."
          meta={[['SOURCE', 'Field Research · N = 67']]} />
        <div className="why-words">
          {WORDS.map((row, r) => (
            <div className="why-words-row" key={r}>
              {row.map((w, i) => <div key={w}><span>{String(r * 3 + i + 1).padStart(2, '0')}</span><p>{w}</p></div>)}
            </div>
          ))}
          <div className="why-equals">
            <p>“이 관계에서 나는 관찰자에 지나지 않는다.”<br />— 필드리서치 응답 중</p>
            <div><i>=</i><strong>인간성</strong></div>
          </div>
        </div>
      </section>

      {/* Ch.06 */}
      <section className="why-sec mid">
        <Head left={360} w={1120} eyebrow="REFRAMING — COUNTER-EVIDENCE" title={<>그러나 AI는 정말<br />그것을 가질 수 없는가</>}
          body="사람들이 인간만의 영역이라 믿은 공감과 창의성, 그리고 ‘인간다움’은 최근 연구에서 잇따라 AI에 의해 재현되고 있다. 재현이 곧 소유를 뜻하지는 않는다. 그러나 그 경계가 빠르게 흐려지고 있다는 사실만큼은 분명하다."
          meta={[['EVIDENCE', '학술 연구 4편'], ['PERIOD', '2023 – 2025']]} />
        <div className="why-evidence">
          {EVIDENCE.map(([tag, big, body, src]) => (
            <div key={tag}><span>{tag}</span><strong>{big}</strong><p>{body}</p><cite>{src}</cite></div>
          ))}
        </div>
      </section>

      {/* Ch.07 크로노스 */}
      <section className="why-kronos">
        <div className="why-kronos-img"><img src={img('kronos.jpg')} alt="" /></div>
        <div className="why-kronos-grad" />
        {/* 그림 일부를 가리는 모자이크. Figma의 셰이더 결과를 그대로 내보낸 이미지다(180×181, 원형). */}
        <div className="why-kronos-blur" />
        <img className="why-kronos-mosaic" src={img('mosaic.png')} alt="" />
        <div className="why-kronos-copy">
          <span>CHAPTER 07 — HYPOTHESIS</span>
          <h2>인간성은 지위를 지키기 위해<br />인간이 정한 경계선이 되었다</h2>
          <p>자식에게 왕좌를 빼앗기지 않으려 했던 크로노스처럼.</p>
        </div>
        <p className="why-kronos-fig">Fig. 7   크로노스(사투르누스) 신화</p>
      </section>

      {/* Ch.07 연구 노트 */}
      <section className="why-notes">
        <div className="why-notes-row">
          {NOTES.map(([tag, big, title, body, src]) => (
            <div key={tag}><span>{tag}</span><strong>{big}</strong><h3>{title[0]}<br />{title[1]}</h3><p>{body}</p><cite>{src}</cite></div>
          ))}
        </div>
        <div className="why-conclusion">
          <p>인간성의 기준은 고정된 본질이 아니라,<br />AI가 다가설 때마다 한 걸음씩 물러나는 경계일지 모른다.</p>
        </div>
      </section>

      {/* Ch.08 */}
      <section className="why-mirror">
        <img className="why-mirror-img" src={img('mirror.jpg')} alt="" />
        <div className="why-mirror-shade" />
        <div className="why-glass">
          <span>CHAPTER 08 — OUR DEFINITION</span>
          <h2>AI 시대의 오인이란,<br />AI가 재현한 ‘나’를 마주하며<br />그와 구별되는 인간성을 다시 정의하는 과정이다.</h2>
          <i />
          <p>인간성은 AI가 할 수 없는 무엇이 아니라,<br />인간이 앞으로 살아가기 위해 필요한 선택과 지향, 그리고 이해다.</p>
        </div>
      </section>

      {/* Ch.09 */}
      <section className="why-sec light">
        <Head eyebrow="WORLDBUILDING — HUMAN QUOTIENT" title={<>인간다움이<br />점수로 매겨지는 도시</>}
          body="우리는 이 질문을 하나의 세계로 옮겼다. 2045년, 인간다움을 수치화한 지표 HQ와 측정 장치 ‘휴미터’가 일상이 된 도시. 인터랙티브 스토리 필름 〈Human Quotient〉는 관객을 그 세계의 한가운데로 초대한다."
          meta={[['FORMAT', 'Interactive Story Film'], ['SETTING', '2030s – 2069'], ['ENDINGS', '4']]} />
        <div className="why-trailer">
          <img src={img('trailer.jpg')} alt="" />
          <div className="why-trailer-shade" />
          <div className="why-trailer-play"><img src={img('play.svg')} alt="" /></div>
          <p className="why-trailer-label">VIDEO   Human Quotient — Official Trailer</p>
        </div>
        <div className="why-eras">
          {ERAS.map(([src, year, title, body]) => (
            <div key={year}>
              <img src={img(src)} alt="" />
              <div><strong>{year}</strong><h3>{title}</h3><p>{body}</p></div>
            </div>
          ))}
        </div>
      </section>

      {/* Ch.10 */}
      <section className="why-sec mid" id="why-characters">
        <Head left={280} w={1280} h={458} eyebrow="ENDINGS — YOUR CHOICE" title={<>이 세계에서,<br />당신은 어떤 사람이 될 것인가</>}
          body="AI를 받아들일 것인가, HQ를 믿을 것인가. 두 개의 축 위에서 이어지는 선택은 네 가지 결말로 수렴한다."
          meta={[['AXIS', 'AI 수용 × HQ 신뢰'], ['ENDINGS', '4']]} />
        <div className="why-endings">
          {ENDINGS.map(([src, no, axis, name, body]) => (
            <div key={no}>
              <img src={img(src)} alt="" />
              <div>
                <div className="why-ending-top"><span>{no}</span><em>{axis}</em></div>
                <strong>{name}</strong>
                <p>{body}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="why-cta">
          <p>당신의 선택은,<br />또 하나의 기록으로 남는다.</p>
          <div>
            <button className="why-btn fill" onClick={start}>필름 플레이하기</button>
            <button className="why-btn line" onClick={community}>커뮤니티 아카이브 보기</button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="why-footer">
        <div className="why-brand">
          <strong>Human Quotient</strong>
          <p>HQ Research Archive — Vol. 2026.02<br />2026-2 AI 워크숍 · 아린 · 민석 · 지민 · 유빈</p>
        </div>
        <div className="why-index">
          <span>CHAPTERS</span>
          {CHAPTERS.map((c, i) => <p key={c}>{`${String(i + 1).padStart(2, '0')}  ${c}`}</p>)}
        </div>
        <div className="why-refs">
          <span>REFERENCES</span>
          {REFS.map((r) => <p key={r}>{r}</p>)}
        </div>
      </footer>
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
