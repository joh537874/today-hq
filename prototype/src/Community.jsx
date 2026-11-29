import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ENDINGS, ENDING_ORDER } from './story.js'
import { listPosts, addPost, likePost, myIds, likedIds, ANSWER_MAX, NICK_MAX } from './community-store.js'

/* ───────── 커뮤니티 (Figma 3423:889 와이어프레임 S2~S7)
   경로 B(플레이 전): 첫 페이지 → 홈. 글은 흐리게 가려져 있고 쓰기는 막힌다.
   경로 A(플레이 후): 분기 트리의 [의견 남기기] → 작성 패널 → 작성 완료 → 홈. */

const BASE = import.meta.env.BASE_URL
const UI = `${BASE}ui/community/`
// 인원수·순번 문구는 글이 적을 때 초라해 보이므로 이 수 이상일 때만 보인다.
const RANK_MIN = 10

const hqText = (hq) => `HQ ${hq ?? '---'}`

function ago(iso) {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (min < 1) return '방금'
  if (min < 60) return `${min}분 전`
  if (min < 60 * 24) return `${Math.floor(min / 60)}시간 전`
  if (min < 60 * 48) return '어제'
  return `${Math.floor(min / (60 * 24))}일 전`
}

// 의견 카드 (Figma 3423:943). 피드·결말 탭·작성 완료 화면에서 같이 쓴다.
function Card({ post, blurred = false, mine = false, liked = false, onReveal, onLike }) {
  if (blurred) {
    return (
      <button className="cm-card cm-card-blur" onClick={onReveal} aria-label="가려진 글 보기">
        <i style={{ left: 23, top: 23, width: 150, height: 30, borderRadius: 999 }} />
        <i style={{ left: 187, top: 27, width: 74, height: 22, borderRadius: 999 }} />
        <i style={{ left: 23, top: 85, width: 470, height: 20 }} />
        <i style={{ left: 23, top: 117, width: 390, height: 20 }} />
        <i style={{ left: 23, top: 165, width: 120, height: 18 }} />
        <span>탭하면 보입니다</span>
      </button>
    )
  }
  return (
    <article className={`cm-card ${mine ? 'mine' : ''}`}>
      <div className="cm-card-row">
        <b className="cm-badge">{ENDINGS[post.ending].name}</b>
        <span className="cm-card-hq">{hqText(post.hq)}</span>
        <span className="cm-card-time">{ago(post.created_at)}</span>
      </div>
      <p className="cm-card-answer">{post.answer}</p>
      <div className="cm-card-row">
        <span className="cm-card-nick">{post.nick}</span>
        <button className={`cm-card-like ${liked ? 'on' : ''}`} onClick={onLike} disabled={!onLike || liked}>공감 · {post.likes}</button>
      </div>
    </article>
  )
}

// 결말 분포 바와 범례. 결말 탭을 고르면 그 구간만 남기고 흐려진다.
function Distribution({ counts, total, tab }) {
  return (
    <>
      <div className="cm-bar">
        {ENDING_ORDER.map((k, i) => (
          <i key={k} className={`cm-seg-${i + 1} ${tab !== 'all' && tab !== k ? 'dim' : ''}`} style={{ flexGrow: counts[k] }} />
        ))}
      </div>
      <div className="cm-legend">
        {ENDING_ORDER.map((k, i) => (
          <div key={k} className={tab !== 'all' && tab !== k ? 'dim' : ''}>
            <img src={`${UI}dot-${i + 1}.svg`} alt="" />
            <b>{ENDINGS[k].name}</b>
            <span>{total ? Math.round((counts[k] / total) * 100) : 0}%</span>
          </div>
        ))}
      </div>
    </>
  )
}

