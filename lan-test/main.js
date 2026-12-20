// 오래된 크로미움(80대)에서도 돌게 새 문법을 쓰지 않는다(build.sh 가 살핀다)
import { drawQR } from './qr.js'
import { pack, unpack } from './sig.js'
import { draw, readMark, wrapDiff, BEAT, WIN } from './scene.js'
window.APP = 1
const $ = s => document.getElementById(s), Q = new URLSearchParams(location.search), LOOP = Q.has('loop') /* 한 컴퓨터 시험: 127.0.0.1 만 */, now = () => performance.now(), wait = t => new Promise(r => setTimeout(r, t)), end = a => a[a.length - 1]
const say = s => { $('say').textContent = s }, only = (...k) => { for (const i of ['pick', 'show', 'read', 'txt', 'play', 'done']) $(i).hidden = k.indexOf(i) < 0 }
const at = (a, p) => a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, a.length * p | 0)] : null, push = (a, v, n) => { a.push(v); if (a.length > (n || 400)) a.shift() }
const M = window.M = { rtt: [], flash: [], raw: [], comp: [], seen: 0, err: [], results: null }; addEventListener('error', e => M.err.push(e.message)); addEventListener('unhandledrejection', e => M.err.push(String(e.reason)))
const ua = () => { const u = navigator.userAgent, m = /Silk\/[\d.]+/.exec(u), c = /(?:Chrome|CriOS|Firefox|Version)\/\d+/.exec(u), d = /\(([^)]+)\)/.exec(u); return (m ? m[0] + ' ' : '') + (c ? c[0] : '') + ' · ' + (d ? d[1] : '') }
let role = null, pc, io, ctl, up = false, mine = [], peer = ''
const wake = () => { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => { }) }
// ── 잇기. 서버 목록이 비어 있다(STUN/TURN 없음)
function make() {
  pc = window.pc = new RTCPeerConnection({ iceServers: [], bundlePolicy: 'max-bundle' }); ctl = pc.createDataChannel('ctl', { negotiated: true, id: 1 }); io = pc.createDataChannel('io', { negotiated: true, id: 2, ordered: false })
  ctl.onmessage = e => onCtl(JSON.parse(e.data)); io.onmessage = e => onIo(JSON.parse(e.data)); pc.ontrack = onTrack
  pc.oniceconnectionstatechange = () => { const s = M.conn = pc.iceConnectionState; if (s === 'failed') { if (up || role === 'host') why() /* 손님은 방장이 찍을 때까지 기다리다 실패로 보일 수 있다. QR을 그대로 두고 기다린다 */ } else if (s === 'disconnected' && up) say('연결이 흔들려요. 두 기기의 화면을 켜 두고 잠깐 기다려 주세요.'); else if (s === 'connected' && up && !M.busy && !M.results) say(ready()) }
  const ok = () => { if (!up && ctl.readyState === 'open' && io.readyState === 'open') { up = true; started() } }; ctl.onopen = ok; io.onopen = ok
}
function why() { if (up) return say('연결이 끊겼어요. 두 기기 모두 새로 고치고 처음부터 해 주세요.'); say(!mine.length ? '안 됐어요: 이 기기가 와이파이에 붙어 있지 않은 것 같아요.' : '안 됐어요: 두 기기가 서로 닿지 못해요. 같은 와이파이인지, 손님용 와이파이가 아닌지 보세요. 공유기의 "기기 격리"가 켜져 있으면 안 됩니다. 그다음 두 기기 모두 새로 고치세요.') }
const gathered = () => new Promise(r => { if (pc.iceGatheringState === 'complete') return r(); const t = setTimeout(r, 4000); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r() } }) })
function showQR(kind) { const p = pack(pc.localDescription.sdp, LOOP), url = location.origin + location.pathname + (LOOP ? location.search : '') + '#' + kind + '=' + p.code, q = drawQR($('qr'), url); mine = p.places; M.qr = { chars: url.length, size: q.size, places: mine }; M.code = p.code; M.url = url; $('mine').value = p.code }
const codeOf = s => { const m = /[#&][oa]=([\w-]+)/.exec(s); return (m ? m[1] : s).trim() }
$('host').onclick = async () => {
  role = 'host'; make(); wake(); only(); say('카메라를 허락해 주세요. 이따가 손님 QR을 찍을 때 씁니다.'); await openCam(); /* 카메라를 먼저 켜면 크로미움이 진짜 집 안 주소를 줄 수 있어 더 잘 이어진다 */
  await pc.setLocalDescription(await pc.createOffer()); await gathered(); showQR('o'); hostQR()
}
const hostQR = () => { only('show', 'txt'); $('next').hidden = false; say(mine.length ? '1. 손님 기기로 이 QR을 찍으세요. 손님 화면에 QR이 나오면 아래 단추를 누르세요.' : '이 기기의 와이파이 자리를 찾지 못했어요. 와이파이를 켜고 새로 고치세요.') }
$('next').onclick = () => { only('read', 'txt'); $('back').hidden = false; say('2. 손님 화면의 QR을 이 카메라에 비추세요.'); scan() }
$('back').onclick = () => { scanning = false; hostQR() }
const beGuest = async code => { role = 'guest'; make(); wake(); if (code) { only(); say('잠깐만요, QR을 만들고 있어요.'); return take(code) } only('read', 'txt'); say('1. 방장 화면의 QR을 이 카메라에 비추세요.'); await openCam(); scan() }
$('guest').onclick = () => beGuest()
async function take(s) {
  try {
    const d = unpack(codeOf(s)); if ((role === 'host') !== (d.type === 'answer')) throw Error(role === 'host' ? '이건 방장 QR이에요. 손님 화면의 QR을 찍으세요' : '이건 손님 QR이에요. 방장 화면의 QR을 찍으세요'); if (pc.remoteDescription) return true
    await pc.setRemoteDescription(d); scanning = false
    if (role === 'guest') { await pc.setLocalDescription(await pc.createAnswer()); await gathered(); showQR('a'); only('show', 'txt'); $('next').hidden = true; say(mine.length ? '2. 이제 방장 기기로 이 QR을 찍으세요.' : '이 기기의 와이파이 자리를 찾지 못했어요. 와이파이를 켜고 새로 고치세요.') } else { only(); say('잇는 중이에요...'); setTimeout(() => { if (!up) why() }, 20000) }
    closeCam(); return true
  } catch (e) { M.err.push(String(e)); say(/QR/.test(e.message) ? e.message + '.' : '이 QR에서 연결 정보를 찾지 못했어요. 상대 화면의 QR인지 보세요.'); return false }
}
$('paste').onclick = () => take($('theirs').value)
// ── 카메라와 QR 읽기. 브라우저의 기능이 없거나 못 읽으면 jsQR
let cam = null, scanning = false, camWhy = '', lib; const box = document.createElement('canvas'), bx = box.getContext('2d', { willReadFrequently: true })
const jsqr = () => lib || (lib = new Promise((r, j) => { if (window.jsQR) return r(window.jsQR); const s = document.createElement('script'); s.src = 'jsqr/jsQR.js'; s.onload = () => r(window.jsQR); s.onerror = () => { lib = null; j(Error('읽는 코드를 받지 못함')) }; document.head.appendChild(s) }))
const readWith = (read, src, w, h, long, both) => { const k = Math.min(1, long / Math.max(w, h)); box.width = Math.round(w * k); box.height = Math.round(h * k); bx.drawImage(src, 0, 0, box.width, box.height); const d = bx.getImageData(0, 0, box.width, box.height), r = read(d.data, d.width, d.height, { inversionAttempts: both ? 'attemptBoth' : 'dontInvert' }); return r && r.data ? r.data : null }
function closeCam() { if (cam) cam.getTracks().forEach(t => t.stop()); cam = null; $('cam').hidden = true }
async function openCam() { if (cam) return; camWhy = ''; if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { camWhy = '이 브라우저가 카메라를 열어 주지 않아요'; return } try { cam = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } }) } catch (e) { camWhy = e.name === 'NotAllowedError' ? '카메라가 허락되지 않았어요' : e.name === 'NotFoundError' ? '카메라가 없어요' : '카메라를 열지 못했어요(' + e.name + ')' } }
async function scan() {
  if (!cam) await openCam(); if (!cam) { $('cam').hidden = true; return say(camWhy + '. 아래 "사진으로 찍기"를 누르고 상대의 QR을 찍으세요.') }
  const V = $('cam'); V.hidden = false; V.srcObject = cam; V.play().catch(() => { }); scanning = true; let D = null; const t0 = now(); try { if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).indexOf('qr_code') >= 0) D = new BarcodeDetector({ formats: ['qr_code'] }) } catch (e) { D = null }
  M.reader = D ? 'BarcodeDetector' : 'jsQR'; let told = false
  while (scanning && cam) { const a = now(); let s = null; if (V.videoWidth) { if (D) try { const r = await D.detect(V); if (r[0]) s = r[0].rawValue } catch (e) { D = null } if (!s && (!D || a - t0 > 4000)) try { s = readWith(await jsqr(), V, V.videoWidth, V.videoHeight, 640); if (s) M.reader = 'jsQR' } catch (e) { M.err.push(String(e)) } }
    if (s && scanning && await take(s)) return; if (!told && now() - t0 > 20000) { told = true; say('아직 못 읽었어요. QR이 화면에 꽉 차게, 흔들리지 않게 비추거나 아래 "사진으로 찍기"를 쓰세요.') } await wait(Math.max(40, 160 - (now() - a))) } // 초당 여섯 번까지
}
$('file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; say('사진에서 QR을 찾고 있어요.'); const u = URL.createObjectURL(f), im = new Image(); im.onerror = () => { URL.revokeObjectURL(u); say('사진을 열지 못했어요. 다시 찍어 주세요.') }
  im.onload = async () => { let s = null; try { const read = await jsqr(); for (const n of [640, 1000, 1600]) if (!s) s = readWith(read, im, im.naturalWidth, im.naturalHeight, n, true); M.reader = '사진 jsQR' } catch (x) { M.err.push(String(x)) } URL.revokeObjectURL(u); if (s) take(s); else say('사진에서 QR을 찾지 못했어요. QR이 크게, 반듯하게 나오도록 다시 찍어 주세요.') }; im.src = u }
