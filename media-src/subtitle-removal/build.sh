#!/bin/sh
# 영상에 구워져 있던 자막을 지운 버전을 다시 만든다(2026-11-28). 자막은 이제 story.js의 cues로 웹에서 얹는다.
# before/ 에 자막이 구워진 이전 영상이 있어야 한다. 화면은 자막 글자 자리만 바뀌고 소리는 그대로 옮긴다.
# 필요한 것: ffmpeg, python3(opencv-python-headless, numpy). 대응 계산(match.py)은 오프닝 기준 약 15분 걸리므로
# 결과(*-match.json)를 함께 둔다. 원본 클립 위치가 바뀌면 json의 srcs 경로를 고치거나 match.py를 다시 돌린다.
set -e
cd "$(dirname "$0")"
PUB=../../prototype/public
JAE=../jae-protest/session-1125/final
DL=~/Downloads
if [ "$1" = match ]; then
  python3 match.py before/jae-protest.mp4 jae-match.json $JAE/clip1_raw.mp4 $JAE/clip2_raw.mp4
  python3 match.py before/prologue.mp4 prologue-match.json \
    $DL/hf_20261121_121136_aae2a79a-42fe-432d-9c12-0f752e9a0937.mp4 \
    $DL/hf_20261121_135906_bfe0e631-628c-4e8b-a386-ebcfca07e273.mp4 \
    $DL/HQ_1막_키프레임/Scene3_humeter/scene3_seedance_A.mp4 \
    $DL/hf_20261121_142031_28207a38-88bf-404b-9d85-01fa11c3947f.mp4
fi
# 재이 시위: 모든 자막 프레임에 원본 클립이 있다.
python3 -W ignore fill.py before/jae-protest.mp4 jae-match.json jae-v.mp4
ffmpeg -v error -y -i jae-v.mp4 -i before/jae-protest.mp4 -map 0:v -map 1:a -c copy -movflags +faststart jae-protest.mp4
# 오프닝: 흰 배경 구간(433~664 프레임)과 컷 경계 1프레임(742)은 원본 클립이 없어 주변 화면으로 메운다.
CRF=20 python3 -W ignore fill.py before/prologue.mp4 prologue-match.json prologue-v.mp4 433-664,742-742
ffmpeg -v error -y -i prologue-v.mp4 -i before/prologue.mp4 -map 0:v -map 1:a -c copy -movflags +faststart prologue.mp4
rm -f jae-v.mp4 prologue-v.mp4 *.mp4.json
echo "완료: jae-protest.mp4 → $PUB/scene/, prologue.mp4 → $PUB/opening/ 로 복사"
# 자막 시점 재기: python3 timing.py before/jae-protest.mp4 jae-protest.mp4
