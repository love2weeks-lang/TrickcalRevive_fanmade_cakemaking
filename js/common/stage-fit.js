/* =========================================================
   StageFit — 1920×1080 디자인 캔버스 공통 스케일러 (메인화면·오프닝 공용)
   - 'contain' : 잘림 없이 전체 표시, 남는 영역은 각 페이지 CSS의 레터박스 배경
   - 'cover'   : 여백 없이 꽉 채움 (가장자리 일부 잘림)
   .viewport 에 다음 CSS 변수를 갱신합니다.
     --stage-scale : 현재 배율
     --stage-top   : 화면에서 캔버스 상단 y(px)  → 레터박스 색 경계 계산용
   ========================================================= */
(function (global) {
  'use strict';

  var DESIGN_W = 1920;
  var DESIGN_H = 1080;

  function init(options) {
    var stage = options.stage;
    var viewport = options.viewport || stage.parentElement;
    var fitMode = options.fitMode || 'contain';

    function fit() {
      var vw = window.innerWidth;
      var vh = window.innerHeight;
      var sx = vw / DESIGN_W;
      var sy = vh / DESIGN_H;
      var scale = fitMode === 'cover' ? Math.max(sx, sy) : Math.min(sx, sy);
      viewport.style.setProperty('--stage-scale', scale);
      viewport.style.setProperty('--stage-top', ((vh - DESIGN_H * scale) / 2) + 'px');
    }

    fit();
    window.addEventListener('resize', fit);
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

  global.StageFit = { init: init, waitForImage: waitForImage, preload: preload, DESIGN_W: DESIGN_W, DESIGN_H: DESIGN_H };
})(window);
