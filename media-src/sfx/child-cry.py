# 아이 울음소리 후보를 ElevenLabs sound-generation API로 뽑는다.
# 사용: ELEVENLABS_API_KEY=... python child-cry.py <출력 폴더>
# 후보 중 하나를 골라 앞뒤를 페이드 처리한 뒤 prototype/public/sound/child-cry.mp3 로 쓴다(아래 FINAL 참고).
import os, sys, json, urllib.request, urllib.error
key = os.environ['ELEVENLABS_API_KEY']
out = sys.argv[1] if len(sys.argv) > 1 else '.'
os.makedirs(out, exist_ok=True)
jobs = {
    'a': ("Field recording inside a quiet subway car: a four-year-old child sitting on the opposite seat suddenly bursts into tears, starting with a sharp gasp and whimper then loud sobbing and wailing with hiccuping breaths, slightly distant with natural room reverb of the train car. No music, no speech, no adult voices.", 7, 0.5),
    'b': ("A toddler about three years old suddenly starts crying out loud in a public train carriage, realistic documentary recording from a few meters away: sudden wail, sobbing, short breaths between cries, faint low train hum underneath. No music, no talking.", 7, 0.6),
    'c': ("Realistic recording of a small child bursting into tears nearby: an abrupt upset cry that grows into continuous sobbing, natural and unprocessed, raw handheld recorder sound, indoor public transport ambience very faint. No music, no words, no dialogue.", 6, 0.4),
}
for n, (t, d, p) in jobs.items():
    body = json.dumps({'text': t, 'duration_seconds': d, 'prompt_influence': p}).encode()
    r = urllib.request.Request('https://api.elevenlabs.io/v1/sound-generation', body, {'xi-api-key': key, 'Content-Type': 'application/json', 'User-Agent': 'curl/8.7.1'})
    try:
        open(os.path.join(out, f'cry-{n}.mp3'), 'wb').write(urllib.request.urlopen(r).read()); print('ok', n)
    except urllib.error.HTTPError as e:
        print('err', n, e.code, e.read()[:200])

# FINAL (2026-11-29): 후보 a(7초, 앞 3초는 객차 소음뿐)를 골랐다. 원본은 child-cry-raw.mp3.
# 울음 시작 0.2초 전부터 3.62초를 잘라 음량을 올리고(약한 압축 2:1 + 리미터 -1.5dBFS) 앞 0.18초·뒤 0.7초를 페이드했다.
# ffmpeg -i child-cry-raw.mp3 -af "atrim=2.83:6.45,asetpts=PTS-STARTPTS,acompressor=threshold=-26dB:ratio=2:attack=8:release=180:makeup=1,volume=13.5dB,alimiter=limit=0.84:level=disabled:attack=2:release=60,afade=t=in:d=0.18,afade=t=out:st=2.92:d=0.7" -ar 44100 -c:a libmp3lame -b:a 160k ../../prototype/public/sound/child-cry.mp3
# 후보 b·c는 크레딧 부족(quota_exceeded)으로 생성되지 않았다. 대신 3초짜리 후보 d를 하나 더 뽑았으나 쓰지 않았다.
