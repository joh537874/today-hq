#!/bin/sh
# 결말 영상 3편과 도어폰 클로이 영상을 배포용으로 줄인다. 자막은 굽지 않는다(story.js의 cues로 얹는다).
# 원본: media-src/endings/end-*-src.mp4(1280x720, 24fps), media-src/chloe-interphone/chloe-interphone-src.mp4(1920x1080, 25fps)
# 사용: 저장소 루트에서 sh media-src/endings/build.sh
set -e
OUT=prototype/public/scene
# 결말 영상은 원본이 720p라 1080p로 키워서 낸다(다른 영상과 해상도를 맞춘다). 도어폰 영상은 원본이 1080p다.
enc() { ffmpeg -v error -y -i "$1" -vf "scale=1920:1080:flags=lanczos" -c:v libx264 -crf 23 -preset slow -pix_fmt yuv420p -c:a aac -b:a 128k -ar 48000 -movflags +faststart "$2"; }
for k in adapter zealot outlier; do enc media-src/endings/end-$k-src.mp4 $OUT/end-$k.mp4; done
enc media-src/chloe-interphone/chloe-interphone-src.mp4 $OUT/chloe-interphone.mp4
