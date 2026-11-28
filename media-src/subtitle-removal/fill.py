# 자막이 구워진 영상에서 자막 글자만 지운다. 글자 자리는 자막 없는 원본 프레임(match.py 결과)으로 채우고,
# 원본이 없는 프레임(흰 배경·전환 구간)은 주변 화면으로 메운다. 나머지 화면은 그대로 둔다.
# 사용: fill.py 완성본.mp4 대응.json 결과.mp4 [메울구간]
# 메울구간: 원본을 쓰지 않고 주변 화면으로 메울 프레임 범위(예: 433-664,742-742). 배경이 단색에 가까운 구간에만 쓴다.
# 원본이 없는데 메울구간에도 들지 않은 프레임은 손대지 않는다. 화질은 환경 변수 CRF로 정한다(기본 16).
import os, sys, json, subprocess, cv2, numpy as np
final, mj, out = sys.argv[1:4]
PAINT = [tuple(int(v) for v in r.split('-')) for r in sys.argv[4].split(',')] if len(sys.argv) > 4 and sys.argv[4] else []
Y0, W, H, GOOD, THR = 800, 1920, 1080, 4.5, 6
meta = json.load(open(mj)); FR = meta['frames']
def load(p):
    c = cv2.VideoCapture(p); o = []
    while True:
        ok, f = c.read()
        if not ok: break
        o.append(f)
    return o
SRC = [load(p) for p in meta['srcs']]
def full_warp(w, sw):
    A = np.array(w, np.float64); k = sw / 640.0; c = 0.5 / 3 - 0.5
    M = np.zeros((2, 3)); M[:, :2] = k * A[:, :2] / 3
    M[:, 2] = k * (A[:, :2] @ np.array([c, c]) + A[:, 2] + 0.5) - 0.5
    return M
def recon(f, r):
    s = SRC[r['src']][r['j']]
    g = cv2.warpAffine(s, full_warp(r['warp'], s.shape[1]), (W, H), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    ff = f.astype(np.float32)
    for c in range(3):  # 색 보정 차이를 채널별 곡선으로 맞춘다(자막·그라데이션 위쪽 화면 기준)
        x = g[40:760:4, ::4, c].ravel(); y = ff[40:760:4, ::4, c].ravel()
        g[..., c] = np.clip(np.polyval(np.polyfit(x / 255, y, 3), g[..., c] / 255), 0, 255)
    band = g[Y0:]; fb = ff[Y0:]
    # 아래쪽 어두운 그라데이션은 줄마다의 밝기 비로 맞춘다. 글자가 닿지 않는 좌우 끝 열만 쓰고(영문 줄은 화면 폭의 70%를 넘는다),
    # 색이 틀어지지 않게 세 채널에 같은 값을 쓴다.
    side = np.r_[0:200:2, W - 200:W:2]
    ratio = np.median((fb[:, side].sum(2) + 6) / (band[:, side].sum(2) + 6), axis=1)
    return band, ratio
def smooth_fill(b, m):
    # 배경이 단색·완만한 그라데이션인 화면용. 글자 자리를 주변 화면의 가중 평균으로 채운다.
    w = (1 - m).astype(np.float32); q = 4
    sm = lambda x: cv2.GaussianBlur(cv2.resize(x, (W // q, b.shape[0] // q), interpolation=cv2.INTER_AREA), (0, 0), 10)
    num = sm(b.astype(np.float32) * w[..., None]); den = sm(w)[..., None]
    est = cv2.resize(num / np.maximum(den, 1e-4), (W, b.shape[0]), interpolation=cv2.INTER_CUBIC)
    al = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 2.5)[..., None]
    return (b * (1 - al) + est * al).round().clip(0, 255).astype(np.uint8)
cap = cv2.VideoCapture(final); N = len(FR)
RT = np.ones((N, H - Y0), np.float32); R = np.zeros((N, H - Y0, W, 3), np.uint8); D = np.zeros((N, H - Y0, W), np.uint8); good = np.zeros(N, bool)
for i in range(N):
    ok, f = cap.read(); r = FR[i]
    if r['warp'] is not None and r['err'] < GOOD and not any(u <= i <= v for u, v in PAINT):
        b, RT[i] = recon(f, r); R[i] = b.round().astype(np.uint8); good[i] = True
    else:
        # 원본이 없으면 글자를 주변과의 차이로 찾는다(가는 획은 열림·닫힘 연산에 지워진다).
        b = f[Y0:]; k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (21, 21))
        D[i] = np.maximum(cv2.morphologyEx(b, cv2.MORPH_CLOSE, k).astype(np.int16) - b, b.astype(np.int16) - cv2.morphologyEx(b, cv2.MORPH_OPEN, k)).max(2).clip(0, 255).astype(np.uint8)
cap.release()
# 그라데이션은 화면에 고정돼 있으므로 밝기 비는 앞뒤 프레임과 같아야 한다. 시간 방향 중앙값으로 프레임별 흔들림을 없앤다.
cap = cv2.VideoCapture(final)
for i in range(N):
    ok, f = cap.read()
    if not good[i]: continue
    w = [k for k in range(max(0, i - 10), min(N, i + 11)) if good[k]]
    rt = np.median(RT[w], axis=0); rt = np.convolve(np.pad(rt, 8, mode='edge'), np.ones(17) / 17, 'valid')
    b = np.clip(R[i].astype(np.float32) * rt[:, None, None], 0, 255); R[i] = b.round().astype(np.uint8)
    D[i] = np.abs(b - f[Y0:].astype(np.float32)).max(2).clip(0, 255).astype(np.uint8)
cap.release()
print('원본으로 채울 수 있는 프레임', int(good.sum()), '/', N, flush=True)
# 글자는 여러 프레임 동안 같은 자리에 있다. 시간 방향 중앙값으로 움직이는 잡음을 버리고, 앞뒤 프레임의 글자 자리까지 합친다.
B = np.zeros((N, H - Y0, W), bool)
for i in range(N):
    a, b = max(0, i - 3), min(N, i + 4)
    B[i] = np.median(D[a:b], axis=0) > (THR if good[i] else 3 * THR)
OWN = B.copy(); B[~good] = False
def near(i, step):  # 가장 가까운 '원본 있는 프레임'의 글자 자리
    j = i
    while 0 <= j < N and not good[j]: j += step
    if not (0 <= j < N): return np.zeros_like(B[0]), 99
    a, b = max(0, j - 8), min(N, j + 9)
    return B[a:b].any(0), abs(j - i)
ke = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)); kc = cv2.getStructuringElement(cv2.MORPH_RECT, (45, 13))
enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', '24', '-i', '-',
    # 읽을 때와 같은 변환식(bt601, 표기 없음)으로 되돌려 쓴다. 정밀 반올림을 켜지 않으면 밝은 단색 배경의 색이 3단계쯤 틀어진다.
    '-vf', 'scale=in_range=pc:out_color_matrix=bt601:out_range=tv:flags=accurate_rnd+full_chroma_int', '-c:v', 'libx264', '-crf', os.environ.get('CRF', '16'), '-preset', 'slow', '-pix_fmt', 'yuv420p', '-an', out], stdin=subprocess.PIPE)
