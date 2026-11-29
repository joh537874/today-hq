#!/bin/sh
# 오프닝 영상 교체(2026-11-30). src.mp4(~/Downloads/오프닝영상.mp4, 1280×720, 56.7초)를 둘로 나눈다.
#  - 0 ~ 46.83초(1124프레임): 화면이 있는 구간 → public/opening/prologue.mp4
#  - 46.83초 ~ 끝: 검은 화면에 나레이션만 있는 구간 → public/opening/after.mp3 (게임에서는 검은 화면 + 가운데 자막으로 띄운다)
# 나누는 지점은 소리가 없는 구간(46.1~47.2초) 안이다.
# 음량: 원본 영상 구간 -20.7 LUFS → +3.7dB(약 -17, 다른 말소리 영상과 같은 수준), 나레이션 구간 -21.8 → +3.6dB(이전 after.mp3와 같은 -18.2).
# 자막은 굽지 않는다. 시점은 story.js의 cues에 있다(faster-whisper large-v3로 단어 시점을 재서 옮김).
set -e
cd "$(dirname "$0")"
PUB=../../../prototype/public/opening
LIM="alimiter=limit=0.84:level=disabled:attack=2:release=60"
ffmpeg -v error -y -i src.mp4 -frames:v 1124 -t 46.8333 -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p \
  -c:a aac -b:a 160k -ar 48000 -af "volume=3.7dB,$LIM" -movflags +faststart prologue.mp4
ffmpeg -v error -y -ss 46.8333 -i src.mp4 -vn -af "volume=3.6dB,$LIM" -ar 44100 -c:a libmp3lame -b:a 160k after.mp3
cp prologue.mp4 after.mp3 "$PUB/"
echo "완료: prologue.mp4, after.mp3 → $PUB"
