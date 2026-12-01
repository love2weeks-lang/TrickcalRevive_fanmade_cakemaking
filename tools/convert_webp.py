"""
게임 리소스 PNG → 무손실 WebP 변환 (원본 PNG 는 그대로 둠)

사용법 (프로젝트 루트에서):
    python tools/convert_webp.py            # @ 로 시작하는 리소스 폴더의 PNG 전부 (이미 최신이면 건너뜀)
    python tools/convert_webp.py --force    # 전부 다시 변환

- 무손실(lossless) 변환: 화면에 보이는 픽셀 색·투명도가 원본과 완전히 같음 (변환 후 자동 비교)
  · 완전히 투명한 픽셀의 '숨은 색'만 정리될 수 있음 (화면에 보이지 않는 값)
- 결과: 같은 폴더에 같은 이름의 .webp (예: BG.png → BG.webp). 게임 코드는 .webp 를 사용
- 새 이미지를 추가했다면 이 스크립트를 한 번 실행한 뒤 커밋하면 됩니다.

필요 패키지: pillow, numpy
"""
import argparse, os, sys
from concurrent.futures import ProcessPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def convert(path, force=False):
    import numpy as np
    from PIL import Image
    out = path[:-4] + '.webp'
    if not force and os.path.exists(out) and os.path.getmtime(out) >= os.path.getmtime(path):
        return (path, os.path.getsize(path), os.path.getsize(out), 'skip')
    im = Image.open(path).convert('RGBA')
    tmp = out + '.tmp'
    im.save(tmp, 'WEBP', lossless=True, quality=100, method=5)
    # 검증: 보이는 픽셀(투명도 반영)이 원본과 완전히 같은지
    a = np.asarray(im).astype(np.int32)
    b = np.asarray(Image.open(tmp).convert('RGBA')).astype(np.int32)
    pa = a[..., :3] * a[..., 3:4]; pb = b[..., :3] * b[..., 3:4]
    if a.shape != b.shape or not (a[..., 3] == b[..., 3]).all() or not (pa == pb).all():
        os.remove(tmp)
        return (path, os.path.getsize(path), 0, 'MISMATCH')
    os.replace(tmp, out)
    return (path, os.path.getsize(path), os.path.getsize(out), 'ok')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--force', action='store_true')
    args = ap.parse_args()
    files = []
    for d in sorted(os.listdir(ROOT)):
        if not d.startswith('@') or not os.path.isdir(os.path.join(ROOT, d)):
            continue
        for base, _, names in os.walk(os.path.join(ROOT, d)):
            files += [os.path.join(base, n) for n in names if n.lower().endswith('.png')]
    before = after = 0
    bad = []
    with ProcessPoolExecutor() as ex:
        for path, s0, s1, state in ex.map(convert, files, [args.force] * len(files)):
            if state == 'MISMATCH':
                bad.append(path)
                continue
            before += s0; after += s1
    print(f'{len(files)} PNG → WebP: {before / 1048576:.1f} MB → {after / 1048576:.1f} MB ({after * 100 // max(before, 1)}%)')
    for p in bad:
        print('MISMATCH (변환하지 않음):', os.path.relpath(p, ROOT))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
