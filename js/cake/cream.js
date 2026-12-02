/* =========================================================
   생크림 선택 화면 (STEP 1/3) — 공통 동작은 cake-screen.js
   - 선택 결과는 GameState.selectedCreamId 에 즉시 저장
   이벤트: 'cream:change' {creamId}, 'cream:confirm' {state}
   ========================================================= */
(function (global) {
  'use strict';

  var Cake = global.Cake;
  var CFG = Cake.CREAM_CONFIG;

  var apostle = Cake.currentApostle();
  if (!apostle) {                          // 사도를 고르지 않고 들어온 경우
    window.location.replace(CFG.prevScreenUrl);
    return;
  }

  var $ = function (id) { return document.getElementById(id); };
  var cakes = {}, infos = {};

  $('bubble').src = apostle.bubble;

  var screen = Cake.createScreen(CFG, apostle, function () {
    var state = GameState.update({ selectedCreamId: palette.current() });
    document.dispatchEvent(new CustomEvent('cream:confirm', { detail: { state: state } }));
    if (typeof Cake.onCreamConfirm === 'function') Cake.onCreamConfirm(state);
  });

  // 케이크·정보 이미지는 8장의 자리를 같은 곳에 겹쳐 두고 표시만 바꿈 (src 교체 없음 → 깜빡임 없음)
  // 주소는 선택된 것만 먼저 지정, 나머지는 화면 표시 후 하나씩 (cake-screen.js start)
  Cake.creams.forEach(function (c) {
    cakes[c.id] = $('cake').appendChild(Cake.lazyImage(c.cake, 524, 436));
    infos[c.id] = $('info').appendChild(Cake.lazyImage(c.select, 687, 185));
    infos[c.id].alt = '선택한 생크림: ' + c.name + ', STEP 1/3';
  });
  var shownId = null, wantId = null;

  /* 선택한 생크림 표시: 새 이미지가 준비될 때까지 지금 케이크를 그대로 두었다가, 준비되면 같은 순간에 교체 */
  function showCream(id) {
    wantId = id;
    return Promise.all([Cake.loadImage(cakes[id]), Cake.loadImage(infos[id])]).then(function () {
      if (wantId !== id || shownId === id) return;
      var first = shownId === null;            // 화면 진입 시 첫 표시는 페이드 없이 바로
      shownId = id;
      Cake.creams.forEach(function (c) {
        Cake.toggleActive(cakes[c.id], c.id === id, first);
        Cake.toggleActive(infos[c.id], c.id === id, first);
      });
    });
  }

  var palette = Cake.createPalette({
    container: $('palette'),
    items: Cake.creams,
    cheek: screen.cheek,
    fill: function (btn, c) {
      btn.appendChild(Cake.image(c.color, c.w, c.h, 'color-img color-img--off'));
      btn.appendChild(Cake.image(c.check, c.w, c.h, 'color-img color-img--on'));
    },
    onSelect: function (id) {
      showCream(id);
      GameState.update({ selectedCreamId: id });
      document.dispatchEvent(new CustomEvent('cream:change', { detail: { creamId: id } }));
    },
    onPick: function (id) { screen.react('cream', id); }
  });

  var saved = GameState.get().selectedCreamId;
  palette.select(palette.has(saved) ? saved : CFG.initialCreamId);

  // 다음 단계(토핑)에서 바로 보일 이미지: 토핑 화면 UI + 처음 선택될 토핑
  screen.start(Cake.toppingStartUrls ? Cake.toppingStartUrls() : []);
})(window);
