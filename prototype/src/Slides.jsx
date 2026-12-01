import React, { useEffect, useRef, useState } from 'react'
import { applause } from './sound.js'

/* ───────── 발표용 뒷부분 장표 (Figma 3922:1700)
   #/presentation 으로 연 판에서만 커뮤니티 맨 아래의 버튼으로 열린다.
   장표는 열세 장이고, 몇 장은 한 화면 안에서 단계(sub)가 나뉜다. →·Space·클릭은 다음, ←는 이전, Esc는 닫기. */

const BASE = import.meta.env.BASE_URL
const img = (name) => `${BASE}deck/${name}`

function Head({ label, title, sub }) {
  return (
    <header className="deck-head">
      <p className="deck-label">{label}</p>
      {title && <h1>{title}</h1>}
      {sub && <p className="deck-sub">{sub}</p>}
    </header>
  )
}

// 흐린 타원 빛. Figma의 glow 상자(x·y·w·h)를 그대로 받고, 그림은 블러 여백만큼 상자 밖으로 나간다.
function Glow({ file, box, bleed: [v, h] }) {
  return (
    <div className="deck-glow" style={{ left: box[0], top: box[1], width: box[2], height: box[3] }}>
      <img src={img(file)} alt="" style={{ top: `${-v}%`, left: `${-h}%`, width: `${100 + 2 * h}%`, height: `${100 + 2 * v}%` }} />
    </div>
  )
}

/* 1 · 결말 분포 (3876:70 → 3924:1617) */
const DIST = [
  { name: 'The Adapter', pct: '8', n: 1, h: 69, color: '#1f2d33' },
  { name: 'The Insurgent', pct: '31', n: 4, h: 275, color: '#5d7476', tight: true },
  { name: 'The Zealot', pct: '8', n: 1, h: 69, color: '#a9b9bb' },
  { name: 'The Outlier', pct: '54', n: 7, h: 481, color: '#c9d3d4', top: true },
]

