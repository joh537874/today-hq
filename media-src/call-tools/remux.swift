// 투명 HEVC 영상의 영상 트랙은 그대로 두고 음성 트랙만 다른 파일의 것으로 바꾼다.
// ffmpeg의 -c:v copy는 mp4 머리말(hvcC)을 다시 쓰면서 투명도 층 정보를 떨어뜨려 사파리에서 재생되지 않는다.
// 그래서 애플 도구(AVFoundation)로 두 트랙을 재인코딩 없이 옮겨 담는다.
// 사용: swift remux.swift <영상 원본.mp4> <음성.m4a> <출력.mp4>
import AVFoundation
let a = CommandLine.arguments
let vAsset = AVURLAsset(url: URL(fileURLWithPath: a[1]))
let aAsset = AVURLAsset(url: URL(fileURLWithPath: a[2]))
let out = URL(fileURLWithPath: a[3])
try? FileManager.default.removeItem(at: out)
let writer = try! AVAssetWriter(outputURL: out, fileType: .mp4)
writer.shouldOptimizeForNetworkUse = true
var jobs: [(AVAssetReader, AVAssetReaderTrackOutput, AVAssetWriterInput)] = []
for (asset, type) in [(vAsset, AVMediaType.video), (aAsset, AVMediaType.audio)] {
    let track = asset.tracks(withMediaType: type)[0]
    let reader = try! AVAssetReader(asset: asset)
    let ro = AVAssetReaderTrackOutput(track: track, outputSettings: nil)
    reader.add(ro)
    let wi = AVAssetWriterInput(mediaType: type, outputSettings: nil, sourceFormatHint: (track.formatDescriptions[0] as! CMFormatDescription))
    wi.expectsMediaDataInRealTime = false
    writer.add(wi)
    jobs.append((reader, ro, wi))
}
for j in jobs { j.0.startReading() }
writer.startWriting()
writer.startSession(atSourceTime: .zero)
let group = DispatchGroup()
for (i, j) in jobs.enumerated() {
    group.enter()
    j.2.requestMediaDataWhenReady(on: DispatchQueue(label: "q\(i)")) {
        while j.2.isReadyForMoreMediaData {
            if let s = j.1.copyNextSampleBuffer() { j.2.append(s) } else { j.2.markAsFinished(); group.leave(); return }
        }
    }
}
group.wait()
let sem = DispatchSemaphore(value: 0)
writer.finishWriting { sem.signal() }
sem.wait()
if writer.status != .completed { print("실패", writer.error as Any); exit(1) }
