// 두드리기: 되돌려 주는 QR도, 서버도 없이 손님의 답(지문 32바이트, ufrag, pwd)을 방장에게 보낸다.
// 방장은 문(포트) 19개를 열어 두고 그 번호를 QR에 넣는다. 손님은 손 32개(연결 시도)를 내어 저마다 정해진 문들만 두드린다.
// 방장은 상대를 몰라도 어느 손이 어느 문을 두드렸는지 getStats 의 짝 목록으로 본다. 문 다섯은 손의 번호, 열넷은 글(14비트)이다.
// 32손 x 14비트 = 448비트 = 지문 256 + ufrag 24 + pwd 144 + 검사 24. SDP를 고쳐 쓰지 않는다(브라우저 규칙 안).
// QR을 본 사람만 두드릴 수 있다: 문마다 같은 암호(pwd)가 걸려 있어 모르면 브라우저가 버린다.
export const DOORS = 19, HANDS = 32
const IDX = 5, BIT = 14, A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const crc = b => { let c = 0xb704ce; for (const x of b) { c ^= x << 16; for (let i = 0; i < 8; i++) c = c & 0x800000 ? (c << 1 ^ 0x1864cfb) & 0xffffff : c << 1 & 0xffffff } return c }
const bitsOf = (n, k) => Array.from({ length: k }, (_, i) => n >> k - 1 - i & 1), num = b => b.reduce((a, x) => a * 2 + x, 0), chunk = (b, k) => { const r = []; for (let i = 0; i < b.length; i += k) r.push(num(b.slice(i, i + k))); return r }
export function encode({ fp, ufrag, pwd }) { if (ufrag.length !== 4 || pwd.length !== 24) return null; const s = Array.from(ufrag + pwd).map(c => A.indexOf(c)); if (s.indexOf(-1) >= 0) return null; let b = []; for (const x of fp) b = b.concat(bitsOf(x, 8)); for (const x of s) b = b.concat(bitsOf(x, 6)); b = b.concat(bitsOf(crc(chunk(b, 8)), 24)); return chunk(b, BIT) }
export function decode(w) { let b = []; for (let i = 0; i < HANDS; i++) b = b.concat(bitsOf(w[i] || 0, BIT)); const d = b.slice(0, 424); if (crc(chunk(d, 8)) !== num(b.slice(424))) return null; const t = chunk(d.slice(256), 6).map(i => A[i]).join(''); return { fp: chunk(d.slice(0, 256), 8), ufrag: t.slice(0, 4), pwd: t.slice(4) } }
export const doorsOf = (i, word) => { const r = []; bitsOf(i, IDX).concat(bitsOf(word, BIT)).forEach((b, k) => { if (b) r.push(k) }); return r }
// 방장: 문 열기
export async function openDoors(gathered) { const pc = new RTCPeerConnection({ iceServers: [], bundlePolicy: 'max-compat' }); pc.createDataChannel('k'); for (let i = 1; i < DOORS; i++) pc.addTransceiver('audio', { direction: 'recvonly' }); await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); return pc }
// 방장: 여태 본 두드림을 모아 읽는다. hands 는 손(상대 포트)마다 두드린 문의 모음
export async function listen(pc, portToDoor, hands) { const r = await pc.getStats(), L = {}, M = {}; r.forEach(s => { if (s.type === 'local-candidate') L[s.id] = s.port; else if (s.type === 'remote-candidate') M[s.id] = s.port }); r.forEach(s => { if (s.type !== 'candidate-pair') return; const d = portToDoor[L[s.localCandidateId]], p = M[s.remoteCandidateId]; if (d == null || !p) return; (hands[p] || (hands[p] = {}))[d] = 1 })
  const w = []; for (const p in hands) { const h = hands[p]; let i = 0, v = 0; for (let k = 0; k < IDX; k++) i = i * 2 + (h[k] ? 1 : 0); for (let k = IDX; k < DOORS; k++) v = v * 2 + (h[k] ? 1 : 0); w[i] = (w[i] || 0) | v } return { hands: Object.keys(hands).length, got: decode(w) } }
// 손님: 두드리기. sdpFor(문들) 은 그 문들만 적힌 방장의 글을 준다. 답이 안 온 문은 새 손으로 다시 두드린다
export async function knock(words, sdpFor, done, note) { const left = words.map((w, i) => doorsOf(i, w)); let live = []; const t0 = Date.now()
  for (let round = 0; round < 6 && !done(); round++) { const jobs = []; for (let i = 0; i < HANDS; i++) { if (!left[i].length) continue; /* 손마다 번호까지 온전히 두드려야 하므로 다시 할 때도 모든 문을 두드린다 */ const pc = new RTCPeerConnection({ iceServers: [] }); live.push(pc); jobs.push((async () => { await pc.setRemoteDescription({ type: 'offer', sdp: sdpFor(left[i]) }); await pc.setLocalDescription(await pc.createAnswer()); pc.hand = i })().catch(() => { })); if (i % 8 === 7) await new Promise(r => setTimeout(r, 30)) } await Promise.all(jobs)
    for (let k = 0; k < 14 && !done(); k++) { await new Promise(r => setTimeout(r, 350)); let rest = 0; for (const pc of live) { if (pc.ok || pc.hand == null) continue; let n = 0; (await pc.getStats()).forEach(s => { if (s.type === 'candidate-pair' && s.responsesReceived > 0) n++ }); if (n >= left[pc.hand].length) pc.ok = 1; else rest++ } if (note) note(HANDS - rest, HANDS, Date.now() - t0); if (!rest) break }
    for (const pc of live) if (pc.ok) left[pc.hand] = []; if (left.every(x => !x.length)) break; live.filter(p => !p.ok).forEach(p => p.close()); live = live.filter(p => p.ok) }
  for (let k = 0; k < 40 && !done(); k++) await new Promise(r => setTimeout(r, 250)); live.forEach(p => p.close()) }
// 손님: 방장의 주소 이름(.local)을 못 푸는 기기가 있다(2019년의 안드로이드 크롬에는 이 기능이 없었다). 사람이 단추를 눌렀을 때만,
// 손님과 같은 줄(예: 192.168.0.*)에서 QR의 암호에 대답하는 한 대를 찾는다. 암호를 모르는 다른 기기는 대답하지 않는다
export async function sweep(mine, sdpAt, done) { const base = mine.split('.').slice(0, 3).join('.') + '.', all = []; for (let i = 1; i < 255; i++) all.push(base + i); const pcs = []; let found = null
  for (let i = 0; i < 8; i++) { const pc = new RTCPeerConnection({ iceServers: [] }); pcs.push(pc); try { await pc.setRemoteDescription({ type: 'offer', sdp: sdpAt(all.filter((a, n) => n % 8 === i)) }); await pc.setLocalDescription(await pc.createAnswer()) } catch (e) { } }
  for (let k = 0; k < 40 && !found && !done(); k++) { await new Promise(r => setTimeout(r, 300)); for (const pc of pcs) { const r = await pc.getStats(); r.forEach(s => { if (s.type === 'candidate-pair' && s.responsesReceived > 0) { const c = r.get(s.remoteCandidateId); if (c) found = c.address || c.ip || found } }) } } pcs.forEach(p => p.close()); return found }
