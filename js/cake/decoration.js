/* =========================================================
   장식 선택 화면 (STEP 3/3) — 공통 동작은 cake-screen.js
   - 생크림(selectedCreamId) · 토핑(selectedToppingId) 은 읽기만 하고 절대 바꾸지 않음
   - 장식 클릭은 selectedDecorationId 만 변경
   - 한 장식의 레이어들은 하나의 그룹: 레이어2 는 토핑 아래, 레이어1·0 은 토핑 위 컨테이너에
     나뉘어 들어가지만 같은 순간에 함께 켜지고 꺼짐
   이벤트: 'decoration:change' {decorationId}, 'cake:complete' {result}
   ========================================================= */
(function (global) {
  'use strict';

  var Cake = global.Cake;
  var CFG = Cake.DECORATION_CONFIG;

  var apostle = Cake.currentApostle();
  var state = GameState.get();
  var cream = Cake.creams.filter(function (c) { return c.id === state.selectedCreamId; })[0];
  var topping = Cake.findTopping(state.selectedToppingId);
  if (!apostle || !cream || !topping) {    // 앞 단계를 거치지 않고 들어온 경우 (토핑 화면이 그 앞 단계까지 확인)
    window.location.replace(CFG.prevScreenUrl);
    return;
  }

  var $ = function (id) { return document.getElementById(id); };
  var LAYER_BOX = { 2: $('decoLayer2'), 1: $('decoLayer1'), 0: $('decoLayer0') };
  var groups = {}, infos = {};

  /* 케이크 제작 완료: 결과 화면에 넘길 값 (결과 화면이 생기면 Cake.onCakeComplete 또는 nextScreenUrl 로 연결) */
  Cake.completeCake = function () {
    var s = GameState.get();
    return {
      characterId: s.selectedCharacterId,
      creamId: s.selectedCreamId,
      toppingId: s.selectedToppingId,
      decorationId: s.selectedDecorationId,
      satisfaction: Cake.calculateSatisfaction(s)   // { score, matches, isHidden } — 히든 연출은 보류
    };
  };

  var screen = Cake.createScreen(CFG, apostle, function () {
    GameState.update({ selectedDecorationId: palette.current() });
    var result = Cake.completeCake();
    document.dispatchEvent(new CustomEvent('cake:complete', { detail: { result: result } }));
    if (typeof Cake.onCakeComplete === 'function') Cake.onCakeComplete(result);
  });

  /* 생크림 본체 · 토핑: 이 화면에서는 바뀌지 않음 */
  $('cake').appendChild(Cake.image(cream.cake, 524, 436));
  var o = topping.overlay;
  var toppingImg = Cake.image(o.src, o.w, o.h);
  toppingImg.style.left = o.x + 'px';
  toppingImg.style.top = o.y + 'px';
  $('toppingLayer').appendChild(toppingImg);

  /* 장식 8종: 실제로 있는 레이어만 만들어 제자리에 미리 겹쳐 두고 표시만 바꿈
     주소는 선택된 장식(모든 레이어)만 먼저 지정, 나머지는 화면 표시 후 하나씩 (cake-screen.js start) */
  Cake.decorations.forEach(function (d) {
    groups[d.id] = d.layers.map(function (l) {
      var img = Cake.lazyImage(l.src, l.w, l.h, 'deco');
      img.style.left = l.x + 'px';
      img.style.top = l.y + 'px';
      return LAYER_BOX[l.level].appendChild(img);
    });
    var info = Cake.lazyImage(d.select.src, d.select.w, d.select.h);
    info.alt = '선택한 장식: ' + d.name + ', STEP 3/3';
    info.style.top = (d.select.y - 873) + 'px';
    infos[d.id] = $('info').appendChild(info);
  });
  var shownId = null, wantId = null;

  /* 선택한 장식 표시: 그 장식의 모든 레이어가 준비된 뒤 한꺼번에 교체 (생크림·토핑 레이어는 건드리지 않음) */
  function showDecoration(id) {
    wantId = id;
    return Promise.all(groups[id].concat(infos[id]).map(Cake.loadImage)).then(function () {
      if (wantId !== id || shownId === id) return;
      var first = shownId === null;
      shownId = id;
      Cake.decorations.forEach(function (d) {
        var on = d.id === id;
        groups[d.id].forEach(function (img) { Cake.toggleActive(img, on, first); });
        Cake.toggleActive(infos[d.id], on, first);
      });
    });
  }

  var palette = Cake.createPalette({
    container: $('palette'),
    items: Cake.decorations,
    cheek: screen.cheek,
    fill: function (btn, d) {
      btn.appendChild(Cake.image(d.base, 127, 132, 'base-img'));
      btn.appendChild(Cake.image(d.check, 127, 132, 'check-img'));
    },
    onSelect: function (id) {
      showDecoration(id);
      GameState.update({ selectedDecorationId: id });
      document.dispatchEvent(new CustomEvent('decoration:change', { detail: { decorationId: id } }));
    }
    // 기쁨 반응은 생크림 단계에서만 (토핑·장식은 큰 힌트가 되지 않도록 반응 없음)
  });

  var saved = GameState.get().selectedDecorationId;
  palette.select(palette.has(saved) ? saved : CFG.initialDecorationId);

  // 다음 단계(결과)는 Safari 메모리를 고려해 결과 화면에서 단계별로 받음 → 여기서는 미리 받지 않음
  screen.start([]);
})(window);
