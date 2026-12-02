/* =========================================================
   결과 카드 데이터 — 1080×1350 PNG 한 장 (js/result/result-card.js 가 캔버스로 그림)
   새 사도 카드 추가: Result.CARD.characters 에 같은 모양의 항목 하나 + @결과카드/@<사도>/ 폴더
     dir          : 카드 리소스 폴더 (BG_앞 · BG · 리본 · 탁자 · 하트)
     roomBg       : 방 배경 위치 (카드 좌표, 원본 크기)
     ribbon       : 리본 프레임 위치
     table        : 탁자 위치
     target       : 사도 = 결과 화면 포즈 _1 프레임을 같은 크기로 offset 만큼 옮김 (결과 화면 좌표 → 카드 좌표)
                    또는 poses: { 포즈: { frame, x, y } } 로 포즈별 카드 좌표를 직접 지정 (+ scale)
     dudu         : 두두 = 오프닝 프레임 좌표에 이 transform (좌우 반전 + 0.82배, 결과 화면 transform 을 옮긴 값)
                    frame : 포즈별로 쓸 프레임 번호 (시안과 같은 장)
     cakeOffset   : 케이크 = 케이크 만들기 화면 좌표(Cake.cakeLayers) + offset
     hearts       : 100 · MAX 하트 이미지 위치 (원본 크기)
     표정(포즈 이름)은 결과 화면 데이터(Result.characters[사도].results[점수]) 를 그대로 사용
   좌표는 결과카드_아멜리아_*.jpg 시안에서 측정
   ========================================================= */
(function (global) {
  'use strict';

  var Result = global.Result = global.Result || {};

  var SHARED = '@결과카드/@아멜리아/';          // 사도 공통 카드 리소스 (BG_앞 · BG · 리본 · 탁자 · 하트)
  var DUDU = {                                   // 두두는 모든 카드에서 같은 자리
    transform: [-0.82, 0, 0, 0.82, 978.19, 169.78],
    frame: { normal: 0, sad: 1, happy: 1, joy: 1 }
  };
  var CAKE_OFFSET = { x: -420, y: 195 };

  Result.CARD = {
    width: 1080,
    height: 1350,
    fileName: function (chName, scoreKey) {      // 두두의_크리스마스_케이크_아멜리아_100점.png / ..._MAX.png
      return '두두의_크리스마스_케이크_' + chName + '_' + (scoreKey === 'MAX' ? 'MAX' : scoreKey + '점') + '.png';
    },
    backColor: '#6a0c16',           // 바탕색 (BG_앞 색). 모든 레이어 아래에 깔아 투명 구멍 방지
    files: {
      front: 'BG_앞.webp',          // 가운데가 뚫린 앞판 (모든 사도 공통). 내용 위에 덮어 창 모양을 만듦
      room: 'BG.webp',              // 창 안쪽 방 배경
      ribbon: '리본.webp',
      table: '탁자.webp',
      heart: '하트.webp'
    },
    characters: {
      amelia: {
        dir: '@결과카드/@아멜리아/',
        roomBg: { x: 0, y: 44 },
        ribbon: { x: 46, y: 25 },
        table: { x: 0, y: 741 },
        target: { offset: { x: -631, y: 95 }, frame: 0 },
        dudu: DUDU,
        cakeOffset: CAKE_OFFSET,
        hearts: { x: 598, y: 227 }          // 하트.png = 하트 3개가 한 장 (원본 크기)
      },

      /* 아래 사도들: 리본 · 방 배경 · 탁자 · 하트 이미지는 아멜리아 카드와 픽셀까지 같아 공통 폴더 사용
         사도 위치는 포즈마다 시안에서 직접 측정 (target.poses: 포즈 → 프레임 번호 · 카드 좌표, scale 은 결과 화면과 같은 배율) */
      sylvia: {
        dir: SHARED, roomBg: { x: 0, y: 44 }, ribbon: { x: 46, y: 25 }, table: { x: 0, y: 741 },
        target: { scale: 1, poses: {
          surprised: { frame: 0, x: 501, y: 205 },   // 60
          basic:     { frame: 0, x: 474, y: 211 },   // 70
          joy:       { frame: 0, x: 494, y: 207 },   // 80 · 90
          happy:     { frame: 0, x: 498, y: 208 }    // 100 · MAX
        } },
        dudu: DUDU, cakeOffset: CAKE_OFFSET,
        hearts: { x: 548, y: 278 }
      },
      daya: {
        dir: SHARED, roomBg: { x: 0, y: 44 }, ribbon: { x: 46, y: 25 }, table: { x: 0, y: 741 },
        target: { scale: 1.05, poses: {
          sad:   { frame: 0, x: 310, y: 259 },
          basic: { frame: 0, x: 308, y: 261 },
          joy:   { frame: 0, x: 231, y: 246 },
          happy: { frame: 1, x: 294, y: 260 }
        } },
        dudu: DUDU, cakeOffset: CAKE_OFFSET,
        hearts: { x: 548, y: 238 }
      },
      seline: {
        dir: SHARED, roomBg: { x: 0, y: 44 }, ribbon: { x: 46, y: 25 }, table: { x: 0, y: 741 },
        target: { scale: 1.09, poses: {
          angry: { frame: 0, x: 508, y: 213 },
          basic: { frame: 0, x: 497, y: 209 },
          joy:   { frame: 0, x: 500, y: 214 },
          happy: { frame: 0, x: 498, y: 205 }
        } },
        dudu: DUDU, cakeOffset: CAKE_OFFSET,
        hearts: { x: 598, y: 227 }
      },
      butter: {
        dir: SHARED, roomBg: { x: 0, y: 44 }, ribbon: { x: 46, y: 25 }, table: { x: 0, y: 741 },
        target: { scale: 1, poses: {
          sad:   { frame: 0, x: 552, y: 328 },
          basic: { frame: 0, x: 527, y: 285 },
          joy:   { frame: 0, x: 515, y: 284 },
          happy: { frame: 1, x: 491, y: 269 }
        } },
        dudu: DUDU, cakeOffset: CAKE_OFFSET,
        hearts: { x: 598, y: 227 }
      }
    }
  };
})(window);
