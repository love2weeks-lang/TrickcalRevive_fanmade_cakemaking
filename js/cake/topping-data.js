/* =========================================================
   토핑 선택 (STEP 2/3) 데이터 — 좌표는 시안 측정값 (1920×1080)
   토핑은 생크림 색과 완전히 독립 (selectedToppingId 만 사용)
   ========================================================= */
(function (global) {
  'use strict';

  var Cake = global.Cake = global.Cake || {};
  var DIR = '@토핑선택/';

  Cake.TOPPING_CONFIG = {
    fitMode: 'contain',
    initialToppingId: '01',        // 처음 들어왔을 때 선택되어 있는 토핑 (이미 고른 값이 있으면 그 값 사용)
    step: 2,
    prevScreenUrl: 'cream.html',
    nextScreenUrl: 'decoration.html', // 장식 선택 화면 (이동 전 'topping:confirm' 이벤트 발행)
    readyTimeout: 4000,
    inputCooldown: 400
  };

  /* 케이크 윗면 중앙 (모든 토핑의 공통 앵커) */
  Cake.TOPPING_ANCHOR = { x: 961, y: 500 };

  /* w,h: PNG 원본 크기 / dx,dy: 앵커 대비 이미지 중심 보정값 / infoY: SELECT 이미지 y (03 만 높이 182) */
  function topping(id, name, w, h, dx, dy, opt) {
    var i = Number(id) - 1;
    opt = opt || {};
    return {
      id: id, name: name, aliases: opt.aliases || [],
      check: DIR + '토핑_' + id + '_' + (opt.checkPrefix || '') + name + '_체크.webp',
      overlay: { src: DIR + name + '.webp', w: w, h: h,
                 x: Cake.TOPPING_ANCHOR.x + dx - w / 2, y: Cake.TOPPING_ANCHOR.y + dy - h / 2 },
      select: { src: DIR + 'SELECT_' + id + '_' + name + '.webp', w: 687, h: opt.infoH || 185, y: 1058 - (opt.infoH || 185) },
      x: 231 + (i % 2) * 146, y: 192 + Math.floor(i / 2) * 147
    };
  }

  Cake.toppings = [
    topping('01', '딸기',     493, 290,  1.5, -14, { checkPrefix: ' ' }),   // 실제 파일명이 '토핑_01_ 딸기'
    topping('02', '버터쿠키', 492, 258,  1,     2),
    topping('03', '견과류',   492, 260,  1,     1, { infoH: 182 }),
    topping('04', '레몬',     502, 259, -3,   1.5),
    topping('05', '체리',     492, 291,  1, -14.5),
    topping('06', '블루베리', 502, 263,  1,   2.5),
    topping('07', '고구마',   495, 262, -0.5,   6),
    topping('08', '초코파티', 491, 254,  1.5,   7, { aliases: ['초콜렛', '초콜릿'] })   // 기존 기획의 '초콜렛'
  ];

  /* id · 이름 · 별칭('초콜렛')으로 토핑 찾기 (이후 만족도 계산용) */
  Cake.findTopping = function (key) {
    return Cake.toppings.filter(function (t) {
      return t.id === key || t.name === key || t.aliases.indexOf(key) >= 0;
    })[0] || null;
  };

  /* 토핑 화면에 들어가자마자 보일 이미지 (생크림 화면에서 미리 받아 둠)
     화면 UI + 처음 선택될 토핑(이미 고른 값 또는 기본값)의 토핑·정보 이미지. 나머지 7종은 토핑 화면에서 하나씩 */
  Cake.toppingStartUrls = function () {
    var saved = global.GameState && GameState.get().selectedToppingId;
    var t = Cake.findTopping(saved) || Cake.findTopping(Cake.TOPPING_CONFIG.initialToppingId);
    return [DIR + '토핑을골라주세요.webp', DIR + '토핑팔레트.webp', t.overlay.src, t.select.src, t.check];
  };

  Cake.toppingImageUrls = function () {
    var urls = ['토핑을골라주세요.webp', '토핑팔레트.webp', '화살표_left_hover.webp', '화살표_right_hover.webp']
      .map(function (f) { return DIR + f; });
    ['BG.webp', '책상.webp', '화살표_left.webp', '화살표_right.webp'].forEach(function (f) { urls.push('@생크림선택/' + f); });
    Cake.toppings.forEach(function (t) { urls.push(t.check, t.overlay.src, t.select.src); });
    return urls;
  };
})(window);
