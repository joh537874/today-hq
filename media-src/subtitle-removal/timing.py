# 원본과 자막 제거본의 차이로 자막이 보이는 구간과 바뀌는 시점을 잰다.
import sys, cv2, numpy as np
a=cv2.VideoCapture(sys.argv[1]); b=cv2.VideoCapture(sys.argv[2]); E=[]; Ms=[]
while True:
    o1,x=a.read(); o2,y=b.read()
    if not (o1 and o2): break
    d=np.abs(x[800:].astype(np.int16)-y[800:]).max(2)
    E.append(float((d>24).sum())); Ms.append(cv2.resize((d>24).astype(np.float32),(240,35),interpolation=cv2.INTER_AREA).ravel())
E=np.array(E); pk=np.percentile(E,95); on=E>0.12*pk
i=0; N=len(E)
while i<N:
    if not on[i]: i+=1; continue
    j=i
    while j+1<N and on[j+1]:
        u,v=Ms[j],Ms[j+1]; c=float(u@v/(np.linalg.norm(u)*np.linalg.norm(v)+1e-6))
        if c<0.5 and min(E[j],E[j+1])>0.5*pk: break
        j+=1
    full=[k for k in range(i,j+1) if E[k]>0.8*E[i:j+1].max()]
    print(f'자막 {i}-{j}  {i/24:.2f}~{(j+1)/24:.2f}초  (완전히 보이는 구간 {full[0]/24:.2f}~{(full[-1]+1)/24:.2f})')
    i=j+1
