#!/bin/sh
# 오프닝 영상 2차 교체(2026-12-01). src.mp4(~/Downloads/오프닝영상2차.mp4, 1280×720, 59.4초)를 둘로 나눈다.
# 1차(v2-1130) 대비 차이: 앞에 검은 화면 39프레임(1.625초)이 붙고 화면이 흐림에서 풀리며 들어온다. 배경음악이 전 구간에 깔린다.
# 화면과 나레이션은 1차보다 1.625초씩 뒤로 밀렸을 뿐 내용은 같다.
#  - 0 ~ 48.375초(1161프레임): 화면이 있는 구간 → public/opening/prologue.mp4
#  - 48.375초 ~ 끝: 검은 화면에 나레이션만 있는 구간 → public/opening/after.mp3 (게임에서는 검은 화면 + 가운데 자막으로 띄운다)
# 나누는 지점에 배경음악이 이어지고 있어 무음 구간이 없다. 이음매가 튀지 않게 영상 끝 0.5초를 줄이고 음원 앞 0.4초를 키운다.
# 음량: 영상 구간 -20.1 LUFS → +3.1dB(약 -17). 나레이션 구간도 같은 +3.1dB를 준다(배경음악 크기가 이음매 앞뒤로 같게).
# 자막은 굽지 않는다. 시점은 story.js의 cues에 있다(faster-whisper large-v3 단어 시점 + 음량 측정으로 1차 시점에 1.65초를 더함).
set -e
cd "$(dirname "$0")"
PUB=../../../prototype/public/opening
LIM="alimiter=limit=0.84:level=disabled:attack=2:release=60"
ffmpeg -v error -y -i src.mp4 -frames:v 1161 -t 48.375 -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p \
  -c:a aac -b:a 160k -ar 48000 -af "volume=3.1dB,$LIM,afade=t=out:st=47.875:d=0.5" -movflags +faststart prologue.mp4
ffmpeg -v error -y -ss 48.375 -i src.mp4 -vn -af "volume=3.1dB,$LIM,afade=t=in:d=0.4" -ar 44100 -c:a libmp3lame -b:a 160k after.mp3
cp prologue.mp4 after.mp3 "$PUB/"
echo "완료: prologue.mp4, after.mp3 → $PUB"
