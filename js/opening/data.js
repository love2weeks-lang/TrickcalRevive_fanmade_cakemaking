/* =========================================================
   오프닝 데이터 — 설정 / 포즈 이미지 매핑 / 장면 데이터
   좌표는 모두 1920×1080 캔버스 기준이며, 오프닝_01~06.jpg 시안에서 측정한 값입니다.
   ========================================================= */
(function (global) {
  'use strict';

  var Opening = global.Opening = global.Opening || {};
  var DIR = '@오프닝/';

  /* ---------- 애니메이션·진행 설정 ---------- */
  Opening.CONFIG = {
    fitMode: 'contain',          // StageFit 맞춤 방식 (메인화면과 동일)

    /* 캐릭터 2프레임 기본 모션 (포즈별 덮어쓰기: characterPoses[포즈].motion) */
    frameMotion: {
      cycle: 1600,               // A → B → A 한 바퀴(ms). 각 프레임 유지 = cycle / 2
      fade: 100                  // 프레임 전환(opacity) 시간(ms). 윤곽이 이중으로 보이면 50~80
    },
    /* 호흡 모션(캐릭터 컨테이너) 값은 css/opening.css 의 --breath-* 변수 */

    sceneDissolve: 260,          // 장면 전환: 현재 → 다음 캐릭터·대사창 디졸브(ms). 사라졌다 나타나지 않음
    introFade: 300,              // 첫 장면 등장 페이드(ms)
    inputCooldown: 250,          // 진행 입력 후 다음 입력을 받기까지 최소 간격(ms)
    readyTimeout: 4000,          // 리소스 로딩이 늦어도 이 시간이 지나면 시작

    cheek: {
      dragThreshold: 6,          // 이 거리(캔버스 px) 이상 끌어야 Holding 으로 전환
      afterDuration: 700         // 놓은 뒤 After 표정 유지 시간(ms) → 이후 장면 포즈 복귀
    },

    /* 오프닝 종료(마지막 대사 클릭 · SKIP) 후 이동할 화면
       → 로딩 화면(js/common/loading-screen.js)에서 다음 화면 이미지를 받은 뒤 이동. null 이면 이벤트만 발행 */
    nextScreenUrl: 'select.html'
  };

  /* ---------- 캐릭터 기준점 ----------
     모든 프레임은 이 점(캔버스 좌표)을 '하단 중앙' 기준으로 정렬합니다.
     = 시안 Scene 01 의 두두_일반_2 하단 중앙 */
  Opening.CHARACTER_ANCHOR = { x: 958, y: 936 };

  /* ---------- 포즈별 이미지 매핑 ----------
     frames : [Frame A(_1), Frame B(_2)]
       w, h   : 원본 PNG 크기 (변형 없이 그대로 사용)
       dx, dy : 기준점 대비 이 프레임의 하단 중앙 위치(px) — 프레임별 독립 보정값
                · x : 발(옷자락)과 얼굴(후드) 정렬값의 평균 → 좌우 흔들림 방지
                · y : 발 기준 → 바닥에 붙어 있고, 그림에 담긴 머리 끄덕임은 유지
     motion : 포즈별 전환 설정 (없으면 CONFIG.frameMotion)
              프레임 간 머리 위치 차이가 큰 포즈는 fade 를 짧게 해 이중 윤곽 방지
     cheekArea : 이 포즈일 때 볼을 잡을 수 있는 영역 (화면 왼쪽 볼 + 얼굴 왼쪽, 캔버스 좌표 타원) */
  function frame(file, w, h, dx, dy) {
    return { src: DIR + file, w: w, h: h, dx: dx, dy: dy };
  }

  Opening.characterPoses = {
    normal: {
      frames: [frame('두두_일반_1.webp', 874, 787,   6.5,   0), frame('두두_일반_2.webp', 898, 795,   0,   0)],
      motion: { fade: 70 },                     // 머리 위치 차이 약 11px (보간 애니메이션이 없을 때만 사용)
      /* 보간 Idle 애니메이션 (tools/pose_interpolate.py 로 생성, 1.8초·30fps 무한 루프)
         x, y, w, h = 캔버스 배치 (생성기가 출력한 값 그대로) */
      anim: { src: 'assets/anim/normal.webp', x: 485, y: 117, w: 946, h: 843 },
      cheekArea: { cx: 765, cy: 482, rx: 84, ry: 80 }
    },
    eating: {
      frames: [frame('두두_냠냠_1.webp', 887, 775,   6,    -6), frame('두두_냠냠_2.webp', 883, 777,   3.5, -7)],
      motion: { fade: 70 },                     // 약 12px
      anim: { src: 'assets/anim/eating.webp', x: 496, y: 128, w: 936, h: 826 },
      cheekArea: { cx: 765, cy: 470, rx: 84, ry: 78 }
    },
    sad: {
      frames: [frame('두두_슬픔_1.webp', 873, 763,   1.5, -19), frame('두두_슬픔_2.webp', 928, 767,  27, -18)],
      motion: { fade: 70 },                     // 약 11px
      anim: { src: 'assets/anim/sad.webp', x: 497, y: 127, w: 976, h: 815 },
      cheekArea: { cx: 765, cy: 468, rx: 84, ry: 78 }
    },
    happy: {
      frames: [frame('두두_행복_1.webp', 899, 752, -32.5, -34), frame('두두_행복_2.webp', 896, 745, -34, -35)],
      motion: { fade: 100 },
      anim: { src: 'assets/anim/happy.webp', x: 452, y: 126, w: 947, h: 800 },
      cheekArea: { cx: 750, cy: 448, rx: 84, ry: 78 }
    },
    joy: {
      frames: [frame('두두_기쁨_1.webp', 863, 747,  -1.5, -23), frame('두두_기쁨_2.webp', 869, 748,   1.5, -23)],
      motion: { fade: 80 },                     // 약 7px
      anim: { src: 'assets/anim/joy.webp', x: 501, y: 141, w: 917, h: 796 },
      cheekArea: { cx: 770, cy: 480, rx: 84, ry: 78 }
    },

    /* 볼 인터랙션 전용 (일반 포즈 기준으로 정렬)
       Holding: 발 기준 / After: 웅크린 자세라 얼굴(후드) 기준
       motion.still : 프레임 교체 없이 이 프레임 하나만 표시 (0 = _1, 1 = _2) */
    cheekHolding: {
      frames: [frame('두두_볼_holding_1.webp', 848, 787, -2,  2), frame('두두_볼_holding_2.webp', 845, 782, -3, 0)],
      motion: { still: 0 }                      // 볼을 잡아 늘린 동안: holding_1 한 장
    },
    cheekAfter: {
      frames: [frame('두두_볼_after_1.webp', 993, 774, 29.5, -7), frame('두두_볼_after_2.webp', 922, 771, -5, -7)],
      motion: { still: 0 }                      // 볼을 튕긴 직후: after_1 한 장
    }
  };

  /* reduced-motion 등 정지 상태에서 보여줄 대표 프레임 (시안과 동일한 _2) */
  Opening.STATIC_FRAME_INDEX = 1;

  /* ---------- 공통 레이아웃 ---------- */
  Opening.LAYOUT = {
    dialogue: { x: 211,  y: 673,  w: 1498, h: 352 },   // 6개 대사창 공통
    choice:   { x: 1250, y: 882,  w: 340,  h: 87 },    // Scene 05 선택 버튼
    skip:     { x: 1761, y: 1018, w: 133,  h: 61 }     // SKIP ▶ (오프닝_01.jpg 기준)
    /* 볼 잡기 영역은 포즈별 characterPoses[포즈].cheekArea */
  };

  /* ---------- 장면 데이터 ----------
     pose     : characterPoses 키
     dialogue : 대사창 PNG
     advance  : 'click'  → 대사창 클릭으로 다음 장면
                'choice' → 선택 버튼으로만 진행 (대사창 클릭 무시)
                'end'    → 대사창 클릭 시 오프닝 종료
     cheek    : 볼 인터랙션 활성 여부 (영역은 포즈의 cheekArea) */
  Opening.openingScenes = [
    { id: 1, pose: 'normal', dialogue: DIR + '오프닝_01_자막.webp', advance: 'click',  cheek: true },
    { id: 2, pose: 'normal', dialogue: DIR + '오프닝_02_자막.webp', advance: 'click',  cheek: true },
    { id: 3, pose: 'eating', dialogue: DIR + '오프닝_03_자막.webp', advance: 'click',  cheek: true },
    { id: 4, pose: 'sad',    dialogue: DIR + '오프닝_04_자막.webp', advance: 'click',  cheek: true },
    { id: 5, pose: 'happy',  dialogue: DIR + '오프닝_05_자막.webp', advance: 'choice', cheek: true,
      choice: { off: DIR + 'BTN_OFF.webp', on: DIR + 'BTN_ON.webp', label: '다…당연하지!' } },
    { id: 6, pose: 'joy',    dialogue: DIR + '오프닝_06_자막.webp', advance: 'end',    cheek: true }
  ];

  /* 첫 화면에 바로 필요한 공통 이미지 (나머지는 opening-story.js 가 장면 순서대로 로딩) */
  Opening.ASSETS = { bg: DIR + 'BG.webp', skip: DIR + 'SKIP ▶.webp' };

  /* 오프닝에서 쓸 수 있는 모든 이미지 목록 (참고·점검용. 실제 로딩은 단계별) */
  Opening.allImageUrls = function () {
    var urls = [DIR + 'BG.webp', DIR + 'SKIP ▶.webp', DIR + 'BTN_OFF.webp', DIR + 'BTN_ON.webp'];
    Object.keys(Opening.characterPoses).forEach(function (k) {
      var p = Opening.characterPoses[k];
      p.frames.forEach(function (f) { urls.push(f.src); });
      if (p.anim) urls.push(p.anim.src);
    });
    Opening.openingScenes.forEach(function (s) { urls.push(s.dialogue); });
    return urls;
  };
})(window);