cap = cv2.VideoCapture(final); stat = []
for i in range(N):
    ok, f = cap.read()
    a, b = max(0, i - 8), min(N, i + 9)
    if good[i]:
        m = B[a:b].any(0).astype(np.uint8)
    elif any(u <= i <= v for u, v in PAINT):
        m = OWN[max(0, i - 2):i + 3].any(0)  # 메울구간: 이 프레임들에서 직접 찾은 글자 자리
        (p, dp), (q, dq) = near(i, -1), near(i, 1)
        if dp <= 2: m = m | p
        if dq <= 2: m = m | q
        m = m.astype(np.uint8)
    else:
        # 원본이 없는 프레임: 앞뒤 양쪽에 다 있는 글자(같은 자막이 이어지는 중)와, 바로 옆 프레임에 있으면서 이 프레임에서도 보이는 글자만 지운다.
        (p, dp), (q, dq) = near(i, -1), near(i, 1)
        own = cv2.dilate(OWN[max(0, i - 2):i + 3].any(0).astype(np.uint8), kc).astype(bool)
        m = ((p & q) | (p & own & (dp < 10)) | (q & own & (dq < 10))).astype(np.uint8)
    m[:30] = 0; m[-3:] = 0; m[:, :40] = 0; m[:, -40:] = 0  # 화면 가장자리의 차이는 글자가 아니다
    m = cv2.dilate(m, ke)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, kc)  # 글자 사이를 이어 줄 단위로 덮는다. 흐린 획이 남지 않게 한다.
    n = int(m.sum()); stat.append(n if good[i] or any(a <= i <= b for a, b in PAINT) else 0)
    if n > 400:
        if good[i]:
            # 원본과 완성본 사이에 남은 완만한 밝기·색 차이는 글자 주변에서 재서 글자 자리까지 이어 붙인다.
            fb = f[Y0:].astype(np.float32); rb = R[i].astype(np.float32); w = 1 - cv2.dilate(m, ke).astype(np.float32); q = 4
            sm = lambda x: cv2.GaussianBlur(cv2.resize(x, (W // q, fb.shape[0] // q), interpolation=cv2.INTER_AREA), (0, 0), 5)
            den = sm(w)[..., None]; corr = cv2.resize(sm((fb - rb) * w[..., None]) / np.maximum(den, 1e-3) * (den > 0.02), (W, fb.shape[0]), interpolation=cv2.INTER_LINEAR)
            al = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 2.5)[..., None]
            f[Y0:] = (fb * (1 - al) + (rb + corr) * al).round().clip(0, 255).astype(np.uint8)
        elif any(a <= i <= b for a, b in PAINT):
            f[Y0:] = smooth_fill(f[Y0:], cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17))))
    enc.stdin.write(f.tobytes())
enc.stdin.close(); enc.wait()
json.dump(dict(mask=stat, good=good.tolist()), open(out + '.json', 'w'))
print('완료', out)
