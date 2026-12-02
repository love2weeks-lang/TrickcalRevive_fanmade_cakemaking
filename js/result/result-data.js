/* =========================================================
   결과 화면 데이터 — 사도별 리소스·포즈·대사·좌표 (1920×1080, 결과_<사도>_*.jpg 측정값)
   새 사도 추가: Result.characters 에 같은 모양의 항목 하나만 추가
     dir       : 리소스 폴더 (BG / 냠냠 / 탁자 / 말풍선 / 결과발표_하트 / 점수 숫자 / 버튼 / 하트 / 미니어처)
     files     : 폴더에 없는 공통 파일의 다른 경로 (선택)
     miniature : 먹는 중 진행 바 위 미니 캐릭터 (파일 + 0% 위치·크기)
     targetBubbleBox : 사도 말풍선 위치가 공통값과 다르면 지정 (선택)
     anchor · poses · anims : 사도 움직임 (CharacterAnimator, 보간 Idle WebP)
     layerTransform  : 사도 레이어 전체 transform (선택, 예: 다야 scale(1.05)). 있으면 poses·anims 는 변환 전 좌표
     intro     : 도입 장면 포즈 + 말풍선 2개
     eating    : 먹는 중 포즈 (말풍선 없음)
     results   : 점수(60~100, 'MAX')별 말풍선 · 두두 포즈 · 사도 포즈 · 하트 여부
     cheek     : 볼 잡기 영역 (holding / after 이미지는 poses.cheekHolding / cheekAfter)
   ========================================================= */
