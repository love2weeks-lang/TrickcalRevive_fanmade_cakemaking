/* =========================================================
   결과 카드 저장 — 버튼을 누를 때만 1080×1350 캔버스 한 장에 그려 PNG 로 내보냄
   - 레이어 (아래 → 위): 방 배경 · 두두 · 사도 · 탁자 · 케이크 · 하트(100·MAX) · BG_앞 · 리본
     BG_앞 = 가운데가 뚫린 앞판. 뚫린 모양이 그대로 카드 창이 됨 (밖으로 나간 내용은 앞판이 가림)
   - 표정·점수는 결과 화면 데이터 그대로 (점수 다시 계산하지 않음)
   - 내보내기: 모바일(터치) → 미리보기 + [이미지 저장] 버튼(누르는 순간 공유 시트 → 안 되면 다운로드) · 길게 눌러 저장
               PC → 다운로드 / 안 되면 새 창 / 그것도 막히면 미리보기
   - Blob URL 은 쓰고 나면 해제, 실패하면 안내 문구
   좌표 · 파일: js/result/card-data.js (Result.CARD)
   ========================================================= */
(function (global) {
  'use strict';

  var Result = global.Result;
  var CREAM_SINGLE = { x: 699, y: 400 };     // 한 장짜리 케이크 이미지 위치 (css/result.css .cake-part--single)

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.decoding = 'async';
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('이미지를 불러오지 못함: ' + src)); };
      img.src = src;
    });
  }

  /* 카드에 그릴 것 목록 (결과 화면 데이터 → 카드 좌표) */
  function plan(data, ch) {
    var C = Result.CARD, cc = C.characters[data.target];
    if (!cc) return null;
    var r = ch.results[data.scoreKey];
    var f = function (k) { return cc.dir + C.files[k]; };

    // 사도: 결과 화면 포즈 프레임을 같은 크기로 옮김
    var target, tp = cc.target.poses && cc.target.poses[r.target];
    if (tp) {                                            // 포즈별 카드 좌표 직접 지정 (+ 배율)
      var s = cc.target.scale || 1, ft = ch.poses[r.target][tp.frame];
      target = { src: ft[0], x: tp.x, y: tp.y, w: ft[1] * s, h: ft[2] * s };
    } else {
      var t = ch.poses[r.target][cc.target.frame];
      target = { src: t[0], x: t[3] + cc.target.offset.x, y: t[4] + cc.target.offset.y, w: t[1], h: t[2] };
    }

    // 두두: 오프닝 프레임 (오프닝 좌표) + 반전·축소 transform
    var A = global.Opening.CHARACTER_ANCHOR;
    var pose = global.Opening.characterPoses[r.dudu];
    var fr = pose.frames[cc.dudu.frame[r.dudu] || 0];
    var dudu = { src: fr.src, x: A.x + fr.dx - fr.w / 2, y: A.y + fr.dy - fr.h, w: fr.w, h: fr.h };

    // 케이크: 결과 화면과 같은 레이어 순서
    var cake = data.cakeImage
      ? [{ src: data.cakeImage, x: CREAM_SINGLE.x, y: CREAM_SINGLE.y }]
      : global.Cake.cakeLayers(data.cake);
    cake = cake.map(function (l) {
      return { src: l.src, x: l.x + cc.cakeOffset.x, y: l.y + cc.cakeOffset.y, w: l.w, h: l.h };
    });

    return {
      cc: cc, hearts: !!r.hearts,
      srcs: { front: f('front'), room: f('room'), ribbon: f('ribbon'), table: f('table'),
              heart: f('heart'), dudu: dudu.src, target: target.src },
      dudu: dudu, target: target, cake: cake
    };
  }

  function draw(ctx, img, b) {
    ctx.drawImage(img, b.x, b.y, b.w || img.naturalWidth, b.h || img.naturalHeight);
  }

  /* 카드 PNG Blob 만들기 */
  Result.renderCard = function (data, ch) {
    var C = Result.CARD, p = plan(data, ch);
    if (!p) return Promise.reject(new Error('이 사도의 결과 카드 데이터가 없음: ' + data.target));
    var keys = Object.keys(p.srcs).filter(function (k) { return k !== 'heart' || p.hearts; });
    var jobs = keys.map(function (k) { return loadImage(p.srcs[k]); })
      .concat(p.cake.map(function (l) { return loadImage(l.src); }));

    return Promise.all(jobs).then(function (imgs) {
      var im = {};
      keys.forEach(function (k, i) { im[k] = imgs[i]; });
      var cakeImgs = imgs.slice(keys.length);
      var cc = p.cc;

      var canvas = document.createElement('canvas');
      canvas.width = C.width; canvas.height = C.height;
      var ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // 0) 바탕색 (어떤 레이어에도 덮이지 않는 픽셀이 투명 구멍으로 남지 않도록)
      ctx.fillStyle = C.backColor;
      ctx.fillRect(0, 0, C.width, C.height);
      // 1) 안쪽 내용: 방 → 두두 → 사도 → 탁자 → 케이크 → 하트
      draw(ctx, im.room, cc.roomBg);
      ctx.save();
      ctx.setTransform.apply(ctx, cc.dudu.transform);
      draw(ctx, im.dudu, p.dudu);
      ctx.restore();
      draw(ctx, im.target, p.target);
      draw(ctx, im.table, cc.table);
      p.cake.forEach(function (l, i) { draw(ctx, cakeImgs[i], l); });
      if (p.hearts) draw(ctx, im.heart, cc.hearts);
      // 2) 앞쪽 배경 (BG_앞): 가운데가 뚫린 판을 위에 덮어, 뚫린 모양 밖으로 나간 내용을 가림
      ctx.drawImage(im.front, 0, 0, C.width, C.height);
      // 3) 리본 프레임 맨 위
      draw(ctx, im.ribbon, cc.ribbon);

      return new Promise(function (resolve, reject) {
        canvas.toBlob(function (blob) {
          canvas.width = canvas.height = 0;            // 캔버스 메모리 바로 반환 (모바일)
          if (blob) resolve(blob); else reject(new Error('PNG 변환 실패'));
        }, 'image/png');
      });
    });
  };

  /* ---------- 내보내기 ----------
     모바일(터치): 카드를 만드는 동안(약 1초) 탭의 '사용자 동작' 이 끝나 iOS 가 공유를 거절하고,
     iOS 크롬은 blob 다운로드 · 새 창을 '지원하지 않는 형식' 으로 처리함
     → 카드를 미리보기로 띄우고, 그 안의 [이미지 저장] 버튼을 누르는 순간 바로 공유 시트를 엶 (길게 눌러 저장도 가능)
     PC: 바로 다운로드 */
  function isMobile() {
    return !!(global.matchMedia && global.matchMedia('(pointer: coarse)').matches);
  }

  /* 공유할 파일 (미리보기를 열 때 한 번만 만들어 둠). 공유 불가 기기면 null */
  function shareableFile(blob, name) {
    if (!navigator.share || !navigator.canShare || typeof File !== 'function') return null;
    try {
      var file = new File([blob], name, { type: 'image/png' });
      return navigator.canShare({ files: [file] }) ? file : null;
    } catch (e) { return null; }
  }

  function shareFile(file) {
    return navigator.share({ files: [file] }).then(function () { return 'shared'; }, function (e) {
      if (e && e.name === 'AbortError') return 'cancelled';     // 사용자가 공유 창을 닫음
      throw e;
    });
  }

  function download(url, name) {
    var a = document.createElement('a');
    if (!('download' in a)) return false;
    a.href = url; a.download = name; a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    return true;
  }

  /* 카드 미리보기 (화면 전체, 축소된 스테이지 밖에 실제 크기로)
     [이미지 저장] = 이 버튼을 누른 순간 공유 시트 (사진에 저장) → 안 되면 다운로드 → 안 되면 길게 눌러 저장 안내
     열려 있는 동안 뒤의 게임 화면은 숨김 (display:none → 캐릭터 애니메이션 WebP · 반짝이 · 하트 애니메이션 정지)
       휴대폰에서 공유 시트가 뜰 때 뒤 화면이 계속 움직여 버벅이던 문제 대응. 닫으면 그대로 다시 표시 */
  function preview(stage, blob, name, onClose) {
    var url = URL.createObjectURL(blob);
    var file = shareableFile(blob, name);
    var sharing = false;
    var root = document.documentElement;
    root.classList.add('is-card-preview');
    var wrap = document.createElement('div');
    wrap.className = 'card-preview';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-label', '결과 카드');
    wrap.innerHTML = '<img class="card-preview__img" alt="결과 카드">' +
                     '<button type="button" class="card-preview__save">이미지 저장</button>' +
                     '<p class="card-preview__hint">이미지를 길게 눌러 저장할 수도 있어요</p>' +
                     '<button type="button" class="card-preview__close" aria-label="닫기">×</button>';
    wrap.querySelector('img').src = url;
    var hint = wrap.querySelector('.card-preview__hint');
    function say(text) { hint.textContent = text; }        // 미리보기 안 안내 (뒤 화면은 숨겨져 있으므로)
    function close() {
      wrap.remove(); URL.revokeObjectURL(url); file = null;
      root.classList.remove('is-card-preview');
      if (onClose) onClose();
    }
    function save() {
      if (sharing) return;                                 // 공유 시트가 뜨는 중 연속 탭 방지
      if (file) {
        sharing = true;
        shareFile(file).catch(function (e) {
          console.warn('[result-card] share', e);
          if (!download(url, name)) say('이미지를 길게 눌러 저장해 주세요');
        }).then(function () { sharing = false; });
        return;
      }
      say(download(url, name) ? '결과 카드를 저장했어요' : '이미지를 길게 눌러 저장해 주세요');
    }
    wrap.addEventListener('click', function (e) {
      e.stopPropagation();
      if (e.target === wrap || e.target.closest('.card-preview__close')) close();
      else if (e.target.closest('.card-preview__save')) save();
    });
    document.body.appendChild(wrap);
    wrap.querySelector('.card-preview__save').focus({ preventScroll: true });   // 축소된 화면이 스크롤되지 않도록
  }

  function toast(stage, text) {
    var el = stage.querySelector('.card-toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'card-toast';
      el.setAttribute('role', 'status');
      stage.appendChild(el);
    }
    el.textContent = text;
    el.classList.add('is-shown');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('is-shown'); }, 2600);
  }

  /* 버튼 클릭 → 카드 저장 (중복 클릭 방지). screen = ResultScreen */
  Result.saveCard = function (screen) {
    var btn = screen.el.card, stage = screen.stage;
    if (screen.cardBusy || screen.state !== 'result') return Promise.resolve();
    screen.cardBusy = true;
    btn.classList.add('is-pressed');
    btn.setAttribute('aria-busy', 'true');
    var name = Result.CARD.fileName(screen.ch.name, screen.data.scoreKey);
    var url = null;

    function done() {
      screen.cardBusy = false;
      btn.classList.remove('is-pressed');
      btn.removeAttribute('aria-busy');
    }
    function revokeLater(ms) {
      var u = url; url = null;
      setTimeout(function () { URL.revokeObjectURL(u); }, ms);
    }

    return Result.renderCard(screen.data, screen.ch).then(function (blob) {
      if (isMobile()) { preview(stage, blob, name); return; }
      url = URL.createObjectURL(blob);
      if (download(url, name)) { toast(stage, '결과 카드를 저장했어요'); revokeLater(10000); return; }
      var win = global.open(url, '_blank');
      if (win) { revokeLater(60000); return; }
      URL.revokeObjectURL(url); url = null;
      preview(stage, blob, name);
    }).catch(function (e) {
      console.error('[result-card]', e);
      if (url) { URL.revokeObjectURL(url); url = null; }
      toast(stage, '카드를 저장하지 못했어요. 잠시 후 다시 시도해 주세요');
    }).then(done);
  };
})(window);
