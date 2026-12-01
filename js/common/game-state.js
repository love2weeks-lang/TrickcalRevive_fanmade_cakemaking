/* =========================================================
   GameState — 화면(페이지)을 옮겨 다녀도 유지되는 게임 진행 상태
   - sessionStorage 에 저장 (탭을 닫으면 초기화, GAME START 시 reset)
   - update(patch) 는 전달한 항목만 바꾸고 나머지(사도 선택 등)는 그대로 둠
   currentStep : 0 사도 선택 · 1 생크림 · 2 토핑 · 3 장식
   ========================================================= */
(function (global) {
  'use strict';

  var KEY = 'dudu-cake:state';
  var INITIAL = {
    selectedCharacterId: null,
    selectedCreamId: null,
    selectedToppingId: null,
    selectedDecorationId: null,
    currentStep: 0
  };
  var memory = null;      // 저장소를 쓸 수 없는 환경 대비

  function get() {
    var saved = memory;
    try { saved = JSON.parse(sessionStorage.getItem(KEY)) || memory; } catch (e) { /* 저장소 사용 불가 */ }
    return Object.assign({}, INITIAL, saved);
  }

  function update(patch) {
    memory = Object.assign(get(), patch);
    try { sessionStorage.setItem(KEY, JSON.stringify(memory)); } catch (e) { /* 저장소 사용 불가 */ }
    return Object.assign({}, memory);
  }

  function reset() {
    memory = null;
    try { sessionStorage.removeItem(KEY); } catch (e) { /* 저장소 사용 불가 */ }
  }

  global.GameState = { get: get, update: update, reset: reset };
})(window);
