/* =========================================================
   결과 카드 데이터 — 1080×1350 PNG 한 장 (js/result/result-card.js 가 캔버스로 그림)
   새 사도 카드 추가: Result.CARD.characters 에 같은 모양의 항목 하나 + @결과카드/@<사도>/ 폴더
     dir          : 카드 리소스 폴더 (BG_앞 · BG · 리본 · 탁자 · 하트 · 안쪽마스크)
     roomBg       : 방 배경 위치 (카드 좌표, 원본 크기)
     ribbon       : 리본 프레임 위치
     table        : 탁자 위치
     target       : 사도 = 결과 화면 포즈 _1 프레임을 같은 크기로 offset 만큼 옮김 (결과 화면 좌표 → 카드 좌표)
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

  Result.CARD = {
    width: 1080,
    height: 1350,
    fileName: function (chName, scoreKey) {      // 두두의_크리스마스_케이크_아멜리아_100점.png / ..._MAX.png
      return '두두의_크리스마스_케이크_' + chName + '_' + (scoreKey === 'MAX' ? 'MAX' : scoreKey + '점') + '.png';
    },
    files: {
      front: 'BG_앞.webp',          // 카드 맨 아래 바탕 (리본 바깥에 보임)
      room: 'BG.webp',              // 리본 안쪽 방 배경
      mask: '안쪽마스크.webp',      // 리본 안쪽 영역 (불투명 = 안쪽). 안쪽 내용을 이 모양으로 자름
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
        dudu: {
          transform: [-0.82, 0, 0, 0.82, 978.19, 169.78],
          frame: { normal: 0, happy: 1, joy: 1, sad: 0 }
        },
        cakeOffset: { x: -420, y: 195 },
        hearts: { x: 598, y: 227 }          // 하트.png = 하트 3개가 한 장 (원본 크기)
      }
    }
  };
})(window);
