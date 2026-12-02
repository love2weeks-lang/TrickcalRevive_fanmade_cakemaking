/* =========================================================
   사운드 — 게임 전체 BGM 1개 + 재료 선택 효과음 1개 + 우측 상단 ON/OFF 버튼

   BGM 이 화면 전환에도 끊기지 않는 구조
   - index.html 은 '틀' 문서: 여기서만 BGM 을 재생 (<script ... data-role="host">)
   - 게임 화면들은 틀 안의 iframe 에서 바뀜 → 틀 문서가 그대로라 BGM 이 처음부터 끝까지 이어짐
   - 각 화면의 이 스크립트는 틀의 엔진(window.parent.SoundHost)을 그대로 사용 (오디오 1벌만 존재)
   - 화면을 틀 없이 단독으로 열면: 그 화면 안에 엔진을 만들고, 재생 위치를 sessionStorage 에
     저장했다가 다음 화면에서 이어 재생 (예전 방식, 예비용)

   자동재생
   - GAME START 클릭 안에서 재생 시작 → 이후로는 계속 재생 중이라 다시 허락받을 필요 없음
   - 막힌 경우(새로고침 직후 등)에는 우회하지 않고, 화면의 첫 터치·클릭 때 재생

   음량은 Web Audio GainNode 로 조절 (iPhone 은 <audio>.volume 을 무시함). 쓸 수 없으면 .volume
   오디오를 못 받거나 재생이 실패해도 게임 진행에는 영향 없음 (모든 호출이 조용히 실패)

   화면에서 쓰는 것
     Sound.startBgm()      : GAME START 클릭 시 (사용자 조작 안에서 호출)
     Sound.prepareSelect() : 케이크 화면 표시 후 효과음(23KB)만 받아 둠 (한 번 받으면 계속 재사용)
     Sound.playSelect()    : 재료를 직접 클릭·터치해 선택이 바뀌었을 때
   ========================================================= */
