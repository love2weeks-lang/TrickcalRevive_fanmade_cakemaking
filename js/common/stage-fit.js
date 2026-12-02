/* =========================================================
   StageFit — 1920×1080 디자인 캔버스 공통 스케일러 (메인화면·오프닝 공용)
   - 'contain' : 잘림 없이 전체 표시, 남는 영역은 각 페이지 CSS의 레터박스 배경
   - 'cover'   : 여백 없이 꽉 채움 (가장자리 일부 잘림)
   .viewport 에 다음 CSS 변수를 갱신합니다.
     --stage-scale : 현재 배율
     --stage-top   : 화면에서 캔버스 상단 y(px)  → 레터박스 색 경계 계산용
     --stage-rotate: 0deg | 90deg (휴대폰 세로일 때 화면을 돌려 가로로 표시, html.is-rotated)
   ========================================================= */
(function (global) {
  'use strict';

  var DESIGN_W = 1920;
  var DESIGN_H = 1080;

  /* 휴대폰·태블릿(터치)을 세로로 들고 있으면 게임 화면을 90° 돌려 꽉 채움
     → 폰을 가로로 눕히면 바로 가로 화면 (폰의 '화면 회전 잠금' 이 켜져 있어도 동작)
     폰을 실제로 가로로 돌려 화면이 가로가 되면 돌리지 않고 그대로 표시 */
  function isRotated() {
    var touch = !!(global.matchMedia && global.matchMedia('(pointer: coarse)').matches);
    return touch && window.innerHeight > window.innerWidth;
  }

  function init(options) {
    var stage = options.stage;
    var viewport = options.viewport || stage.parentElement;
    var fitMode = options.fitMode || 'contain';

    function fit() {
      var vw = window.innerWidth;
      var vh = window.innerHeight;
      var rotated = isRotated();
      if (rotated) { var t = vw; vw = vh; vh = t; }      // 돌려 그릴 때는 가로·세로를 바꿔 배율 계산
      var sx = vw / DESIGN_W;
      var sy = vh / DESIGN_H;
      var scale = fitMode === 'cover' ? Math.max(sx, sy) : Math.min(sx, sy);
      viewport.style.setProperty('--stage-scale', scale);
      viewport.style.setProperty('--stage-top', ((vh - DESIGN_H * scale) / 2) + 'px');
      viewport.style.setProperty('--stage-rotate', rotated ? '90deg' : '0deg');
      document.documentElement.classList.toggle('is-rotated', rotated);
    }

    fit();
    window.addEventListener('resize', fit);
    window.addEventListener('orientationchange', function () { setTimeout(fit, 250); });   // 일부 iOS 는 resize 가 늦음
    return { fit: fit };
  }

  /* 이미지 로드(+디코드) 완료를 기다리는 공용 헬퍼 */
  function waitForImage(img) {
    if (img.complete && img.naturalWidth) {
      return img.decode ? img.decode().catch(function () {}) : Promise.resolve();
    }
    return new Promise(function (resolve) {
      img.addEventListener('load', resolve, { once: true });
      img.addEventListener('error', resolve, { once: true });
    });
  }

  /* URL 목록을 미리 불러와 디코드까지 마침 (프레임 교체 시 깜빡임 방지) */
  function preload(urls) {
    return Promise.all(urls.map(function (src) {
      var img = new Image();
      img.src = src;
      return waitForImage(img).then(function () { return img; });
    }));
  }

  /* 화면 시작 대기: 준비 작업이 끝나거나 · 실패하거나 · 시간이 지나면 반드시 resolve
     (스크립트 오류·이미지 오류가 있어도 화면이 배경만 보인 채 멈추지 않도록) */
  function whenReady(work, timeoutMs) {
    var job;
    try { job = Promise.resolve(typeof work === 'function' ? work() : work); }
    catch (e) { job = Promise.reject(e); }
    var timeout = new Promise(function (r) { setTimeout(r, timeoutMs); });
    return Promise.race([job, timeout]).catch(function (e) {
      if (global.console) console.warn('[StageFit] 준비 중 오류 → 그대로 시작합니다', e);
    });
  }

  /* 화면을 떠날 때 이미지를 모두 내려놓음 (iPhone 메모리 부족으로 탭이 종료되는 문제 대응)
     iPhone(Safari · Chrome 모두 WebKit)은 '뒤로 가기'를 위해 떠난 페이지를 이미지까지 그대로 메모리에 남겨 둠
     → 다음 화면(특히 가장 무거운 결과 화면)을 여는 순간 두 화면 몫의 메모리가 겹쳐 한도를 넘음
     - pagehide: 이 문서의 모든 <img> 주소를 비움 (이미 다음 화면으로 넘어가는 중이라 보이지 않음)
     - 뒤로 가기로 이 페이지가 그대로 복원되면(persisted) 이미지가 비어 있으므로 새로 불러옴 */
  global.addEventListener('pagehide', function () {
    Array.prototype.forEach.call(document.images, function (img) {
      if (img.getAttribute('src')) img.removeAttribute('src');
    });
  });
  global.addEventListener('pageshow', function (e) {
    if (e.persisted) global.location.reload();
  });

  global.StageFit = { init: init, isRotated: isRotated, waitForImage: waitForImage, preload: preload, whenReady: whenReady, DESIGN_W: DESIGN_W, DESIGN_H: DESIGN_H };
})(window);
