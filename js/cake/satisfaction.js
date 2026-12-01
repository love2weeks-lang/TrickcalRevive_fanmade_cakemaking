/* =========================================================
   사도별 취향 · 만족도 계산
   생크림 단계의 취향 리액션(기쁨 표정)과 최종 만족도가 모두 이 파일의 Cake.isFavorite 하나로 판정합니다.
   비교는 재료 ID 로만 하며 화면에 보이는 한글 이름은 비교하지 않습니다.
   ========================================================= */
(function (global) {
  'use strict';

  var Cake = global.Cake = global.Cake || {};

  /* ---------- 재료 ID (생크림·토핑·장식 모두 화면에서 저장하는 번호와 동일) ---------- */
  var CREAM = {
    strawberry: '01', saltyCaramel: '02', lemonCustard: '03', greenAppleYogurt: '04',
    creamSoda: '05', blueberryYogurt: '06', lavenderGrape: '07', milkChocolate: '08'   // 밀크 초콜렛 = 밀크초콜렛
  };
  var TOPPING = {
    strawberry: '01', butterCookie: '02', nuts: '03', lemon: '04',
    cherry: '05', blueberry: '06', sweetPotato: '07', chocolate: '08'                  // 초콜렛 = 초코파티
  };
  var DECORATION = {
    ribbon: '01', starCandy: '02', sprinkle: '03', snowman: '04',
    wing: '05', tree: '06', santaFigure: '07', leaf: '08'      // 날개 = 큐트 엔젤 날개 / 산타 피규어 = 산타(영춘 피규어)
  };
  Cake.INGREDIENT_ID = { cream: CREAM, topping: TOPPING, decoration: DECORATION };

  /* ---------- 사도별 선호 재료 ---------- */
  Cake.preferences = {
    amelia: {
      cream: [CREAM.milkChocolate],
      topping: [TOPPING.nuts, TOPPING.strawberry, TOPPING.chocolate],
      decoration: [DECORATION.ribbon, DECORATION.leaf]
    },
    butter: {
      cream: [CREAM.saltyCaramel, CREAM.lemonCustard],
      topping: [TOPPING.sweetPotato, TOPPING.butterCookie],
      decoration: [DECORATION.santaFigure, DECORATION.snowman, DECORATION.tree]
    },
    seline: {
      cream: [CREAM.strawberry, CREAM.lavenderGrape],
      topping: [TOPPING.strawberry, TOPPING.cherry],
      decoration: [DECORATION.ribbon, DECORATION.tree]
    },
    sylvia: {
      cream: [CREAM.lemonCustard, CREAM.blueberryYogurt],
      topping: [TOPPING.lemon, TOPPING.blueberry],
      decoration: [DECORATION.wing, DECORATION.starCandy, DECORATION.tree]
    },
    daya: {
      cream: [CREAM.blueberryYogurt, CREAM.creamSoda],
      topping: [TOPPING.lemon, TOPPING.cherry],
      decoration: [DECORATION.wing, DECORATION.sprinkle, DECORATION.tree]
    }
  };

  /* ---------- 점수 ---------- */
  Cake.SCORE = { base: 60, cream: 10, topping: 20, decoration: 10 };

  /* 히든 조합 (판정만 준비. 대사·연출은 보류) */
  /* MAX (두두 닮은 특별 조합): 청사과 요거트 + 초콜렛 + (별사탕 또는 트리). 각 항목은 후보 배열 */
  Cake.HIDDEN_COMBO = {
    cream: [CREAM.greenAppleYogurt],
    topping: [TOPPING.chocolate],
    decoration: [DECORATION.starCandy, DECORATION.tree]
  };

  var STATE_KEY = { cream: 'selectedCreamId', topping: 'selectedToppingId', decoration: 'selectedDecorationId' };

  /* category: 'cream' | 'topping' | 'decoration' */
  Cake.isFavorite = function (characterId, category, ingredientId) {
    var p = Cake.preferences[characterId];
    return !!(p && p[category] && p[category].indexOf(ingredientId) >= 0);
  };

  /* state 생략 시 GameState 사용.
     반환: { score, matches: { cream, topping, decoration }, isHidden } / 사도가 없으면 null */
  Cake.calculateSatisfaction = function (state) {
    state = state || GameState.get();
    if (!Cake.preferences[state.selectedCharacterId]) return null;
    var result = { score: Cake.SCORE.base, matches: {}, isHidden: true };
    Object.keys(STATE_KEY).forEach(function (category) {
      var id = state[STATE_KEY[category]];
      var match = Cake.isFavorite(state.selectedCharacterId, category, id);
      result.matches[category] = match;
      if (match) result.score += Cake.SCORE[category];
      if (Cake.HIDDEN_COMBO[category].indexOf(id) < 0) result.isHidden = false;
    });
    return result;
  };
})(window);
