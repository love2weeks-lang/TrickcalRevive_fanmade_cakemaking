/* =========================================================
   생크림 선택 (STEP 1/3) 데이터 — 좌표는 시안 측정값 (1920×1080)
   ========================================================= */
(function (global) {
  'use strict';

  var Cake = global.Cake = global.Cake || {};
  var DIR = '@생크림선택/';

  Cake.CREAM_CONFIG = {
    fitMode: 'contain',
    initialCreamId: '01',          // 처음 들어왔을 때 선택되어 있는 생크림 (이미 고른 값이 있으면 그 값 사용)
    step: 1,
    prevScreenUrl: 'select.html',
    nextScreenUrl: 'topping.html', // 토핑 선택 화면 (이동 전 'cream:confirm' 이벤트 발행)
    readyTimeout: 4000,
    inputCooldown: 400             // 화살표 중복 클릭 방지(ms)
  };

  function cream(id, name, color, select, col, row) {
    return {
      id: id, name: name,
      color: DIR + '컬러_' + color + '.webp',
      check: DIR + '컬러_' + color + '_체크.webp',
      cake: DIR + '케이크_생크림' + id + '.webp',
      select: DIR + 'SELECT_' + select + '.webp',
      x: 231 + col * 146, y: 192 + row * 147, w: 127, h: 132
    };
  }

  Cake.creams = [
    cream('01', '스트로베리',      '01_스트로베리',     '01_스트로베리',     0, 0),
    cream('02', '솔티 카라멜',     '02_솔티카라멜',     '02_솔티카라멜',     1, 0),
    cream('03', '레몬 커스터드',   '03_레몬커스터드',   '03_레몬커스터드',   0, 1),
    cream('04', '청사과 요거트',   '04_청사과요거트',   '04_청사과요거트',   1, 1),
    cream('05', '크림 소다',       '05_크림소다',       '05_크림소다',       0, 2),
    cream('06', '블루베리 요거트', '06_블루베리요거트', '06_블루베리요거트', 1, 2),
    cream('07', '라벤더 그레이프', '07_라벤더그레이프', '07_라벤더그레이프', 0, 3),
    cream('08', '밀크초콜렛',      '08밀크초콜렛',      '08_밀크초콜렛',     1, 3)   // 컬러 파일만 '08' 뒤 언더스코어 없음
  ];

  Cake.creamImageUrls = function () {
    var urls = ['BG.webp', '책상.webp', '생크림컬러를골라주세요.webp', '화살표_left.webp', '화살표_right.webp']
      .map(function (f) { return DIR + f; });
    urls.push('@토핑선택/화살표_left_hover.webp', '@토핑선택/화살표_right_hover.webp');
    Cake.creams.forEach(function (c) { urls.push(c.color, c.check, c.cake, c.select); });
    return urls;
  };
})(window);
