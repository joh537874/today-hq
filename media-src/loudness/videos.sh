#!/bin/sh
# 영상끼리 말소리·음악 크기를 맞춘다(2026-11-29). 영상 스트림은 그대로 복사하고 음성만 다시 인코딩한다.
# 기준: 말소리가 있는 영상은 약 -17 LUFS(통화·도어폰·줄리안·재이 영상과 같은 수준), 음악만 있는 결말 영상은 약 -20~-22 LUFS(end-outlier와 같은 수준).
# 적용 전 측정값 → 게인: prologue -13.3 → -3.5dB / news -15.5 → -1.5dB / end-adapter -28.0 → +6dB / end-zealot -31.4 → +10dB
# 한 번만 돌린다. 다시 돌리면 게인이 또 걸리므로, 원본으로 되돌린 뒤에 실행할 것(git checkout <커밋> -- 파일).
set -e
cd "$(dirname "$0")/../../prototype/public"
fix() { # 파일 게인(dB)
  ffmpeg -v error -y -i "$1" -map 0:v -map 0:a -c:v copy -c:a aac -b:a 160k -af "volume=${2}dB,alimiter=limit=0.84:level=disabled:attack=2:release=60" -movflags +faststart "$1.tmp.mp4"
  mv "$1.tmp.mp4" "$1"
}
fix opening/prologue.mp4 -3.5
fix scene/news.mp4 -1.5
fix scene/end-adapter.mp4 6
fix scene/end-zealot.mp4 10
