// 표지 영상에 깊이감을 주는 캔버스.
// title-depth.mp4는 위 절반이 원본 영상, 아래 절반이 같은 프레임의 깊이 맵(밝을수록 가까움)이다.
// 마우스 위치에 따라 가까운 픽셀은 크게, 먼 픽셀은 작게 밀어서 인물이 배경에서 떠 보이게 한다.
import { useEffect, useRef, useState } from 'react'

const BASE = import.meta.env.BASE_URL

// 이동 폭(화면 너비·높이 대비). 키우면 인물 윤곽이 늘어져 보인다.
const STRENGTH_X = 0.06
const STRENGTH_Y = 0.036
// 스크롤을 히어로 높이만큼 내렸을 때의 변화량.
// DOLLY: 가까운 부분이 화면 중심에서 바깥으로 벌어지는 정도(카메라가 다가가는 느낌).
// LIFT: 가까운 부분이 배경보다 위로 더 올라가는 정도.
const DOLLY = 0.3
const LIFT = 0.1
// 가장자리가 밀려 들어와 늘어지는 것을 가리기 위한 확대율
const ZOOM = 1.09
// 이 깊이를 기준으로 앞은 마우스 쪽으로, 뒤는 반대쪽으로 움직인다.
const FOCUS = 0.55

const VERT = `
attribute vec2 p;
varying vec2 uv;
void main() {
  uv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
  gl_Position = vec4(p, 0.0, 1.0);
}`

const FRAG = `
precision mediump float;
uniform sampler2D tex;
uniform vec2 mouse;
uniform vec2 strength;
uniform float scroll;
uniform float dolly;
uniform float lift;
uniform float zoom;
uniform float focus;
varying vec2 uv;
// 합본 영상에서 위 절반(원본)과 아래 절반(깊이)을 읽는다. 경계선이 섞이지 않게 반 픽셀 안쪽으로 자른다.
vec4 color(vec2 c) {
  c = clamp(c, 0.0, 1.0);
  return texture2D(tex, vec2(c.x, clamp(c.y * 0.5, 0.0, 0.5 - 0.0008)));
}
float depth(vec2 c) {
  c = clamp(c, 0.0, 1.0);
  return texture2D(tex, vec2(c.x, clamp(0.5 + c.y * 0.5, 0.5 + 0.0008, 1.0))).r;
}
void main() {
  vec2 c = (uv - 0.5) / zoom + 0.5;
  // 마우스에 따른 이동 + 스크롤에 따른 상승과 중심 기준 벌어짐
  vec2 shift = mouse * strength + vec2(0.0, -scroll * lift) + (c - 0.5) * dolly * scroll;
  // 가장 가까운 층(1.0)에서 먼 층(0.0)으로 내려가며, 이 화면 위치에 처음 걸리는 표면을 찾는다.
  // 앞의 물체가 뒤의 물체를 가리는 관계가 지켜져서 윤곽이 찢어지지 않는다.
  const int STEPS = 28;
  float h = 1.0;
  float prevH = 1.0;
  float prevGap = 0.0;
  float d = 0.0;
  bool hit = false;
  for (int i = 0; i <= STEPS; i++) {
    h = 1.0 - float(i) / float(STEPS);
    float s = depth(c - shift * (h - focus));
    float gap = s - h;
    if (gap >= 0.0) {
      // 직전 층과 지금 층 사이에서 실제로 만나는 지점을 보간한다.
      float t = gap / max(gap - prevGap, 0.0001);
      d = mix(h, prevH, clamp(t, 0.0, 1.0));
      hit = true;
      break;
    }
    prevH = h;
    prevGap = gap;
  }
  if (!hit) d = 0.0;
  gl_FragColor = color(c - shift * (d - focus));
}`

