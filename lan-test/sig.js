// 연결 정보에서 꼭 필요한 값만 골라 줄인다. 영상과 소리의 조건은 여기에 넣지 않고, 이어진 뒤 데이터 길로 주고받는다
// 꾸러미: 판(1) 역할(1) ufrag pwd 지문(32) 자리들. 이름, 기기 종류, 공인 주소는 넣지 않는다
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const str = s => { const o = [s.length]; let a = 0, n = 0; for (const c of s) { const i = A.indexOf(c); if (i < 0) throw Error('모르는 글자'); a = a << 6 | i; n += 6; if (n >= 8) { n -= 8; o.push(a >> n & 255); a &= (1 << n) - 1 } } if (n) o.push(a << 8 - n & 255); return o }
// 집 안에서만 쓰는 주소인가. 공인 주소(특히 IPv6)는 사람을 알아볼 수 있어 버린다
export const homeOnly = ip => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(ip)
export function places(sdp, loop) { // [종류, 바이트들, 포트, 글]
  const out = []; for (const l of sdp.split(/\r?\n/)) { const m = /^a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ host/i.exec(l); if (!m) continue; const [, h, p] = m
    if (loop) { if (h === '127.0.0.1') out.push([1, h.split('.').map(Number), +p, h]); continue }
    const u = /^([0-9a-f-]{36})\.local$/i.exec(h); if (u) out.push([0, u[1].replace(/-/g, '').match(/../g).map(x => parseInt(x, 16)), +p, h]); else if (homeOnly(h)) out.push([1, h.split('.').map(Number), +p, h]) }
  return out.slice(0, 4) }
export function pack(sdp, loop) { const one = r => { const m = r.exec(sdp); return m ? m[1] : undefined }, f = k => one(new RegExp('a=' + k + ':(\\S+)')), fp = one(/a=fingerprint:sha-256 (\S+)/i); if (!fp) throw Error('sha-256 지문이 없음'); const P = places(sdp, loop)
  return { code: b64([1, f('setup') === 'active' ? 1 : 0, ...str(f('ice-ufrag')), ...str(f('ice-pwd')), ...fp.split(':').map(x => parseInt(x, 16)), P.length, ...P.flatMap(([k, b, p]) => [k, ...b, p >> 8, p & 255])]), places: P.map(p => p[0] ? '집 안 주소' : '가린 이름(.local)') } }
export function unpack(code) { const u = un64(code.trim()); let i = 0; if (u[i++] !== 1) throw Error('다른 판의 QR'); const act = u[i++]
  const rd = () => { const n = u[i++], k = Math.ceil(n * 6 / 8); let s = '', a = 0, b = 0; for (let j = 0; j < k; j++) { a = a << 8 | u[i + j]; b += 8; while (b >= 6 && s.length < n) { b -= 6; s += A[a >> b & 63]; a &= (1 << b) - 1 } } i += k; return s }
  const uf = rd(), pw = rd(), hx = b => b.toString(16).padStart(2, '0'), fp = [...u.slice(i, i += 32)].map(b => hx(b).toUpperCase()).join(':'), n = u[i++], C = []
  for (let j = 0; j < n; j++) { const k = u[i++], b = [...u.slice(i, i += k ? 4 : 16)], h = k ? b.join('.') : b.map(hx).join('').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5') + '.local', p = u[i++] << 8 | u[i++]; C.push(`a=candidate:${j + 1} 1 udp ${2122260223 - j * 256} ${h} ${p} typ host generation 0`) } if (i > u.length || !uf || fp.length !== 95) throw Error('QR이 잘렸음')
  return { type: act ? 'answer' : 'offer', sdp: ['v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', ...C, 'a=end-of-candidates', 'a=ice-ufrag:' + uf, 'a=ice-pwd:' + pw, 'a=fingerprint:sha-256 ' + fp, 'a=setup:' + (act ? 'active' : 'actpass'), 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', ''].join('\r\n') } }
