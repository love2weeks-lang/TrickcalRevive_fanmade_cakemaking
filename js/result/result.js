/* =========================================================
   결과 화면 — intro → eating → result 3단계, 마우스 클릭(또는 Enter/Space)으로 진행 (사도 공용)
   - intro : 두두 말풍선 → 클릭 → 사도 말풍선(두두 말풍선은 사라짐) → 클릭 → eating
   - eating: 배경 별 반짝임 + 로딩 화면과 같은 진행 바(미니 캐릭터) → 100% 도착 후 자동으로 result
   - 캐릭터 움직임: 이전 챕터와 같은 CharacterAnimator (호흡 · 프레임 교대 · 두두 보간 Idle)
   - 모든 단계에서 두두·사도의 볼 늘리기 가능 (볼을 끄는 동안은 클릭 진행 안 함)
   - 입력: resultData { target, score(60~100|'MAX'), isMax, cake{creamId,toppingId,decorationId}, cakeImage }
       기본은 GameState 에서 만듦 (Result.fromGameState). 주소 뒤 ?score=90 · ?score=MAX · ?target=amelia 로 확인용 덮어쓰기
   - 먹는 중에는 말풍선을 숨김 (CSS + JS 양쪽)
   - 다시하기: Result.onRetry(resultData) 가 있으면 호출, 없으면 GameState 초기화 후 CONFIG.retryUrl
   이벤트: document 에 'result:state' {state, scoreKey} / 'result:retry' {result}
   ========================================================= */
