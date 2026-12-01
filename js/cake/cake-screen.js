/* =========================================================
   케이크 만들기 공통 화면 (STEP 1~3)
   - 캐릭터 Idle·볼 인터랙션: 오프닝의 CharacterAnimator / CheekInteraction 을 그대로 사용
   - createScreen : 캔버스 맞춤 · 캐릭터 · 이전/다음 · 로딩 후 시작
   - createPalette: 2열 라디오 선택 (클릭 · 터치 · 방향키, 하나만 선택)
   ========================================================= */
(function (global) {
  'use strict';

  var Cake = global.Cake = global.Cake || {};
  var Opening = global.Opening;
  var $ = function (id) { return document.getElementById(id); };

  /* 원본 크기 그대로의 장식용 <img> */
  Cake.image = function (src, w, h, cls) {
    var img = new Image(w, h);
    img.src = src;
    img.alt = '';
    img.draggable = false;
    if (cls) img.className = cls;
    return img;
  };

  /* 선택한 사도가 없으면 null */
  Cake.currentApostle = function () {
    return Cake.apostles[GameState.get().selectedCharacterId] || null;
  };

  /* cfg    : { fitMode, step, prevScreenUrl, nextScreenUrl, readyTimeout, inputCooldown }
     onNext : 다음 화살표를 눌렀을 때 (이동 전) */
  Cake.createScreen = function (cfg, apostle, onNext) {
    var stage = $('stage');
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    var leaving = false, lastNavAt = -Infinity;

    StageFit.init({ stage: stage, fitMode: cfg.fitMode });
    stage.addEventListener('dragstart', function (e) { e.preventDefault(); });

    var animator = new Opening.CharacterAnimator($('character'), {
      poses: apostle.poses,
      anchor: apostle.anchor,
      motion: Opening.CONFIG.frameMotion,
      staticIndex: 0,                        // 동작 줄이기: 시안과 같은 기본_1
      reduceMotion: reduceMotion
    });
    var cheek = new Opening.CheekInteraction({
      layer: $('cheekLayer'),
      stage: stage,
      animator: animator,
      dragThreshold: Opening.CONFIG.cheek.dragThreshold,
      afterDuration: Opening.CONFIG.cheek.afterDuration,
      onStretch: function () { joy.cancel(); }            // 볼을 끌면 기쁨 표정 취소
    });
    var joy = new Cake.JoyReaction({
      animator: animator, cheek: cheek, layer: $('character'),
      anchor: apostle.anchor, reduceMotion: reduceMotion
    });
    cheek.setArea(apostle.cheekArea);
    if (reduceMotion.addEventListener) {
      reduceMotion.addEventListener('change', function () { animator.refresh(); });
    }

    function navigate(url, before) {
      var now = performance.now();
      if (leaving || cheek.isBusy() || now - lastNavAt < cfg.inputCooldown) return;
      lastNavAt = now;
      if (before) before();
      if (!url) return;                      // 다음 화면이 아직 없음 → 콜백·이벤트만
      leaving = true;
      window.location.href = url;
    }
    $('prevBtn').addEventListener('click', function () { navigate(cfg.prevScreenUrl); });
    $('nextBtn').addEventListener('click', function () { navigate(cfg.nextScreenUrl, onNext); });

    // 뒤로 가기(bfcache) 복원 시 이전 단계 선택이 바뀌었을 수 있으므로 새로 그림
    window.addEventListener('pageshow', function (e) { if (e.persisted) window.location.reload(); });

    GameState.update({ currentStep: cfg.step });

    return {
      stage: stage,
      cheek: cheek,
      /* 사용자가 재료를 새로 골랐을 때: 취향이면 기쁨 표정 */
      react: function (category, id) {
        joy.react(Cake.isFavorite(GameState.get().selectedCharacterId, category, id));
      },
      start: function (urls) {
        // 화면 이미지 + 사도는 Idle 포즈만 먼저 (보간 애니메이션 1개). 볼·기쁨 포즈는 시작 후 뒤에서 준비
        var timeout = new Promise(function (r) { setTimeout(r, cfg.readyTimeout); });
        return Promise.race([Promise.all([StageFit.preload(urls), animator.prepare(['idle'])]), timeout]).then(function () {
          animator.setPose('idle');
          stage.classList.add('is-ready');
          cheek.setEnabled(true);
          animator.prepare(['cheekHolding', 'cheekAfter', 'joy']);
        });
      }
    };
  };

  /* options: { container, items:[{id,name,x,y,w,h}], cheek, fill(btn,item), onSelect(id), onPick(id) }
     onSelect: 선택이 바뀔 때마다 (저장값 복원 포함) / onPick: 사용자가 직접 새로 골랐을 때만
     반환: { select(id), has(id), current() } */
  Cake.createPalette = function (options) {
    var items = options.items, buttons = {}, selectedId = null;

    function select(id) {
      if (id === selectedId || !buttons[id]) return false; // 같은 항목 재클릭 → 선택 유지
      selectedId = id;
      items.forEach(function (c) {
        var on = c.id === id;
        buttons[c.id].classList.toggle('is-selected', on);
        buttons[c.id].setAttribute('aria-checked', String(on));
        buttons[c.id].tabIndex = on ? 0 : -1;
      });
      options.onSelect(id);
      return true;
    }
    function pick(id) {
      if (select(id) && options.onPick) options.onPick(id);
    }

    items.forEach(function (c, i) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'palette-btn img-btn';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-label', c.name);
      btn.style.left = c.x + 'px';
      btn.style.top = c.y + 'px';
      options.fill(btn, c);
      btn.addEventListener('click', function () {
        if (!options.cheek.isBusy()) pick(c.id);
      });
      btn.addEventListener('keydown', function (e) {       // 2열 격자 방향키 이동
        var step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 }[e.key];
        if (!step) return;
        e.preventDefault();
        var next = items[i + step];
        if (!next) return;
        pick(next.id);
        buttons[next.id].focus();
      });
      options.container.appendChild(btn);
      buttons[c.id] = btn;
    });

    return {
      select: select,
      has: function (id) { return !!buttons[id]; },
      current: function () { return selectedId; }
    };
  };
})(window);
