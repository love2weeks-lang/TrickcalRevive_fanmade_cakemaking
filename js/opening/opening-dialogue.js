/* =========================================================
   OpeningDialogue — 대사창 PNG · 클릭 영역 · Scene 05 선택 버튼
   대사창 UI/텍스트는 PNG 그대로 사용하고, 클릭 영역만 <button> 으로 덮습니다.
   ========================================================= */
(function (global) {
  'use strict';

  var Opening = global.Opening;

  function OpeningDialogue(options) {
    this.group = options.group;           // 대사창 + 선택 버튼 묶음 (함께 페이드)
    this.box = options.box;               // 대사창 클릭 영역 <button>
    this.img = options.img;               // 대사창 PNG
    this.choiceBtn = options.choiceBtn;   // 선택 버튼 <button>
    this.choiceOff = options.choiceOff;
    this.choiceOn = options.choiceOn;
    this.onAdvance = options.onAdvance;   // 대사창 클릭
    this.onChoice = options.onChoice;     // 선택 버튼 클릭

    var self = this;
    this.box.addEventListener('click', function (e) {
      e.preventDefault();
      self.onAdvance();
    });
    this.choiceBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();               // 대사창 진행과 중복 작동 방지
      self.onChoice();
    });
  }

  /* 장면 데이터에 맞춰 대사창 이미지·선택 버튼 표시
     ms > 0 이면 현재 대사창에서 다음 대사창으로 바로 디졸브 (빈 화면 없이) */
  OpeningDialogue.prototype.show = function (scene, ms) {
    var self = this;
    if (this._endDissolve) this._endDissolve();

    var hadChoice = !this.choiceBtn.hidden;
    var hasChoice = !!(scene.advance === 'choice' && scene.choice);
    var srcChanged = this.img.getAttribute('src') !== scene.dialogue;

    if (hasChoice) {
      this.choiceOff.src = scene.choice.off;
      this.choiceOn.src = scene.choice.on;
      this.choiceBtn.setAttribute('aria-label', scene.choice.label);
    }

    var done;
    if (!ms || !srcChanged) {
      // 즉시 교체
      if (srcChanged) this.img.src = scene.dialogue;
      this.choiceBtn.hidden = !hasChoice;
      this.choiceBtn.style.opacity = '';
      done = Promise.resolve();
    } else {
      // 다음 대사창을 같은 자리 위에 겹쳐 디졸브 → 끝나면 그것이 새 대사창이 되고 이전 것은 제거
      // (src 를 다시 바꾸지 않으므로 교체 순간 깜빡임 없음)
      var prev = this.img;
      var next = prev.cloneNode(false);
      next.removeAttribute('id');
      next.src = scene.dialogue;
      this.box.appendChild(next);

      var oldEls = [prev], newEls = [next];
      if (hadChoice && !hasChoice) oldEls.push(this.choiceBtn);
      if (hasChoice && !hadChoice) { this.choiceBtn.hidden = false; newEls.push(this.choiceBtn); }

      done = new Promise(function (resolve) {
        self._endDissolve = Opening.dissolve(oldEls, newEls, ms, function () {
          self._endDissolve = null;
          prev.remove();
          next.id = 'dialogueImg';
          next.style.opacity = '';
          self.img = next;
          self.choiceBtn.hidden = !hasChoice;
          self.choiceBtn.style.opacity = '';
          resolve();
        });
      });
    }

    // 선택 장면에서는 대사창 클릭으로 진행하지 않음
    this.box.classList.toggle('is-passive', scene.advance === 'choice');
    this.box.setAttribute('aria-label', scene.advance === 'end' ? '오프닝 마치기' :
                                       scene.advance === 'choice' ? '대사' : '다음 대사');
    return done;
  };

  Opening.OpeningDialogue = OpeningDialogue;
})(window);