(function (global) {
  'use strict';

  if (global.Sound || global.SoundHost) return;   // 중복 실행 방지

  var CONFIG = {
    bgmSrc: 'assets/audio/bgm_christmas.mp3',      // 상대 경로 → GitHub Pages 하위 폴더에서도 동작
    sfxSrc: 'assets/audio/sfx_select.mp3',
    bgmVolume: 0.3,
    sfxVolume: 0.5,
    mutedKey: 'dudu.sound.muted',                  // localStorage: 음소거 설정 (다음 방문에도 유지)
    bgmKey: 'dudu.bgm'                             // sessionStorage: { started, time } — 새로고침·단독 화면 이어 듣기
  };

  function read(storage, key) {
    try { return global[storage].getItem(key); } catch (e) { return null; }
  }
  function write(storage, key, value) {
    try { global[storage].setItem(key, value); } catch (e) { /* 개인정보 보호 모드 등: 저장만 생략 */ }
  }
  function readSaved() {
    try { return JSON.parse(read('sessionStorage', CONFIG.bgmKey)) || {}; } catch (e) { return {}; }
  }

  /* =========================================================
     엔진: BGM <audio> 1개 + 효과음 버퍼 1개 + AudioContext 1개
     waitForStart: true 면 GAME START(startBgm) 전에는 BGM 을 받지도 틀지도 않음
     ========================================================= */
  function createEngine(waitForStart) {
    var saved = readSaved();
    var muted = read('localStorage', CONFIG.mutedKey) === '1';
    var bgmWanted = !waitForStart || !!saved.started;
    var listeners = [];                              // 상태가 바뀌면 알릴 버튼들

    /* ---------- Web Audio ---------- */
    var Ctx = global.AudioContext || global.webkitAudioContext;
    var ctx = null, bgmGain = null, sfxGain = null;
    function context() {
      if (ctx || !Ctx) return ctx;
      try {
        ctx = new Ctx();
        sfxGain = ctx.createGain();
        sfxGain.gain.value = CONFIG.sfxVolume;
        sfxGain.connect(ctx.destination);
      } catch (e) { ctx = null; }
      return ctx;
    }
    function resumeContext() {
      if (ctx && ctx.state !== 'running' && ctx.resume) return ctx.resume().catch(function () {});
      return Promise.resolve();
    }

    /* ---------- BGM (필요해질 때 생성, 미리 받지 않음) ---------- */
    var bgm = null, pendingSeek = saved.time || 0;
    function bgmElement() {
      if (bgm) return bgm;
      bgm = new Audio();
      bgm.loop = true;                               // 끝나면 처음으로 (무한 반복)
      bgm.preload = 'none';
      bgm.src = CONFIG.bgmSrc;
      var c = context();
      if (c) {
        try {
          bgmGain = c.createGain();
          bgmGain.gain.value = CONFIG.bgmVolume;
          c.createMediaElementSource(bgm).connect(bgmGain);
          bgmGain.connect(c.destination);
        } catch (e) { bgmGain = null; }
      }
      if (!bgmGain) bgm.volume = CONFIG.bgmVolume;
      bgm.addEventListener('loadedmetadata', function () {   // 저장된 위치로 (길이를 안 뒤에만 이동 가능)
        if (pendingSeek && isFinite(bgm.duration) && bgm.duration > 0) {
          try { bgm.currentTime = pendingSeek % bgm.duration; } catch (e) {}
        }
        pendingSeek = 0;
      });
      bgm.addEventListener('error', function () { stopListening(); }); // 파일 오류: 조용히 포기
      return bgm;
    }
    function isPlaying() {
      return !!bgm && !bgm.paused && (!bgmGain || ctx.state === 'running');
    }

    function tryPlay() {
      if (muted || !bgmWanted) return;
      var el = bgmElement();
      if (el.error) return;
      if (isPlaying()) { stopListening(); return; }  // 이미 재생 중: 다시 시작하지 않음
      resumeContext();
      var p;
      try { p = el.play(); } catch (e) { p = Promise.reject(e); }
      Promise.resolve(p).then(function () {
        return resumeContext();
      }).then(function () {
        if (isPlaying()) stopListening(); else listen();
      }, function () { listen(); });
    }

    /* 자동재생이 막혔을 때: 등록된 문서(틀 + 지금 화면)의 첫 터치·클릭에서 다시 시도 */
    var GESTURES = ['pointerup', 'touchend', 'click', 'keydown'], docs = [global.document], listening = false;
    function onGesture() { tryPlay(); }
    function setDocListeners(doc, on) {
      GESTURES.forEach(function (t) {
        try { doc[on ? 'addEventListener' : 'removeEventListener'](t, onGesture, true); } catch (e) {}
      });
    }
    function listen() {
      if (listening || muted) return;
      listening = true;
      docs.forEach(function (d) { setDocListeners(d, true); });
    }
    function stopListening() {
      if (!listening) return;
      listening = false;
      docs.forEach(function (d) { setDocListeners(d, false); });
    }

    function savePosition() {
      var time = saved.time || 0;
      if (bgm) time = pendingSeek || bgm.currentTime || time;
      saved = { started: bgmWanted, time: time };
      write('sessionStorage', CONFIG.bgmKey, JSON.stringify(saved));
    }

    /* 이 엔진이 있는 문서를 떠날 때 (틀이면 사이트를 떠날 때 · 단독 화면이면 화면 이동 때) */
    global.addEventListener('pagehide', function () {
      savePosition();
      if (bgm) bgm.pause();
      stopListening();
    });
    global.addEventListener('pageshow', function (e) {
      if (!e.persisted) return;                      // 뒤로 가기 캐시로 돌아옴: 저장 위치 · 설정 다시 반영
      saved = readSaved();
      muted = read('localStorage', CONFIG.mutedKey) === '1';
      bgmWanted = !waitForStart || !!saved.started;
      if (bgm && saved.time && isFinite(bgm.duration)) {
        try { bgm.currentTime = saved.time % bgm.duration; } catch (err) {}
      }
      notify();
      tryPlay();
    });

    /* ---------- 효과음: 파일 1개를 한 번 받아 재사용 ---------- */
    var sfxBuffer = null, sfxLoading = null, sfxSource = null, sfxEl = null;
    function prepareSelect() {
      if (sfxLoading) return sfxLoading;
      var c = context();
      if (c && global.fetch) {
        sfxLoading = global.fetch(CONFIG.sfxSrc).then(function (r) {
          if (!r.ok) throw new Error(r.status);
          return r.arrayBuffer();
        }).then(function (data) {
          return new Promise(function (resolve, reject) {   // 구형 Safari 는 콜백 방식만 지원
            var p = c.decodeAudioData(data, resolve, reject);
            if (p && p.then) p.then(resolve, reject);
          });
        }).then(function (buffer) { sfxBuffer = buffer; }).catch(function () { useElementSfx(); });
      } else {
        sfxLoading = Promise.resolve();
        useElementSfx();
      }
      return sfxLoading;
    }
    function useElementSfx() {                       // Web Audio 를 못 쓸 때: <audio> 1개 재사용
      if (sfxEl) return;
      sfxEl = new Audio(CONFIG.sfxSrc);
      sfxEl.preload = 'auto';
      sfxEl.volume = CONFIG.sfxVolume;
    }
    function playSelect() {
      if (muted) return;
      if (!sfxLoading) prepareSelect();
      if (sfxBuffer && ctx) {
        resumeContext();
        if (sfxSource) { try { sfxSource.stop(); } catch (e) {} }   // 연속 클릭: 앞 소리를 끊고 하나만
        var src = ctx.createBufferSource();
        src.buffer = sfxBuffer;
        src.connect(sfxGain);
        src.onended = function () { if (sfxSource === src) sfxSource = null; src.disconnect(); };
        src.start(0);
        sfxSource = src;
      } else if (sfxEl) {
        try { sfxEl.currentTime = 0; } catch (e) {}
        var p = sfxEl.play();
        if (p && p.catch) p.catch(function () {});
      }
    }

    function notify() {
      listeners.forEach(function (fn) { try { fn(muted); } catch (e) {} });
    }
    function setMuted(value) {
      muted = !!value;
      write('localStorage', CONFIG.mutedKey, muted ? '1' : '0');
      if (muted) {
        if (bgm) bgm.pause();
        if (sfxSource) { try { sfxSource.stop(); } catch (e) {} }
        stopListening();
      } else {
        tryPlay();                                   // 버튼 클릭 자체가 사용자 조작 → 바로 재생 가능
      }
      notify();
    }

    return {
      startBgm: function () {                        // GAME START (사용자 클릭 안에서 호출)
        bgmWanted = true;
        savePosition();
        tryPlay();                                   // 이미 재생 중이면 그대로 (처음부터 다시 시작하지 않음)
      },
      tryPlay: tryPlay,
      prepareSelect: prepareSelect,
      playSelect: playSelect,
      isMuted: function () { return muted; },
      setMuted: setMuted,
      /* 화면(iframe) 문서 등록: 자동재생이 막혔을 때 그 화면의 터치로 재생 · 음소거 상태를 버튼에 알림 */
      attach: function (doc, onChange) {
        if (docs.indexOf(doc) < 0) { docs.push(doc); if (listening) setDocListeners(doc, true); }
        if (onChange && listeners.indexOf(onChange) < 0) listeners.push(onChange);
      },
      detach: function (doc, onChange) {
        var i = docs.indexOf(doc);
        if (i >= 0) { setDocListeners(doc, false); docs.splice(i, 1); }
        i = listeners.indexOf(onChange);
        if (i >= 0) listeners.splice(i, 1);
      },
      state: function () {                           // 확인용 (재생 중 여부 · 위치)
        return { playing: isPlaying(), time: bgm ? bgm.currentTime : null, muted: muted,
                 context: ctx ? ctx.state : 'none', waitingForTap: listening, sfxReady: !!(sfxBuffer || sfxEl) };
      }
    };
  }

  var script = document.currentScript;

  /* ---------- 틀(index.html): 엔진만 만들고 끝 (버튼은 각 화면에) ---------- */
  if (script && script.getAttribute('data-role') === 'host') {
    var nested = false;
    try { nested = global.parent !== global && !!global.parent.SoundHost; } catch (e) {}
    if (!nested) global.SoundHost = createEngine(true);   // GAME START 전에는 BGM 없음
    return;
  }

  /* ---------- 게임 화면: 틀 안이면 틀의 엔진, 아니면 이 화면용 엔진 ---------- */
  var engine = null, inShell = false;
  try {
    if (global.parent !== global && global.parent.SoundHost) { engine = global.parent.SoundHost; inShell = true; }
  } catch (e) { engine = null; }
  if (!engine) engine = createEngine(!!(script && script.getAttribute('data-bgm') === 'after-start'));

  /* ---------- ON/OFF 버튼 (우측 상단, .stage 안 → 1920×1080 기준으로 함께 확대·축소) ---------- */
  var button = null;
  var ICON_ON = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M9 19h7l10-8v26l-10-8H9z" fill="currentColor"/>' +
    '<path d="M31 18.5a8 8 0 0 1 0 11M35.5 14a14 14 0 0 1 0 20" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>';
  var ICON_OFF = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M9 19h7l10-8v26l-10-8H9z" fill="currentColor"/>' +
    '<path d="M32 19l10 10M42 19L32 29" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>';

  function updateButton(muted) {
    if (!button) return;
    button.innerHTML = muted ? ICON_OFF : ICON_ON;
    button.classList.toggle('is-muted', muted);
    button.setAttribute('aria-pressed', String(!muted));
    button.setAttribute('aria-label', muted ? '소리 켜기' : '소리 끄기');
  }
  function mountButton() {
    var stage = document.getElementById('stage');
    if (!stage || button) return;
    button = document.createElement('button');
    button.type = 'button';
    button.className = 'sound-btn';
    button.addEventListener('click', function (e) {
      e.stopPropagation();                           // 결과 화면 '클릭하면 다음'·대사 넘김과 겹치지 않도록
      engine.setMuted(!engine.isMuted());
    });
    ['pointerdown', 'pointerup', 'mousedown', 'touchstart', 'touchend', 'keydown'].forEach(function (t) {
      button.addEventListener(t, function (e) { e.stopPropagation(); });
    });
    updateButton(engine.isMuted());
    stage.appendChild(button);
  }

  // 틀 엔진에 이 화면 등록 (화면을 떠나면 해제 → 사라진 화면을 붙잡고 있지 않음)
  engine.attach(document, updateButton);
  global.addEventListener('pagehide', function () { engine.detach(document, updateButton); });
  global.addEventListener('pageshow', function (e) {
    if (e.persisted) { engine.attach(document, updateButton); updateButton(engine.isMuted()); }
  });

  function boot() { mountButton(); engine.tryPlay(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  global.Sound = {
    CONFIG: CONFIG,
    inShell: inShell,
    startBgm: function () { engine.startBgm(); },
    prepareSelect: function () { return engine.prepareSelect(); },
    playSelect: function () { engine.playSelect(); },
    isMuted: function () { return engine.isMuted(); },
    setMuted: function (v) { engine.setMuted(v); },
    state: function () { return engine.state(); }
  };
})(window);
