/* =========================================================
   완성 케이크 합성 — 장식 화면과 같은 순서·좌표로 레이어를 쌓아 한 컨테이너에 그림
   쌓는 순서: 생크림 케이크 → 장식 레이어2 → 토핑 → 장식 레이어1 → 장식 레이어0
   좌표는 케이크 만들기 화면 기준(1920×1080). 다른 화면에서는 컨테이너를 옮겨 위치를 맞춤
   필요: cream-data.js · topping-data.js · decoration-data.js
   ========================================================= */
(function (global) {
  'use strict';

  var Cake = global.Cake = global.Cake || {};
  var CREAM_BOX = { x: 699, y: 400, w: 524, h: 436 };   // css/cake-screen.css 의 .cake 와 동일

  function byId(list, id) { return list.filter(function (x) { return x.id === id; })[0] || null; }

  function place(src, x, y, w, h) {
    var img = new Image(w, h);
    img.src = src; img.alt = ''; img.draggable = false;
    img.className = 'cake-part';
    img.style.left = x + 'px';
    img.style.top = y + 'px';
    return img;
  }

  /* 선택값 → 그릴 레이어 목록 [{src,x,y,w,h}] (아래 → 위). 없는 선택값은 건너뜀 */
  Cake.cakeLayers = function (sel) {
    var cream = byId(Cake.creams || [], sel.creamId);
    var topping = Cake.findTopping ? Cake.findTopping(sel.toppingId) : null;
    var deco = byId(Cake.decorations || [], sel.decorationId);
    var decoLevel = function (n) {
      return deco ? deco.layers.filter(function (l) { return l.level === n; }) : [];
    };
    var list = [];
    if (cream) list.push({ src: cream.cake, x: CREAM_BOX.x, y: CREAM_BOX.y, w: CREAM_BOX.w, h: CREAM_BOX.h });
    list = list.concat(decoLevel(2));
    if (topping) list.push(topping.overlay);
    return list.concat(decoLevel(1), decoLevel(0));
  };

  /* container 안에 완성 케이크를 그림. 반환: 사용한 이미지 주소 (미리 로딩용) */
  Cake.renderCake = function (container, sel) {
    var layers = Cake.cakeLayers(sel);
    layers.forEach(function (l) { container.appendChild(place(l.src, l.x, l.y, l.w, l.h)); });
    return layers.map(function (l) { return l.src; });
  };
})(window);