// 방장이 기기의 카메라 앱으로 찍으면 새 탭이 열린다. 앞 탭에 건네주고 지운다
const store = { get: () => { try { return localStorage.getItem('lan-answer') } catch (e) { return null } }, set: v => { try { v ? localStorage.setItem('lan-answer', v) : localStorage.removeItem('lan-answer') } catch (e) { } } }, inbox = v => { if (v && role === 'host' && !pc.remoteDescription) { store.set(null); take(v) } }
addEventListener('storage', e => { if (e.key === 'lan-answer') inbox(e.newValue) }); document.addEventListener('visibilitychange', () => { if (!document.hidden && role) { inbox(store.get()); wake() } })
// ── 이어진 뒤
const C = $('c'), G = C.getContext('2d', { alpha: false }), V = $('v'), VFC = 'requestVideoFrameCallback' in HTMLVideoElement.prototype; let S = { ms: 0, tap: 0, fl: 0, note: '' }, cfg = { res: 540, codec: 'VP8' }, hs = {}
const ready = () => '이어졌어요! 두 기기를 켜 둔 채 "재기 시작"을 누르세요. 2분쯤 걸려요.', tell = o => { if (ctl.readyState === 'open') ctl.send(JSON.stringify(o)) }
function started() { closeCam(); only('play'); say(ready()); tell({ k: 'ua', ua: ua() }); if (role === 'host') { C.hidden = false; hostLoop(); apply() } else { V.hidden = false; requestAnimationFrame(guestLoop); setInterval(() => { if (io.readyState === 'open') io.send(JSON.stringify({ k: 'p', t: now() })) }, 200) } setInterval(stats, 1000) }
$('go').onclick = $('again').onclick = () => { if (role === 'guest') runAll(); else { tell({ k: 'go' }); say('재기를 부탁했어요.') } }
// 방장: 60틱 장면을 그리고 영상으로 보낸다
let last = 0, acc = 0, hf = 0, ser = 0, txV, chain = Promise.resolve(), answered
function hostLoop() { requestAnimationFrame(hostLoop); const n = now(); acc += Math.min(100, n - last); last = n; let k = 0; while (acc >= 16.6) { acc -= 16.667; k = 1; if (S.fl > 0) S.fl-- } if (!k) return; hf++; S.ms = n; S.note = '방장 ' + Math.floor(n / 1000) % 1000 + '초 · 누름 ' + ser; draw(G, C.width, C.height, S) }
const near = t => t - Math.round(t / BEAT) * BEAT
function onIo(d) {
  if (d.k === 'p') io.send(JSON.stringify({ k: 'q', t: d.t, h: now() })); else if (d.k === 'q') { const n = now(), r = n - d.t; push(M.rtt, r); if (!M.off || r < M.off.r + .5 || n - M.off.at > 15000) M.off = { r, o: d.h + r / 2 - n, at: n } }
  else if (d.k === 't') { const n = now(); S.tap = d.n; S.fl = 9; ser++; if (d.vt != null) { /* 손님이 그때 보던 장면의 시각으로 되돌려 잰다. 250ms 까지만 */ const back = Math.min(250, wrapDiff(n, d.vt)); tell({ k: 'j', a: near(n), b: near(n - back) }) } }
}
const caps = () => { const c = window.RTCRtpReceiver && RTCRtpReceiver.getCapabilities && RTCRtpReceiver.getCapabilities('video'); return c ? c.codecs : [] }, is = (c, n) => c.mimeType.toUpperCase() === 'VIDEO/' + n
const apply = () => { chain = chain.then(apply1).catch(e => { M.err.push('apply ' + e); tell({ k: 'ready', ok: 0, why: '방장이 영상을 만들지 못함' }) }); return chain }
async function apply1() { // 조건을 바꿔도 길(트랜시버)은 하나만 쓴다
  C.width = cfg.res * 16 / 9; C.height = cfg.res; if (!C.captureStream) return tell({ k: 'ready', ok: 0, why: '방장 브라우저가 화면을 영상으로 못 보냄' }); const all = caps(); if (all.length && !all.some(c => is(c, cfg.codec))) return tell({ k: 'ready', ok: 0, why: '방장에 ' + cfg.codec + ' 없음' })
  if (!txV) { const s = C.captureStream(60), t = s.getVideoTracks()[0]; try { t.contentHint = 'motion' } catch (e) { } txV = pc.addTransceiver(t, { direction: 'sendonly', streams: [s] }) } if (all.length && txV.setCodecPreferences) txV.setCodecPreferences(all.filter(c => is(c, cfg.codec) || /rtx|red|ulpfec|flexfec/i.test(c.mimeType)))
  await pc.setLocalDescription(await pc.createOffer()); const w = new Promise(r => { answered = r }); tell({ k: 'sdp', d: { type: 'offer', sdp: pc.localDescription.sdp } }); const ok = await w; tell(ok ? { k: 'ready', ok: 1 } : { k: 'ready', ok: 0, why: '손님에 ' + cfg.codec + ' 없음' }) }
