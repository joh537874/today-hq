# 완성본의 각 프레임에 대응하는 자막 없는 원본 프레임과 위치 변환을 찾는다.
# 사용: match.py 완성본.mp4 결과.json 원본1.mp4 [원본2.mp4 ...]
import sys, json, cv2, numpy as np
final, out, srcs = sys.argv[1], sys.argv[2], sys.argv[3:]
W, H = 640, 360
def frames(p):
    c = cv2.VideoCapture(p)
    while True:
        ok, f = c.read()
        if not ok: break
        yield f
def small(f): return cv2.cvtColor(cv2.resize(f, (W, H), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
def thumb(g):
    t = cv2.resize(g[:250], (64, 25), interpolation=cv2.INTER_AREA).astype(np.float32).ravel()
    t -= t.mean(); n = np.linalg.norm(t)
    return t / n if n > 1e-3 else t * 0
S = []; ids = []
for k, p in enumerate(srcs):
    for j, f in enumerate(frames(p)):
        S.append(small(f)); ids.append((k, j))
T = np.stack([thumb(g) for g in S])
print('원본 프레임', len(S), flush=True)
mask = np.zeros((H, W), np.uint8); mask[20:250, 8:-8] = 255  # 자막·그라데이션·좌상단 표기를 뺀 영역
crit = (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 40, 1e-4)
def refine(fg, n, warp):
    try:
        _, w = cv2.findTransformECC(fg, S[n], warp.copy(), cv2.MOTION_AFFINE, crit, mask, 5)
    except cv2.error:
        return None, 99.0
    r = cv2.warpAffine(S[n], w, (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
    a = fg[20:250].astype(np.float32).ravel(); b = r[20:250].astype(np.float32).ravel()
    A = np.stack([b, np.ones_like(b)], 1); co = np.linalg.lstsq(A, a, rcond=None)[0]
    return w, float(np.abs(a - A @ co).mean())
I = np.eye(2, 3, dtype=np.float32)
res = []; prev = None
for i, f in enumerate(frames(final)):
    fg = small(f); t = thumb(fg)
    sc = T @ t
    cand = list(np.argsort(-sc)[:3])
    best = (None, 99.0, -1)
    if prev is not None:
        pn, pw = prev
        for n in (pn + 1, pn, pn + 2):
            if 0 <= n < len(S) and ids[n][0] == ids[pn][0]:
                w, e = refine(fg, n, pw)
                if e < best[1]: best = (w, e, n)
                if e < 2.5: break
    if best[1] > 2.5 and sc.max() > 0.3:
        for n in cand:
            w, e = refine(fg, int(n), I)
            if e < best[1]: best = (w, e, int(n))
    w, e, n = best
    ok = w is not None and e < 6
    res.append(dict(i=i, src=ids[n][0] if n >= 0 else -1, j=ids[n][1] if n >= 0 else -1, err=round(e, 2), ncc=round(float(sc.max()), 3), warp=w.tolist() if w is not None else None))
    prev = (n, w) if ok else None
    if i % 100 == 0: print(i, res[-1]['src'], res[-1]['j'], res[-1]['err'], flush=True)
# 뒤에서 앞으로 한 번 더 따라간다. 줌·디졸브 구간은 앞에서부터는 놓치기 때문이다.
F = [small(f) for f in frames(final)]
first = {}
for n, (k, j) in enumerate(ids): first.setdefault(k, n)
for i in range(len(res) - 2, -1, -1):
    r, nx = res[i], res[i + 1]
    if r['err'] <= 4 or nx['warp'] is None or nx['err'] > 8: continue
    nn = first[nx['src']] + nx['j']; best = (None, r['err'], -1)
    for n in (nn - 1, nn, nn - 2):
        if 0 <= n < len(S) and ids[n][0] == nx['src']:
            w, e = refine(F[i], n, np.array(nx['warp'], np.float32))
            if e < best[1]: best = (w, e, n)
    if best[0] is not None:
        res[i] = dict(i=i, src=ids[best[2]][0], j=ids[best[2]][1], err=round(best[1], 2), ncc=r['ncc'], warp=best[0].tolist(), back=1)
json.dump(dict(srcs=srcs, frames=res), open(out, 'w'))
