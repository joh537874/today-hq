#!/bin/sh
# 통화 영상의 말소리 음량을 기준(-17 LUFS, 인터폰 영상 chloe-interphone.mp4와 같은 수준)에 맞춘다.
# encode.sh 결과물(media-src/<이름>/<이름>.webm, <이름>-hevc.mp4)을 읽어 prototype/public/scene/ 에 쓴다.
# 영상 스트림은 그대로 두고(투명도 유지) 음성만 다시 인코딩한다. 원본(encode.sh 결과물)은 바꾸지 않는다.
# 웹엠은 ffmpeg -c:v copy로 투명도가 유지된다. HEVC는 ffmpeg -c:v copy를 쓰면 투명도 층 정보가 떨어져
# 애플 디코더가 열지 못하므로(2026-11-29 alphacheck.swift로 확인, 오류 -12713) 음성만 m4a로 만든 뒤 remux.swift로 옮겨 담는다.
# 올린 뒤 봉우리가 넘치지 않게 -1.5dBFS에서 리미터를 건다.
# 사용: sh media-src/call-tools/loud.sh            (통화 영상 네 개 전부)
#       sh media-src/call-tools/loud.sh chloe-call  (하나만)
set -e
cd "$(dirname "$0")/.."
OUT=../prototype/public/scene
TARGET=-17
TMP=$(mktemp -d)
lufs() { ffmpeg -hide_banner -nostats -i "$1" -map 0:a -af ebur128 -f null - 2>&1 | awk '/Summary/{s=1} s&&/I:/{print $2; exit}'; }
[ $# -gt 0 ] || set -- chloe-call chloe-call-2 chloe-call-3 chloe-call-23
for n in "$@"; do
  in=$(lufs "$n/$n.webm")
  g=$(echo "$TARGET - ($in)" | bc -l)
  AF="volume=${g}dB,alimiter=limit=0.84:level=disabled:attack=2:release=60"
  ffmpeg -v error -y -i "$n/$n.webm" -map 0:v -map 0:a -c:v copy -c:a libopus -b:a 128k -af "$AF" "$OUT/$n.webm"
  ffmpeg -v error -y -i "$n/$n-hevc.mp4" -vn -c:a aac -b:a 160k -af "$AF" "$TMP/$n.m4a"
  swift call-tools/remux.swift "$n/$n-hevc.mp4" "$TMP/$n.m4a" "$OUT/$n-hevc.mp4" 2>/dev/null
  echo "$n: $in LUFS → webm $(lufs "$OUT/$n.webm") / hevc $(lufs "$OUT/$n-hevc.mp4") LUFS (게인 ${g}dB)"
done