(function (global) {
  'use strict';

  var Result = global.Result;
  var CFG = Result.CONFIG, L = Result.LAYOUT, F = Result.FILES;
  var STATES = ['intro', 'eating', 'result'];

  function $(sel, root) { return (root || document).querySelector(sel); }
  function box(el, b) {
    el.style.left = b.x + 'px'; el.style.top = b.y + 'px';
    el.style.width = b.w + 'px'; el.style.height = b.h + 'px';
  }

  /* resultData 정리: 없는 사도는 아멜리아 결과로 대체(경고), 점수는 MAX 우선 */
  function normalize(data) {
    var target = Result.characters[data.target] ? data.target : 'amelia';
    if (target !== data.target) console.warn('[result] 결과 화면 데이터가 없는 사도:', data.target, '→ amelia 로 표시');
    var isMax = data.isMax || data.score === 'MAX';
    return {
      target: target,
      score: data.score,
      isMax: isMax,
      scoreKey: Result.scoreKey(Number(data.score) || 0, isMax),
      cake: data.cake || {},
      cakeImage: data.cakeImage || null
    };
  }

  function ResultScreen(stage, data) {
    this.stage = stage;
    this.data = normalize(data);
    this.ch = Result.characters[this.data.target];
    this.leaving = false;
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.el = {
      bg: $('#resultBg', stage),
      dudu: $('#duduChar', stage),
      target: $('#targetChar', stage),
      table: $('#resultTable', stage),
      cake: $('#resultCake', stage),
      hearts: $('#resultHearts', stage),
      duduBubble: $('#duduBubble', stage),
      targetBubble: $('#targetBubble', stage),
      panel: $('#scorePanel', stage),
      retry: $('#retryBtn', stage),
      card: $('#cardBtn', stage)
    };
    this._setupCharacters();
    this._setupCheeks();
    this._build();
  }

  /* 캐릭터 움직임: 이전 챕터와 같은 CharacterAnimator (호흡 + 2프레임 교대 / 두두는 보간 Idle WebP)
     - 두두: 오프닝 캔버스 좌표 그대로 그리고, 레이어 전체를 좌우 반전 + 0.82배로 옮김
     - 사도: 결과 화면 좌표 그대로 */
  ResultScreen.prototype._setupCharacters = function () {
    var motion = Opening.CONFIG.frameMotion;
    this.el.dudu.style.transform = Result.DUDU.transform;
    if (this.ch.layerTransform) this.el.target.style.transform = this.ch.layerTransform;   // 예: 다야 scale(1.05)
    this.animators = {
      dudu: new Opening.CharacterAnimator(this.el.dudu, {
        poses: Result.duduPoses(), anchor: Opening.CHARACTER_ANCHOR, motion: motion,
        staticIndex: Opening.STATIC_FRAME_INDEX, reduceMotion: this.reduceMotion
      }),
      target: new Opening.CharacterAnimator(this.el.target, {
        poses: Result.targetPoses(this.ch), anchor: this.ch.anchor, motion: motion,
        staticIndex: 0, reduceMotion: this.reduceMotion
      })
    };
    var self = this;
    if (this.reduceMotion.addEventListener) {
      this.reduceMotion.addEventListener('change', function () {
        self.animators.dudu.refresh(); self.animators.target.refresh();
      });
    }
  };

  /* 고정 레이어 채우기 (배경 · 탁자 · 케이크 · 버튼 · 하트) */
  ResultScreen.prototype._build = function () {
    var ch = this.ch, el = this.el, self = this;
    var file = function (k) { return Result.file(ch, k); };
    this.stage.dataset.target = this.data.target;
    this.stage.dataset.score = String(this.data.scoreKey);

    el.bg.querySelector('.result-bg__room').src = file('bg');
    el.bg.querySelector('.result-bg__eating').src = file('eatingBg');
    el.bg.querySelector('.result-bg__eating-glow').src = file('eatingBg');
    el.table.src = file('table');
    box(el.table, L.table);

    // 케이크: 한 장짜리 이미지가 있으면 그것을, 없으면 선택값으로 레이어 합성
    el.cake.style.transform = 'translate(' + CFG.cakeOffset.x + 'px,' + CFG.cakeOffset.y + 'px)';
    if (this.data.cakeImage) {
      var img = new Image(); img.src = this.data.cakeImage; img.alt = ''; img.className = 'cake-part cake-part--single';
      el.cake.appendChild(img);
      this.cakeUrls = [this.data.cakeImage];
    } else {
      this.cakeUrls = Cake.renderCake(el.cake, this.data.cake);
    }

    box(el.duduBubble, L.duduBubble);
    box(el.targetBubble, ch.targetBubbleBox || L.targetBubble);
    box(el.retry, L.retryBtn);
    el.retry.querySelector('.result-btn__off').src = file('retryOff');
    el.retry.querySelector('.result-btn__on').src = file('retryOn');
    el.retry.addEventListener('click', function () { self.retry(); });

    // 결과 카드 저장 (js/result/result-card.js). 카드 데이터가 있는 사도만 버튼 표시
    if (el.card) {
      if (Result.saveCard && Result.CARD && Result.CARD.characters[this.data.target]) {
        box(el.card, L.cardBtn);
        el.card.querySelector('.result-btn__off').src = file('cardOff');
        el.card.querySelector('.result-btn__on').src = file('cardOn');
        el.card.addEventListener('click', function () { Result.saveCard(self); });
      } else {
        el.card.hidden = true;
      }
    }

    // 점수 발표: 하트 오브젝트 + 점수 숫자 6종 (숫자는 미리 겹쳐 두고 표시만 바꿈)
    var heart = $('.score-panel__heart', el.panel);
    heart.src = file('scoreHeart');
    box(heart, L.scoreHeart);
    this.scoreNums = {};
    Object.keys(F.scoreNumbers).forEach(function (k) {
      var b = L.scoreNumbers[k], n = new Image(b.w, b.h);
      n.src = ch.dir + F.scoreNumbers[k]; n.alt = ''; n.draggable = false;
      n.className = 'score-panel__num';
      box(n, b);
      el.panel.appendChild(n);
      self.scoreNums[k] = n;
    });
    el.panel.setAttribute('aria-label', this.data.scoreKey === 'MAX' ? '만족도 MAX' : '만족도 ' + this.data.scoreKey + '점');

    // 먹는 중 진행 바 (로딩 화면과 같은 인터랙션)
    var mini = ch.miniature;
    this.eatingProgress = new Result.EatingProgress({
      root: $('#eatingProgress', this.stage),
      layout: { bar: L.eating.bar, text: L.eating.text, mini: { x: mini.x, y: mini.y, w: mini.w, h: mini.h } },
      files: { track: file('barTrack'), fill: file('barFill'), text: file('eatingText'), mini: ch.dir + mini.file },
      // 점수 발표 화면 이미지 + 그때 쓸 두두·사도 포즈를 다 받기 전에는 100% 가 되지 않음 (로딩 화면과 같은 규칙)
      urls: Result.scoreUrls(ch, this.data.scoreKey).concat(this.scorePoseUrls()),
      reduceMotion: this.reduceMotion
    });

    // 하트 (100 · MAX 일 때만 생성)
    var r = ch.results[this.data.scoreKey];
    if (r.hearts) {
      ch.hearts.forEach(function (h, i) {
        var img = new Image(h.size, h.size);
        img.src = file('heart'); img.alt = ''; img.className = 'result-heart';
        img.style.left = (h.x - h.size / 2) + 'px';
        img.style.top = (h.y - h.size / 2) + 'px';
        img.style.animationDelay = (i * 0.22) + 's';
        el.hearts.appendChild(img);
      });
    }
  };

  ResultScreen.prototype._bubble = function (el, file) {
    if (file) { el.src = this.ch.dir + file; el.hidden = false; }
    else { el.hidden = true; el.removeAttribute('src'); }
  };

  /* 상태 전환: 'intro' | 'eating' | 'result' */
  ResultScreen.prototype.setState = function (name) {
    var ch = this.ch, el = this.el, d = ch.dir;
    var s = name === 'intro' ? ch.intro : name === 'eating' ? ch.eating : ch.results[this.data.scoreKey];
    this.state = name;
    this.stage.dataset.state = name;

    this._updateCheeks({ dudu: s.dudu, target: s.target });     // 볼 상태 정리 (임시 포즈 해제) 후
    this.animators.dudu.setPose(s.dudu);                       // 단계 포즈로 즉시 교체 → Idle 움직임 계속
    this.animators.target.setPose(s.target);
    this._releasePast(name);

    if (name === 'intro') {
      this.introStep = 0;                              // 0: 두두 말풍선만 → 1: 사도 말풍선 추가
      this._bubble(el.duduBubble, ch.intro.duduBubble);
      this._bubble(el.targetBubble, null);
    } else if (name === 'eating') {
      this._bubble(el.duduBubble, null);            // 먹는 중: 말풍선 절대 표시 안 함
      this._bubble(el.targetBubble, null);
    } else {
      this._bubble(el.duduBubble, null);
      this._bubble(el.targetBubble, s.bubble);
      el.retry.disabled = false;
      if (el.card) el.card.disabled = false;
      this._revealScore();
    }
    document.dispatchEvent(new CustomEvent('result:state', { detail: { state: name, scoreKey: this.data.scoreKey } }));
  };

  /* 지난 단계의 캐릭터 애니메이션을 메모리에서 내려놓음 (모바일 메모리 부족으로 탭이 종료되는 문제 대응)
     지금 단계 · 이후 단계 · 볼 늘리기 포즈만 남김. 화면에 보이는 것은 바뀌지 않음 */
  ResultScreen.prototype._releasePast = function (name) {
    var ch = this.ch, r = ch.results[this.data.scoreKey];
    var keep = { dudu: ['cheekHolding', 'cheekAfter', r.dudu], target: ['cheekHolding', 'cheekAfter', r.target] };
    if (name !== 'result') { keep.dudu.push(ch.eating.dudu); keep.target.push(ch.eating.target); }
    if (name === 'intro') { keep.dudu.push(ch.intro.dudu); keep.target.push(ch.intro.target); }
    this.animators.dudu.release(keep.dudu);
    this.animators.target.release(keep.target);
  };

  /* 점수 발표: 하트 오브젝트가 먼저 톡 → 숫자들이 겹쳐 가며 빠르게 바뀌다 점점 느려져 결과 점수에서 멈춤 */
  ResultScreen.prototype._revealScore = function () {
    var self = this, R = Result.SCORE_REVEAL, final = String(this.data.scoreKey);
    var nums = this.scoreNums, panel = this.el.panel;
    (this._numTimers || []).forEach(clearTimeout);
    this._numTimers = [];
    Object.keys(nums).forEach(function (k) { nums[k].classList.remove('is-on', 'is-final'); });
    panel.classList.remove('is-landed');

    function show(k, isFinal) {
      Object.keys(nums).forEach(function (n) { if (n !== k) nums[n].classList.remove('is-on'); });   // 이전 숫자는 페이드아웃 (겹침)
      nums[k].classList.add('is-on');
      if (isFinal) { nums[k].classList.add('is-final'); panel.classList.add('is-landed'); }
    }

    if (this.reduceMotion.matches) { show(final, true); return; }

    // 결과 점수에서 끝나도록 순서를 거꾸로 채움: … → 결과 바로 앞 → 결과
    var order = R.order.map(String), fi = order.indexOf(final), seq = [];
    for (var i = R.spins; i >= 1; i--) seq.push(order[((fi - i) % order.length + order.length) % order.length]);
    seq.push(final);

    // 간격: 처음 빠르게 → 끝으로 갈수록 느리게 (ease-in). 간격 합 = spinMs 가 되도록 비율 조절
    var gaps = [];
    for (var g = 0; g < seq.length - 1; g++) {
      var p = g / Math.max(1, seq.length - 2);
      gaps.push(R.firstGap + (R.lastGap - R.firstGap) * p * p);
    }
    var sum = gaps.reduce(function (a, b) { return a + b; }, 0) || 1;
    var t = R.heartMs;
    seq.forEach(function (k, i) {
      var last = i === seq.length - 1;
      self._numTimers.push(setTimeout(function () { show(k, last); }, t));
      if (!last) t += gaps[i] / sum * R.spinMs;
    });
  };

  /* 클릭으로 진행:
     intro(두두 말풍선) → 클릭 → intro(+사도 말풍선) → 클릭 → eating → 클릭 → result */
  ResultScreen.prototype.advance = function () {
    var now = performance.now();
    if (this.leaving || now - (this.lastInputAt || -Infinity) < CFG.inputCooldown) return;
    if (this._cheekBusy()) return;                   // 볼을 끌고 있거나 막 놓은 직후
    if (this.state === 'intro' && this.introStep === 0) {
      this.introStep = 1;
      this._bubble(this.el.duduBubble, null);        // 사도 대사가 나오면 두두 말풍선은 사라짐
      this._bubble(this.el.targetBubble, this.ch.intro.targetBubble);
    } else if (this.state === 'intro') {
      this._toEating();
    } else {
      return;                                        // 먹는 중: 자동 진행 / 점수 발표 이후: 다시하기 버튼만
    }
    this.lastInputAt = now;
  };

  /* 먹는 중: 진행 바 0 → 100% (로딩 화면과 같은 0.8초, 점수 화면 이미지를 다 받기 전엔 100% 안 됨)
     → 도착 · 0.3초 유지 → 자동으로 점수 발표 */
  ResultScreen.prototype._toEating = function () {
    var self = this;
    this.setState('eating');
    this.eatingProgress.run().then(function () {
      if (self.state === 'eating') self.setState('result');
    });
  };

  /* ---------- 볼 늘리기 (오프닝·케이크 화면의 CheekInteraction 재사용) ----------
     잡으면 animator 의 cheekHolding, 놓으면 cheekAfter 포즈 → 끝나면 단계 포즈로 복귀 */
  ResultScreen.prototype._setupCheeks = function () {
    var self = this, cheekCfg = Opening.CONFIG.cheek;
    this.cheeks = [
      { key: 'dudu', data: Result.DUDU.cheek, layer: document.getElementById('duduCheek') },
      { key: 'target', data: this.ch.cheek, layer: document.getElementById('targetCheek') }
    ].filter(function (c) { return c.data && c.layer; }).map(function (c) {
      c.interaction = new Opening.CheekInteraction({
        layer: c.layer, stage: self.stage, animator: self.animators[c.key],
        dragThreshold: cheekCfg.dragThreshold, afterDuration: cheekCfg.afterDuration
      });
      return c;
    });
  };

  /* 포즈가 바뀔 때: 진행 중인 볼 상태 정리 + 잡기 영역을 그 포즈의 얼굴로 */
  ResultScreen.prototype._updateCheeks = function (poseKeys) {
    (this.cheeks || []).forEach(function (c) {
      var d = c.data;
      c.interaction.reset();
      c.interaction.setArea(d.areas ? d.areas[poseKeys[c.key]] : d.area);
      c.interaction.setEnabled(true);
    });
  };

  ResultScreen.prototype._cheekBusy = function () {
    return (this.cheeks || []).some(function (c) { return c.interaction.state !== 'idle'; });
  };

  /* 처음부터 시작 + 클릭 · 키(Enter/Space) 입력 연결 */
  ResultScreen.prototype.play = function () {
    var self = this;
    this.setState('intro');
    this.lastInputAt = performance.now();
    if (this._bound) return;
    this._bound = true;
    this.stage.parentElement.addEventListener('click', function (e) {   // 레터박스 클릭도 포함
      if (e.target.closest && e.target.closest('.result-btn')) return;   // 버튼 클릭은 진행으로 치지 않음
      self.advance();
    });
    document.addEventListener('keydown', function (e) {
      if (e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return;
      if (document.activeElement && document.activeElement.closest && document.activeElement.closest('.result-btn, .card-preview')) return;
      e.preventDefault();
      self.advance();
    });
  };

  ResultScreen.prototype.retry = function () {
    if (this.leaving || this.state !== 'result') return;     // 중복 클릭 방지
    this.leaving = true;
    this.el.retry.classList.add('is-pressed');
    document.dispatchEvent(new CustomEvent('result:retry', { detail: { result: this.data } }));
    var data = this.data;
    setTimeout(function () {
      if (typeof Result.onRetry === 'function') { Result.onRetry(data); return; }
      GameState.reset();
      window.location.href = CFG.retryUrl;
    }, 120);
  };

  /* 단계별 로딩: 도입 화면(배경·탁자·케이크·말풍선·도입 포즈)만 준비되면 시작 */
  ResultScreen.prototype.prepareIntro = function () {
    var ch = this.ch;
    return Promise.all([
      StageFit.preload(Result.introUrls(ch).concat(this.cakeUrls)),
      this.animators.dudu.prepare([ch.intro.dudu]),
      this.animators.target.prepare([ch.intro.target])
    ]);
  };

  /* 도입을 보는 동안: 볼 포즈 · 먹는 중 · 점수 발표에 쓸 것만 뒤에서 (다른 점수의 표정은 받지 않음) */
  ResultScreen.prototype.prepareLater = function () {
    var ch = this.ch, r = ch.results[this.data.scoreKey];
    StageFit.preload(Result.laterUrls(ch, this.data.scoreKey));
    this.animators.dudu.prepare(['cheekHolding', 'cheekAfter', ch.eating.dudu, r.dudu]);
    this.animators.target.prepare(['cheekHolding', 'cheekAfter', ch.eating.target, r.target]);
  };

  /* 점수 발표 때 보일 두두·사도 포즈 이미지 주소 */
  ResultScreen.prototype.scorePoseUrls = function () {
    var r = this.ch.results[this.data.scoreKey];
    return this.animators.dudu.urlsFor([r.dudu]).concat(this.animators.target.urlsFor([r.target]));
  };

  Result.ResultScreen = ResultScreen;

  /* 확인용: ?score=90 / ?score=MAX / ?target=amelia */
  function readOverrides(data) {
    var q = new URLSearchParams(window.location.search);
    if (q.get('target')) data.target = q.get('target');
    if (q.get('score')) {
      var s = q.get('score').toUpperCase();
      data.isMax = s === 'MAX';
      data.score = data.isMax ? 'MAX' : Number(s);
    }
    return data;
  }

  /* 선택값 확인: 빠지거나 잘못된 값이 있으면 그 단계 화면 주소, 모두 있으면 null
     (저장값이 사라진 채 결과 화면이 열려 '아멜리아 60점 + 빈 케이크'가 되는 것 방지. 장식 화면의 확인과 같은 방식) */
  function missingStepUrl(state) {
    var C = global.Cake || {};
    var has = function (list, id) { return (list || []).some(function (x) { return x.id === id; }); };
    if (!Result.characters[state.selectedCharacterId]) return 'select.html';
    if (!has(C.creams, state.selectedCreamId)) return 'cream.html';
    if (!(C.findTopping ? C.findTopping(state.selectedToppingId) : has(C.toppings, state.selectedToppingId))) return 'topping.html';
    if (!has(C.decorations, state.selectedDecorationId)) return 'decoration.html';
    return null;
  }

  /* 부트스트랩 */
  document.addEventListener('DOMContentLoaded', function () {
    // 확인용 주소 옵션(?score · ?target)이 없을 때만 선택값 확인
    var q = new URLSearchParams(window.location.search);
    if (!q.get('score') && !q.get('target')) {
      var back = missingStepUrl(GameState.get());
      if (back) {
        console.warn('[result] 선택값이 없거나 잘못됨 →', back, '로 이동');
        window.location.replace(back);
        return;
      }
    }

    var stage = document.getElementById('stage');
    StageFit.init({ stage: stage, fitMode: CFG.fitMode });
    stage.addEventListener('dragstart', function (e) { e.preventDefault(); });

    var screen = Result.screen = new ResultScreen(stage, readOverrides(Result.fromGameState()));
    screen.setState('intro');                       // 첫 그림을 먼저 정해 두고 이미지 로딩
    StageFit.whenReady(function () { return screen.prepareIntro(); }, CFG.readyTimeout).then(function () {
      stage.classList.add('is-ready');
      screen.play();
      screen.prepareLater();
    });

    // 뒤로 가기(bfcache) 복원 시 처음부터 다시 재생
    window.addEventListener('pageshow', function (e) { if (e.persisted) window.location.reload(); });
  });
})(window);
