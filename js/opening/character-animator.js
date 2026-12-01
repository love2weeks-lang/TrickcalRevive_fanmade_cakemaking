/* =========================================================
   CharacterAnimator — 캐릭터 2프레임 애니메이션 + 호흡

   구조 (부모·자식에 모션을 나눠 서로 충돌하지 않음)
     #character            : 장면 전환 페이드(opacity) 전용
       .character__breath  : 호흡 모션 (translateY + scaleY, 발밑 기준) — CSS
         img × N           : 프레임 레이어. 프레임 전환은 opacity 로만

   프레임 전환 (A → B → A …)
     - 모든 프레임 <img> 를 한 번만 만들어 같은 자리에 겹쳐 둠 (src 교체 없음, 미리 로딩)
     - 들어오는 프레임을 위에 올려 opacity 0→1 로 짧게(fade ms) 페이드인,
       그동안 나가는 프레임은 아래에서 불투명하게 유지 → 전환 중 캐릭터가 비쳐 보이지 않음
     - 페이드가 끝나면 나가는 프레임을 즉시 숨김 → 두 프레임이 오래 겹치는 잔상 없음
     - 포즈가 바뀔 때(장면·볼 인터랙션)는 페이드 없이 즉시 교체
   ========================================================= */
(function (global) {
  'use strict';

  var Opening = global.Opening;

  /* ---------------------------------------------------------
     장면 전환 디졸브 (캐릭터·대사창 공용)
     새 요소: 위에서 0→1 / 이전 요소: 아래에서 그대로 보이다가 후반 60% 동안 1→0
     → 중간에 화면이 비거나 반투명해지는 순간 없이 바로 다음 장면으로 이어짐
     --------------------------------------------------------- */
  Opening.dissolve = function (oldEls, newEls, ms, done) {
    var all = oldEls.concat(newEls);
    all.forEach(function (el) { el.style.transition = 'none'; });
    oldEls.forEach(function (el) { el.style.opacity = '1'; el.style.zIndex = '1'; });
    newEls.forEach(function (el) { el.style.opacity = '0'; el.style.zIndex = '3'; });
    if (all.length) void all[0].offsetWidth;           // 시작값 확정
    newEls.forEach(function (el) {
      el.style.transition = 'opacity ' + ms + 'ms ease-out';
      el.style.opacity = '1';
    });
    oldEls.forEach(function (el) {
      el.style.transition = 'opacity ' + Math.round(ms * 0.6) + 'ms ease-in ' + Math.round(ms * 0.4) + 'ms';
      el.style.opacity = '0';
    });
    var finished = false;
    var finish = function () {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      all.forEach(function (el) { el.style.transition = 'none'; });
      oldEls.forEach(function (el) { el.style.opacity = '0'; el.style.zIndex = ''; });
      newEls.forEach(function (el) { el.style.opacity = '1'; el.style.zIndex = ''; });
      if (done) done();
    };
    var timer = setTimeout(finish, ms + 40);
    return finish;                                       // 진행 중 다음 전환이 오면 즉시 마무리
  };

  function CharacterAnimator(layer, options) {
    this.layer = layer;
    this.poses = options.poses;
    this.anchor = options.anchor;
    this.defaults = options.motion;          // { cycle, fade }
    this.staticIndex = options.staticIndex;
    this.reduceMotion = options.reduceMotion; // MediaQueryList

    this.frameEls = {};       // poseName → [imgA, imgB]
    this.animEls = {};        // poseName → 보간 애니메이션 <img> (있는 포즈만)
    this.shownAnim = null;
    this.basePose = null;     // 장면 포즈
    this.overridePose = null; // 볼 인터랙션 포즈
    this.shownPose = null;
    this.index = 0;
    this.timer = null;
    this.hideTimer = null;

    this._build();
  }

  CharacterAnimator.prototype._build = function () {
    var self = this;
    this.breath = document.createElement('div');
    this.breath.className = 'character__breath';
    this.breath.style.transformOrigin = this.anchor.x + 'px ' + this.anchor.y + 'px'; // 발밑(하단 중앙)
    this.layer.appendChild(this.breath);

    Object.keys(this.poses).forEach(function (name) {
      self.frameEls[name] = self.poses[name].frames.map(function (f, i) {
        var img = document.createElement('img');
        img.className = 'character__frame';
        img.src = f.src;
        img.alt = '';
        img.draggable = false;
        img.width = f.w;          // 원본 크기·비율 그대로
        img.height = f.h;
        img.dataset.pose = name;
        img.dataset.frame = String(i + 1);
        img.style.left = (self.anchor.x + f.dx - f.w / 2) + 'px';
        img.style.top = (self.anchor.y + f.dy - f.h) + 'px';
        self.breath.appendChild(img);
        return img;
      });

      // 보간 Idle 애니메이션(애니메이션 WebP)이 있으면 같은 레이어에 겹쳐 둠
      var anim = self.poses[name].anim;
      if (anim) {
        var a = document.createElement('img');
        a.className = 'character__anim';
        a.src = anim.src;
        a.alt = '';
        a.draggable = false;
        a.width = anim.w;
        a.height = anim.h;
        a.dataset.pose = name;
        a.style.left = anim.x + 'px';
        a.style.top = anim.y + 'px';
        self.breath.appendChild(a);
        self.animEls[name] = a;
      }
    });
  };

  /* 보간 애니메이션 표시 (프레임 교체 타이머 없이 WebP 가 스스로 루프) */
  CharacterAnimator.prototype._showAnim = function (pose) {
    this._showInstant(null, 0);                 // 이전 포즈 프레임·애니메이션 숨김
    var el = this.animEls[pose];
    el.style.opacity = '1';
    el.classList.add('is-shown');
    this.shownAnim = pose;
    this.shownPose = null;
  };

  CharacterAnimator.prototype._hideAnim = function () {
    if (!this.shownAnim) return;
    var el = this.animEls[this.shownAnim];
    el.style.opacity = '0';
    el.classList.remove('is-shown');
    this.shownAnim = null;
  };

  /* 포즈별 모션 설정 (포즈 값이 없으면 기본값) */
  CharacterAnimator.prototype._motion = function (pose) {
    var m = (this.poses[pose] && this.poses[pose].motion) || {};
    return {
      cycle: m.cycle != null ? m.cycle : this.defaults.cycle,
      fade: m.fade != null ? m.fade : this.defaults.fade,
      still: m.still != null ? m.still : null      // 지정 시 이 프레임 한 장만 표시
    };
  };

  CharacterAnimator.prototype._activePose = function () {
    return this.overridePose || this.basePose;
  };

  CharacterAnimator.prototype._isStatic = function () {
    return !!(this.reduceMotion && this.reduceMotion.matches);
  };

  function setFrame(el, visible, z, fadeMs) {
    el.style.transition = fadeMs ? 'opacity ' + fadeMs + 'ms ease-in-out' : 'none';
    el.style.zIndex = z;
    el.style.opacity = visible ? '1' : '0';
    el.classList.toggle('is-shown', visible);
  }

  /* 포즈 전체를 즉시 표시 (페이드 없음) */
  CharacterAnimator.prototype._showInstant = function (pose, idx) {
    this._finishCross();
    this._hideAnim();
    if (this.shownPose && this.shownPose !== pose) {
      this.frameEls[this.shownPose].forEach(function (el) { setFrame(el, false, 0, 0); });
    }
    this.shownPose = pose;
    if (!pose) return;
    this.frameEls[pose].forEach(function (el, i) { setFrame(el, i === idx, i === idx ? 2 : 1, 0); });
  };

  /* 같은 포즈 안에서 프레임 전환: 들어오는 프레임만 위에서 페이드인 → 끝나면 이전 프레임 숨김 */
  CharacterAnimator.prototype._crossTo = function (idx) {
    var pose = this.shownPose;
    var els = this.frameEls[pose];
    var incoming = els[idx];
    var outgoing = els[1 - idx];
    var fade = this._motion(pose).fade;

    this._finishCross();
    setFrame(outgoing, true, 1, 0);          // 아래에서 그대로 유지
    setFrame(incoming, false, 2, 0);
    void incoming.offsetWidth;               // 시작값 확정 후 전환
    setFrame(incoming, true, 2, fade);

    // 들어오는 프레임의 페이드가 실제로 끝난 순간 이전 프레임을 숨김 → 잔상 없음.
    // (transitionend 를 기다리므로 렌더링이 멈춘 탭에서도 두 프레임이 동시에 사라지지 않음)
    var self = this;
    var done = function (e) {
      if (e && e.propertyName !== 'opacity') return;
      self._finishCross();
    };
    this._pendingCross = { incoming: incoming, outgoing: outgoing, done: done };
    incoming.addEventListener('transitionend', done);
    // 안전장치: transitionend 가 오지 않을 때(전환 시간 0 등)
    this.hideTimer = setTimeout(function () {
      if (!document.hidden) done();
    }, fade + 120);
  };

  /* 진행 중인 전환을 마무리: 이전 프레임 숨김 */
  CharacterAnimator.prototype._finishCross = function () {
    clearTimeout(this.hideTimer);
    var p = this._pendingCross;
    if (!p) return;
    this._pendingCross = null;
    p.incoming.removeEventListener('transitionend', p.done);
    if (p.incoming.style.opacity === '1') setFrame(p.outgoing, false, 1, 0);
  };

  CharacterAnimator.prototype._restartLoop = function () {
    var self = this;
    if (this._endDissolve && !this._inTransition) this._endDissolve();   // 진행 중 디졸브는 즉시 마무리
    clearTimeout(this.timer);
    this.timer = null;
    var pose = this._activePose();

    if (this._isStatic()) {                   // 동작 줄이기: 대표 프레임 정지
      var s = pose ? this._motion(pose).still : null;
      this.index = s !== null ? s : this.staticIndex;
      this._showInstant(pose, this.index);
      return;
    }

    if (pose && this.animEls[pose]) {           // 보간 애니메이션이 있으면 그것을 재생
      this._showAnim(pose);
      return;
    }

    var still = pose ? this._motion(pose).still : null;
    if (still !== null) {                       // 한 장 고정 포즈 (볼 Holding / After)
      this.index = still;
      this._showInstant(pose, still);
      return;
    }

    this.index = 0;                            // 없으면 2프레임 전환 (Frame A 부터)
    this._showInstant(pose, 0);
    if (!pose) return;

    var hold = this._motion(pose).cycle / 2;   // A 유지 → B 유지 → A …
    var tick = function () {
      if (!document.hidden) {                  // 탭이 숨겨진 동안은 프레임을 넘기지 않음
        self.index = 1 - self.index;
        self._crossTo(self.index);
      }
      self.timer = setTimeout(tick, hold);
    };
    this.timer = setTimeout(tick, hold);
  };

  /* 장면 포즈 지정. 같은 포즈면 아무것도 하지 않음 (깜빡임·리셋 없음) */
  CharacterAnimator.prototype.setPose = function (name) {
    if (this.basePose === name && !this.overridePose) return false;
    this.basePose = name;
    this.overridePose = null;
    this._restartLoop();
    return true;
  };

  /* 장면 전환용: 현재 캐릭터에서 다음 포즈로 바로 디졸브 (사라졌다 나타나지 않음) */
  CharacterAnimator.prototype.transitionTo = function (name, ms) {
    if (this._endDissolve) this._endDissolve();
    if (this.basePose === name && !this.overridePose) return Promise.resolve();
    var visible = function (root) {
      return Array.prototype.filter.call(root.children, function (el) { return el.style.opacity === '1'; });
    };
    var oldEls = visible(this.breath);
    this.basePose = name;
    this.overridePose = null;
    this._inTransition = true;
    this._restartLoop();                          // 새 포즈 표시 (이전 것은 숨김 처리됨)
    this._inTransition = false;
    if (!ms || this._isStatic()) return Promise.resolve();
    var newEls = visible(this.breath).filter(function (el) { return oldEls.indexOf(el) < 0; });
    var self = this;
    return new Promise(function (resolve) {
      self._endDissolve = Opening.dissolve(oldEls, newEls, ms, function () {
        self._endDissolve = null;
        // 2프레임 포즈는 겹침 순서(위=현재 프레임)를 복원
        newEls.forEach(function (el) { if (el.classList.contains('character__frame')) el.style.zIndex = '2'; });
        resolve();
      });
    });
  };

  /* 볼 인터랙션 등 임시 포즈 */
  CharacterAnimator.prototype.setOverride = function (name) {
    if (this.overridePose === name) return;
    this.overridePose = name;
    this._restartLoop();
  };

  CharacterAnimator.prototype.clearOverride = function () {
    if (!this.overridePose) return;
    this.overridePose = null;
    this._restartLoop();
  };

  /* 임시 포즈로 디졸브 (name=null 이면 기본 포즈로 복귀) */
  CharacterAnimator.prototype.transitionOverride = function (name, ms) {
    if (this._endDissolve) this._endDissolve();
    if (this.overridePose === name) return;
    var visible = function (root) {
      return Array.prototype.filter.call(root.children, function (el) { return el.style.opacity === '1'; });
    };
    var oldEls = visible(this.breath);
    this.overridePose = name;
    this._restartLoop();
    if (!ms || this._isStatic()) return;
    var newEls = visible(this.breath).filter(function (el) { return oldEls.indexOf(el) < 0; });
    oldEls = oldEls.filter(function (el) { return el.style.opacity !== '1'; });
    var self = this;
    this._endDissolve = Opening.dissolve(oldEls, newEls, ms, function () { self._endDissolve = null; });
  };

  CharacterAnimator.prototype.getBasePose = function () { return this.basePose; };

  /* reduced-motion 설정 변경 시 재적용 */
  CharacterAnimator.prototype.refresh = function () { this._restartLoop(); };

  CharacterAnimator.prototype.stop = function () {
    clearTimeout(this.timer);
    this._finishCross();
    this.timer = null;
  };

  Opening.CharacterAnimator = CharacterAnimator;
})(window);
