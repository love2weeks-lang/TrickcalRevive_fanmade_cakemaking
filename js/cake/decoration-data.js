/* =========================================================
   장식 선택 (STEP 3/3) 데이터 — 좌표는 '토핑제거' 시안 측정값 (1920×1080, tools/measure_decorations.py)
   장식 레이어 쌓는 순서 (번호가 크다고 위가 아님):
     생크림 케이크 → 레이어2 → 토핑 → 레이어1 → 레이어0
   ========================================================= */
(function (global) {
  'use strict';

  var Cake = global.Cake = global.Cake || {};
  var DIR = '@장식선택/';

  Cake.DECORATION_CONFIG = {
    fitMode: 'contain',
    initialDecorationId: '01',     // 처음 들어왔을 때 선택되어 있는 장식 (이미 고른 값이 있으면 그 값 사용)
    step: 3,
    prevScreenUrl: 'topping.html',
    nextScreenUrl: 'result.html',  // 완료 콜백·이벤트 실행 후 결과 화면으로 (null 이면 이동 없이 콜백·이벤트만)
    readyTimeout: 4000,
    inputCooldown: 400
  };

  /* id       : selectedDecorationId 로 저장되는 값 (satisfaction.js 의 DECORATION 과 동일)
     file     : 레이어 파일명의 장식 이름  ('장식_' + file + '_레이어N.webp')
     btn      : 버튼 파일명 ('장식_' + btn + '.webp' / '_체크.webp')
     layers   : { 레이어번호: [x, y, w, h] } — 실제로 있는 레이어만 적음 */
  function decoration(id, name, file, btn, layers, infoH) {
    var i = Number(id) - 1;
    var list = Object.keys(layers).map(function (n) {
      var l = layers[n];
      return { level: Number(n), src: DIR + '장식_' + file + '_레이어' + n + '.webp', x: l[0], y: l[1], w: l[2], h: l[3] };
    });
    return {
      id: id, name: name, layers: list,
      base: DIR + '장식_' + btn + '.webp',
      check: DIR + '장식_' + btn + '_체크.webp',
      select: { src: DIR + 'SELECT_' + id + '_' + file + '.webp', w: 687, h: infoH || 185, y: 1058 - (infoH || 185) },
      x: 231 + (i % 2) * 146, y: 192 + Math.floor(i / 2) * 147
    };
  }

  Cake.decorations = [
    decoration('01', '리본',            '리본',         '01_ 리본',    { 1: [704, 634, 514, 165], 2: [834, 461, 262, 70] }),   // 버튼 파일명에 공백 있음
    decoration('02', '별사탕',          '별사탕',       '02_별사탕',   { 0: [780, 403, 370, 118], 1: [712, 650, 499, 118], 2: [858, 461, 262, 73] }),
    decoration('03', '스프링클',        '스프링클',     '03_스프링클', { 0: [833, 417, 265, 115], 1: [714, 671, 495, 138], 2: [805, 456, 313, 86] }, 182),
    decoration('04', '눈사람',          '눈사람',       '04_눈사람',   { 0: [877, 353, 159, 161], 1: [730, 635, 461, 118], 2: [863, 494, 194, 87] }),
    decoration('05', '큐트 엔젤 날개',  '큐트엔젤날개', '05_날개',     { 0: [814, 394, 292, 139], 1: [715, 615, 493, 144] }),
    decoration('06', '트리',            '트리',         '06_트리',     { 0: [877, 335, 164, 179], 1: [711, 677, 498, 107] }),
    /* 산타: 받침(레이어2)은 토핑 아래, 피규어 본체(레이어0)는 토핑 위 */
    decoration('07', '산타 영춘 피규어', '산타',        '07_산타',     { 0: [860, 278, 209, 220], 2: [899, 461, 123, 71] }),
    decoration('08', '나뭇잎',          '나뭇잎',       '08_나뭇잎',   { 1: [708, 664, 509, 119], 2: [830, 460, 270, 86] })
  ];

  /* 장식 화면에 들어가자마자 보일 이미지 (토핑 화면에서 미리 받아 둠)
     화면 UI(제목 · 장식 버튼 8개) + 처음 선택될 장식의 모든 레이어 · 정보 이미지. 나머지 장식 레이어는 장식 화면에서 하나씩 */
  Cake.decorationStartUrls = function () {
    var saved = global.GameState && GameState.get().selectedDecorationId;
    var d = Cake.decorations.filter(function (x) { return x.id === saved; })[0] ||
            Cake.decorations.filter(function (x) { return x.id === Cake.DECORATION_CONFIG.initialDecorationId; })[0];
    var urls = [DIR + '장식을골라주세요.webp'];
    Cake.decorations.forEach(function (x) { urls.push(x.base); });
    urls.push(d.check, d.select.src);
    d.layers.forEach(function (l) { urls.push(l.src); });
    return urls;
  };

  Cake.decorationImageUrls = function () {
    var urls = [DIR + '장식을골라주세요.webp', '@토핑선택/화살표_left_hover.webp', '@토핑선택/화살표_right_hover.webp'];
    ['BG.webp', '책상.webp', '화살표_left.webp', '화살표_right.webp'].forEach(function (f) { urls.push('@생크림선택/' + f); });
    Cake.decorations.forEach(function (d) {
      urls.push(d.base, d.check, d.select.src);
      d.layers.forEach(function (l) { urls.push(l.src); });
    });
    return urls;
  };
})(window);
