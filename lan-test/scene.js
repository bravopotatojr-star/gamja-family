// 시험 장면과 영상 속 표식. 방장이 그리고, '상태만 보내기'에서는 손님도 같은 것을 그린다
export const BEAT = 1200, WIN = 83 // 박자 간격(ms), 게임의 좁은 창(4~14프레임)의 반너비
export const WRAP = 16384, BITS = 24, wrapDiff = (a, b) => ((a - b) % WRAP + WRAP) % WRAP
const cell = w => w / 48
// 표식: 1 0 | 시각 14칸(ms) | 누름 번호 6칸 | 짝맞춤 | 0. 왼쪽 위 흑백 칸
export const bitsOf = (ms, tap) => { const b = [1, 0], v = Math.floor(ms) % WRAP; for (let i = 13; i >= 0; i--) b.push(v >> i & 1); for (let i = 5; i >= 0; i--) b.push(tap >> i & 1); b.push(b.reduce((a, c) => a ^ c, 0)); b.push(0); return b }
export function mark(g, w, s) { const c = cell(w); bitsOf(s.ms, s.tap).forEach((b, i) => { g.fillStyle = b ? '#fff' : '#000'; g.fillRect(i * c, 0, c + .5, c) }) }
const rc = typeof document !== 'undefined' ? document.createElement('canvas') : null; let rg
export function readMark(v, vw) { const c = cell(vw); if (!rg) { rc.width = BITS * 4; rc.height = 4; rg = rc.getContext('2d', { willReadFrequently: true }) } rg.drawImage(v, 0, 0, BITS * c, c, 0, 0, BITS * 4, 4); const d = rg.getImageData(0, 1, BITS * 4, 1).data, b = []; for (let i = 0; i < BITS; i++) b.push(d[(i * 4 + 1) * 4 + 1] + d[(i * 4 + 2) * 4 + 1] > 255 ? 1 : 0)
  if (b[0] !== 1 || b[1] !== 0 || b[23] !== 0 || b.slice(0, 22).reduce((a, x) => a ^ x, 0) !== b[22]) return null; const n = (i, k) => parseInt(b.slice(i, i + k).join(''), 2); return { ms: n(2, 14), tap: n(16, 6) } }
export function draw(g, w, h, s) { // s: ms, tap, fl(번쩍임 남은 프레임), x(손님 감자), note
  const k = w / 960; g.fillStyle = s.fl > 0 ? '#fff3b0' : '#3a7f86'; g.fillRect(0, 0, w, h)
  for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? '#e9b44c' : '#c8553d'; g.fillRect((i * 80 - s.ms * .05 % 160) * k, h * .78, 80 * k, h * .22) } // 흐르는 바닥: 영상 만드는 일이 너무 쉽지 않게
  for (let i = 0; i < 24; i++) { const a = i * 2.4 + s.ms * .0012 * (1 + i % 3); g.fillStyle = `hsl(${i * 15} 70% 60%)`; g.beginPath(); g.arc(w * .5 + Math.cos(a) * w * (.1 + i * .016), h * .42 + Math.sin(a * 1.3) * h * .3, (8 + i % 5 * 4) * k, 0, 7); g.fill() }
  const spud = (x, y, c, f) => { g.lineWidth = 6 * k; g.strokeStyle = '#2b1722'; g.fillStyle = c; g.beginPath(); g.ellipse(x, y, 46 * k, 58 * k, .1, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#2b1722'; for (const q of [-1, 1]) { g.beginPath(); g.ellipse(x + q * 15 * k, y - 8 * k, 5 * k, (f ? 2 : 9) * k, 0, 0, 7); g.fill() } }
  const ph = s.ms % BEAT, left = BEAT - ph, X = w * .5, Y = h * .6; spud(w * (.2 + .06 * Math.sin(s.ms * .002)), Y, '#f2b866', 0); spud(X, Y - (s.fl > 0 ? 24 * k : 0), '#e79a5c', s.fl > 0)
  g.strokeStyle = left < WIN || ph < WIN ? '#fffbe8' : 'rgba(255,255,255,.75)'; g.lineWidth = (left < WIN || ph < WIN ? 16 : 7) * k; g.beginPath(); g.arc(X, Y, (72 + (left < 700 ? left * .28 : ph < WIN ? 0 : 196)) * k, 0, 7); g.stroke()
  g.fillStyle = '#fff'; g.font = `bold ${26 * k}px sans-serif`; g.fillText(s.note || '', 20 * k, h - 24 * k); mark(g, w, s) }