function Dist() {
  return (
    <>
      <Head label="Playtest" title="주변인을 대상으로 인터뷰와 테스트를 진행했습니다" sub="13명 참여 (2026. 12. 01 기준)" />
      <div className="deck-dist">
        <div className="deck-bars">
          {DIST.map((d) => <i key={d.name} style={{ height: d.h, background: d.color }} />)}
        </div>
        <div className="deck-legend">
          {DIST.map((d) => (
            <div className={`deck-legend-item ${d.top ? 'top' : ''}`} key={d.name}>
              <p className="deck-legend-name"><i style={{ background: d.color }} />{d.name}</p>
              <p className="deck-legend-num">
                <span className={`deck-pct ${d.tight ? 'tight' : ''}`}><b>{d.pct}</b><em>%</em></span>
                <small>({d.n}명)</small>
              </p>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

/* 2 · 인터뷰이 반응 캡처 (3862:3112). 가림 사각형은 이름·프로필을 덮는 자리 그대로다. */
const SKY = '#b5cfe2'
const INK = '#0a0f14'
const CHATS = [
  { file: 'chat1.png', w: 452.125, pic: { height: '121.64%', left: '-17.93%', top: '-21.63%', width: '145.84%' },
    covers: [[9.97, 190.22, 86.783, 36.716, SKY], [9.97, 370.47, 86.783, 36.716, SKY]] },
  { file: 'chat2.png', w: 320.345, pic: { height: '100%', left: 0, top: 0, width: '178.78%' },
    covers: [
      [87.38, 10.44, 65.536, 23.745, INK], [91.18, 296.33, 85.481, 23.745, INK], [91.18, 397.96, 85.481, 23.745, INK],
      [16.15, 335.27, 51.289, 51.289, 'rgba(10,15,20,0.1)', 23.764], [16.15, 233.64, 51.289, 51.289, 'rgba(10,15,20,0.1)', 23.764], [16.15, 436.9, 51.289, 51.289, 'rgba(10,15,20,0.1)', 23.764],
      [116.5, 114.76, 41.732, 26.082, 'rgba(10,15,20,0.1)', 8.464], [95.64, 234.74, 43.471, 26.082, 'rgba(10,15,20,0.1)', 8.464],
    ] },
  { file: 'chat3.png', w: 659.262, pic: { height: '101.61%', left: '-14.68%', top: '-0.8%', width: '148.14%' }, covers: [] },
  { file: 'chat4.png', w: 462.499, pic: { height: '100%', left: '-40.52%', top: 0, width: '189.75%' },
    covers: [[15.47, 35.28, 224.905, 105.838, SKY], [77.21, 202.85, 52.919, 61.739, 'rgba(255,255,255,0.1)', 9.035]] },
]

function Chats() {
  return (
    <>
      <Head label="Playtest" title="인터뷰이들의 반응은 다양했습니다" />
      <div className="deck-chats">
        {CHATS.map((c) => (
          <div className="deck-chat" key={c.file} style={{ width: c.w }}>
            <img src={img(c.file)} alt="" style={c.pic} />
            {c.covers.map(([left, top, width, height, background, blur], i) => (
              <i key={i} style={{ left, top, width, height, background, ...(blur ? { backdropFilter: `blur(${blur}px)`, WebkitBackdropFilter: `blur(${blur}px)` } : null) }} />
            ))}
          </div>
        ))}
      </div>
    </>
  )
}

/* 3 · 결말별 플레이어 반응 (3876:116) */
function Tag({ name, n }) {
  return <div className="deck-tagrow"><span className="deck-tag">{name}</span><small>{n}명</small></div>
}

function Reactions() {
  return (
    <>
      <Head label="Playtest" title="인터뷰이들의 반응은 다양했습니다" />
      <div className="deck-react">
        <section className="deck-box wide">
          <div className="deck-box-top">
            <Tag name="The Outlier" n={5} />
            <h2>숫자로는 인간다움을 증명할 수 없다.</h2>
          </div>
          <ul>
            <li>인간다움은 점수가 아니라 공감과 마음의 울림에서 온다</li>
            <li>점수에 매달릴수록 마음은 공허해진다, 일기장에 거짓말을 쓰는 기분</li>
            <li>AI가 계속 발달하면 AI와 인간을 가르는 일 자체가 무의미해질 것</li>
            <li>스스로 100점이라 여겼던 인간성을 다시 돌아보게 됐다</li>
          </ul>
        </section>
        <div className="deck-react-row">
          <section className="deck-box">
            <div className="deck-box-top">
              <Tag name="The Adapter" n={2} />
              <h2>점수를 따랐지만, 무언가를 잃었다.</h2>
            </div>
            <p>HQ를 올리려 애쓸수록 자기만의 기준이 사라지고,<br />왠지 무언가를 잃어버린 기분이 들었다.</p>
          </section>
          <section className="deck-box">
            <div className="deck-box-top">
              <Tag name="The Insurgent" n={1} />
              <h2>지키고 싶었던 건 인간다움이 아니었다.</h2>
            </div>
            <p>지키고 싶었던 건 ‘인간다움’이라는 기준이 아니라 기본적인 예의와 존중이었다.</p>
          </section>
        </div>
      </div>
    </>
  )
}

/* 4 · 인사이트 (3876:150 · 3912:1536 · 3912:1556 → 3912:1512)
   카드가 하나씩 올라오며 강조되고, 마지막 단계에서 세 장이 작아져 올라가며 정리 문장이 아래에서 올라온다. */
// 줄바꿈은 작아진 카드(정리 단계) 기준으로 고정한다. 카드가 줄어들 때 줄이 다시 나뉘지 않는다.
const INSIGHTS = [
  { title: <>숫자는 인간다움을 <br />증명할 수 없다</>, body: <>점수를 올리려 할수록 공허해지고 자신만의<br />기준을 잃는다는 반응. 인간다움은 공감과<br />마음의 울림에서 온다는 의견.</> },
  { title: <>판단받는 경험이 <br />반감과 성찰로 이어졌다</>, body: <>느끼는 대로 선택했는데 경직된 기준으로 <br />평가받자 반감이 생기거나, 스스로 매긴 <br />점수를 다시 돌아보게 됐다는 반응.</> },
  { title: <>AI와 인간을 가르는 <br />기준 자체를 되묻다</>, body: <>AI가 발달하면 구분이 의미 없어질 것이라는<br />의견, 지키고 싶었던 건 ‘인간다움’이 아니라<br />예의와 존중이었다는 의견.</> },
]
// 단계별 glow 상자 [x, y, w, h]
const INSIGHT_GLOW = [[-1097, 717, 1520, 913], [562, 717, 796, 913], [1549, 717, 1520, 913], [200, 666, 1520, 913]]

function Insight({ sub }) {
  const done = sub === 3
  // 카드에 커서를 올리면 그 카드가 올라오며 강조되고 빛도 따라간다(Figma 주석: 호버하면 강조). 커서를 떼면 지금 단계의 카드로 돌아간다.
  const [hover, setHover] = useState(null)
  const lit = done ? null : hover ?? sub
  return (
    <>
      <Glow file="glow-a.svg" box={INSIGHT_GLOW[lit ?? 3]} bleed={[28.48, 17.11]} />
      <Head label="Playtest" title="점수로 매겨진 인간다움에, 플레이어들은 반문했습니다" />
      <div className={`deck-insights ${done ? 'done' : ''}`}>
        {INSIGHTS.map((c, i) => (
          <article key={i} className={lit === i ? 'on' : ''} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
            <h2>{c.title}</h2>
            <p>{c.body}</p>
          </article>
        ))}
      </div>
      <p className={`deck-insight-sum ${done ? 'on' : ''}`}>HQ라는 하나의 점수 대신,<br />플레이어들은 각자의 언어로 인간다움을 다시 정의하고 있었습니다.</p>
    </>
  )
}

/* 4-2 · 성찰에 이르는 여섯 단계 (3942:1834). 점 열두 개 가운데 밝은 점이 그 단계에 이른 정도를 나타낸다. */
// [영문, 국문, 밝은 점 수]
const STAGES = [['Encounter', '마주침', 12], ['Inspect', '살펴봄', 9], ['Recognize', '알아봄', 7], ['Decipher', '해독함', 5], ['Interpret', '해석함', 3], ['Reflect', '성찰함', 2]]

function Stages() {
  return (
    <>
      <Glow file="glow-a.svg" box={[200, 666, 1520, 913]} bleed={[28.48, 17.11]} />
      <div className="deck-stages">
        {STAGES.map(([en, ko, lit], i) => (
          <div className={'deck-stage ' + (i >= 3 ? 'hi' : 'lo')} key={en} style={{ '--d': 0.25 + i * 0.12 }}>
            <small>{String(i + 1).padStart(2, '0')}</small>
            <div className="deck-stage-name">
              <strong>{en}</strong>
              <span>{ko}</span>
            </div>
            {/* 점 열두 개가 하나씩 도로록 튀어나오고, 이어서 밝은 점이 차례로 켜진다 */}
            <div className="deck-dots">
              {Array.from({ length: 12 }, (_, j) => <i key={j} className={j < lit ? 'lit' : ''} style={{ '--j': j }} />)}
            </div>
          </div>
        ))}
      </div>
      <Head label="Retrospective" title="성찰에 이르는 여섯 단계" />
      <p className="deck-stages-sum">우리의 예상보다 더 높은 단계로 나아간 플레이어들이 많이 있었습니다.</p>
    </>
  )
}

/* 5 · Discussion (3889:3848 → 3912:1604). 둘째 질문이 첫째를 밀어 올리며 들어오고 얼굴 그림도 같이 줄어든다. */
function Discussion({ sub }) {
  return (
    <>
      <img className={`deck-ask-face ${sub ? 'small' : ''}`} src={img('face1.png')} alt="" />
      <div className="deck-asks">
        <div className="deck-ask"><p>AI와 구별되는 인간적인, 인간만의 가치가 있을까?</p></div>
        <div className={`deck-ask second ${sub ? 'on' : ''}`}><p>왜 인간은 AI를 인간보다 열등하다고 생각하는가?<br />혹은 AI가 인간보다 열등한 존재이기를 바라는가?</p></div>
      </div>
      <Head label="Discussion" title="우리팀은 이런게 궁금했어요" />
    </>
  )
}

/* 6 · 인용 세 장 (3889:3876 · 3889:4159 · 3889:4178) */
function Quote1() {
  return (
    <>
      <Glow file="glow-b.svg" box={[-419, 452, 1600, 800]} bleed={[50, 25]} />
      <p className="deck-quote" style={{ left: 80, top: 80, width: 1187 }}>인간성은 독점권이 아니라 선택과 지향에 가까운 것 같아요.</p>
      <p className="deck-quote" style={{ left: 80, top: 688, width: 1262 }}>
        <b>“AI가 못하는 게 뭐지?”</b>가 아니라 <br />
        <b>“나는 무엇을 하고 싶고, 무엇을 중요하게 여기지?”</b>에 집중하는 거죠.
      </p>
      <img className="deck-face" src={img('face2.png')} alt="" style={{ left: 1267, top: 344, width: 779, height: 779 }} />
    </>
  )
}

function Quote2() {
  return (
    <>
      <Glow file="glow-b2.svg" box={[-534, -245, 1600, 800]} bleed={[50, 25]} />
      <p className="deck-quote nowrap white" style={{ left: 100, top: 80, letterSpacing: '-2.88px' }}>
        계산기가 계산을 더 잘해도 수학자가 사라지지 않았듯,<br />
        무언가를 ‘할 수 있느냐’보다 <b>‘왜 하고 싶은가’</b>가<br />
        <b>사람을 사람답게 만드는 것</b> 같고요.
      </p>
      <img className="deck-face flip" src={img('face3.png')} alt="" style={{ left: 1216, top: 344, width: 736, height: 736 }} />
    </>
  )
}

function Quote3() {
  return (
    <>
      <Glow file="glow-b2.svg" box={[785, 450, 1600, 800]} bleed={[50, 25]} />
      <img className="deck-face flip" src={img('face4.png')} alt="" style={{ left: -170, top: 344, width: 736, height: 736 }} />
      <p className="deck-quote nowrap" style={{ right: 97, top: 688, textAlign: 'right' }}>
        다만 하나 덧붙이면, 인간성을 묻는 것 자체가<br />
        나쁜 건 아니라고 생각해요. 방어하려고 묻는 것과,<br />
        <b>나를 더 잘 알고 싶어서 묻는 건 다르니까요.</b>
      </p>
    </>
  )
}

/* 7 · Limitation & Next Step (3918:70 → 3862:3170)
   한 화면에서 이어진다. 가운데 문장이 그대로 작아지며 위로 올라가 윗문단 자리에 앉고(같은 요소라 글이 바뀌지 않는다), 세로선이 점 달린 선으로 이어지며 후속 연구가 아래에서 올라온다. */
function Research({ sub }) {
  return (
    <div className={`deck-rs ${sub ? 'next' : ''}`}>
      <p className="deck-label deck-label-solo">{'Limitation & Next Step'}</p>
      <span className="deck-tag big deck-rs-tag">This Research</span>
      <p className="deck-big soft deck-rs-big">
        이번 연구에서는 <b>‘인간성이란 무엇인가?’</b>라는 질문을 던지고,<br />
        <b>기존의 인간성에 대한 기준에 의문을 제기</b>했습니다.
      </p>
      <i className="deck-rule deck-rs-rule" />
      <img className="deck-line" src={img('line.svg')} alt="" />
      <span className="deck-tag big deck-next-tag">Next Research</span>
      <p className="deck-big deck-next">
        후속 연구에서는 <b>참여자들이 정해진 틀에서 벗어나</b> <br />
        <b>인간성이란 무엇인지 </b>자유롭게 상상하고, 각자의 생각을 나누며<br />
        논의를 확장해 나갈 수 있을 것으로 기대합니다.
      </p>
    </div>
  )
}

/* 9 · Retrospective (3918:93) */
const RETRO = [
  [
    { name: '민석', h: 265, text: <>AI 워크숍을 진행하면서, AI가 없으면 이제는 정말 힘든 사회가 되어버렸구나 싶었습니다. 저조차도 부족한 크레딧에 허덕이며 과제를 진행하면서 AI에게 끌려가는 저의 모습이 초라했던거같기도.....<br />앞으로 디자이너로서 저는 잘 살 수 있을까요...?</> },
    { name: '아린', h: 265, text: 'AI가 발전한 이후부터 무언가를 할 때 어디까지 내가 직접 해야 하고, 얼만큼 열심히 살아야 하는지, 어디까지가 AI의 활용이고 어디까지가 위임인지 그 경계를 알기 어려웠습니다. 하지만 정말 인간다운 이번 수업을 통해 제가 인간으로서 뭘 할 수 있는지 느끼고 실천한 것 같아요.' },
  ],
  [
    // 가운데 줄은 높이를 정하지 않는다. 두 카드가 긴 쪽에 맞춰 같이 늘어난다.
    { name: '유빈', text: 'AI 시대에 AI를 두려워하는 사람도 많은데, 저희는 AI와 공존할 수 있는 방법에 대해 많은 고민을 했던 것 같아요. 이 게임 조차도 AI와 공존하며 만들엇죠...ㅎAI 최고 근데 날 잡아먹진말아줘.....졸전 준비하며 병행하느라 정말 힘들었지만 그래도 좋은 팀원들과 교수님 덕분에 힐링 타임이었어요~!(기말 기간은 X)' },
    { name: '효진', text: <>언니오빠들이 맨날 북북북 해줘서 좋았어요...ㅎ AI는 태어난지 <br />3년됏는데도 맨날 욕먹는데 저는 22년됫는데도 안먹어서 조앗어요...<br />AI사랑단으로써... 단순히 이렇게 AI를 사랑하기만 해도 되는걸까...? 내가 한 선택들에 대한 위험들에 대해서 생각해보게 되는 수업이었습니다.</> },
  ],
  [
    { name: '지민', h: 230, text: '지금까지는 AI가 나왔으니 이걸 어떻게 더 잘 쓸지, 어떻게 더 새로운 걸 만들지를 주로 고민해 왔습니다. 그런데 이번 프로젝트를 하면서, AI가 사람들의 삶을 바꾸는 만큼 이제는 더 근본적인 질문들을 함께 고민해야 한다는 걸 느꼈습니다. 기술이 특이점에 다가갈수록 인문학적인 성찰이 더 중요해지는 것 같습니다. 무엇보다 하나의 현상을 여러 시선으로 바라보는 법을 김혜수 선생님께 배울 수 있어서, 정말 의미 있는 수업이었습니다.' },
  ],
]

function Retro() {
  return (
    <>
      <img className="deck-retro-bg" src={img('retro.jpg')} alt="" />
      {/* 작업하던 날들의 사진 여섯 장이 먼저 빠르게 지나가고, 이어서 위의 사진이 나와 연해진다 */}
      {[1, 2, 3, 4, 5, 6].map((n) => <img key={n} className="deck-retro-flash" src={img(`retro${n}.jpg`)} alt="" style={{ '--n': n - 1 }} />)}
      <Head label="Retrospective" title="14주를 돌아보며...." />
      <div className="deck-retro">
        {RETRO.map((row, i) => (
          <div className="deck-retro-row" key={i}>
            {row.map((q) => (
              <article key={q.name} style={{ height: q.h }}>
                <span className="deck-tag small">{q.name}</span>
                <p>{q.text}</p>
              </article>
            ))}
          </div>
        ))}
      </div>
    </>
  )
}

/* 10 · 마지막 질문 (3862:3182) */
function Last() {
  return (
    <>
      <Glow file="glow-b4.svg" box={[160, 718, 1600, 800]} bleed={[50, 25]} />
      <div className="deck-last">
        <p>우리가 남기는 다음 논쟁은?</p>
        <h1>도래한 AI 시대에 우린 어떤 존재로<br />살아가야할까요?</h1>
      </div>
    </>
  )
}

/* 11 · 감사 인사 (3944:1701). 제리 다섯 마리가 인사하는 GIF(원본 네 마리에 한 마리를 더 붙였다)와 박수 소리. */
function Thanks({ on }) {
  // 장표가 켜지면 박수 소리가 난다. 넘기거나 닫으면 바로 잦아든다.
  useEffect(() => (on ? applause() : undefined), [on])
  return (
    <>
      <Glow file="glow-b4.svg" box={[160, 718, 1600, 800]} bleed={[50, 25]} />
      <h1 className="deck-thanks-title">감사합니다!!!</h1>
      <img className="deck-thanks" src={img('thanks.gif')} alt="" />
    </>
  )
}

const SLIDES = [
  { C: Dist },
  { C: Chats },
  { C: Reactions },
  { C: Insight, steps: 4, dark: true },
  { C: Stages, dark: true },
  { C: Discussion, steps: 2, dark: true },
  { C: Quote1, dark: true },
  { C: Quote2, dark: true },
  { C: Quote3, dark: true },
  { C: Research, steps: 2 },
  { C: Retro },
  { C: Last, dark: true },
  { C: Thanks, dark: true },
]
// 전체 단계 번호 → [장표, 장표 안 단계]
const STEPS = SLIDES.flatMap((s, i) => Array.from({ length: s.steps || 1 }, (_, sub) => [i, sub]))

export default function Deck({ onClose }) {
  const [step, setStep] = useState(0)
  // 화면이 다시 그려지기 전에 키가 연달아 들어와도 어긋나지 않게 지금 단계를 ref로도 들고 있는다.
  const cur = useRef(0)
  const move = (d) => {
    const n = cur.current + d
    if (n < 0) return onClose()
    cur.current = Math.min(n, STEPS.length - 1)
    setStep(cur.current)
  }
  const next = () => move(1)
  const prev = () => move(-1)
  // 장표가 떠 있는 동안에는 뒤 화면(결말 카드·결과 정리)의 단축키가 움직이지 않게 캡처 단계에서 가로챈다.
  useEffect(() => {
    const onKey = (e) => {
      e.stopImmediatePropagation()
      if (e.repeat) return
      if (e.code === 'Space' || e.code === 'Enter') e.preventDefault()
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown' || e.code === 'Space' || e.code === 'Enter') next()
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === 'Backspace') prev()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })
  const [at, sub] = STEPS[step]
  return (
    <div className="deck" onClick={(e) => { e.stopPropagation(); next() }}>
      {SLIDES.map(({ C, steps = 1, dark }, i) => (
        // 지나온 장표는 마지막 단계로, 아직 안 온 장표는 첫 단계로 둔다(되돌아갈 때 끝 모습에서 이어진다).
        <section key={i} className={`deck-slide ${dark ? 'dark' : ''} ${i === at ? 'on' : ''}`}>
          <C sub={i === at ? sub : i < at ? steps - 1 : 0} on={i === at} />
        </section>
      ))}
    </div>
  )
}
