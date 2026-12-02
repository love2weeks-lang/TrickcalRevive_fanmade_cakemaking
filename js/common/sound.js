/* =========================================================
   사운드 — 게임 전체 BGM 1개 + 재료 선택 효과음 1개 + 우측 상단 ON/OFF 버튼
   - 페이지마다 이 스크립트가 하나씩만 실행 (BGM <audio> 1개, 효과음 버퍼 1개)
   - 여러 HTML 페이지라 이동하면 소리가 끊김 → 재생 위치를 sessionStorage 에 저장하고
     다음 페이지에서 그 위치부터 이어서 재생 (처음부터 다시 시작하지 않음)
   - 자동재생이 막힌 브라우저(iPhone Safari 등)는 우회하지 않고, 그 페이지의 첫 터치·클릭 때 재생
   - 음량은 Web Audio GainNode 로 조절 (iPhone 은 <audio>.volume 을 무시함). 쓸 수 없으면 .volume
   - 오디오를 못 받거나 재생이 실패해도 게임 진행에는 영향 없음 (모든 호출이 조용히 실패)
   사용: <script src="js/common/sound.js" data-bgm="after-start"> — 메인화면만. GAME START 전에는 BGM 없음
         Sound.startBgm()     : GAME START 클릭 시 (사용자 조작 안에서 호출)
         Sound.prepareSelect(): 케이크 화면 표시 후 효과음(23KB)만 미리 받음
         Sound.playSelect()   : 재료를 직접 클릭·터치해 선택이 바뀌었을 때
   ========================================================= */