(function (global) {
  'use strict';

  var Result = global.Result = global.Result || {};

  Result.CONFIG = {
    fitMode: 'contain',
    inputCooldown: 350,     // 클릭 진행: 연속 클릭으로 단계가 건너뛰어지지 않도록 (ms)
    // 먹는 중 → 점수 발표: 진행 바가 100% 가 되면 자동 전환. 시간 값은 로딩 화면과 공유
    //   (js/common/loading-screen.js DEFAULTS: minDuration 0.8초 + 도착 후 유지 0.3초)
    retryUrl: 'main.html',    // 다시하기 → 메인 화면 (index.html 은 BGM 틀이라 화면 안에서는 main.html 로) (Result.onRetry 를 지정하면 그쪽이 우선)
    cakeOffset: { x: 0, y: 20 },   // 결과 화면 케이크 = 케이크 만들기 화면보다 20px 아래
    readyTimeout: 5000
  };

  /* 공통 레이아웃 (모든 사도 결과 화면이 같은 자리) */
  Result.LAYOUT = {
    table:       { x: 143,  y: 566, w: 1639, h: 514 },
    duduBubble:  { x: 56,   y: 110, w: 410,  h: 240 },
    targetBubble:{ x: 1501, y: 64,  w: 410,  h: 241 },
    panel:       { x: 12,   y: 12,  w: 406,  h: 368 },
    retryBtn:    { x: 1463, y: 813, w: 427,  h: 115 },
    cardBtn:     { x: 1463, y: 940, w: 427,  h: 115 },  // 결과 카드 저장 (카드 데이터가 있는 사도만, js/result/card-data.js)
    /* 먹는 중 진행 바 (결과_*_먹는중.jpg 측정값). 미니 캐릭터 위치·크기는 사도별 miniature */
    eating: {
      bar:  { x: 325, y: 923, w: 1275, h: 21 },
      text: { x: 859, y: 967, w: 207,  h: 34 }
    },
    /* 점수 발표: 하트 오브젝트 + 점수 숫자 (숫자마다 크기가 달라 각각 시안 위치) */
    scoreHeart: { x: 20, y: 21, w: 389, h: 351 },
    scoreNumbers: {
      60:  { x: 142, y: 119, w: 147, h: 132 },
      70:  { x: 145, y: 120, w: 141, h: 131 },
      80:  { x: 141, y: 119, w: 148, h: 131 },
      90:  { x: 141, y: 119, w: 148, h: 131 },
      100: { x: 118, y: 119, w: 196, h: 131 },
      MAX: { x: 91,  y: 112, w: 250, h: 130 }
    }
  };

  /* 점수 발표 연출 (하트 등장 → 숫자들이 빠르게 겹쳐 바뀌다 → 결과 점수에서 멈춤) */
  Result.SCORE_REVEAL = {
    heartMs: 380,          // 하트 오브젝트가 톡 튀어나오는 시간 (이후 숫자 시작)
    spinMs: 500,           // 숫자가 겹쳐 바뀌기 시작 → 결과 점수에 멈출 때까지 전체 시간
    spins: 7,              // 결과 점수 전까지 바뀌는 횟수
    firstGap: 1,           // 처음 간격 : 마지막 간격 비율 (빠르게 → 점점 느려지며 멈춤). 합이 spinMs 가 되도록 자동 조절
    lastGap: 3,
    order: [60, 70, 80, 90, 100, 'MAX']   // 바뀌는 순서 (순환)
  };

  /* 두두 (모든 결과 화면 공용): 오프닝 캐릭터를 그대로 재사용
     - 포즈·프레임·보간 Idle·볼 포즈 = js/opening/data.js 의 Opening.characterPoses (CharacterAnimator)
     - 오프닝 캔버스 전체를 좌우 반전 + scale(0.82) 해서 결과 화면 왼쪽에 배치
       (오프닝 두두_일반_1 하단 중앙 964.5,936 → 결과 384.3,847.3. 시안의 행복·기쁨 위치와 1px 이내로 일치)
     - 반전되어 있으므로 잡는 볼은 화면 오른쪽 볼 */
  Result.DUDU = {
    scale: 0.82,
    transform: 'matrix(-0.82, 0, 0, 0.82, 1175.19, 79.78)',   // 오프닝 좌표 → 결과 좌표
    usePoses: ['normal', 'eating', 'sad', 'happy', 'joy', 'cheekHolding', 'cheekAfter'],
    /* 포즈 이름: normal / eating / sad / happy / joy — 점수별 사용은 사도마다 results[].dudu */
    cheek: {
      areas: {                                    // 포즈별 잡기 영역 (결과 화면 좌표, 타원 중심·반지름)
        normal: { cx: 548, cy: 475, rx: 69, ry: 66 },
        eating: { cx: 548, cy: 465, rx: 69, ry: 64 },
        sad:    { cx: 548, cy: 463, rx: 69, ry: 64 },
        happy:  { cx: 560, cy: 447, rx: 69, ry: 64 },
        joy:    { cx: 544, cy: 473, rx: 69, ry: 64 }
      }
    }
  };

  var CHAR = '@캐릭터리소스/';

  Result.characters = {
    amelia: {
      name: '아멜리아',
      dir: '@결과/@아멜리아/',
      miniature: { file: '아멜리아_미니어처.webp', x: 323, y: 788, w: 129, h: 135 },   // 먹는 중 진행 바 위 (0% 위치)
      /* 캐릭터 움직임: 이전 챕터와 같은 CharacterAnimator (호흡 + _1/_2 프레임 교대)
         anchor : 호흡·정렬 기준점 (발밑 하단 중앙)
         poses  : { 이름: [[_1 src, w, h, x, y], [_2 ...]] } — x, y 는 결과 화면 왼쪽 위 좌표
                  (_1 = 시안 측정값, _2 = _1 에 얼굴·몸을 맞춘 값) */
      anchor: { x: 1470, y: 1009 },
      poses: {
        smug:   [[CHAR + '아멜리아_기쁨_1.webp', 475, 860, 1219, 154], [CHAR + '아멜리아_기쁨_2.webp', 466, 849, 1224, 159]],
        happy:  [[CHAR + '아멜리아_행복_1.webp', 482, 879, 1217, 146], [CHAR + '아멜리아_행복_2.webp', 483, 881, 1216, 143]],
        eating: [[CHAR + '아멜리아_냠냠_1.webp', 488, 832, 1214, 169], [CHAR + '아멜리아_냠냠_2.webp', 487, 845, 1212, 163]],
        moved:  [[CHAR + '아멜리아_슬픔_1.webp', 507, 829, 1203, 171], [CHAR + '아멜리아_슬픔_2.webp', 508, 819, 1206, 180]],  // MAX: 감동의 눈물
        /* 볼 늘리기 (한 장 고정): 케이크 화면(js/cake/apostles.js) 좌표를 결과 화면 위치로 +52, -8 이동한 값 */
        cheekHolding: [['@생크림선택/아멜리아_볼_holding.webp', 539, 832, 1192, 177]],
        cheekAfter:   [['@생크림선택/아멜리아_볼_after.webp',   511, 843, 1206, 153]]
      },
      /* 보간 Idle 애니메이션 (이전 챕터와 같은 방식: tools/pose_interpolate.py amelia_smug ... 출력값)
         _1 ↔ _2 사이를 광학 흐름으로 이어 1.8초 루프. 있으면 프레임 교대 대신 재생 (동작 줄이기 시 _1 한 장) */
      anims: {
        smug:   { src: 'assets/anim/amelia_smug.webp',   x: 1195, y: 130, w: 523, h: 590 },
        happy:  { src: 'assets/anim/amelia_happy.webp',  x: 1192, y: 119, w: 531, h: 601 },
        eating: { src: 'assets/anim/amelia_eating.webp', x: 1188, y: 139, w: 538, h: 581 },
        moved:  { src: 'assets/anim/amelia_moved.webp',  x: 1179, y: 147, w: 559, h: 573 }
      },
      intro:  { dudu: 'normal', target: 'smug', duduBubble: '두두_말풍선_1.webp', targetBubble: '아멜리아_말풍선_1.webp' },
      eating: { dudu: 'eating', target: 'eating' },
      results: {
        60:  { bubble: '아멜리아_말풍선_60점.webp',  dudu: 'normal', target: 'smug' },
        70:  { bubble: '아멜리아_말풍선_70점.webp',  dudu: 'normal', target: 'smug' },
        80:  { bubble: '아멜리아_말풍선_80점.webp',  dudu: 'happy',  target: 'happy' },
        90:  { bubble: '아멜리아_말풍선_90점.webp',  dudu: 'happy',  target: 'happy' },
        100: { bubble: '아멜리아_말풍선_100점.webp', dudu: 'joy',    target: 'happy', hearts: true },
        MAX: { bubble: '아멜리아_말풍선_max.webp',   dudu: 'joy',    target: 'moved', hearts: true }
      },
      cheek: { area: { cx: 1344, cy: 420, rx: 66, ry: 58 } },   // 볼 잡기 영역 (화면 왼쪽 볼)
      /* 하트 (100 · MAX): 사도 머리 근처, 중심 좌표·크기 */
      hearts: [
        { x: 1330, y: 158, size: 68 },
        { x: 1229, y: 248, size: 40 },
        { x: 1295, y: 250, size: 58 }
      ]
    },

    sylvia: {
      name: '실비아',
      dir: '@결과/@실비아/',
      miniature: { file: '실비아_미니어처.webp', x: 323, y: 780, w: 137, h: 140 },
      targetBubbleBox: { x: 1470, y: 82, w: 411, h: 241 },     // 말풍선 위치가 아멜리아와 다름 (결과_실비아_*.jpg)
      /* 이 폴더에 없는 공통 파일은 아멜리아 폴더의 것을 사용 (같은 이미지) */
      files: {
        barTrack: '@결과/@아멜리아/로딩바_기본.webp',
        barFill: '@결과/@아멜리아/로딩바_fill.webp',
        eatingText: '@결과/@아멜리아/케이크 심사 중_.webp'
      },
      /* 케이크 화면 기본_1 (1085,144) → 결과 화면 (1094,152) : +9, +8 */
      anchor: { x: 1446, y: 929 },
      poses: {
        basic:     [[CHAR + '실비아_기본_1.webp', 705, 777, 1094, 152], [CHAR + '실비아_기본_2.webp', 649, 785, 1118, 146]],  // 도입 · 70
        eating:    [[CHAR + '실비아_냠냠_1.webp', 651, 797, 1120, 143], [CHAR + '실비아_냠냠_2.webp', 710, 790, 1092, 148]],
        surprised: [[CHAR + '실비아_놀람_1.webp', 650, 791, 1121, 146], [CHAR + '실비아_놀람_2.webp', 708, 781, 1096, 153]],  // 60
        joy:       [[CHAR + '실비아_기쁨_1.webp', 662, 788, 1114, 148], [CHAR + '실비아_기쁨_2.webp', 704, 785, 1093, 149]],  // 80 · 90
        happy:     [[CHAR + '실비아_행복_1.webp', 653, 784, 1118, 149], [CHAR + '실비아_행복_2.webp', 704, 777, 1094, 153]],  // 100 · MAX
        cheekHolding: [[CHAR + '실비아_볼_holding.webp', 653, 787, 1109, 144]],
        cheekAfter:   [[CHAR + '실비아_볼_after.webp',   676, 794, 1109, 136]]
      },
      anims: {
        /* 아래를 자르지 않음: 꼬리가 탁자 오른쪽 바깥(x≈1650~1800, y≈880 까지)으로 보임 */
        basic:     { src: 'assets/anim/sylvia_basic.webp',     x: 1070, y: 122, w: 753, h: 833 },
        eating:    { src: 'assets/anim/sylvia_eating.webp',    x: 1068, y: 119, w: 758, h: 845 },
        surprised: { src: 'assets/anim/sylvia_surprised.webp', x: 1072, y: 122, w: 756, h: 839 },
        joy:       { src: 'assets/anim/sylvia_joy.webp',       x: 1069, y: 124, w: 752, h: 836 },
        happy:     { src: 'assets/anim/sylvia_happy.webp',     x: 1070, y: 125, w: 752, h: 832 }
      },
      intro:  { dudu: 'normal', target: 'basic', duduBubble: '두두_말풍선_1.webp', targetBubble: '실비아_말풍선_01.webp' },
      eating: { dudu: 'eating', target: 'eating' },
      results: {
        60:  { bubble: '실비아_말풍선_60점.webp',  dudu: 'sad',    target: 'surprised' },
        70:  { bubble: '실비아_말풍선_70점.webp',  dudu: 'normal', target: 'basic' },
        80:  { bubble: '실비아_말풍선_80점.webp',  dudu: 'happy',  target: 'joy' },
        90:  { bubble: '실비아_말풍선_90점.webp',  dudu: 'happy',  target: 'joy' },
        100: { bubble: '실비아_말풍선_100점.webp', dudu: 'joy',    target: 'happy', hearts: true },
        MAX: { bubble: '실비아_말풍선_MAX.webp',   dudu: 'joy',    target: 'happy', hearts: true }
      },
      cheek: { area: { cx: 1314, cy: 523, rx: 60, ry: 56 } },   // 케이크 화면 볼 영역 +9, +8
      hearts: [
        { x: 1330, y: 160, size: 60 },
        { x: 1238, y: 231, size: 34 },
        { x: 1293, y: 251, size: 48 }
      ]
    },

    daya: {
      name: '다야',
      dir: '@결과/@다야/',
      miniature: { file: '다야_미니어처.webp', x: 302, y: 752, w: 154, h: 169 },
      targetBubbleBox: { x: 1490, y: 67, w: 410, h: 241 },
      files: { table: '@결과/@아멜리아/탁자.webp' },             // 이 폴더에 없는 공통 파일
      /* 원본 리소스보다 scale(1.05) 크게: 포즈 좌표는 케이크 화면(원본 크기) 기준으로 적고,
         사도 레이어 전체를 이 transform 으로 키워 결과 화면 위치에 놓음 (시안 측정: 냠냠_1 오차 4 이내)
         결과 좌표 = 1.05 × 원본 좌표 + (-38.9, -34.35) */
      layerTransform: 'matrix(1.05, 0, 0, 1.05, -38.9, -34.35)',
      anchor: { x: 1362, y: 903 },              // 기본_1 하단 중앙 (원본 좌표)
      poses: {
        basic:  [[CHAR + '다야_기본_1.webp', 849, 696, 938, 207], [CHAR + '다야_기본_2.webp', 865, 693, 937, 207]],   // 도입 · 70
        eating: [[CHAR + '다야_냠냠_1.webp', 741, 698, 989, 207], [CHAR + '다야_냠냠_2.webp', 790, 690, 954, 206]],
        sad:    [[CHAR + '다야_슬픔_1.webp', 824, 701, 940, 205], [CHAR + '다야_슬픔_2.webp', 841, 695, 940, 202]],   // 60
        joy:    [[CHAR + '다야_기쁨_1.webp', 801, 724, 960, 193], [CHAR + '다야_기쁨_2.webp', 843, 722, 955, 185]],   // 80 · 90
        happy:  [[CHAR + '다야_행복_2.webp', 840, 690, 941, 210], [CHAR + '다야_행복_1.webp', 815, 698, 943, 213]],   // 100 · MAX (시안은 _2)
        cheekHolding: [[CHAR + '다야_볼_holding.webp', 708, 705, 1072, 198]],     // 케이크 화면 값 그대로
        cheekAfter:   [[CHAR + '다야_볼_after.webp',   674, 699, 1094, 204]]
      },
      anims: {
        basic:  { src: 'assets/anim/daya_basic.webp',  x: 913, y: 183, w: 913, h: 744 },
        eating: { src: 'assets/anim/daya_eating.webp', x: 930, y: 182, w: 838, h: 747 },
        sad:    { src: 'assets/anim/daya_sad.webp',    x: 916, y: 178, w: 889, h: 752 },
        joy:    { src: 'assets/anim/daya_joy.webp',    x: 931, y: 161, w: 891, h: 780 },
        happy:  { src: 'assets/anim/daya_happy.webp',  x: 917, y: 186, w: 888, h: 749 }
      },
      intro:  { dudu: 'joy', target: 'basic', duduBubble: '두두_말풍선_1.webp', targetBubble: '다야_말풍선_01.webp' },
      eating: { dudu: 'eating', target: 'eating' },
      results: {
        60:  { bubble: '다야_말풍선_60.webp',  dudu: 'sad',    target: 'sad' },
        70:  { bubble: '다야_말풍선_70.webp',  dudu: 'normal', target: 'basic' },
        80:  { bubble: '다야_말풍선_80.webp',  dudu: 'happy',  target: 'joy' },
        90:  { bubble: '다야_말풍선_90.webp',  dudu: 'happy',  target: 'joy' },
        100: { bubble: '다야_말풍선_100.webp', dudu: 'joy',    target: 'happy', hearts: true },
        MAX: { bubble: '다야_말풍선_MAX.webp', dudu: 'joy',    target: 'happy', hearts: true }
      },
      cheek: { area: { cx: 1332, cy: 421, rx: 65, ry: 59 } },   // 케이크 화면 볼 영역 × 1.05 이동 (화면 좌표)
      hearts: [
        { x: 1332, y: 159, size: 57 },
        { x: 1240, y: 236, size: 33 },
        { x: 1295, y: 250, size: 45 }
      ]
    },

    seline: {
      name: '셀리네',
      dir: '@결과/@셀리네/',
      miniature: { file: '셀리네_미니어처.webp', x: 311, y: 752, w: 145, h: 167 },
      targetBubbleBox: { x: 1470, y: 62, w: 411, h: 241 },
      files: { bg: '@결과/@아멜리아/BG.webp', table: '@결과/@아멜리아/탁자.webp' },   // 이 폴더에 없는 공통 파일
      /* 시안의 셀리네는 원본 리소스의 1.09배 (냠냠_1 오차 9 이내로 측정). 다야와 같은 방식:
         포즈 좌표는 케이크 화면(원본 크기) 기준, 레이어 전체를 이 transform 으로 키워 배치
         결과 좌표 = 1.09 × 원본 좌표 + (-96.77, -75.86) */
      layerTransform: 'matrix(1.09, 0, 0, 1.09, -96.77, -75.86)',
      anchor: { x: 1456, y: 961 },              // 기본_1 하단 중앙 (원본 좌표)
      poses: {
        basic:  [[CHAR + '셀리네_기본_1.webp', 607, 807, 1153, 154], [CHAR + '셀리네_기본_2.webp', 617, 775, 1148, 155]],   // 도입 · 70
        eating: [[CHAR + '셀리네_냠냠_1.webp', 604, 823, 1153, 144], [CHAR + '셀리네_냠냠_2.webp', 621, 807, 1144, 145]],
        angry:  [[CHAR + '셀리네_분노_1.webp', 597, 779, 1163, 158], [CHAR + '셀리네_분노_2.webp', 598, 784, 1162, 154]],   // 60
        joy:    [[CHAR + '셀리네_기쁨_1.webp', 606, 790, 1156, 159], [CHAR + '셀리네_기쁨_2.webp', 616, 777, 1150, 158]],   // 80 · 90
        happy:  [[CHAR + '셀리네_행복_1.webp', 609, 814, 1153, 149], [CHAR + '셀리네_행복_2.webp', 615, 815, 1152, 146]],   // 100 · MAX
        cheekHolding: [[CHAR + '셀리네_볼_holding.webp', 622, 791, 1139, 166]],    // 케이크 화면 값 그대로
        cheekAfter:   [[CHAR + '셀리네_볼_after.webp',   603, 795, 1128, 164]]
      },
      anims: {
        basic:  { src: 'assets/anim/seline_basic.webp',  x: 1124, y: 130, w: 665, h: 855 },
        eating: { src: 'assets/anim/seline_eating.webp', x: 1120, y: 120, w: 669, h: 871 },
        angry:  { src: 'assets/anim/seline_angry.webp',  x: 1138, y: 130, w: 646, h: 832 },
        joy:    { src: 'assets/anim/seline_joy.webp',    x: 1126, y: 134, w: 664, h: 839 },
        happy:  { src: 'assets/anim/seline_happy.webp',  x: 1128, y: 122, w: 663, h: 865 }
      },
      intro:  { dudu: 'normal', target: 'basic', duduBubble: '두두_말풍선_1.webp', targetBubble: '셀리네_말풍선_01.webp' },
      eating: { dudu: 'eating', target: 'eating' },
      results: {
        60:  { bubble: '셀리네_말풍선_60점.webp',  dudu: 'sad',    target: 'angry' },
        70:  { bubble: '셀리네_말풍선_70점.webp',  dudu: 'normal', target: 'basic' },
        80:  { bubble: '셀리네_말풍선_80점.webp',  dudu: 'happy',  target: 'joy' },
        90:  { bubble: '셀리네_말풍선_90점.webp',  dudu: 'happy',  target: 'joy' },
        100: { bubble: '셀리네_말풍선_100점.webp', dudu: 'joy',    target: 'happy', hearts: true },
        MAX: { bubble: '셀리네_말풍선_MAX.webp',   dudu: 'joy',    target: 'happy', hearts: true }
      },
      cheek: { area: { cx: 1305, cy: 444, rx: 68, ry: 63 } },   // 케이크 화면 볼 영역 × 1.09 이동 (화면 좌표)
      hearts: [
        { x: 1332, y: 159, size: 57 },
        { x: 1235, y: 240, size: 33 },
        { x: 1295, y: 250, size: 45 }
      ]
    },

    butter: {
      name: '버터',
      dir: '@결과/@버터/',
      miniature: { file: '버터_미니어처.webp', x: 317, y: 753, w: 132, h: 153 },
      targetBubbleBox: { x: 1474, y: 77, w: 410, h: 241 },
      files: { table: '@결과/@아멜리아/탁자.webp' },           // 이 폴더에 없는 공통 파일
      /* 원본 크기(1.0) 그대로. 케이크 화면 기본_1 (1118,194) → 결과 화면 (1131,197) : +13, +3 */
      anchor: { x: 1393, y: 934 },              // 기본_1 하단 중앙
      poses: {
        basic:  [[CHAR + '버터_기본_1.webp', 524, 737, 1131, 197], [CHAR + '버터_기본_2.webp', 600, 740, 1083, 195]],   // 도입 · 70
        eating: [[CHAR + '버터_냠냠_1.webp', 573, 734, 1106, 198], [CHAR + '버터_냠냠_2.webp', 588, 752, 1107, 193]],
        sad:    [[CHAR + '버터_슬픔_1.webp', 523, 738, 1156, 240], [CHAR + '버터_슬픔_2.webp', 573, 743, 1131, 236]],   // 60
        joy:    [[CHAR + '버터_기쁨_1.webp', 572, 738, 1119, 196], [CHAR + '버터_기쁨_2.webp', 617, 747, 1078, 194]],   // 80 · 90
        happy:  [[CHAR + '버터_행복_2.webp', 618, 753, 1084, 187], [CHAR + '버터_행복_1.webp', 594, 769, 1130, 174]],   // 100 · MAX (시안은 _2)
        cheekHolding: [[CHAR + '버터_볼_holding.webp', 564, 749, 1108, 187]],     // 케이크 화면 값 +13, +3
        cheekAfter:   [[CHAR + '버터_볼_after.webp',   582, 735, 1089, 201]]
      },
      anims: {
        basic:  { src: 'assets/anim/butter_basic.webp',  x: 1059, y: 171, w: 648, h: 788 },
        eating: { src: 'assets/anim/butter_eating.webp', x: 1082, y: 169, w: 637, h: 800 },
        sad:    { src: 'assets/anim/butter_sad.webp',    x: 1107, y: 212, w: 621, h: 791 },
        joy:    { src: 'assets/anim/butter_joy.webp',    x: 1054, y: 170, w: 665, h: 795 },
        happy:  { src: 'assets/anim/butter_happy.webp',  x: 1060, y: 150, w: 688, h: 817 }
      },
      intro:  { dudu: 'normal', target: 'basic', duduBubble: '두두_말풍선_1.webp', targetBubble: '버터_말풍선_01.webp' },
      eating: { dudu: 'eating', target: 'eating' },
      results: {
        60:  { bubble: '버터_말풍선_60.webp',  dudu: 'sad',    target: 'sad' },
        70:  { bubble: '버터_말풍선_70.webp',  dudu: 'normal', target: 'basic' },
        80:  { bubble: '버터_말풍선_80.webp',  dudu: 'happy',  target: 'joy' },
        90:  { bubble: '버터_말풍선_90.webp',  dudu: 'happy',  target: 'joy' },
        100: { bubble: '버터_말풍선_100.webp', dudu: 'joy',    target: 'happy', hearts: true },
        MAX: { bubble: '버터_말풍선_MAX.webp', dudu: 'joy',    target: 'happy', hearts: true }
      },
      cheek: { area: { cx: 1298, cy: 422, rx: 68, ry: 60 } },   // 케이크 화면 볼 영역 +13, +3
      hearts: [
        { x: 1332, y: 159, size: 57 },
        { x: 1238, y: 231, size: 33 },
        { x: 1295, y: 250, size: 45 }
      ]
    }
  };

  /* 사도 폴더의 공통 파일 이름 */
  Result.FILES = {
    bg: 'BG.webp', eatingBg: '냠냠.webp', table: '탁자.webp', heart: '하트.webp',
    retryOff: '다시하기BTN_OFF.webp', retryOn: '다시하기BTN_ON.webp',
    cardOff: '카드저장BTN_OFF.webp', cardOn: '카드저장BTN_ON.webp',
    barTrack: '로딩바_기본.webp', barFill: '로딩바_fill.webp', eatingText: '케이크 심사 중_.webp',
    scoreHeart: '결과발표_하트.webp',
    scoreNumbers: { 60: '60.webp', 70: '70.webp', 80: '80.webp', 90: '90.webp', 100: '100.webp', MAX: 'MAX.webp' }
  };

  /* 사도 폴더 기준 파일 경로 (ch.files 에 따로 적은 공통 파일이 있으면 그 경로) */
  Result.file = function (ch, key) {
    return (ch.files && ch.files[key]) || ch.dir + Result.FILES[key];
  };

  /* MAX 우선 → 아니면 일반 점수. 반환: 60 | 70 | 80 | 90 | 100 | 'MAX' */
  Result.scoreKey = function (score, isMax) {
    if (isMax) return 'MAX';
    var steps = [100, 90, 80, 70, 60];
    for (var i = 0; i < steps.length; i++) if (score >= steps[i]) return steps[i];
    return 60;
  };

  /* GameState(이전 선택 화면에서 저장한 값) → 결과 데이터 */
  Result.fromGameState = function (state) {
    state = state || GameState.get();
    var sat = global.Cake && Cake.calculateSatisfaction ? Cake.calculateSatisfaction(state) : null;
    var isMax = !!(sat && sat.isHidden);
    return {
      target: state.selectedCharacterId,
      score: isMax ? 'MAX' : (sat ? sat.score : 60),
      isMax: isMax,
      cake: { creamId: state.selectedCreamId, toppingId: state.selectedToppingId, decorationId: state.selectedDecorationId },
      cakeImage: null           // 한 장짜리 케이크 이미지가 있으면 경로 (있으면 레이어 합성 대신 사용)
    };
  };

  /* ---------- CharacterAnimator 용 포즈 ---------- */
  /* 두두: 오프닝 포즈 중 결과 화면에서 쓰는 것만 (좌표는 오프닝 캔버스 그대로, 레이어 transform 으로 이동) */
  Result.duduPoses = function () {
    var all = global.Opening.characterPoses, out = {};
    Result.DUDU.usePoses.forEach(function (k) { out[k] = all[k]; });
    return out;
  };

  /* 사도: [src, w, h, x, y] → { frames:[{src,w,h,dx,dy}] } (프레임이 한 장이면 고정 포즈) */
  Result.targetPoses = function (ch) {
    var out = {};
    Object.keys(ch.poses).forEach(function (k) {
      var frames = ch.poses[k].map(function (f) {
        return { src: f[0], w: f[1], h: f[2], dx: f[3] + f[1] / 2 - ch.anchor.x, dy: f[4] + f[2] - ch.anchor.y };
      });
      out[k] = { frames: frames, motion: frames.length === 1 ? { still: 0 } : { fade: 70 } };
      if (ch.anims && ch.anims[k]) out[k].anim = ch.anims[k];   // 보간 Idle 이 있으면 프레임 교대 대신 재생
    });
    return out;
  };

  function poseUrls(poses) {
    var urls = [];
    Object.keys(poses).forEach(function (k) {
      poses[k].frames.forEach(function (f) { urls.push(f.src); });
      if (poses[k].anim) urls.push(poses[k].anim.src);
    });
    return urls;
  }

  /* 점수 발표 단계 이미지 (먹는 중 진행 바의 '실제 로딩' 대상) */
  Result.scoreUrls = function (ch, key) {
    var r = ch.results[key], urls = [Result.file(ch, 'scoreHeart'), ch.dir + r.bubble];
    Object.keys(Result.FILES.scoreNumbers).forEach(function (n) { urls.push(ch.dir + Result.FILES.scoreNumbers[n]); });
    if (r.hearts) urls.push(Result.file(ch, 'heart'));
    return urls;
  };

  /* 단계별 로딩 (캐릭터 포즈는 CharacterAnimator.prepare 가 필요한 포즈만 따로 준비)
     introUrls : 첫 화면(도입)에 바로 보이는 것 → 이것만 받고 시작
     laterUrls : 먹는 중 · 점수 발표 화면 → 도입을 보는 동안 뒤에서 */
  Result.introUrls = function (ch) {
    return ['bg', 'table'].map(function (k) { return Result.file(ch, k); })
      .concat(ch.dir + ch.intro.duduBubble, ch.dir + ch.intro.targetBubble);
  };
  Result.laterUrls = function (ch, key) {
    var urls = ['eatingBg', 'retryOff', 'retryOn', 'barTrack', 'barFill', 'eatingText']
      .map(function (k) { return Result.file(ch, k); });
    urls.push(ch.dir + ch.miniature.file);
    return urls.concat(Result.scoreUrls(ch, key));
  };

  /* 결과 화면에서 쓸 수 있는 모든 이미지 (참고·점검용. 실제 로딩은 단계별) */
  Result.imageUrls = function (ch, key) {
    return Result.introUrls(ch).concat(Result.laterUrls(ch, key), poseUrls(Result.duduPoses()), poseUrls(Result.targetPoses(ch)));
  };
})(window);
