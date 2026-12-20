// QR 만들기(바이트 방식, 오류 정정 M, 1~20판). 다른 곳의 코드나 파일을 쓰지 않는다
const EC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26], BL = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16]
const EXP = new Uint8Array(512), LOG = new Uint8Array(256)
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = x << 1 ^ (x & 128 ? 0x11d : 0) }
const mul = (a, b) => a && b ? EXP[LOG[a] + LOG[b]] : 0
const raw = v => { let n = (16 * v + 128) * v + 64; if (v > 1) { const a = (v / 7 | 0) + 2; n -= (25 * a - 10) * a - 55; if (v > 6) n -= 36 } return n } // 자료가 들어갈 칸의 수
const gen = n => { let g = [1]; for (let i = 0; i < n; i++) { const r = new Array(g.length + 1).fill(0); g.forEach((c, j) => { r[j] ^= c; r[j + 1] ^= mul(c, EXP[i]) }); g = r } return g }
const rs = (d, g) => { const r = [...d, ...new Array(g.length - 1).fill(0)]; for (let i = 0; i < d.length; i++) { const c = r[i]; if (c) for (let j = 1; j < g.length; j++) r[i + j] ^= mul(g[j], c) } return r.slice(d.length) }
const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => ((x / 3 | 0) + (y / 2 | 0)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2]
export function qr(text, force) {
  const b = new TextEncoder().encode(text); let v = 1, cap; for (; v <= 20; v++) { cap = (raw(v) >> 3) - EC[v] * BL[v]; if (b.length <= cap - (v < 10 ? 2 : 3)) break } if (v > 20) throw Error('QR에 넣기에 너무 깁니다')
  const bits = [], put = (n, k) => { for (let i = k - 1; i >= 0; i--) bits.push(n >> i & 1) }; put(4, 4); put(b.length, v < 10 ? 8 : 16); for (const c of b) put(c, 8); put(0, Math.min(4, cap * 8 - bits.length)); while (bits.length % 8) bits.push(0)
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let p = 0xec; data.length < cap; p ^= 0xec ^ 0x11) data.push(p)
  const nb = BL[v], tot = raw(v) >> 3, sh = nb - tot % nb, len = (tot / nb | 0) - EC[v], g = gen(EC[v]), D = [], E = []; for (let i = 0, k = 0; i < nb; i++) { const d = data.slice(k, k += len + (i < sh ? 0 : 1)); D.push(d); E.push(rs(d, g)) }
  const cw = []; for (let i = 0; i <= len; i++) for (const d of D) if (i < d.length) cw.push(d[i]); for (let i = 0; i < EC[v]; i++) for (const e of E) cw.push(e[i])
  const S = 17 + v * 4, M = Array.from({ length: S }, () => new Uint8Array(S)), F = Array.from({ length: S }, () => new Uint8Array(S)), set = (x, y, c) => { if (x >= 0 && y >= 0 && x < S && y < S) { M[y][x] = c ? 1 : 0; F[y][x] = 1 } }
  for (let i = 0; i < S; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0) }
  for (const [X, Y] of [[3, 3], [S - 4, 3], [3, S - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(X + x, Y + y, d !== 2 && d !== 4) }
  if (v > 1) { const n = (v / 7 | 0) + 2, st = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, P = [6]; for (let p = S - 7; P.length < n; p -= st) P.splice(1, 0, p); P.forEach((X, i) => P.forEach((Y, j) => { if (i === 0 && j === 0 || i === 0 && j === n - 1 || i === n - 1 && j === 0) return; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(X + x, Y + y, Math.max(Math.abs(x), Math.abs(y)) !== 1) })) }
  const fmt = m => { let r = m; for (let i = 0; i < 10; i++) r = r << 1 ^ (r >> 9) * 0x537; const q = (m << 10 | r) ^ 0x5412, B = i => q >> i & 1; for (let i = 0; i < 6; i++) set(8, i, B(i)); set(8, 7, B(6)); set(8, 8, B(7)); set(7, 8, B(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, B(i)); for (let i = 0; i < 8; i++) set(S - 1 - i, 8, B(i)); for (let i = 8; i < 15; i++) set(8, S - 15 + i, B(i)); set(8, S - 8, 1) }; fmt(0) // M 의 표시는 00
  if (v > 6) { let r = v; for (let i = 0; i < 12; i++) r = r << 1 ^ (r >> 11) * 0x1f25; const q = v << 12 | r; for (let i = 0; i < 18; i++) { const a = S - 11 + i % 3, c = i / 3 | 0; set(a, c, q >> i & 1); set(c, a, q >> i & 1) } }
  let i = 0; for (let R = S - 1; R >= 1; R -= 2) { if (R === 6) R = 5; for (let k = 0; k < S; k++) for (let j = 0; j < 2; j++) { const x = R - j, y = (R + 1 & 2) === 0 ? S - 1 - k : k; if (!F[y][x] && i < cw.length * 8) { M[y][x] = cw[i >> 3] >> 7 - (i & 7) & 1; i++ } } }
  const flip = m => { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (!F[y][x] && !MASK[m](x, y)) M[y][x] ^= 1 }
  const bad = () => { let p = 0, dark = 0; const L = []; for (let k = 0; k < S; k++) { L.push([...M[k]].join(''), M.map(r => r[k]).join('')) } for (const l of L) { for (const r of l.match(/0{5,}|1{5,}/g) || []) p += r.length - 2; for (const q of ['10111010000', '00001011101']) for (let k = -1; (k = l.indexOf(q, k + 1)) >= 0;) p += 40 } for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { dark += M[y][x]; if (x && y && M[y][x] === M[y - 1][x] && M[y][x] === M[y][x - 1] && M[y][x] === M[y - 1][x - 1]) p += 3 } return p + Math.floor(Math.abs(dark * 20 - S * S * 10) / (S * S)) * 10 }
  let best = force == null ? 0 : force; if (force == null) { let lo = 1e9; for (let m = 0; m < 8; m++) { fmt(m); flip(m); const p = bad(); if (p < lo) { lo = p; best = m } flip(m) } } fmt(best); flip(best)
  return { size: S, ver: v, mask: best, m: M }
}
export function drawQR(canvas, text, px = 6) { const q = qr(text), n = q.size + 8; canvas.width = canvas.height = n * px; const g = canvas.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, n * px, n * px); g.fillStyle = '#000'; q.m.forEach((r, y) => r.forEach((c, x) => c && g.fillRect((x + 4) * px, (y + 4) * px, px, px))); return q }
