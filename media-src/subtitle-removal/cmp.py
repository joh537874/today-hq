# 원본(위)과 결과(아래)의 자막 영역을 프레임별로 나란히 붙인다. cmp.py 원본 결과 출력.jpg x0 x1 프레임...
import sys, cv2, numpy as np
a, b, out, x0, x1 = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]); idx = [int(v) for v in sys.argv[6:]]
def grab(p):
    c = cv2.VideoCapture(p); o = {}; i = 0
    while i <= max(idx):
        ok, f = c.read()
        if not ok: break
        if i in idx: o[i] = f[800:1060, x0:x1]
        i += 1
    return o
A, B = grab(a), grab(b); rows = []
for i in idx:
    t = np.vstack([A[i], B[i]]); cv2.putText(t, str(i), (8, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 255, 255), 2); rows.append(t)
n = 2; grid = [np.hstack(rows[k:k + n] + [np.zeros_like(rows[0])] * (n - len(rows[k:k + n]))) for k in range(0, len(rows), n)]
cv2.imwrite(out, np.vstack(grid), [cv2.IMWRITE_JPEG_QUALITY, 88])
