/* =========================================================
   케이크 만들기 화면의 사도 데이터 (생크림 · 이후 토핑/장식 단계 공용)
   좌표는 1920×1080 캔버스 절대값. 키는 js/select/data.js 의 사도 id 와 동일.
   오프닝의 CharacterAnimator / CheekInteraction 이 그대로 읽는 포즈 형식으로 만들어 줍니다.
   ========================================================= */
(function (global) {
  'use strict';

  var Cake = global.Cake = global.Cake || {};
  var DIR = '@생크림선택/';
  var JOY_DIR = '@캐릭터리소스/';

  /* frames: [기본_1, 기본_2], holding, after, joy = [w, h, x, y] (이미지 왼쪽 위 캔버스 좌표)
       · 기본_1 위치 = 완성 시안 측정값, 나머지는 기본_1 의 발·몸통에 맞춰 정렬
     anim : 보간 Idle (tools/pose_interpolate.py 출력값)
     cheek: 화면 왼쪽 볼 잡기 영역 (타원) */
  function apostle(file, bubbleFile, v) {
    var base = v.frames[0];
    var anchor = { x: base[2] + base[0] / 2, y: base[3] + base[1] };   // 기본_1 하단 중앙 = 호흡 기준점
    function frame(suffix, r, dir) {
      return { src: (dir || DIR) + file + '_' + suffix + '.webp', w: r[0], h: r[1],
               dx: r[2] + r[0] / 2 - anchor.x, dy: r[3] + r[1] - anchor.y };
    }
    return {
      anchor: anchor,
      bubble: DIR + bubbleFile + '.webp',
      cheekArea: v.cheek,
      poses: {
        idle: {
          frames: [frame('기본_1', v.frames[0]), frame('기본_2', v.frames[1])],
          anim: { src: 'assets/anim/' + v.anim.id + '.webp', x: v.anim.x, y: v.anim.y, w: v.anim.w, h: v.anim.h }
        },
        cheekHolding: { frames: [frame('볼_holding', v.holding)], motion: { still: 0 } },   // 1장
        cheekAfter:   { frames: [frame('볼_after', v.after)],     motion: { still: 0 } },   // 1장
        joy:          { frames: [frame(v.joyFile, v.joy, JOY_DIR)],      motion: { still: 0 } }    // 취향 일치 리액션
      }
    };
  }

  Cake.apostles = {
    butter: apostle('버터', '버터_말풍선', {
      frames: [[524, 737, 1118, 194], [600, 740, 1070, 192]],
      holding: [564, 749, 1095, 184], after: [582, 735, 1076, 198],
      joyFile: '기쁨_2', joy: [617, 747, 1061, 186],
      anim: { id: 'butter', x: 1046, y: 168, w: 648, h: 552 },
      cheek: { cx: 1285, cy: 419, rx: 68, ry: 60 }
    }),
    daya: apostle('다야', '다야_말풍선', {
      frames: [[849, 696, 938, 207], [865, 693, 937, 207]],
      holding: [708, 705, 1072, 198], after: [674, 699, 1094, 204],
      joyFile: '기쁨_2', joy: [843, 722, 874, 174],
      anim: { id: 'daya', x: 913, y: 183, w: 913, h: 537 },
      cheek: { cx: 1306, cy: 434, rx: 62, ry: 56 }
    }),
    amelia: apostle('아멜리아', '아멜리아_말풍선', {
      frames: [[485, 849, 1176, 168], [487, 845, 1176, 173]],
      holding: [539, 832, 1140, 185], after: [511, 843, 1154, 161],
      joyFile: '기쁨_2', joy: [466, 849, 1172, 167],
      anim: { id: 'amelia', x: 1152, y: 144, w: 535, h: 570 },
      cheek: { cx: 1292, cy: 428, rx: 66, ry: 58 }
    }),
    sylvia: apostle('실비아', '실비아_말풍선', {
      frames: [[705, 777, 1085, 144], [649, 785, 1109, 138]],
      holding: [653, 787, 1100, 136], after: [676, 794, 1100, 128],
      joyFile: '기쁨_2', joy: [704, 785, 1075, 144],
      anim: { id: 'sylvia', x: 1061, y: 114, w: 753, h: 606 },
      cheek: { cx: 1305, cy: 515, rx: 60, ry: 56 }
    }),
    seline: apostle('셀리네', '셀리네_밀풍선', {          // 실제 파일명이 '밀풍선'
      frames: [[607, 807, 1153, 154], [617, 775, 1148, 155]],
      holding: [622, 791, 1139, 166], after: [603, 795, 1128, 164],
      joyFile: '기쁨_1', joy: [606, 790, 1144, 147],
      anim: { id: 'seline', x: 1124, y: 130, w: 665, h: 590 },
      cheek: { cx: 1286, cy: 477, rx: 62, ry: 58 }
    })
  };

  /* 선택된 사도의 이미지 목록 (미리 로딩용) */
  Cake.apostleImageUrls = function (a) {
    var urls = [a.bubble];
    Object.keys(a.poses).forEach(function (k) {
      a.poses[k].frames.forEach(function (f) { urls.push(f.src); });
      if (a.poses[k].anim) urls.push(a.poses[k].anim.src);
    });
    return urls;
  };
})(window);
