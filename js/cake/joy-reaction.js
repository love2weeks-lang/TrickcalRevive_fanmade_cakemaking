/* =========================================================
   JoyReaction — 취향 일치 시 잠깐 기뻐하는 표정 (생크림 단계에서만 사용: cream.js)
   Idle → (0.1초) 기쁨 → 0.3초 유지 → (0.15초) Idle
   우선순위: 볼 잡기(Holding/After) > 기쁨 > Idle
   - 볼을 끌기 시작하면 기쁨은 즉시 취소
   - 볼 After 중에 고르면 After 가 끝난 뒤 가장 최근 선택으로 반응
   ========================================================= */
(function (global) {
  'use strict';

  var Cake = global.Cake = global.Cake || {};

  Cake.JOY_CONFIG = {
    fadeIn: 100, hold: 300, fadeOut: 150,
    bounce: { y: -5, scale: 1.03, duration: 300 }
  };

  function JoyReaction(options) {
    this.animator = options.animator;
    this.cheek = options.cheek;
    this.layer = options.layer;            // 통통 모션 전용 (표정 레이어의 부모)
    this.reduceMotion = options.reduceMotion;
    this.cfg = Cake.JOY_CONFIG;
    this.timer = null;
    this.bounce = null;
    this.layer.style.transformOrigin = options.anchor.x + 'px ' + options.anchor.y + 'px';
  }

  JoyReaction.prototype._clear = function () {
    clearTimeout(this.timer);
    this.timer = null;
    if (this.bounce) { this.bounce.cancel(); this.bounce = null; }
  };

  /* 재료를 새로 고를 때마다 호출. favorite=false 면 진행 중이던 기쁨을 거두고 기본 표정 유지 */
  JoyReaction.prototype.react = function (favorite) {
    this._clear();
    if (favorite) this._play();
    else this._end();
  };

  JoyReaction.prototype._play = function () {
    var self = this, a = this.animator, c = this.cfg;
    if (this.cheek.state !== 'idle') {     // 볼 인터랙션이 끝날 때까지 대기
      this.timer = setTimeout(function () { self._play(); }, 50);
      return;
    }
    if (a.overridePose !== 'joy') a.transitionOverride('joy', c.fadeIn);
    this.layer.classList.add('is-reacting');        // 호흡 일시 정지
    if (!this.reduceMotion.matches && this.layer.animate) {
      var b = c.bounce;
      this.bounce = this.layer.animate([
        { transform: 'translateY(0) scale(1)' },
        { transform: 'translateY(' + b.y + 'px) scale(' + b.scale + ')' },
        { transform: 'translateY(0) scale(1)' }
      ], { duration: b.duration, easing: 'ease-out' });
    }
    this.timer = setTimeout(function () { self._clear(); self._end(); }, c.fadeIn + c.hold);
  };

  JoyReaction.prototype._end = function () {
    this.layer.classList.remove('is-reacting');
    if (this.animator.overridePose === 'joy') this.animator.transitionOverride(null, this.cfg.fadeOut);
  };

  /* 볼 드래그 시작 → 즉시 취소 (표정은 이미 볼 포즈로 바뀐 상태) */
  JoyReaction.prototype.cancel = function () {
    this._clear();
    this._end();
  };

  Cake.JoyReaction = JoyReaction;
})(window);
