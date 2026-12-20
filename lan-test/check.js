// 아주 오래된 브라우저에서도 도는 글로 쓴다. 본 코드가 못 뜨면 까닭을 한 줄로 말한다
(function () {
  var say = function (t) { var e = document.getElementById('say'); if (e) e.textContent = t }
  var ver = (/(?:Chrome|Version|Firefox)\/(\d+)/.exec(navigator.userAgent) || [])[1] || '?'
  window.fatal = function (t) { if (!window.APP) say('이 브라우저에서는 시험할 수 없어요: ' + t + ' (브라우저 ' + ver + '판)') }
  window.addEventListener('error', function (e) { window.fatal('코드를 읽지 못함 ' + (e.message || '')) })
  document.addEventListener('DOMContentLoaded', function () {
    if (!window.RTCPeerConnection) window.fatal('기기끼리 잇는 기능(WebRTC)이 없음')
    else if (!('noModule' in document.createElement('script'))) window.fatal('너무 오래됨')
    else setTimeout(function () { window.fatal('코드가 뜨지 않음. 새로 고쳐 보세요') }, 8000)
  })
})()
