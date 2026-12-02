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

  /* Layer B — 토핑 8종의 자리를 제자리에 겹쳐 두고 표시만 바꿈.
     겹쳐 보이지 않도록 같은 순간에 교체 (css/topping.css)
     주소는 선택된 토핑만 먼저 지정, 나머지는 화면 표시 후 하나씩 (cake-screen.js start) */
  var imgs = {};
  Cake.toppings.forEach(function (t) {
    var o = t.overlay;
    var wrap = document.createElement('div');
    wrap.className = 'topping';
    wrap.style.left = o.x + 'px';
    wrap.style.top = o.y + 'px';
    imgs[t.id] = wrap.appendChild(Cake.lazyImage(o.src, o.w, o.h));
    layers[t.id] = $('toppings').appendChild(wrap);

    var info = Cake.lazyImage(t.select.src, t.select.w, t.select.h);
    info.alt = '선택한 토핑: ' + t.name + ', STEP 2/3';
    info.style.top = (t.select.y - 873) + 'px';
    infos[t.id] = $('info').appendChild(info);
  });
  var shownId = null, wantId = null;

  /* 선택한 토핑 표시: 새 토핑 이미지가 준비될 때까지 지금 케이크를 그대로 두었다가 준비되면 교체 (생크림 레이어는 건드리지 않음) */
  function showTopping(id) {
    wantId = id;
    return Promise.all([Cake.loadImage(imgs[id]), Cake.loadImage(infos[id])]).then(function () {
      if (wantId !== id || shownId === id) return;
      var first = shownId === null;
      shownId = id;
      Cake.toppings.forEach(function (t) {
        Cake.toggleActive(layers[t.id], t.id === id, first);
        Cake.toggleActive(infos[t.id], t.id === id, first);
      });
    });
  }

  var palette = Cake.createPalette({
    container: $('palette'),
    items: Cake.toppings,
    cheek: screen.cheek,
    fill: function (btn, t) {              // 기본 버튼은 토핑팔레트.webp 에 있으므로 체크 이미지만 겹침
      btn.appendChild(Cake.image(t.check, 127, 132, 'check-img'));
    },
    onSelect: function (id) {
      showTopping(id);
      GameState.update({ selectedToppingId: id });
      document.dispatchEvent(new CustomEvent('topping:change', { detail: { toppingId: id } }));
    }
    // 기쁨 반응은 생크림 단계에서만 (토핑·장식은 큰 힌트가 되지 않도록 반응 없음)
  });

  var saved = GameState.get().selectedToppingId;
  palette.select(palette.has(saved) ? saved : CFG.initialToppingId);

  // 다음 단계(장식)에서 바로 보일 이미지: 장식 화면 UI + 처음 선택될 장식의 모든 레이어
  screen.start(Cake.decorationStartUrls ? Cake.decorationStartUrls() : []);
})(window);
