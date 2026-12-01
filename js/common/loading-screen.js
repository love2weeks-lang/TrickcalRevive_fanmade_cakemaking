/* =========================================================
   LoadingScreen — 오프닝 → 사도 선택 사이 로딩 화면 (@화면전환_사도선택)
   - 진행률은 this.progress (0~1) 하나뿐. 로딩바 채움과 미니 두두의 X 위치가 모두 이 값에서 계산됨
   - 진행률 = min(연출 진행률, 실제 로딩 진행률)
       연출 진행률 : 시작 후 경과 시간 / minDuration (두두가 일정한 속도로 걸어감)
       실제 진행률 : 다음 화면 이미지 중 로드가 끝난 비율 → 실제 로딩이 끝나기 전에는 100% 가 되지 않음
   - 100% → 이동·뒤뚱 정지 → holdAfter 유지 → 화면 전체 페이드아웃 → 완료(Promise resolve)
   ========================================================= */
(function (global) {
  'use strict';

  var DIR = '@화면전환_사도선택/';

  /* 레이아웃: 화면전환_사도선택.jpg 측정값 (1920×1080) */
  var LAYOUT = {
    bar:  { x: 324, y: 501, w: 1275, h: 21 },   // 로딩바_기본 · 로딩바_fill (같은 크기·위치)
    dudu: { x: 319, y: 363, w: 140,  h: 133 },  // 미니 두두 (진행률 0% 위치, 로딩바 위에 올라선 높이)
    text: { x: 816, y: 543, w: 290,  h: 36 }
  };
  /* 두두 이동 범위: 시작 = 시안 위치, 끝 = 로딩바 오른쪽 끝에서 같은 여백 → 양 끝에서 로딩바 밖으로 나가지 않음 */
  var DUDU_TRAVEL = (LAYOUT.bar.x + LAYOUT.bar.w + (LAYOUT.bar.x - LAYOUT.dudu.x)) - LAYOUT.dudu.w - LAYOUT.dudu.x;

  var DEFAULTS = {
    minDuration: 800,   // 연출 진행률이 0 → 100% 되는 시간(ms)
    fadeIn: 250,         // 로딩 화면 등장(ms)
    holdAfter: 300,      // 100% 도착 후 완료 상태 유지(ms)
    fadeOut: 400,        // 화면 전체 페이드아웃(ms)
    loadTimeout: 8000    // 이미지가 끝내 오지 않아도 이 시간 뒤에는 실제 진행률을 100% 로 간주
  };

  function el(tag, cls, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (parent) parent.appendChild(e);
    return e;
  }
  function img(src, box, cls, parent) {
    var i = new Image(box.w, box.h);
    i.src = src; i.alt = ''; i.draggable = false; i.decoding = 'sync';
    i.className = cls;
    parent.appendChild(i);
    return i;
  }

  /* options: { viewport, urls(실제로 받아 둘 다음 화면 이미지), reduceMotion, ...DEFAULTS } */
  function LoadingScreen(options) {
    this.viewport = options.viewport;
    this.urls = options.urls || [];
    this.reduceMotion = options.reduceMotion || window.matchMedia('(prefers-reduced-motion: reduce)');
    this.opts = {};
    for (var k in DEFAULTS) this.opts[k] = options[k] != null ? options[k] : DEFAULTS[k];
    this.progress = 0;               // ★ 단 하나의 진행률 상태값
    this._raf = 0;
    this._timers = [];
    this._running = null;
  }

  /* 로딩 화면 자체 이미지(작은 파일 5장)만 미리 받아 DOM 준비. 여러 번 불러도 한 번만 */
  LoadingScreen.prototype.prepare = function () {
    if (this._prepared) return this._prepared;
    var root = el('div', 'loading');
    root.setAttribute('role', 'progressbar');
    root.setAttribute('aria-label', '친구들 부르러 가는 중');
    root.setAttribute('aria-valuemin', '0');
    root.setAttribute('aria-valuemax', '100');
    var canvas = el('div', 'loading__canvas', root);
    var images = [
      img(DIR + 'BG.webp', { w: 1920, h: 1080 }, 'loading__bg', canvas),
      img(DIR + '친구들 부르러 가는 중_.webp', LAYOUT.text, 'loading__text', canvas)
    ];
    var bar = el('div', 'loading__bar', canvas);
    images.push(img(DIR + '로딩바_기본.webp', LAYOUT.bar, 'loading__track', bar));
    this.fill = img(DIR + '로딩바_fill.webp', LAYOUT.bar, 'loading__fill', bar);
    this.mover = el('div', 'loading__dudu', canvas);                 // 이동 전용 (translateX)
    this.duduImg = img(DIR + '두두_미니어처.webp', LAYOUT.dudu, 'loading__dudu-img', this.mover);  // 회전 전용
    images.push(this.fill, this.duduImg);
    el('div', 'loading__veil', root);                                 // 마지막 페이드아웃용 덮개

    // 로딩 중 아래 화면 입력 차단
    ['pointerdown', 'pointerup', 'click', 'contextmenu', 'keydown'].forEach(function (t) {
      root.addEventListener(t, function (e) { e.preventDefault(); e.stopPropagation(); });
    });
    this.root = root;
    this._render(0);
    var wait = images.map(function (i) { return global.StageFit ? StageFit.waitForImage(i) : Promise.resolve(); });
    this._prepared = Promise.race([Promise.all(wait), new Promise(function (r) { setTimeout(r, 1500); })]);
    return this._prepared;
  };

  /* 진행률 하나로 로딩바와 두두를 함께 그림 */
  LoadingScreen.prototype._render = function (p) {
    this.progress = p;
    var b = LAYOUT.bar;
    this.fill.style.clipPath = 'inset(0 ' + ((1 - p) * b.w).toFixed(2) + 'px 0 0 round ' + (b.h / 2) + 'px)';
    this.mover.style.transform = 'translateX(' + (p * DUDU_TRAVEL).toFixed(2) + 'px)';
    this.root.setAttribute('aria-valuenow', String(Math.round(p * 100)));
  };

  /* 실제 로딩 진행률 추적 (이미 받아 둔 이미지는 즉시 완료) */
  LoadingScreen.prototype._trackRealLoading = function () {
    var self = this, total = this.urls.length, done = 0;
    this.real = total ? 0 : 1;
    this.urls.forEach(function (u) {
      var i = new Image();
      var finish = function () { done++; self.real = done / total; };
      i.onload = i.onerror = finish;
      i.src = u;
      if (i.complete) { i.onload = i.onerror = null; finish(); }
    });
    this._timers.push(setTimeout(function () { self.real = 1; }, this.opts.loadTimeout));
  };

  /* 로딩 화면 표시 → 100% → 페이드아웃까지. 중복 호출 시 같은 Promise */
  LoadingScreen.prototype.run = function () {
    if (this._running) return this._running;
    var self = this, o = this.opts;
    this._running = this.prepare().then(function () {
      self.viewport.appendChild(self.root);
      self.root.getBoundingClientRect();                 // 시작 상태 확정 후 페이드인
      self.root.classList.add('is-visible');
      self._trackRealLoading();
      return new Promise(function (resolve) {
        var start = performance.now();
        function tick(now) {
          var timeP = Math.min(1, (now - start) / o.minDuration);
          var p = Math.max(self.progress, Math.min(timeP, self.real));   // 뒤로 가지 않음
          self._render(p);
          if (p < 1) { self._raf = requestAnimationFrame(tick); return; }
          self._complete(resolve);
        }
        self._raf = requestAnimationFrame(tick);
        // 창이 숨겨져 rAF 가 멈춘 경우에도 끝까지 진행되도록 보조 타이머
        self._timers.push(setInterval(function () {
          if (document.hidden && self.progress < 1) tick(performance.now());
        }, 250));
      });
    });
    return this._running;
  };

  /* 도착: 이동·뒤뚱 정지 → 잠깐 유지 → 화면 전체 페이드아웃 */
  LoadingScreen.prototype._complete = function (resolve) {
    if (this._completed) return;
    this._completed = true;
    cancelAnimationFrame(this._raf);
    var self = this, o = this.opts;
    // 뒤뚱 회전을 현재 각도에서 멈춘 뒤 똑바로 서도록 짧게 복귀
    var cur = getComputedStyle(this.duduImg).transform;
    this.root.classList.add('is-complete');
    this.duduImg.style.transform = cur === 'none' ? '' : cur;
    this.duduImg.getBoundingClientRect();
    this.duduImg.style.transform = '';
    this._timers.push(setTimeout(function () {
      self.root.classList.add('is-leaving');
      self._timers.push(setTimeout(function () {
        self.destroyTimers();
        resolve();
      }, self.reduceMotion.matches ? 0 : o.fadeOut));
    }, o.holdAfter));
  };

  LoadingScreen.prototype.destroyTimers = function () {
    cancelAnimationFrame(this._raf);
    this._timers.forEach(function (t) { clearTimeout(t); clearInterval(t); });
    this._timers = [];
  };

  /* 다음 화면이 이어서 페이드인하도록 표시 (select.html 머리 스크립트가 읽음) */
  LoadingScreen.markHandoff = function () {
    try { sessionStorage.setItem('loadingScreen:handoff', '1'); } catch (e) { /* 저장 불가 시 바로 표시 */ }
  };

  LoadingScreen.LAYOUT = LAYOUT;
  LoadingScreen.DEFAULTS = DEFAULTS;     // 결과 화면 '먹는 중' 진행 바가 같은 시간 값을 씀
  global.LoadingScreen = LoadingScreen;
})(window);