function Home({ posts, status, played, liked, onLike, onClose, onStart }) {
  const [tab, setTab] = useState('all')
  const [sort, setSort] = useState('new')
  // 플레이한 사람에게는 처음부터 풀어 둔다.
  const [all, setAll] = useState(played)
  const [revealed, setRevealed] = useState(() => new Set())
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
      <header className="cm-head">
        <button className="cm-back" onClick={onClose}>← 돌아가기</button>
        <h1>커뮤니티</h1>
        <button className="cm-btn dark small" onClick={onStart}>시작하기</button>
      </header>
      <div className={`cm-body ${played ? '' : 'has-cta'}`}>
        {end ? (
          <div className="cm-summary ending">
            <h2>{end.name}</h2>
            <p className="cm-desc">{end.desc}</p>
            <p className="cm-count">전체의 {total ? Math.round((counts[tab] / total) * 100) : 0}% · {counts[tab].toLocaleString()}명이 이 결말에 도착했습니다</p>
          </div>
        ) : (
          <div className="cm-summary">
            <h2>다른 사람들은 어떤 결말에 도착했나요?</h2>
            <p className="cm-count">{total.toLocaleString()}명이 자신의 결말에 한 줄을 남겼습니다</p>
          </div>
        )}
        <Distribution counts={counts} total={total} tab={tab} />
        <div className="cm-tabs">
          {['all', ...ENDING_ORDER].map((k) => (
            <button key={k} className={`cm-btn small ${tab === k ? 'dark' : ''}`} onClick={() => setTab(k)}>{k === 'all' ? '전체' : ENDINGS[k].name}</button>
          ))}
          <button className="cm-sort" onClick={() => setSort((s) => (s === 'new' ? 'like' : 'new'))}>{sort === 'new' ? '최신순' : '공감순'}  ▾</button>
        </div>
        <button className={`cm-toggle ${all ? 'on' : ''}`} onClick={() => setAll((v) => !v)} role="switch" aria-checked={all}>
          <span>스포일러 모두 보기</span>
          <img src={`${UI}switch-${all ? 'on' : 'off'}.svg`} alt="" width="62" height="34" />
        </button>
        {status === 'loading' && <p className="cm-empty">글을 불러오는 중입니다</p>}
        {status === 'error' && <p className="cm-empty">글을 불러오지 못했습니다. 잠시 뒤에 다시 열어 주세요.</p>}
        {status === 'ready' && !shown.length && <p className="cm-empty">아직 남겨진 답이 없습니다</p>}
        <div className="cm-grid">
          {shown.map((p) => (
            <Card
              key={p.id} post={p} mine={mine.has(p.id)} liked={liked.has(p.id)}
              blurred={!all && !revealed.has(p.id) && !mine.has(p.id)}
              onReveal={() => setRevealed((s) => new Set(s).add(p.id))}
              onLike={() => onLike(p.id)}
            />
          ))}
        </div>
      </div>
      {!played && (
        <footer className="cm-cta">
          <p>{end ? '이 결말의 영상은 직접 도착해야 볼 수 있습니다' : '아직 플레이하지 않았다면, 답을 남길 수는 없습니다'}</p>
          <button className="cm-btn dark" onClick={onStart}>지금 플레이하기</button>
        </footer>
      )}
    </div>
  )
}

// 작성 패널 (S6). 질문은 엔딩 화면의 문장을 그대로 쓰고, 결말과 HQ는 플레이 기록에서 붙는다.
function Compose({ me, onCancel, onDone }) {
  const end = ENDINGS[me.ending]
  const [answer, setAnswer] = useState('')
  const [nick, setNick] = useState('')
  const [state, setState] = useState('idle')
  const ref = useRef(null)
  useEffect(() => { ref.current?.focus() }, [])
  const ok = answer.trim().length > 0 && state !== 'sending'
  const submit = async () => {
    if (!ok) return
    setState('sending')
    try { onDone(await addPost({ ending: me.ending, hq: me.hq, answer, nick })) } catch { setState('error') }
  }
  // 한글 조합 중의 Enter는 글자를 확정하는 입력이므로 넘기지 않는다.
  const onEnter = (e) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.keyCode === 229) return
    e.preventDefault()
    submit()
  }
  return (
    <div className="cm-dim">
      <section className="cm-panel cm-compose">
        <div className="cm-me"><b className="cm-badge">{end.name}</b><span>{hqText(me.hq)}</span></div>
        <h2>{end.question}</h2>
        <p className="cm-count">한 문장으로 남겨 주세요. 남긴 답은 커뮤니티에 그대로 공개됩니다.</p>
        <label className="cm-field cm-answer">
          <input
            ref={ref} value={answer} maxLength={ANSWER_MAX} spellCheck={false} autoComplete="off" aria-label="한 줄 답변"
            placeholder="예) 들어가긴 했는데, 들어간 사람이 나인지 모르겠어요."
            onChange={(e) => setAnswer(e.target.value)} onKeyDown={onEnter}
          />
          <span>{answer.length} / {ANSWER_MAX}</span>
        </label>
        <p className="cm-label">닉네임</p>
        <div className="cm-nick-row">
          <label className="cm-field cm-nick">
            <input
              value={nick} maxLength={NICK_MAX} spellCheck={false} autoComplete="off" aria-label="닉네임"
              placeholder="이름 대신 쓸 말" onChange={(e) => setNick(e.target.value)} onKeyDown={onEnter}
            />
          </label>
          <p>최대 {NICK_MAX}자 · 중복 가능<br />로그인이 없어 수정·삭제는 이 브라우저에서만 됩니다.</p>
        </div>
        <div className="cm-actions">
          {state === 'error' && <p className="cm-error">올리지 못했습니다. 다시 눌러 주세요.</p>}
          <button className="cm-btn" onClick={onCancel}>남기지 않기</button>
          <button className="cm-btn dark" onClick={submit} disabled={!ok}>남기기</button>
        </div>
      </section>
    </div>
  )
}

