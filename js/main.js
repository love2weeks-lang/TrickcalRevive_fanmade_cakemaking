/* =========================================================
   두두의 크리스마스 케이크 대작전! — 메인화면 스크립트
   1) 1920×1080 캔버스 비율 유지 스케일 (js/common/stage-fit.js)
   2) 이미지 로드 후 등장 타임라인 시작 (모션 자체는 css/main.css 의 CSS 애니메이션)
   3) GAME START: 눌림 → 오프닝 화면으로 이동 (중복 실행 방지)
   ========================================================= */
(function () {
  'use strict';

  var CONFIG = {
    fitMode: 'contain',            // 전체 캔버스가 보이도록 비율 그대로 맞춤 (남는 영역은 레터박스 색)
    readyTimeout: 3000,            // 로딩이 늦어도 이 시간(ms)이 지나면 시작
    nextScreenUrl: 'opening.html',
    pressDelay: 120                // 눌림 효과가 보인 뒤 이동(ms)
  };

  var stage = document.getElementById('stage');
  var startBtn = document.getElementById('startBtn');
  var leaving = false, leaveTimer = null;

  StageFit.init({ stage: stage, fitMode: CONFIG.fitMode });
  stage.addEventListener('dragstart', function (e) { e.preventDefault(); });

  // 분리된 서브타이틀 이미지가 있으면 순차 등장 타임라인 사용 (css/main.css)
  stage.classList.toggle('has-subtitle', !!stage.querySelector('.subtitle'));

  /* ---------- 로드 후 시작 ---------- */
  var images = Array.prototype.slice.call(stage.querySelectorAll('img'));
  StageFit.whenReady(function () { return Promise.all(images.map(StageFit.waitForImage)); }, CONFIG.readyTimeout).then(function () {
    stage.classList.add('is-ready');
  });

  /* ---------- GAME START ---------- */
  startBtn.addEventListener('click', function () {
    if (leaving) return;                     // 연타 · 중복 실행 방지
    leaving = true;
    startBtn.classList.add('is-pressed');
    GameState.reset();                       // 새 게임: 이전 선택값 초기화
    if (window.Sound) Sound.startBgm();      // BGM 시작 (클릭 안에서 호출해야 자동재생 제한에 걸리지 않음)
    document.dispatchEvent(new CustomEvent('game:start'));
    leaveTimer = setTimeout(function () {
      if (CONFIG.nextScreenUrl) window.location.href = CONFIG.nextScreenUrl;
    }, CONFIG.pressDelay);
  });

  /* 뒤로 가기(bfcache)로 돌아오면 버튼을 다시 누를 수 있게 */
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    clearTimeout(leaveTimer);
    leaving = false;
    startBtn.classList.remove('is-pressed');
  });
  window.addEventListener('pagehide', function () { clearTimeout(leaveTimer); });
})();
