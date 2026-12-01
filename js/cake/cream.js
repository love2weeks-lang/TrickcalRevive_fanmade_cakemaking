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

  // 케이크·정보 이미지는 8장을 같은 자리에 미리 겹쳐 두고 표시만 바꿈 (src 교체 없음 → 깜빡임 없음)
  Cake.creams.forEach(function (c) {
    cakes[c.id] = $('cake').appendChild(Cake.image(c.cake, 524, 436));
    infos[c.id] = $('info').appendChild(Cake.image(c.select, 687, 185));
    infos[c.id].alt = '선택한 생크림: ' + c.name + ', STEP 1/3';
  });

  var palette = Cake.createPalette({
    container: $('palette'),
    items: Cake.creams,
    cheek: screen.cheek,
    fill: function (btn, c) {
      btn.appendChild(Cake.image(c.color, c.w, c.h, 'color-img color-img--off'));
      btn.appendChild(Cake.image(c.check, c.w, c.h, 'color-img color-img--on'));
    },
    onSelect: function (id) {
      Cake.creams.forEach(function (c) {
        cakes[c.id].classList.toggle('is-active', c.id === id);
        infos[c.id].classList.toggle('is-active', c.id === id);
      });
      GameState.update({ selectedCreamId: id });
      document.dispatchEvent(new CustomEvent('cream:change', { detail: { creamId: id } }));
    },
    onPick: function (id) { screen.react('cream', id); }
  });

  var saved = GameState.get().selectedCreamId;
  palette.select(palette.has(saved) ? saved : CFG.initialCreamId);

  screen.start(Cake.creamImageUrls().concat(apostle.bubble));
})(window);
