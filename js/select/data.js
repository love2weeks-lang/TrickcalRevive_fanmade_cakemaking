/* =========================================================
   사도 선택 데이터 — 좌표는 1920×1080 캔버스 기준 (@사도선택/사도선택.jpg 시안 측정값)
   오프닝에서도 이 파일을 불러 다음 화면 이미지를 미리 받아 둡니다.
   ========================================================= */
(function (global) {
  'use strict';

  var Select = global.Select = global.Select || {};
  var DIR = '@사도선택/';

  Select.CONFIG = {
    fitMode: 'contain',
    nextScreenUrl: 'cream.html',   // 사도 선택 후 이동할 화면
    nextDelay: 250,                // 선택한 카드가 컬러로 바뀐 것을 보여 준 뒤 이동(ms)
    readyTimeout: 1500       // 전환 덮개를 걷기 전 이미지 대기 최대 시간(ms)
  };

  Select.LAYOUT = {
    bg: DIR + 'BG.webp',
    title: { src: DIR + '케이크를 선물할 사도를 선택해 주세요!.webp', x: 559, y: 287, w: 805, h: 55 }
  };

  /* 사도 카드 (왼쪽 → 오른쪽). off = 기본(흑백), on = Hover·선택(컬러) */
  function card(id, name, file, x, w) {
    return { id: id, name: name, off: DIR + file + '_off.webp', on: DIR + file + '_on.webp', x: x, y: 391, w: w, h: 401 };
  }
  Select.apostles = [
    card('butter',  '버터',           '버터카드',     109,  328),
    card('daya',    '다야(퓨어샤인)', '다야카드',     453,  328),
    card('amelia',  '아멜리아R41',    '아멜리아카드', 798,  328),
    card('sylvia',  '실비아',         '실비아카드',   1143, 328),
    card('seline',  '셀리네',         '셀리네카드',   1488, 329)
  ];

  Select.allImageUrls = function () {
    var urls = [Select.LAYOUT.bg, Select.LAYOUT.title.src];
    Select.apostles.forEach(function (a) { urls.push(a.off, a.on); });
    return urls;
  };
})(window);
