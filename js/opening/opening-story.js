/* =========================================================
   OpeningStory — 오프닝 전체 진행
   - 리소스 미리 로딩 → Scene 01 표시
   - 대사창 클릭 / 선택 버튼 / SKIP 처리
   - 연속 클릭으로 여러 장면이 건너뛰어지지 않도록 전환 중 입력 잠금 + 쿨다운
   - 볼 드래그 중에는 진행 차단
   종료 시 document 에 'opening:complete' 이벤트 발행 (detail.reason = 'end' | 'skip')
   ========================================================= */
(function (global) {
  'use strict';

  var Opening = global.Opening;
  var CONFIG = Opening.CONFIG;

  function OpeningStory(root) {
    this.stage = root.querySelector('#stage');
    this.scenes = Opening.openingScenes;
    this.index = -1;
    this.locked = true;          // 로딩·전환 중 입력 잠금
    this.lastInputAt = 0;
    this.finished = false;
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    StageFit.init({ stage: this.stage, fitMode: CONFIG.fitMode });

    var characterLayer = root.querySelector('#character');
    var dialogueGroup = root.querySelector('#dialogueGroup');

    this.animator = new Opening.CharacterAnimator(characterLayer, {
      poses: Opening.characterPoses,
      anchor: Opening.CHARACTER_ANCHOR,
      motion: CONFIG.frameMotion,
      staticIndex: Opening.STATIC_FRAME_INDEX,
      reduceMotion: this.reduceMotion
    });

    this.cheek = new Opening.CheekInteraction({
      layer: root.querySelector('#cheekLayer'),
      stage: this.stage,
      animator: this.animator,
      dragThreshold: CONFIG.cheek.dragThreshold,
      afterDuration: CONFIG.cheek.afterDuration,
      onGrab: this.hideCheekTip.bind(this),
      // onStretch: 볼 레이어 리소스가 생기면 여기서 드래그 거리만큼 볼을 늘리는 렌더러 연결
    });

    this.dialogue = new Opening.OpeningDialogue({
      group: dialogueGroup,
      box: root.querySelector('#dialogueBox'),
      img: root.querySelector('#dialogueImg'),
      choiceBtn: root.querySelector('#choiceBtn'),
      choiceOff: root.querySelector('#choiceOff'),
      choiceOn: root.querySelector('#choiceOn'),
      onAdvance: this.handleDialogueClick.bind(this),
      onChoice: this.handleChoice.bind(this)
    });

    this.scene = new Opening.OpeningScene({
      characterLayer: characterLayer,
      dialogueGroup: dialogueGroup,
      animator: this.animator,
      dialogue: this.dialogue,
      cheek: this.cheek,
      config: CONFIG,
      reduceMotion: this.reduceMotion
    });

    /* 사도 선택 화면으로 넘어가는 로딩 화면 (오버레이는 .viewport 위에 생성)
       실제 진행률 = 사도 선택 화면 이미지 로드 비율 */
    this.loading = new LoadingScreen({
      viewport: this.stage.parentElement,
      urls: global.Select && Select.allImageUrls ? Select.allImageUrls() : [],
      reduceMotion: this.reduceMotion
    });

    root.querySelector('#skipBtn').addEventListener('click', this.skip.bind(this));
    this.stage.addEventListener('dragstart', function (e) { e.preventDefault(); });

    var self = this;
    if (this.reduceMotion.addEventListener) {
      this.reduceMotion.addEventListener('change', function () { self.animator.refresh(); });
    }
  }

  /* 장면 하나에 필요한 이미지 (대사창 · 선택 버튼 · 캐릭터 포즈) */
  OpeningStory.prototype._sceneReady = function (scene) {
    var urls = [scene.dialogue];
    if (scene.choice) urls.push(scene.choice.off, scene.choice.on);
    return Promise.all([StageFit.preload(urls), this.animator.prepare([scene.pose])]);
  };

  /* 'TIP : 볼을 잡고 당겨보세요!' — 처음 볼을 잡을 때까지 깜빡이며 표시, 잡으면 사라지고 다시 나오지 않음 */
  OpeningStory.prototype.hideCheekTip = function () {
    var tip = this.stage.querySelector('#cheekTip');
    if (tip && !tip.classList.contains('is-gone')) tip.classList.add('is-gone');
  };

  /* 단계별 로딩: 첫 장면에 필요한 것만 받고 시작 → 나머지는 쓰일 순서대로 뒤에서 받기 */
  OpeningStory.prototype.start = function () {
    var self = this;
    var critical = [Opening.ASSETS.bg, Opening.ASSETS.skip];
    return StageFit.whenReady(function () {
      return Promise.all([StageFit.preload(critical), self._sceneReady(self.scenes[0])]);
    }, CONFIG.readyTimeout).then(function () {
      self.stage.classList.add('is-ready');
      var first = self.goTo(0);
      self._preloadRest();
      return first;
    });
  };

  /* 볼 포즈 → 다음 장면들(순서대로) → 로딩 화면 → 사도 선택 화면 이미지 */
  OpeningStory.prototype._preloadRest = function () {
    var self = this;
    var chain = this.animator.prepare(['cheekHolding', 'cheekAfter']);
    this.scenes.slice(1).forEach(function (s) {
      chain = chain.then(function () { return self._sceneReady(s); });
    });
    chain.then(function () {
      self.loading.prepare();
      if (global.Select && Select.allImageUrls) StageFit.preload(Select.allImageUrls());
    });
  };

  /* 진행 입력을 받아도 되는지 (전환 중·쿨다운·볼 드래그 중이면 false) */
  OpeningStory.prototype._canAdvance = function () {
    if (this.locked || this.finished) return false;
    if (this.cheek.isBusy()) return false;
    if (performance.now() - this.lastInputAt < CONFIG.inputCooldown) return false;
    return true;
  };

  OpeningStory.prototype.goTo = function (i) {
    var self = this;
    var scene = this.scenes[i];
    if (!scene) return Promise.resolve();
    this.locked = true;
    this.index = i;
    // 이 장면의 대사창·포즈를 다 받은 뒤 전환 (받는 중에는 지금 화면 유지 → 빈 대사창·캐릭터가 보이지 않음)
    return this._sceneReady(scene).then(function () {
      if (self.index !== i) return;
      self.stage.dataset.scene = String(scene.id);
      return self.scene.render(scene);
    }).then(function () {
      if (self.index === i) self.locked = false;
    });
  };

  OpeningStory.prototype.next = function () {
    if (this.index + 1 < this.scenes.length) return this.goTo(this.index + 1);
    return this.finish('end');
  };

  OpeningStory.prototype.handleDialogueClick = function () {
    if (!this._canAdvance()) return;
    var scene = this.scenes[this.index];
    if (scene.advance === 'choice') return;          // 선택 버튼으로만 진행
    this.lastInputAt = performance.now();
    if (scene.advance === 'end') this.finish('end');
    else this.next();
  };

  OpeningStory.prototype.handleChoice = function () {
    if (!this._canAdvance()) return;
    this.lastInputAt = performance.now();
    this.next();
  };

  OpeningStory.prototype.skip = function () {
    if (this.finished) return;
    this.finish('skip');
  };

  /* 오프닝 종료 → 다음 게임 단계 연결 지점 */
  OpeningStory.prototype.finish = function (reason) {
    if (this.finished) return;
    this.finished = true;
    this.locked = true;
    this.cheek.setEnabled(false);
    this.hideCheekTip();
    this.stage.classList.add('is-finished');
    document.dispatchEvent(new CustomEvent('opening:complete', { detail: { reason: reason } }));
    if (CONFIG.nextScreenUrl) this.playOpeningToSelectTransition(CONFIG.nextScreenUrl);
  };

  /* 오프닝 → 사도 선택: 로딩 화면이 100% (= 사도 선택 이미지 로드 완료) 후 페이드아웃되면 이동
     중복 호출 시 같은 Promise → 두 번 이동하지 않음 */
  OpeningStory.prototype.playOpeningToSelectTransition = function (url) {
    if (this._transitioning) return this._transitioning;
    this._transitioning = this.loading.run().then(function () {
      LoadingScreen.markHandoff();
      window.location.href = url;
    });
    return this._transitioning;
  };

  // 뒤로 가기로 bfcache 에서 복원되면 종료·전환 상태가 남아 있으므로 새로 시작
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) window.location.reload();
  });

  Opening.OpeningStory = OpeningStory;

  /* 부트스트랩 */
  document.addEventListener('DOMContentLoaded', function () {
    Opening.story = new OpeningStory(document);
    Opening.story.start();
  });
})(window);
