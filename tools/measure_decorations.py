"""장식 레이어 PNG 를 '토핑제거' 시안에 맞춰 위치를 찾는 측정 도구 (masked SSD).
사용: python tools/measure_decorations.py  (프로젝트 루트에서)
"""
import json
import cv2
import numpy as np

D = '@장식선택/'
DECOS = [('리본', '리본', [1, 2]), ('별사탕', '별사탕', [0, 1, 2]), ('스프링클', '스프링클', [0, 1, 2]),
         ('눈사람', '눈사람', [0, 1, 2]), ('큐트엔젤날개', '날개', [0, 1]), ('트리', '트리', [0, 1]),
         ('산타', '산타', [2]), ('나뭇잎', '나뭇잎', [1, 2])]
BTN = ['01_ 리본', '02_별사탕', '03_스프링클', '04_눈사람', '05_날개', '06_트리', '07_산타', '08_나뭇잎']


def imread(p, flags=cv2.IMREAD_UNCHANGED):
    return cv2.imdecode(np.fromfile(p, np.uint8), flags)


def find(scene, png, region):
    x0, y0, x1, y1 = region
    sub = scene[y0:y1, x0:x1].astype(np.float32)
    rgb = png[:, :, :3].astype(np.float32)
    a = png[:, :, 3].astype(np.float32) / 255.0
    mask = (a > 0.9).astype(np.float32)                    # 불투명한 부분만 비교
    mask3 = cv2.merge([mask] * 3)
    r = cv2.matchTemplate(sub, rgb, cv2.TM_SQDIFF, mask=mask3)
    _, _, loc, _ = cv2.minMaxLoc(r)
    err = r[loc[1], loc[0]] / max(mask.sum() * 3, 1)
    return x0 + loc[0], y0 + loc[1], float(np.sqrt(err))


out = {}
for file, mock, layers in DECOS:
    scene = imread(D + '장식선택_' + mock + '_토핑제거.jpg', cv2.IMREAD_COLOR)
    out[file] = {}
    for n in layers:
        png = imread(D + '장식_' + file + '_레이어' + str(n) + '.png')
        x, y, e = find(scene, png, (560, 150, 1360, 900))
        out[file][n] = [x, y, png.shape[1], png.shape[0], round(e, 1)]

scene = imread(D + '장식선택_리본.jpg', cv2.IMREAD_COLOR)
out['buttons'] = {}
for b in BTN:
    png = imread(D + '장식_' + b + '.png')
    if b.startswith('07'):
        png = imread(D + '장식_' + b + '_체크.png')            # 시안은 산타가 체크 상태일 수 있음
    x, y, e = find(scene, png, (150, 150, 600, 820))
    out['buttons'][b] = [x, y, round(e, 1)]
for name, (w, h) in {'장식을골라주세요': (577, 74), 'SELECT_01_리본': (687, 185)}.items():
    png = imread(D + name + '.png')
    x, y, e = find(scene, png, (0, 0, 1920, 1080))
    out[name] = [x, y, round(e, 1)]

# 시안의 케이크 본체가 어떤 생크림인지, 위치는 어디인지
import glob
scene = imread(D + '장식선택_산타_토핑제거.jpg', cv2.IMREAD_COLOR)
best = None
for p in glob.glob('@생크림선택/*.png'):
    png = imread(p)
    if png is None or png.ndim < 3 or png.shape[2] != 4 or png.shape[:2] != (436, 524):
        continue
    x, y, e = find(scene, png, (600, 300, 1320, 900))
    if best is None or e < best[3]:
        best = (p, x, y, e)
out['cake'] = best
print(json.dumps(out, ensure_ascii=False, indent=1))
