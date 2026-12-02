/* =========================================================
   CheekInteraction — 두두 볼 잡아당기기
   상태: idle → pressed(눌렀지만 아직 안 끔) → holding(드래그 중) → after(놓은 직후) → idle
   - 현재 리소스는 캐릭터 전체 이미지이므로 표정 이미지 교체로 표현합니다 (scaleX·왜곡 없음).
   - 확장 포인트: options.onStretch({ dx, dy, distance }) 가 드래그 중 매 이동마다 호출됩니다.
     추후 '볼 레이어' 리소스가 생기면 이 값으로 볼만 늘리는 렌더러를 연결하면 됩니다.
   ========================================================= */
(function (global) {
  'use strict';

  var Opening = global.Opening;

  function CheekInteraction(options) {
    this.layer = options.layer;           // 히트 영역을 담을 레이어
    this.stage = options.stage;           // 좌표 환산용 캔버스
    this.animator = options.animator;
    this.threshold = options.dragThreshold;
    this.afterDuration = options.afterDuration;
    this.holdingPose = options.holdingPose || 'cheekHolding';
    this.afterPose = options.afterPose || 'cheekAfter';
    this.onStretch = options.onStretch || function () {};
    this.onGrab = options.onGrab || function () {};    // 볼을 잡은 순간 (안내 문구 숨김 등)

    this.state = 'idle';
    this.enabled = false;
    this.pointerId = null;
    this.start = null;
    this.afterTimer = null;
    this.lastReleaseAt = 0;

    this.area = null;
    this.hit = this._createHit();   // 화면 왼쪽 볼 하나만
  }

  CheekInteraction.prototype._createHit = function () {
    var el = document.createElement('div');
    el.className = 'cheek-hit';
    el.setAttribute('aria-hidden', 'true');
    el.addEventListener('pointerdown', this._onDown.bind(this));
    el.addEventListener('pointermove', this._onMove.bind(this));
    el.addEventListener('pointerup', this._onUp.bind(this));
    el.addEventListener('pointercancel', this._onUp.bind(this));
    el.addEventListener('lostpointercapture', this._onUp.bind(this));
    this.layer.appendChild(el);
    return el;
  };

  /* 화면 px → 캔버스 px 배율 */
  CheekInteraction.prototype._scale = function () {
    var r = this.stage.getBoundingClientRect();          // 휴대폰 세로(90° 돌린 화면)에서도 맞도록 긴 변 기준
    return Math.max(r.width, r.height) / 1920 || 1;
  };

  CheekInteraction.prototype._onDown = function (e) {
    if (!this.enabled || this.state === 'holding' || this.pointerId !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    this.pointerId = e.pointerId;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
    this.start = { x: e.clientX, y: e.clientY };
    this._cancelAfter();
    this.state = 'pressed';
    this.onGrab();
  };

  CheekInteraction.prototype._onMove = function (e) {
    if (e.pointerId !== this.pointerId || !this.start) return;
    var s = this._scale();
    var dx = (e.clientX - this.start.x) / s;
    var dy = (e.clientY - this.start.y) / s;
    var distance = Math.sqrt(dx * dx + dy * dy);

    if (this.state === 'pressed' && distance >= this.threshold) {
      this.state = 'holding';
      this.stage.classList.add('is-grabbing');
      this.animator.setOverride(this.holdingPose);
    }
    if (this.state === 'holding') {
      this.onStretch({ dx: dx, dy: dy, distance: distance });
    }
  };

  CheekInteraction.prototype._onUp = function (e) {
    if (e.pointerId !== this.pointerId) return;
    var wasHolding = this.state === 'holding';
    this.pointerId = null;
    this.start = null;
    this.stage.classList.remove('is-grabbing');
    this.lastReleaseAt = performance.now();

    if (wasHolding) {
      this.onStretch({ dx: 0, dy: 0, distance: 0 });
      this.state = 'after';
      this.animator.setOverride(this.afterPose);
      var self = this;
      this.afterTimer = setTimeout(function () {
        self.afterTimer = null;
        self.state = 'idle';
        self.animator.clearOverride();
      }, this.afterDuration);
    } else if (this.state === 'pressed') {
      this.state = 'idle';
    }
  };

  CheekInteraction.prototype._cancelAfter = function () {
    if (this.afterTimer) {
      clearTimeout(this.afterTimer);
      this.afterTimer = null;
    }
  };

  /* 드래그 중이거나 방금 놓았으면 true → 장면 진행 차단 */
  CheekInteraction.prototype.isBusy = function () {
    return this.state === 'pressed' || this.state === 'holding' ||
           performance.now() - this.lastReleaseAt < 120;
  };

  /* 장면 포즈의 얼굴 위치에 맞춰 잡기 영역 이동 (캔버스 좌표 타원) */
  CheekInteraction.prototype.setArea = function (a) {
    this.area = a || null;
    if (!a) return;
    var s = this.hit.style;
    s.left = (a.cx - a.rx) + 'px';
    s.top = (a.cy - a.ry) + 'px';
    s.width = (a.rx * 2) + 'px';
    s.height = (a.ry * 2) + 'px';
  };

  CheekInteraction.prototype.setEnabled = function (on) {
    on = !!on && !!this.area;
    this.enabled = on;
    this.layer.classList.toggle('is-enabled', this.enabled);
    if (!on) this.reset();
  };

  /* 장면 전환 시 상태 정리 */
  CheekInteraction.prototype.reset = function () {
    this._cancelAfter();
    this.pointerId = null;
    this.start = null;
    this.state = 'idle';
    this.stage.classList.remove('is-grabbing');
    this.animator.clearOverride();
  };

  Opening.CheekInteraction = CheekInteraction;
})(window);
