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

  /* 지금 선택되지 않은 재료용 <img>: 자리는 만들어 두되 주소는 나중에 (Cake.loadImage 때) 지정
     → 화면 진입 시 선택된 재료 · UI · 캐릭터만 먼저 받아 함께 표시 */
  Cake.lazyImage = function (src, w, h, cls) {
    var img = Cake.image('', w, h, cls);
    img.removeAttribute('src');
    img.dataset.src = src;
    return img;
  };

  /* <img> 를 끝까지 받고 디코드까지 마친 뒤 resolve (한 요소당 한 번만 요청, 실패해도 resolve) */
  Cake.loadImage = function (img) {
    if (img._ready) return img._ready;
    if (!img.getAttribute('src') && img.dataset.src) img.src = img.dataset.src;
    img._ready = new Promise(function (resolve) {
      var decode = function () { (img.decode ? img.decode().catch(function () {}) : Promise.resolve()).then(resolve); };
      if (img.complete && img.naturalWidth) decode();
      else {
        img.addEventListener('load', decode, { once: true });
        img.addEventListener('error', resolve, { once: true });
      }
    });
    return img._ready;
  };

  /* 표시 전환 (is-active). instant=true 면 CSS 전환 효과 없이 즉시 (화면 진입 시 첫 표시용) */
  Cake.toggleActive = function (el, on, instant) {
    if (!instant) { el.classList.toggle('is-active', on); return; }
    el.style.transition = 'none';
    el.classList.toggle('is-active', on);
    void el.offsetWidth;
    el.style.transition = '';
  };

  /* 여러 장을 '하나씩 차례로' 받기 (한꺼번에 요청해 지금 필요한 이미지를 늦추지 않도록) */
  Cake.loadInOrder = function (imgs) {
    return imgs.reduce(function (p, img) {
      return p.then(function () { return Cake.loadImage(img); });
    }, Promise.resolve());
  };

  /* 다음 단계 화면의 필수 이미지를 브라우저 캐시에 미리 받아 둠 (디코드는 그 화면에서. 하나씩 차례로) */
  Cake.prefetch = function (urls) {
    return urls.reduce(function (p, url) {
      return p.then(function () {
        return new Promise(function (resolve) {
          var i = new Image();
          i.onload = i.onerror = function () { resolve(); };
          i.src = url;
        });
      });
    }, Promise.resolve());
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
      /* 화면 시작 (각 화면이 선택값 복원 · 레이어 배치를 마친 뒤 호출)
         1) 지금 주소가 지정된 <img> (배경 · 책상 · UI · 선택된 케이크 레이어) + 사도 Idle 을 받고 디코드
         2) 그 다음에 화면 전체를 한 번에 표시 (배경만 먼저 보이지 않음)
         3) 뒤에서: 볼·기쁨 포즈 → 이 화면의 다른 재료(하나씩) → 다음 단계 필수 이미지
         nextUrls: 다음 단계 화면에서 바로 보일 이미지 */
      start: function (nextUrls) {
        var critical = Array.prototype.filter.call(stage.querySelectorAll('img'), function (img) {
          return img.getAttribute('src') && !$('character').contains(img);
        });
        return StageFit.whenReady(function () {
          return Promise.all(critical.map(Cake.loadImage).concat(animator.prepare(['idle'])));
        }, cfg.readyTimeout).then(function () {
          animator.setPose('idle');
          stage.classList.add('is-ready');            // 어떤 경우에도 화면은 표시
          cheek.setEnabled(true);
          if (global.Sound) global.Sound.prepareSelect();   // 재료 선택 효과음(23KB)만 화면 표시 후 받아 둠
          animator.prepare(['cheekHolding', 'cheekAfter', 'joy']).then(function () {
            var rest = Array.prototype.filter.call(stage.querySelectorAll('img[data-src]'), function (img) {
              return !$('character').contains(img) && !img.getAttribute('src');
            });
            return Cake.loadInOrder(rest);
          }).then(function () {
            if (nextUrls && nextUrls.length) return Cake.prefetch(nextUrls);
          });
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
      var changed = select(id);
      if (changed && options.onPick) options.onPick(id);
      return changed;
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
        // 효과음: 재료를 직접 클릭·터치해 선택이 실제로 바뀌었을 때만 (같은 재료 재클릭 · 저장값 복원 · 방향키는 무음)
        if (!options.cheek.isBusy() && pick(c.id) && global.Sound) global.Sound.playSelect();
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