export default function HeroDepth({ className, rate = 1, poster }) {
  const canvasRef = useRef(null)
  const videoRef = useRef(null)
  const [supported, setSupported] = useState(true)

  useEffect(() => {
    const canvas = canvasRef.current
    const video = videoRef.current
    if (!canvas || !video) return
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false })
    if (!gl) { setSupported(false); return }

    const compile = (type, src) => {
      const s = gl.createShader(type)
      gl.shaderSource(s, src)
      gl.compileShader(s)
      return s
    }
    const prog = gl.createProgram()
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT))
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG))
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { setSupported(false); return }
    gl.useProgram(prog)

    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, 'p')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)

    const tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)

    gl.uniform2f(gl.getUniformLocation(prog, 'strength'), STRENGTH_X, STRENGTH_Y)
    gl.uniform1f(gl.getUniformLocation(prog, 'zoom'), ZOOM)
    gl.uniform1f(gl.getUniformLocation(prog, 'focus'), FOCUS)
    gl.uniform1f(gl.getUniformLocation(prog, 'dolly'), DOLLY)
    gl.uniform1f(gl.getUniformLocation(prog, 'lift'), LIFT)
    const uMouse = gl.getUniformLocation(prog, 'mouse')
    const uScroll = gl.getUniformLocation(prog, 'scroll')
    // 랜딩은 창이 아니라 .why 안에서 스크롤된다.
    const scroller = canvas.closest('.why')
    let scrollCur = 0
    gl.viewport(0, 0, canvas.width, canvas.height)

    video.playbackRate = rate
    video.play().catch(() => {})

    // 기기의 움직임 줄이기 설정과 무관하게 연출을 재생한다(Windows에서 애니메이션 효과를 끈 PC에서도 같게 보이도록).
    const reduced = false
    const hover = window.matchMedia('(hover: hover)').matches
    const target = { x: 0, y: 0 }
    const cur = { x: 0, y: 0 }
    let moved = false
    const onMove = (e) => {
      moved = true
      target.x = (e.clientX / window.innerWidth) * 2 - 1
      target.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    if (hover && !reduced) window.addEventListener('pointermove', onMove)

    // 화면 밖으로 나가면 그리기를 멈춘다.
    let visible = true
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
    io.observe(canvas)

    let raf = 0
    let lastTime = -1
    let drawn = false
    const tick = (now) => {
      raf = requestAnimationFrame(tick)
      if (!visible || video.readyState < 2) return
      // 마우스가 없거나 아직 움직이지 않았으면 느리게 스스로 흔들린다.
      if (!reduced && !moved) {
        target.x = Math.sin(now / 2600) * 0.6
        target.y = Math.cos(now / 3400) * 0.4
      }
      cur.x += (target.x - cur.x) * 0.06
      cur.y += (target.y - cur.y) * 0.06
      if (video.currentTime !== lastTime) {
        lastTime = video.currentTime
        try {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video)
        } catch { return }
      }
      const scrollTarget = reduced || !scroller ? 0 : Math.min(1, Math.max(0, scroller.scrollTop / canvas.offsetHeight))
      scrollCur += (scrollTarget - scrollCur) * 0.12
      gl.uniform2f(uMouse, cur.x, cur.y)
      gl.uniform1f(uScroll, scrollCur)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      if (!drawn) { drawn = true; canvas.style.opacity = 1 }
    }
    raf = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      window.removeEventListener('pointermove', onMove)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [rate])

  // WebGL을 쓸 수 없으면 원본 영상을 그대로 튼다.
  if (!supported) {
    return (
      <video className={className} src={`${BASE}ui/title.mp4`} poster={poster} autoPlay loop muted playsInline
        ref={(v) => { if (v) v.playbackRate = rate }} />
    )
  }
  return (
    <>
      {poster && <img className={className} src={poster} alt="" />}
      <canvas ref={canvasRef} className={className} width={1920} height={1080} style={{ opacity: 0 }} />
      <video ref={videoRef} src={`${BASE}ui/title-depth.mp4`} autoPlay loop muted playsInline
        style={{ position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }} />
    </>
  )
}
