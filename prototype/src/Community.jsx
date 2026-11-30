import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ENDINGS, ENDING_ORDER, NAME } from './story.js'
import { listPosts, addPost, likePost, unlikePost, myIds, likedIds, lastResult, ANSWER_MAX, NICK_MAX } from './community-store.js'

/* ───────── 커뮤니티 (Figma 3423:889 와이어프레임 S2~S7)
   경로 B(첫 페이지 → 홈): 플레이 전에는 글이 흐리게 가려져 있다. 오른쪽 위의 [의견 남기기]로 홈에서 바로 글을 쓸 수 있다.
   경로 A(플레이 후): 분기 트리가 나오기 전에 작성 창 → [남기기]·[닫기] 모두 분기 트리로 넘어간다 (Figma 3597:1723). */

const BASE = import.meta.env.BASE_URL
const UI = `${BASE}ui/community/`
function ago(iso) {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (min < 1) return '방금'
  if (min < 60) return `${min}분 전`
  if (min < 60 * 24) return `${Math.floor(min / 60)}시간 전`
  if (min < 60 * 48) return '어제'
  return `${Math.floor(min / (60 * 24))}일 전`
}

// 의견 카드 (Figma 3550:2636). 피드·결말 탭에서 같이 쓴다.
// 답변은 세 줄까지만 보이고, 넘치면 [더보기]로 펼친다. 펼친 카드는 [접기]로 다시 줄인다.
function Card({ post, mine = false, liked = false, onLike }) {
  const text = useRef(null)
  const [long, setLong] = useState(false)
  const [open, setOpen] = useState(false)
  // 세 줄로 줄인 상태에서 글이 넘치는지 잰다. 글꼴이 늦게 실리면 줄 수가 달라지므로 그때 한 번 더 잰다.
  useLayoutEffect(() => {
    const measure = () => { const el = text.current; if (el && !open) setLong(el.scrollHeight > el.clientHeight + 1) }
    measure()
    document.fonts?.ready.then(measure)
  }, [post.answer])
  return (
    <article className={`cm-card ${mine ? 'mine' : ''} ${open ? 'open' : ''}`}>
      <div className="cm-card-row">
        <b className="cm-badge">{ENDINGS[post.ending].name}</b>
        <span className="cm-card-time">{ago(post.created_at)}</span>
      </div>
      <p className="cm-card-answer" ref={text}>{post.answer}</p>
      {long && <button className="cm-card-more" onClick={() => setOpen((v) => !v)} aria-expanded={open}>{open ? '접기' : '더보기'}</button>}
      <div className="cm-card-row">
        <span className="cm-card-nick">{post.nick}</span>
        <button className={`cm-card-like ${liked ? 'on' : ''}`} onClick={onLike} disabled={!onLike} aria-pressed={liked}>
          <img src={`${UI}${liked ? 'heart-filled' : 'heart'}.svg`} alt="" width="24" height="24" /><span>공감</span><span>{post.likes}</span>
        </button>
      </div>
    </article>
  )
}

