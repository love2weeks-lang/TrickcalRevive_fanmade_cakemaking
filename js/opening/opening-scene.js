/* =========================================================
   OpeningScene — 한 장면을 화면에 적용 (캐릭터 포즈 · 대사창 · 볼 인터랙션)
   전환: 현재 화면에서 다음 화면으로 바로 디졸브 (Opening.dissolve)
         · 캐릭터·대사창이 사라졌다가 다시 나타나지(리빌) 않음
         · 같은 포즈를 이어 쓰면 캐릭터는 그대로 두고 대사창만 바뀜
   ========================================================= */
(function (global) {
  'use strict';

  var Opening = global.Opening;

  function fade(el, from, to, ms) {
    if (!ms || typeof el.animate !== 'function') {
      el.style.opacity = to;
      return Promise.resolve();
    }
    var anim = el.animate([{ opacity: from }, { opacity: to }], { duration: ms, easing: 'ease-out', fill: 'forwards' });
    return anim.finished.then(function () {
      el.style.opacity = to;
      anim.cancel();
    }, function () { el.style.opacity = to; });
  }

  function OpeningScene(options) {
    this.characterLayer = options.characterLayer;
    this.dialogueGroup = options.dialogueGroup;
    this.animator = options.animator;
    this.dialogue = options.dialogue;
    this.cheek = options.cheek;
    this.config = options.config;
    this.reduceMotion = options.reduceMotion;
    this.current = null;
  }

  /* 장면 상태 적용. ms > 0 이면 디졸브 전환, 반환 Promise 는 전환이 끝날 때 완료 */
  OpeningScene.prototype._apply = function (scene, ms) {
    this.cheek.setEnabled(false);                       // 이전 장면의 볼 상태 정리
    var jobs = [
      this.animator.transitionTo(scene.pose, ms),      // 같은 포즈면 아무것도 하지 않음
      this.dialogue.show(scene, ms)
    ];
    var pose = this.animator.poses[scene.pose];
    this.cheek.setArea(pose && pose.cheekArea);        // 포즈마다 얼굴 위치가 달라 영역 이동
    this.current = scene;
    var self = this;
    return Promise.all(jobs).then(function () {
      if (self.current === scene) self.cheek.setEnabled(scene.cheek);
    });
  };

  /* 장면 적용. 반환 Promise 가 끝날 때까지 입력을 막는 것은 OpeningStory 의 몫 */
  OpeningScene.prototype.render = function (scene) {
    var cfg = this.config;
    var instant = this.reduceMotion.matches;

    // 첫 장면(페이지 진입)만 전체 페이드인
    if (!this.current) {
      var d = instant ? 0 : cfg.introFade;
      return Promise.all([
        this._apply(scene, 0),
        fade(this.characterLayer, 0, 1, d),
        fade(this.dialogueGroup, 0, 1, d)
      ]);
    }

    return this._apply(scene, instant ? 0 : cfg.sceneDissolve);
  };

  Opening.OpeningScene = OpeningScene;
})(window);