// 작성 완료 (S7). 내 답을 같은 결말 사람들의 답 옆에 바로 놓는다.
function Done({ post, posts, liked, onLike, onHome, onCards, onRestart }) {
  const same = posts.filter((p) => p.ending === post.ending)
  const others = same.filter((p) => p.id !== post.id).sort((a, b) => b.likes - a.likes).slice(0, 2)
  const name = ENDINGS[post.ending].name
  return (
    <div className="cm-dim">
      <section className="cm-panel cm-done">
        <h2>당신의 답이 올라갔습니다</h2>
        <p className="cm-count">{same.length >= RANK_MIN ? `${name}에 도착한 사람들 중 ${same.length.toLocaleString()}번째 답입니다` : `${name}에 도착한 당신의 한 줄입니다`}</p>
        <Card post={post} mine />
        <h3>같은 결말에 도착한 사람들</h3>
        <div className="cm-pair">
          {others.map((p) => <Card key={p.id} post={p} liked={liked.has(p.id)} onLike={() => onLike(p.id)} />)}
          {!others.length && <p className="cm-empty">아직 같은 결말에 도착한 다른 답이 없습니다</p>}
        </div>
        <div className="cm-actions spread">
          <button className="cm-btn dark" onClick={onHome}>커뮤니티 전체 보기</button>
          <i />
          <button className="cm-btn" onClick={onCards}>다른 결말 보기</button>
          <button className="cm-btn" onClick={onRestart}>다시 시작하기</button>
        </div>
      </section>
    </div>
  )
}

// entry: 'home'(열람) | 'compose'(작성부터). me: 플레이를 마친 경우의 { ending, hq }.
export default function Community({ entry = 'home', played, me = null, onClose, onStart, onPosted, onCards, onRestart }) {
  const [view, setView] = useState(entry)
  const [posts, setPosts] = useState([])
  const [status, setStatus] = useState('loading')
  const [liked, setLiked] = useState(() => new Set(likedIds()))
  const [mine, setMine] = useState(null)

  useEffect(() => {
    let alive = true
    listPosts().then((rows) => { if (alive) { setPosts(rows); setStatus('ready') } }).catch(() => { if (alive) setStatus('error') })
    return () => { alive = false }
  }, [])

  // 커뮤니티가 떠 있는 동안에는 뒤 화면의 단축키(Space·←·M 등)가 먹지 않게 막는다. Esc로 닫는다.
  useEffect(() => {
    const onKey = (e) => {
      e.stopImmediatePropagation()
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })

  const like = (id) => {
    if (liked.has(id)) return
    setLiked((s) => new Set(s).add(id))
    setPosts((list) => list.map((p) => (p.id === id ? { ...p, likes: p.likes + 1 } : p)))
    likePost(id).catch(() => {})
  }
  const done = (post) => {
    setPosts((list) => [post, ...list])
    setMine(post)
    setView('done')
    onPosted?.()
  }

  return (
    <div className="cm">
      {view === 'home' && <Home posts={posts} status={status} played={played} liked={liked} onLike={like} onClose={onClose} onStart={onStart} />}
      {view === 'compose' && <Compose me={me} onCancel={onClose} onDone={done} />}
      {view === 'done' && <Done post={mine} posts={posts} liked={liked} onLike={like} onHome={() => setView('home')} onCards={onCards} onRestart={onRestart} />}
    </div>
  )
}