// 크로미움은 처음에 전송량을 작게 잡고 눈치를 본다. 집 안에서는 넉넉히 시작한다(모르는 브라우저는 지나친다)
function fast(sdp) { const m = /m=video \S+ \S+ ([\d ]+)/.exec(sdp); if (!m) return sdp; const add = 'x-google-start-bitrate=' + (cfg.res === 720 ? 5000 : 3000) + ';x-google-min-bitrate=' + (cfg.res === 720 ? 2500 : 1500); for (const t of m[1].trim().split(' ')) { if (!new RegExp('a=rtpmap:' + t + ' (VP8|VP9|H264)/', 'i').test(sdp)) continue; const f = new RegExp('(a=fmtp:' + t + ' [^\\r\\n]*)'); sdp = f.test(sdp) ? sdp.replace(f, '$1;' + add) : sdp.replace(new RegExp('(a=rtpmap:' + t + ' [^\\r\\n]*)'), '$1\r\na=fmtp:' + t + ' ' + add) } return sdp }
async function tune() { const p = txV.sender.getParameters(); if (!p.encodings || !p.encodings.length) return; p.encodings[0].maxBitrate = cfg.res === 720 ? 8e6 : 5e6; p.encodings[0].maxFramerate = 60; p.degradationPreference = 'maintain-framerate'; await txV.sender.setParameters(p).catch(e => M.err.push('setParameters ' + e)) }
let onReady = null
async function onCtl(d) {
  if (d.k === 'sdp') { if (d.d.type === 'offer') { await pc.setRemoteDescription(d.d); await pc.setLocalDescription(await pc.createAnswer()); tell({ k: 'sdp', d: { type: 'answer', sdp: pc.localDescription.sdp } }) } else { const ok = !/m=video 0 /.test(d.d.sdp); await pc.setRemoteDescription({ type: 'answer', sdp: fast(d.d.sdp) }); if (ok) await tune(); if (answered) answered(ok) } }
  else if (d.k === 'set') { cfg = d.cfg; apply() } else if (d.k === 'ready') { if (onReady) onReady(d) } else if (d.k === 'hs') hs = d; else if (d.k === 'j') { push(M.raw, d.a); push(M.comp, d.b) } else if (d.k === 'ua') { peer = d.ua; tryUa() } else if (d.k === 'go') runAll()
  else if (d.k === 'busy') { M.busy = 1; M.results = null; only('play'); $('go').hidden = true; say(d.t) } else if (d.k === 'done') { M.busy = 0; finish(d.r, d.g, d.h) }
}
const tryUa = () => { if (M.results) finish(M.results, role === 'guest' ? ua() : peer, role === 'host' ? ua() : peer) }
// 손님: 영상 속 표식을 읽어 잰다
let n6 = 0, lastMs = -1; const pend = new Map(), shown = []
function onTrack(e) { for (const k of ['jitterBufferTarget', 'playoutDelayHint']) try { if (k in e.receiver) e.receiver[k] = 0 } catch (x) { } V.srcObject = e.streams[0] || new MediaStream([e.track]); V.play().catch(() => say('화면을 한 번 누르면 영상이 나와요.')); if (VFC && !V.vfc) { V.vfc = 1; V.requestVideoFrameCallback(onFrame) } }
function got(m, t) { M.seen++; lastMs = m.ms; push(shown, { ms: m.ms, at: t }, 8); const p = pend.get(m.tap); if (p && now() - p < 2000) { push(M.flash, t - p); pend.delete(m.tap) } }
function onFrame(n, md) { V.requestVideoFrameCallback(onFrame); const m = readMark(V, md.width); if (m) got(m, Math.max(n, md.expectedDisplayTime || n)) }
function guestLoop() { requestAnimationFrame(guestLoop); if (!VFC && V.videoWidth) { const m = readMark(V, V.videoWidth); if (m && m.ms !== lastMs) got(m, now()) } } // 83판보다 오래된 크로미움
const viewTime = t => { let s = shown[0]; for (const q of shown) if (q.at <= t) s = q; return s ? (s.ms + Math.min(60, Math.max(0, t - s.at))) % 16384 : null }
function tap(t, beat) { if (role !== 'guest' || !up) return; n6 = n6 % 63 + 1; pend.set(n6, t); M.taps = (M.taps || 0) + 1; io.send(JSON.stringify({ k: 't', n: n6, vt: beat ? viewTime(t) : null })) }
$('stage').addEventListener('pointerdown', e => { if (role !== 'guest') return; e.preventDefault(); if (V.paused) V.play().catch(() => { }); if (!M.busy) tap(now(), false) })
const N1 = +(Q.get('n') || 30), N2 = +(Q.get('m') || 15)
async function robot(n, sd) { for (let i = 0; i < n; i++) { const v = end(shown); if (!v || !M.off) { await wait(300); continue } const full = now() + M.off.o, ms = full - wrapDiff(full, v.ms) + now() - v.at, g = Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.283 * Math.random()) * sd; await wait(Math.max(0, BEAT - ms % BEAT + g)); tap(now(), true); await wait(400) } await wait(500) }
// ── 세 가지를 차례로 저절로 잰다
const CASES = [{ name: '540p VP8', res: 540, codec: 'VP8' }, { name: '540p H264', res: 540, codec: 'H264' }, { name: '720p VP8', res: 720, codec: 'VP8' }]
const frames = async () => { let o = { dec: 0, drop: 0, bytes: 0, w: 0, h: 0, codec: '' }; const r = await pc.getStats(); r.forEach(s => { if (s.type === 'inbound-rtp' && (s.kind || s.mediaType) === 'video') { const c = r.get(s.codecId); o = { dec: o.dec + (s.framesDecoded || 0), drop: o.drop + (s.framesDropped || 0), bytes: o.bytes + (s.bytesReceived || 0), codec: c && s.framesDecoded ? c.mimeType : o.codec } } }); const q = V.getVideoPlaybackQuality && V.getVideoPlaybackQuality(); if (q && !o.drop) o.drop = q.droppedVideoFrames; return o }
async function runAll() {
  if (M.busy) return; M.busy = 1; M.results = null; only('play'); $('go').hidden = true; const R = []
  for (let i = 0; i < CASES.length; i++) { const c = CASES[i], r = { name: c.name, why: '' }, t = (i + 1) + '/3 재는 중: ' + c.name + '. 두 기기를 만지지 말고 화면을 켜 두세요.'; say(t); tell({ k: 'busy', t }); R.push(r); cfg = { res: c.res, codec: c.codec }
    const w = new Promise(q => { onReady = q; setTimeout(() => q({ ok: 0, why: '방장이 대답하지 않음' }), 12000) }); tell({ k: 'set', cfg }); const a = await w; onReady = null; if (!a.ok) { r.why = a.why; continue }
    await wait(4000); const z = M.seen; await wait(1000); if (M.seen - z < 3) { r.why = V.videoWidth ? '영상이 멈춤' : '영상이 안 나옴'; continue }
    for (const k of ['rtt', 'flash', 'raw', 'comp']) M[k].length = 0; pend.clear(); const f0 = await frames(), s0 = M.seen, t0 = now(); for (let j = 0; j < N1; j++) { tap(now(), false); await wait(300 + Math.random() * 150) } await wait(600); const f1 = await frames(), dt = (now() - t0) / 1000, hit = a => a.filter(e => Math.abs(e) <= WIN).length
    Object.assign(r, { n: M.flash.length, of: N1, mid: at(M.flash, .5), slow: at(M.flash, .95), fps: (f1.dec - f0.dec) / dt, seen: (M.seen - s0) / dt, drop: f1.drop - f0.drop, mbps: (f1.bytes - f0.bytes) * 8e-6 / dt, rtt: at(M.rtt, .5), size: V.videoWidth + 'x' + V.videoHeight, codec: f1.codec, hfps: hs.hfps, enc: hs.enc }); await robot(N2, 35); r.beat = M.raw.length ? hit(M.raw) + '→' + hit(M.comp) + ' /' + M.raw.length : '-'
    r.why = r.n < N1 * .8 ? '누름이 자주 사라짐' : r.mid > 100 ? '늦음' : r.slow > 150 ? '가끔 크게 늦음' : r.fps < 50 ? (r.hfps < 50 ? '방장이 느림' : '장면이 모자람') : '' ; r.ok = !r.why }
  M.busy = 0; const h = peer, g = ua(); tell({ k: 'done', r: R, g, h }); finish(R, g, h)
}
const F = (v, u, d) => v == null || !isFinite(v) ? '-' : v.toFixed(d || 0) + (u || '')
function finish(R, g, h) {
  M.results = R; only('done'); const ok = R.filter(r => r.ok), best = ok.slice().sort((a, b) => a.mid - b.mid)[0], any = R.filter(r => r.mid != null).sort((a, b) => a.mid - b.mid)[0]; say('다 됐어요. 이 화면을 사진으로 찍어 보내 주세요.'); const v = $('verdict'); v.className = best ? 'ok' : ''; v.textContent = best ? '합격: ' + best.name + ', ' + F(best.mid, ' ms') : any ? '불합격: ' + any.why + ' (' + any.name + ', ' + F(any.mid, ' ms') + ')' : '불합격: ' + (R[0].why || '재지 못함')
  const T = $('rows'); T.textContent = ''; for (const r of R) { const tr = document.createElement('tr'), cell = (t, big) => { const d = document.createElement('td'), x = big ? document.createElement('b') : d; x.textContent = t; if (big) d.appendChild(x); tr.appendChild(d) }; cell(r.name); cell(F(r.mid, ''), 1); cell(F(r.slow)); cell(F(r.fps) + (r.seen != null ? ' (' + F(r.seen) + ')' : '')); cell(F(r.drop)); cell(F(r.rtt)); cell(F(r.mbps, '', 1)); cell(r.beat || '-'); cell(r.ok ? '합격' : r.why); T.appendChild(tr) }
  const r = any || R[0]; $('dev').textContent = '단위 ms, 전송 Mbps, 장면은 푼 수(본 수). 합격: 가운데 100, 95% 150 이하, 초당 50장 이상 | 손님 ' + g + ' | 방장 ' + h + ' | 영상 ' + (r.size || '-') + ' ' + (r.codec || '') + ' 누름 ' + F(r.n) + '/' + F(r.of) + ' 방장 장면 ' + F(r.hfps) + ' 만들기 ' + F(r.enc, 'ms', 1) + ' | QR ' + (M.reader || '안 읽음') + ' | ' + new Date().toLocaleString('ko-KR') + (M.err.length ? ' | 오류 ' + M.err.slice(-2).join(' / ').slice(0, 160) : '')
}
// ── 숫자
const pv = {}; let ps = 0; async function stats() { if (role === 'host') { let o = { k: 'hs', hfps: hf }; hf = 0; const r = await pc.getStats(); r.forEach(s => { if (s.type === 'outbound-rtp' && (s.kind || s.mediaType) === 'video') { const p = pv[s.id] || {}; o.enc = 1000 * ((s.totalEncodeTime || 0) - (p.totalEncodeTime || 0)) / Math.max(1, (s.framesEncoded || 0) - (p.framesEncoded || 0)); pv[s.id] = s } }); hs = o; tell(o); $('live').textContent = '방장 초당 ' + o.hfps + '장 · 받은 누름 ' + ser } else { $('live').textContent = '누름에서 화면까지 ' + F(at(M.flash, .5), ' ms') + ' · 초당 ' + (M.seen - ps) + '장 · 왕복 ' + F(at(M.rtt, .5), ' ms'); ps = M.seen } }
// ── 처음. 주소 뒤에 붙어 온 연결 정보는 읽자마자 주소줄에서 지운다
{ const h = /^#([oa])=([\w-]+)/.exec(location.hash); if (location.hash) history.replaceState(null, '', location.pathname + location.search)
  if (!window.RTCPeerConnection) say('이 브라우저에는 기기끼리 잇는 기능이 없어요. 다른 브라우저로 열어 주세요.'); else if (h && h[1] === 'o') beGuest(h[2]); else if (h) { store.set(h[2]); say('받았어요. 이 탭을 닫고 방장 QR이 있던 앞의 탭으로 돌아가세요.') } else { store.set(null); only('pick'); say('두 기기를 같은 와이파이에 잇고, 기기마다 하나씩 고르세요.') } }