// 결말 분포 바와 범례.
function Distribution({ counts, total }) {
  return (
    <div className="cm-dist">
      <div className="cm-bar">
        {ENDING_ORDER.map((k, i) => <i key={k} className={`cm-seg-${i + 1}`} style={{ flexGrow: counts[k] }} />)}
      </div>
      <div className="cm-legend">
        {ENDING_ORDER.map((k, i) => (
          <div key={k}>
            <img src={`${UI}dot-${i + 1}.svg`} alt="" />
            <b>{ENDINGS[k].name}</b>
            <span>{total ? Math.round((counts[k] / total) * 100) : 0}%</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// 커뮤니티 홈 (Figma 3550:2773 · 3550:3147 · 3550:3492)
function Home({ posts, status, played, liked, onLike, onClose, onWrite, onDeck }) {
  const [tab, setTab] = useState('all')
  const [sort, setSort] = useState('new')
  // 스포일러 방지. 켜져 있으면 글 전체가 흐려진다. 플레이한 사람에게는 처음부터 꺼 둔다.
  const [guard, setGuard] = useState(!played)
  const mine = useMemo(() => new Set(myIds()), [posts])

  const counts = useMemo(() => Object.fromEntries(ENDING_ORDER.map((k) => [k, posts.filter((p) => p.ending === k).length])), [posts])
  const total = posts.length
  const shown = useMemo(() => {
    const list = tab === 'all' ? [...posts] : posts.filter((p) => p.ending === tab)
    // 내 글은 맨 위에 둔다. 나머지는 최신순(받은 순서) 또는 공감순.
    return list.sort((a, b) => (mine.has(b.id) - mine.has(a.id)) || (sort === 'like' ? b.likes - a.likes : 0))
  }, [posts, tab, sort, mine])
  const end = tab === 'all' ? null : ENDINGS[tab]

  return (
    <div className="cm-home">
      <div className="cm-body">
        <header className="cm-head">
          <button className="cm-back" onClick={onClose} aria-label="돌아가기">←</button>
          <button className="cm-play" onClick={onWrite}>의견 남기기</button>
        </header>
        <div className="cm-main">
          <div className="cm-top">
            <div className="cm-summary">
              <h2>{end ? end.name : '다른 사람들은 어떤 결말에 도착했나요?'}</h2>
              <p className="cm-count">
                {end
                  ? `전체의 ${total ? Math.round((counts[tab] / total) * 100) : 0}% · ${counts[tab].toLocaleString()}명이 이 결말에 도착했습니다`
                  : `${total.toLocaleString()}명이 자신의 결말에 한 줄을 남겼습니다`}
              </p>
            </div>
            <Distribution counts={counts} total={total} />
          </div>
          <div className="cm-feed">
            <div className="cm-tabs">
              {['all', ...ENDING_ORDER].map((k) => (
                <button key={k} className={`cm-tab ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>{k === 'all' ? '전체' : ENDINGS[k].name}</button>
              ))}
            </div>
            <div className="cm-tools">
              <button className="cm-sort" onClick={() => setSort((s) => (s === 'new' ? 'like' : 'new'))}>{sort === 'new' ? '최신순' : '공감순'}  ▾</button>
              <button className="cm-toggle" onClick={() => setGuard((v) => !v)} role="switch" aria-checked={guard}>
                <span>스포일러 방지</span>
                <img src={`${UI}switch-${guard ? 'on' : 'off'}.svg`} alt="" width="62" height="34" />
              </button>
            </div>
            {status === 'loading' && <p className="cm-empty">글을 불러오는 중입니다</p>}
            {status === 'error' && <p className="cm-empty">글을 불러오지 못했습니다. 잠시 뒤에 다시 열어 주세요.</p>}
            {status === 'ready' && !shown.length && <p className="cm-empty">아직 남겨진 답이 없습니다</p>}
            <div className={`cm-grid ${guard ? 'veiled' : ''}`} aria-hidden={guard}>
              {shown.map((p) => (
                <Card key={p.id} post={p} mine={mine.has(p.id)} liked={liked.has(p.id)} onLike={() => onLike(p.id)} />
              ))}
            </div>
          </div>
          {/* 발표용 판(#/presentation)에서만 뜬다. 누르면 발표 장표가 화면 전체로 열린다. */}
          {onDeck && (
            <section className="cm-deck">
              <div>
                <h3>발표 장표</h3>
                <p>플레이테스트 결과와 논의를 정리한 장표입니다.</p>
              </div>
              <button className="cm-btn dark" onClick={onDeck}>장표 보기</button>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}

// 작성 창 (Figma 3597:1546). 질문은 엔딩 화면의 문장을 그대로 쓰고, 결말과 HQ는 플레이 기록에서 붙는다.
// 플레이 기록이 없으면(me가 없으면) 도착한 결말을 직접 고르게 한다.
function Compose({ me, onCancel, onDone }) {
  const [ending, setEnding] = useState(me?.ending ?? null)
  const end = ending ? ENDINGS[ending] : null
  const [answer, setAnswer] = useState('')
  // 닉네임은 플레이할 때 정한 이름으로 채워 두고, 고쳐 쓸 수 있게 한다.
  const [nick, setNick] = useState(me ? NAME : '')
  const [state, setState] = useState('idle')
  const ref = useRef(null)
  useEffect(() => { ref.current?.focus() }, [])
  const ok = Boolean(ending) && answer.trim().length > 0 && state !== 'sending'
  const submit = async () => {
    if (!ok) return
    setState('sending')
    try { onDone(await addPost({ ending, hq: me?.hq ?? null, answer, nick })) } catch { setState('error') }
  }
  // 한글 조합 중의 Enter는 글자를 확정하는 입력이므로 넘기지 않는다. 답변은 줄을 바꾸지 않고 Enter로 남긴다.
  const onEnter = (e) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.keyCode === 229) return
    e.preventDefault()
    submit()
  }
  return (
    <div className="cm-dim">
      <section className="cm-panel cm-compose">
        <div className="cm-compose-head">
          {me
            ? <b className="cm-badge">{end.name}</b>
            : (
              <div className="cm-pick">
                {ENDING_ORDER.map((k) => (
                  <button key={k} className={`cm-badge ${ending === k ? 'on' : ''}`} onClick={() => setEnding(k)} aria-pressed={ending === k}>{ENDINGS[k].name}</button>
                ))}
              </div>
            )}
          <div className="cm-compose-title">
            <h2>{end ? end.question : '어떤 결말에 도착했나요?'}</h2>
            <p>간단한 의견을 남겨 주세요. 남긴 답변은 커뮤니티에 공개됩니다.</p>
          </div>
        </div>
        <div className="cm-compose-fields">
          <label className="cm-field cm-nick">
            <input
              value={nick} maxLength={NICK_MAX} spellCheck={false} autoComplete="off" aria-label="닉네임"
              placeholder="닉네임" onChange={(e) => setNick(e.target.value)} onKeyDown={onEnter}
            />
          </label>
          <label className="cm-field cm-answer">
            <textarea
              ref={ref} value={answer} maxLength={ANSWER_MAX} spellCheck={false} autoComplete="off" aria-label="답변"
              placeholder="예) 처음엔 인간다움을 정의해 보려고 했는데, 끝나고 나니 그런 게 있긴 한가 싶어요."
              onChange={(e) => setAnswer(e.target.value.replace(/\n/g, ' '))} onKeyDown={onEnter}
            />
            <span>{answer.length} / {ANSWER_MAX}</span>
          </label>
        </div>
        <div className="cm-actions">
          {state === 'error' && <p className="cm-error">올리지 못했습니다. 다시 눌러 주세요.</p>}
          <button className="cm-btn" onClick={onCancel}>닫기</button>
          <button className="cm-btn dark" onClick={submit} disabled={!ok}>남기기</button>
        </div>
      </section>
    </div>
  )
}

// entry: 'home'(열람) | 'compose'(작성부터). me: 플레이를 마친 경우의 { ending, hq }.
export default function Community({ entry = 'home', played, me = null, onClose, onStart, onPosted, onDeck, deckOpen = false }) {
  const view = entry
  const [posts, setPosts] = useState([])
  const [status, setStatus] = useState('loading')
  const [liked, setLiked] = useState(() => new Set(likedIds()))
  // 홈에서 [의견 남기기]를 눌러 띄운 작성 창. 이번 플레이의 결말이 없으면 이 브라우저에 남은 마지막 결말을 쓴다.
  const [writing, setWriting] = useState(false)
  const writer = useMemo(() => me ?? lastResult(), [me, writing])

  useEffect(() => {
    let alive = true
    listPosts().then((rows) => { if (alive) { setPosts(rows); setStatus('ready') } }).catch(() => { if (alive) setStatus('error') })
    return () => { alive = false }
  }, [])

  // 커뮤니티가 떠 있는 동안에는 뒤 화면의 단축키(Space·←·M 등)가 먹지 않게 막는다. Esc로 닫는다(작성 창이 떠 있으면 그 창만 닫는다).
  useEffect(() => {
    const onKey = (e) => {
      // 발표 장표가 위에 떠 있으면 키는 장표가 받는다.
      if (deckOpen) return
      e.stopImmediatePropagation()
      if (e.key !== 'Escape') return
      if (writing) setWriting(false)
      else onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })

  // 공감 버튼은 누를 때마다 공감·해제를 오간다. 화면을 먼저 바꾸고, 서버 요청이 실패하면 되돌린다.
  const setLike = (id, on) => {
    setLiked((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n })
    setPosts((list) => list.map((p) => (p.id === id ? { ...p, likes: Math.max(0, p.likes + (on ? 1 : -1)) } : p)))
  }
  const like = (id) => {
    const on = !liked.has(id)
    setLike(id, on)
    ;(on ? likePost(id) : unlikePost(id)).catch(() => setLike(id, !on))
  }
  // 글이 올라가면 창을 닫는다. 게임에서 띄운 창은 뒤의 화면으로, 홈에서 띄운 창은 홈으로 돌아간다(내 글이 맨 위에 보인다).
  const done = (post) => {
    setPosts((list) => [post, ...list])
    if (writing) setWriting(false)
    else onPosted?.()
  }

  return (
    <div className="cm">
      {view === 'home' && <Home posts={posts} status={status} played={played} liked={liked} onLike={like} onClose={onClose} onWrite={() => setWriting(true)} onDeck={onDeck} />}
      {view === 'home' && writing && <Compose me={writer} onCancel={() => setWriting(false)} onDone={done} />}
      {view === 'compose' && <Compose me={me} onCancel={onClose} onDone={done} />}
    </div>
  )
}
