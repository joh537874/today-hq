// 커뮤니티 글 저장소.
// VITE_SUPABASE_URL · VITE_SUPABASE_ANON_KEY가 있으면 Supabase(REST)에 읽고 쓴다(표 정의: supabase/community.sql).
// 없으면 이 브라우저(localStorage)에만 저장하고, 화면을 확인할 수 있게 예시 글을 채워 둔다.

const URL = import.meta.env.VITE_SUPABASE_URL
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY
export const REMOTE = Boolean(URL && KEY)

export const ANSWER_MAX = 150
export const NICK_MAX = 8
// 게임이 시작할 때 휴미터가 알려 주는 HQ. 도달 점수는 여기에 HQ 축 선택의 합을 더한다.
export const BASE_HQ = 72

const TABLE = 'hq_posts'
const LOCAL_KEY = 'hq-community-posts'
const MINE_KEY = 'hq-community-mine'
const LIKED_KEY = 'hq-community-liked'
const PLAYED_KEY = 'hq-played'

const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback } }
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)) } catch {} }

// 엔딩을 본 적이 있는 브라우저인지. 본 적이 없으면 커뮤니티의 글을 흐리게 가린다.
export const hasPlayed = () => read(PLAYED_KEY, false) === true
export const markPlayed = () => write(PLAYED_KEY, true)

// 이 브라우저에서 마지막으로 도착한 결말({ ending, hq }). 게임을 끝낸 뒤 커뮤니티에서 의견을 남길 때 그 결말로 채워 둔다.
const RESULT_KEY = 'hq-last-result'
export const saveResult = (me) => write(RESULT_KEY, me)
export const lastResult = () => { const r = read(RESULT_KEY, null); return r && typeof r.ending === 'string' ? r : null }

export const myIds = () => read(MINE_KEY, [])
export const likedIds = () => read(LIKED_KEY, [])

// 서버가 없을 때 보여 주는 예시 글 (Figma 3427:889 · 3427:1014 · 3428:1066의 문장)
const H = 3600e3
const SEEDS = [
  ['adapter', 72, '클로이 집에 들어가긴 했는데, 들어간 사람이 나인지 모르겠어요.', '유진', 128, 2 * H],
  ['insurgent', 72, '점수를 버리니까 오히려 내가 남더라고요.', '0914', 96, 4 * H],
  ['zealot', 96, '96점이면 충분히 인간다운 거 아닌가요. 왜 아무도 반겨주지 않죠.', '하람', 54, 6 * H],
  ['outlier', null, '아무것도 바꾸지 못했는데 이상하게 후련했어요.', '산책', 71, 8 * H],
  ['adapter', 75, '기부도 하고 쓰레기도 주웠는데, 그게 왜 점수가 되는 건지.', '민', 43, 9 * H],
  ['insurgent', 73, '나인한테 미안했어요. 끝까지 내 편이었는데.', '제이', 88, 11 * H],
  ['adapter', 73, '나는 원래 이런 사람이었나, 계속 생각하게 돼요.', '해든', 61, 26 * H],
  ['insurgent', 71, '문이 안 열린 게 다행이라고 생각한 순간이 있었어요.', '노을', 64, 28 * H],
  ['insurgent', 74, '클로이를 설득하려다 말았어요. 그 집에 들어가는 게 목적이 아니었으니까.', '한결', 52, 30 * H],
  ['insurgent', 72, '나인이 마지막에 하늘을 보는 장면에서 멈췄어요.', '여름', 47, 50 * H],
  ['insurgent', 75, '기준은 또 바뀔 텐데, 맞추는 쪽이 더 피곤해 보였어요.', '도윤', 39, 54 * H],
]

function localPosts() {
  const saved = read(LOCAL_KEY, null)
  if (saved) return saved
  const now = Date.now()
  const seeded = SEEDS.map(([ending, hq, answer, nick, likes, age], i) => ({
    id: `seed-${i}`, ending, hq, answer, nick, likes, created_at: new Date(now - age).toISOString(),
  }))
  write(LOCAL_KEY, seeded)
  return seeded
}

async function api(path, init = {}) {
  const res = await fetch(`${URL}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...init.headers },
  })
  if (!res.ok) throw new Error(`community ${res.status}`)
  return res.status === 204 ? null : res.json()
}

// 최신순으로 받는다. 정렬·결말별 걸러 내기는 화면에서 한다.
export async function listPosts() {
  if (!REMOTE) return [...localPosts()].sort((a, b) => b.created_at.localeCompare(a.created_at))
  return api(`${TABLE}?select=id,ending,hq,answer,nick,likes,created_at&hidden=eq.false&order=created_at.desc&limit=1000`)
}

export async function addPost({ ending, hq, answer, nick }) {
  const row = { ending, hq, answer: answer.trim().slice(0, ANSWER_MAX), nick: nick.trim().slice(0, NICK_MAX) || '익명' }
  let post
  if (REMOTE) {
    const rows = await api(TABLE, { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(row) })
    post = rows[0]
  } else {
    post = { ...row, id: `local-${Date.now()}`, likes: 0, created_at: new Date().toISOString() }
    write(LOCAL_KEY, [post, ...localPosts()])
  }
  write(MINE_KEY, [post.id, ...myIds()])
  return post
}

// 공감은 한 브라우저에서 글마다 한 번만 받는다. 다시 누르면 해제된다(unlikePost).
export async function likePost(id) {
  if (likedIds().includes(id)) return false
  if (REMOTE) await api('rpc/hq_like', { method: 'POST', body: JSON.stringify({ post_id: id }) })
  else write(LOCAL_KEY, localPosts().map((p) => (p.id === id ? { ...p, likes: p.likes + 1 } : p)))
  write(LIKED_KEY, [id, ...likedIds()])
  return true
}

// 공감 해제. 이 브라우저에서 공감한 글만 되돌릴 수 있다.
export async function unlikePost(id) {
  if (!likedIds().includes(id)) return false
  if (REMOTE) await api('rpc/hq_unlike', { method: 'POST', body: JSON.stringify({ post_id: id }) })
  else write(LOCAL_KEY, localPosts().map((p) => (p.id === id ? { ...p, likes: Math.max(0, p.likes - 1) } : p)))
  write(LIKED_KEY, likedIds().filter((x) => x !== id))
  return true
}