(function (global) {
  'use strict';

  if (global.Sound) return;                        // 중복 실행 방지

  var CONFIG = {
    bgmSrc: 'assets/audio/bgm_christmas.mp3',      // 상대 경로 → GitHub Pages 하위 폴더에서도 동작
    sfxSrc: 'assets/audio/sfx_select.mp3',
    bgmVolume: 0.3,
    sfxVolume: 0.5,
    mutedKey: 'dudu.sound.muted',                  // localStorage: 음소거 설정 (다음 방문에도 유지)
    bgmKey: 'dudu.bgm'                             // sessionStorage: { started, time } — 이 탭에서의 이어 듣기
  };

  function read(storage, key) {
    try { return global[storage].getItem(key); } catch (e) { return null; }
  }
  function write(storage, key, value) {
    try { global[storage].setItem(key, value); } catch (e) { /* 개인정보 보호 모드 등: 저장만 생략 */ }
  }

  var script = document.currentScript;
  var waitForStart = !!(script && script.getAttribute('data-bgm') === 'after-start');

  var saved = {};
  try { saved = JSON.parse(read('sessionStorage', CONFIG.bgmKey)) || {}; } catch (e) { saved = {}; }
  var muted = read('localStorage', CONFIG.mutedKey) === '1';
  var bgmWanted = !waitForStart || !!saved.started; // 메인화면은 GAME START 후(또는 이미 시작한 게임으로 돌아왔을 때)만

  /* ---------- Web Audio (음량 조절 · 효과음 지연 최소화) ---------- */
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
    if (ctx && ctx.state !== 'running' && ctx.resume) {
      return ctx.resume().catch(function () {});
    }
    return Promise.resolve();
  }

  /* ---------- BGM: HTMLAudioElement 1개 (필요해질 때 생성, 미리 받지 않음) ---------- */
  var bgm = null, pendingSeek = saved.time || 0;
  function bgmElement() {
    if (bgm) return bgm;
    bgm = new Audio();
    bgm.loop = true;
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
    // 이전 페이지에서 듣던 위치로 (길이를 안 뒤에만 이동 가능)
    bgm.addEventListener('loadedmetadata', function () {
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

  /* 재생 시도. 자동재생이 막히면 첫 터치·클릭 때 다시 시도 */
  function tryPlay() {
    if (muted || !bgmWanted) return;
    var el = bgmElement();
    if (el.error) return;
    resumeContext();
    var p;
    try { p = el.play(); } catch (e) { p = Promise.reject(e); }
    Promise.resolve(p).then(function () {
      return resumeContext();
    }).then(function () {
      if (isPlaying()) stopListening(); else listen();
    }, function () { listen(); });
  }

  var gestureEvents = ['pointerup', 'touchend', 'click', 'keydown'], listening = false;
  function onGesture() { tryPlay(); }
  function listen() {
    if (listening || muted) return;
    listening = true;
    gestureEvents.forEach(function (t) { document.addEventListener(t, onGesture, true); });
  }
  function stopListening() {
    if (!listening) return;
    listening = false;
    gestureEvents.forEach(function (t) { document.removeEventListener(t, onGesture, true); });
  }

  function savePosition() {
    var time = bgm && bgm.currentTime ? bgm.currentTime : (saved.time || 0);
    if (bgm && pendingSeek) time = pendingSeek;    // 아직 이전 위치로 이동하기 전이면 그 위치 유지
    write('sessionStorage', CONFIG.bgmKey, JSON.stringify({ started: bgmWanted, time: time }));
  }

  /* 페이지를 떠날 때: 위치 저장 후 정지 (뒤로 가기 캐시로 돌아와도 두 곡이 겹치지 않음) */
  global.addEventListener('pagehide', function () {
    savePosition();
    if (bgm) bgm.pause();
    stopListening();
  });
  global.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    try { saved = JSON.parse(read('sessionStorage', CONFIG.bgmKey)) || {}; } catch (err) { saved = {}; }
    muted = read('localStorage', CONFIG.mutedKey) === '1';
    bgmWanted = !waitForStart || !!saved.started;
    if (bgm && saved.time && isFinite(bgm.duration)) {
      try { bgm.currentTime = saved.time % bgm.duration; } catch (err) {}
    }
    updateButton();
    tryPlay();
  });

  /* ---------- 효과음: 파일 1개를 한 번 받아 재사용 ---------- */
  var sfxBuffer = null, sfxLoading = null, sfxSource = null, sfxEl = null;
  function prepareSelect() {
    if (sfxLoading) return sfxLoading;
    var c = context();
    if (c && global.fetch) {
      sfxLoading = fetch(CONFIG.sfxSrc).then(function (r) {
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
  function useElementSfx() {                          // Web Audio 를 못 쓸 때: <audio> 1개 재사용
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
      if (sfxSource) { try { sfxSource.stop(); } catch (e) {} }  // 연속 클릭: 앞 소리를 끊고 하나만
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

  /* ---------- ON/OFF 버튼 (우측 상단, .stage 안 → 1920×1080 기준으로 함께 확대·축소) ---------- */
  var button = null;
  var ICON_ON = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M9 19h7l10-8v26l-10-8H9z" fill="currentColor"/>' +
    '<path d="M31 18.5a8 8 0 0 1 0 11M35.5 14a14 14 0 0 1 0 20" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>';
  var ICON_OFF = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M9 19h7l10-8v26l-10-8H9z" fill="currentColor"/>' +
    '<path d="M32 19l10 10M42 19L32 29" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>';

  function updateButton() {
    if (!button) return;
    button.innerHTML = muted ? ICON_OFF : ICON_ON;
    button.classList.toggle('is-muted', muted);
    button.setAttribute('aria-pressed', String(!muted));
    button.setAttribute('aria-label', muted ? '소리 켜기' : '소리 끄기');
  }
  function setMuted(value) {
    muted = !!value;
    write('localStorage', CONFIG.mutedKey, muted ? '1' : '0');
    if (muted) {
      if (bgm) bgm.pause();
      if (sfxSource) { try { sfxSource.stop(); } catch (e) {} }
      stopListening();
    } else {
      tryPlay();                                    // 버튼 클릭 자체가 사용자 조작 → 바로 재생 가능
    }
    updateButton();
  }
  function mountButton() {
    var stage = document.getElementById('stage');
    if (!stage || button) return;
    button = document.createElement('button');
    button.type = 'button';
    button.className = 'sound-btn';
    button.addEventListener('click', function (e) {
      e.stopPropagation();                          // 결과 화면 '클릭하면 다음'·대사 넘김과 겹치지 않도록
      setMuted(!muted);
    });
    ['pointerdown', 'pointerup', 'mousedown', 'touchstart', 'touchend'].forEach(function (t) {
      button.addEventListener(t, function (e) { e.stopPropagation(); });
    });
    button.addEventListener('keydown', function (e) { e.stopPropagation(); });
    updateButton();
    stage.appendChild(button);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { mountButton(); tryPlay(); });
  } else {
    mountButton();
    tryPlay();
  }

  global.Sound = {
    CONFIG: CONFIG,
    startBgm: function () {                         // GAME START (사용자 클릭 안에서 호출)
      bgmWanted = true;
      write('sessionStorage', CONFIG.bgmKey, JSON.stringify({ started: true, time: (bgm && bgm.currentTime) || saved.time || 0 }));
      tryPlay();
    },
    prepareSelect: prepareSelect,
    playSelect: playSelect,
    isMuted: function () { return muted; },
    state: function () {                            // 확인용 (재생 중 여부 · 위치)
      return { playing: isPlaying(), time: bgm ? bgm.currentTime : null, muted: muted,
               context: ctx ? ctx.state : 'none', waitingForTap: listening, sfxReady: !!(sfxBuffer || sfxEl) };
    },
    setMuted: setMuted
  };
})(window);
