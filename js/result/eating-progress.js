/* =========================================================
   EatingProgress — 결과 화면 '먹는 중' 진행 바 (로딩 화면과 같은 인터랙션)
   - 진행률은 this.progress (0~1) 하나뿐 → 로딩바 채움 · 미니 캐릭터 X 위치를 함께 계산
   - 진행률 = min(연출 진행률, 실제 로딩 진행률)
       연출 : 경과 시간 / minDuration (로딩 화면과 같은 값, LoadingScreen.DEFAULTS)
       실제 : 점수 발표 화면 이미지 중 받은 비율 → 다 받기 전에는 100% 가 되지 않음
   - 미니 캐릭터: 바깥 = 이동(translateX, JS), 안쪽 이미지 = 뒤뚱 ±5°(css/loading.css 의 loading-waddle)
   - 100% → 이동·뒤뚱 정지(똑바로 섬) → holdAfter 유지 → resolve
   ========================================================= */
(function (global) {
  'use strict';

  var Result = global.Result;
  var LS = global.LoadingScreen && LoadingScreen.DEFAULTS;
  var TIMING = {
    minDuration: LS ? LS.minDuration : 800,
    holdAfter: LS ? LS.holdAfter : 300,
    loadTimeout: LS ? LS.loadTimeout : 8000
  };

  /* options: { root(.eating-progress), layout{bar,mini,text}, files{track,fill,mini,text}, urls, reduceMotion } */
  function EatingProgress(options) {
    var L = options.layout, f = options.files;
    this.root = options.root;
    this.layout = L;
    this.urls = options.urls || [];
    this.reduceMotion = options.reduceMotion;
    // 이동 범위: 시작 = 시안 위치, 끝 = 로딩바 오른쪽 끝에서 같은 여백 (로딩 화면과 같은 계산)
    this.travel = (L.bar.x + L.bar.w + (L.bar.x - L.mini.x)) - L.mini.w - L.mini.x;
    this.progress = 0;
    this._timers = [];

    var root = this.root;
    root.setAttribute('role', 'progressbar');
    root.setAttribute('aria-valuemin', '0');
    root.setAttribute('aria-valuemax', '100');
    function img(src, b, cls, parent) {
      var i = new Image(b.w, b.h);
      i.src = src; i.alt = ''; i.draggable = false; i.className = cls;
      i.style.left = b.x + 'px'; i.style.top = b.y + 'px';
      (parent || root).appendChild(i);
      return i;
    }
    img(f.text, L.text, 'eating-progress__text');
    img(f.track, L.bar, 'eating-progress__track');
    this.fill = img(f.fill, L.bar, 'eating-progress__fill');
    this.mover = document.createElement('div');                         // 이동 전용
    this.mover.className = 'eating-progress__mini';
    this.mover.style.left = L.mini.x + 'px'; this.mover.style.top = L.mini.y + 'px';
    this.mover.style.width = L.mini.w + 'px'; this.mover.style.height = L.mini.h + 'px';
    root.appendChild(this.mover);
    this.miniImg = img(f.mini, { x: 0, y: 0, w: L.mini.w, h: L.mini.h }, 'eating-progress__mini-img', this.mover);  // 회전 전용
    this._render(0);
  }

  EatingProgress.TIMING = TIMING;

  EatingProgress.prototype._render = function (p) {
    var b = this.layout.bar;
    this.progress = p;
    this.fill.style.clipPath = 'inset(0 ' + ((1 - p) * b.w).toFixed(2) + 'px 0 0 round ' + (b.h / 2) + 'px)';
    this.mover.style.transform = 'translateX(' + (p * this.travel).toFixed(2) + 'px)';
    this.root.setAttribute('aria-valuenow', String(Math.round(p * 100)));
  };

  EatingProgress.prototype._trackRealLoading = function () {
    var self = this, total = this.urls.length, done = 0;
    this.real = total ? 0 : 1;
    this.urls.forEach(function (u) {
      var i = new Image();
      var finish = function () { done++; self.real = done / total; };
      i.onload = i.onerror = finish;
      i.src = u;
      if (i.complete) { i.onload = i.onerror = null; finish(); }
    });
    this._timers.push(setTimeout(function () { self.real = 1; }, TIMING.loadTimeout));
  };

  /* 0% 부터 다시 시작 → 100% 도착 · 잠깐 유지 후 resolve. 진행 중 다시 부르면 처음부터 */
  EatingProgress.prototype.run = function () {
    var self = this;
    this.stop();
    this.root.classList.remove('is-complete');
    this.miniImg.style.transform = '';
    this._render(0);
    this._trackRealLoading();
    return new Promise(function (resolve) {
      var start = performance.now();
      function tick(now) {
        var timeP = Math.min(1, (now - start) / TIMING.minDuration);
        var p = Math.max(self.progress, Math.min(timeP, self.real));      // 뒤로 가지 않음
        self._render(p);
        if (p < 1) { self._raf = requestAnimationFrame(tick); return; }
        self._complete(resolve);
      }
      self._raf = requestAnimationFrame(tick);
      // 창이 숨겨져 rAF 가 멈춰도 끝까지 진행
      self._timers.push(setInterval(function () {
        if (document.hidden && self.progress < 1) tick(performance.now());
      }, 250));
    });
  };

  /* 도착: 뒤뚱을 현재 각도에서 멈추고 똑바로 선 뒤 holdAfter 유지 */
  EatingProgress.prototype._complete = function (resolve) {
    var self = this;
    cancelAnimationFrame(this._raf);
    this._timers.forEach(function (t) { clearTimeout(t); clearInterval(t); });
    this._timers = [];
    var cur = getComputedStyle(this.miniImg).transform;
    this.root.classList.add('is-complete');
    this.miniImg.style.transform = cur === 'none' ? '' : cur;
    void this.miniImg.offsetWidth;
    this.miniImg.style.transform = '';
    this._timers.push(setTimeout(resolve, TIMING.holdAfter));
  };

  EatingProgress.prototype.stop = function () {
    cancelAnimationFrame(this._raf);
    this._timers.forEach(function (t) { clearTimeout(t); clearInterval(t); });
    this._timers = [];
  };

  Result.EatingProgress = EatingProgress;
})(window);
