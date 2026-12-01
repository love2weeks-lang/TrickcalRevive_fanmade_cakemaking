/* =========================================================
   토핑 선택 화면 (STEP 2/3) — 공통 동작은 cake-screen.js
   - 케이크 본체는 STEP 1 의 selectedCreamId 이미지 한 장. 읽기만 하고 절대 수정하지 않음
   - 토핑 클릭은 selectedToppingId 만 변경
   이벤트: 'topping:change' {toppingId}, 'topping:confirm' {state}
   ========================================================= */
(function (global) {
  'use strict';

  var Cake = global.Cake;
  var CFG = Cake.TOPPING_CONFIG;

  var apostle = Cake.currentApostle();
  var creamId = GameState.get().selectedCreamId;
  var cream = Cake.creams.filter(function (c) { return c.id === creamId; })[0];
  if (!apostle || !cream) {                // 앞 단계를 거치지 않고 들어온 경우 (생크림 화면이 사도까지 확인)
    window.location.replace(CFG.prevScreenUrl);
    return;
  }

  var $ = function (id) { return document.getElementById(id); };
  var layers = {}, infos = {};

  var screen = Cake.createScreen(CFG, apostle, function () {
    var state = GameState.update({ selectedToppingId: palette.current() });
    document.dispatchEvent(new CustomEvent('topping:confirm', { detail: { state: state } }));
    if (typeof Cake.onToppingConfirm === 'function') Cake.onToppingConfirm(state);
  });

  /* Layer A — 케이크 본체 (이 화면에서는 바뀌지 않음) */
  $('cake').appendChild(Cake.image(cream.cake, 524, 436));

  /* Layer B — 토핑 8종을 제자리에 미리 겹쳐 두고 표시만 바꿈.
     겹쳐 보이지 않도록 같은 순간에 교체 (css/topping.css) */
  Cake.toppings.forEach(function (t) {
    var o = t.overlay;
    var wrap = document.createElement('div');
    wrap.className = 'topping';
    wrap.style.left = o.x + 'px';
    wrap.style.top = o.y + 'px';
    var img = Cake.image(o.src, o.w, o.h);
    wrap.appendChild(img);
    layers[t.id] = $('toppings').appendChild(wrap);

    var info = Cake.image(t.select.src, t.select.w, t.select.h);
    info.alt = '선택한 토핑: ' + t.name + ', STEP 2/3';
    info.style.top = (t.select.y - 873) + 'px';
    infos[t.id] = $('info').appendChild(info);
  });

  var palette = Cake.createPalette({
    container: $('palette'),
    items: Cake.toppings,
    cheek: screen.cheek,
    fill: function (btn, t) {              // 기본 버튼은 토핑팔레트.webp 에 있으므로 체크 이미지만 겹침
      btn.appendChild(Cake.image(t.check, 127, 132, 'check-img'));
    },
    onSelect: function (id) {
      Cake.toppings.forEach(function (t) {
        layers[t.id].classList.toggle('is-active', t.id === id);
        infos[t.id].classList.toggle('is-active', t.id === id);
      });
      GameState.update({ selectedToppingId: id });
      document.dispatchEvent(new CustomEvent('topping:change', { detail: { toppingId: id } }));
    }
    // 기쁨 반응은 생크림 단계에서만 (토핑·장식은 큰 힌트가 되지 않도록 반응 없음)
  });

  var saved = GameState.get().selectedToppingId;
  palette.select(palette.has(saved) ? saved : CFG.initialToppingId);

  screen.start(Cake.toppingImageUrls().concat(cream.cake));
})(window);
