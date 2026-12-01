/* =========================================================
   사도 선택 화면
   - 오프닝 로딩 화면에서 넘어온 경우: 이미지 준비가 끝나면 부드럽게 나타남
   - 카드 Hover/포커스 → on 이미지, 클릭 → GameState.selectedCharacterId 저장 + 'select:apostle' 이벤트
     (detail.id / detail.name) → 생크림 선택 화면으로 이동
   ========================================================= */
(function (global) {
  'use strict';

  var Select = global.Select;

  function buildCards(container) {
    return Select.apostles.map(function (a) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'card img-btn';
      btn.dataset.id = a.id;
      btn.setAttribute('aria-label', a.name);
      btn.setAttribute('aria-pressed', 'false');
      btn.style.left = a.x + 'px';
      btn.style.top = a.y + 'px';
      btn.style.width = a.w + 'px';
      btn.style.height = a.h + 'px';
      [['off', 'card__img--off'], ['on', 'card__img--on']].forEach(function (p) {
        var img = new Image(a.w, a.h);
        img.className = 'card__img ' + p[1];
        img.alt = '';
        img.draggable = false;
        img.src = a[p[0]];
        btn.appendChild(img);
      });
      container.appendChild(btn);
      return btn;
    });
  }

  function init() {
    var stage = document.getElementById('stage');
    StageFit.init({ stage: stage, fitMode: Select.CONFIG.fitMode });
    stage.addEventListener('dragstart', function (e) { e.preventDefault(); });

    var cards = buildCards(document.getElementById('cards'));
    var leaving = false;
    function markSelected(id) {
      cards.forEach(function (b) {
        var on = b.dataset.id === id;
        b.classList.toggle('is-selected', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    GameState.update({ currentStep: 0 });
    markSelected(GameState.get().selectedCharacterId);      // 되돌아왔을 때 고른 사도 표시
    window.addEventListener('pageshow', function (e) {
      if (!e.persisted) return;
      leaving = false;
      markSelected(GameState.get().selectedCharacterId);
    });

    cards.forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (leaving) return;                                // 중복 클릭 방지
        markSelected(btn.dataset.id);
        GameState.update({ selectedCharacterId: btn.dataset.id });   // 생크림 등 다른 선택값은 유지
        var a = Select.apostles.filter(function (x) { return x.id === btn.dataset.id; })[0];
        document.dispatchEvent(new CustomEvent('select:apostle', { detail: { id: a.id, name: a.name } }));
        if (Select.CONFIG.nextScreenUrl) {
          leaving = true;
          setTimeout(function () { window.location.href = Select.CONFIG.nextScreenUrl; }, Select.CONFIG.nextDelay);
        }
      });
    });

    var timeout = new Promise(function (r) { setTimeout(r, Select.CONFIG.readyTimeout); });
    // 이미지 준비 후 표시 (로딩 화면에서 넘어온 경우 css/select.css 가 페이드인)
    Promise.race([StageFit.preload(Select.allImageUrls()), timeout]).then(function () {
      stage.classList.add('is-ready');
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
