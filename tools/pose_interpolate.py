"""
두두 포즈 Idle 애니메이션 생성기 — 2장의 키프레임 사이를 광학 흐름(Optical Flow)으로 보간

사용법 (프로젝트 루트에서):
    python tools/pose_interpolate.py normal
    python tools/pose_interpolate.py normal --preview   # 검토용 콘택트 시트도 저장

필요 패키지: numpy, pillow, opencv-python-headless

원리
  1) Frame A(_1), Frame B(_2)를 오프닝 캔버스 좌표 그대로 하나의 공통 캔버스에 배치
  2) DIS 광학 흐름으로 A→B, B→A 의 픽셀 이동량(흐름장)을 계산
  3) 시간 t 의 중간 프레임 = A 를 흐름의 t 만큼, B 를 (1-t) 만큼 밀어(warp) 만든 뒤 합성
     · 두 원본을 같은 비율로 섞으면 윤곽이 이중으로 보이므로, 대부분 구간은 가까운 쪽 원본 하나만
       변형해서 쓰고 t≈0.5 근처의 짧은 구간에서만 섞음 (선명도 유지)
     · 원화 자체가 다르게 그려진 곳(꼬리 끝 모양, 옷자락 톱니 등)은 흐름으로 이어지지 않으므로
       그 영역은 항상 Frame A 만 쓰고 주변 움직임을 따라 부드럽게 이동 → 모양이 툭 바뀌는 프레임 없음
  4) 시간 곡선: t = (1 - cos 2π·phase) / 2  → A→B→A 가 양 끝에서 자연스럽게 감속·가속 (무한 루프)
  5) Secondary motion: 많이 움직이는 부위(손·꼬리)는 위상을 조금 늦춰 몸통보다 살짝 늦게 따라옴
     (지연 지도는 크게 블러 처리해 부위 경계가 찢어지지 않게 함)
  6) 투명 배경을 유지한 애니메이션 WebP 로 저장
"""
import argparse, os, sys, json
import numpy as np
import cv2
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, '@오프닝')
OUT = os.path.join(ROOT, 'assets', 'anim')

# 포즈별 키프레임과 캔버스 배치 좌표 (js/opening/data.js 의 프레임 위치와 동일한 값)
POSES = {
    'normal':       ('두두_일반_1.png',        (528, 149), '두두_일반_2.png',        (509, 141)),
    'eating':       ('두두_냠냠_1.png',        (521, 155), '두두_냠냠_2.png',        (520, 152)),
    'sad':          ('두두_슬픔_1.png',        (523, 154), '두두_슬픔_2.png',        (521, 151)),
    'happy':        ('두두_행복_1.png',        (476, 150), '두두_행복_2.png',        (476, 156)),
    'joy':          ('두두_기쁨_1.png',        (525, 166), '두두_기쁨_2.png',        (525, 165)),
    'cheekHolding': ('두두_볼_holding_1.png',  (532, 151), '두두_볼_holding_2.png',  (533, 154)),
    'cheekAfter':   ('두두_볼_after_1.png',    (491, 155), '두두_볼_after_2.png',    (492, 158)),
    # 사도 (생크림 선택 화면) — js/cake/apostles.js 의 프레임 위치와 동일한 값
    'butter': ('../@생크림선택/버터_기본_1.png',     (1118, 194), '../@생크림선택/버터_기본_2.png',     (1070, 192)),
    'daya':   ('../@생크림선택/다야_기본_1.png',     (938, 207),  '../@생크림선택/다야_기본_2.png',     (937, 207)),
    'amelia': ('../@생크림선택/아멜리아_기본_1.png', (1176, 168), '../@생크림선택/아멜리아_기본_2.png', (1176, 173)),
    'sylvia': ('../@생크림선택/실비아_기본_1.png',   (1085, 144), '../@생크림선택/실비아_기본_2.png',   (1109, 138)),
    'seline': ('../@생크림선택/셀리네_기본_1.png',   (1153, 154), '../@생크림선택/셀리네_기본_2.png',   (1148, 155)),
    # 결과 화면 사도 표정 — js/result/result-data.js 의 poses 좌표와 동일한 값 (결과 화면 캔버스)
    'amelia_smug':   ('../@캐릭터리소스/아멜리아_기쁨_1.png', (1219, 154), '../@캐릭터리소스/아멜리아_기쁨_2.png', (1224, 159)),
    'amelia_happy':  ('../@캐릭터리소스/아멜리아_행복_1.png', (1217, 146), '../@캐릭터리소스/아멜리아_행복_2.png', (1216, 143)),
    'amelia_eating': ('../@캐릭터리소스/아멜리아_냠냠_1.png', (1214, 169), '../@캐릭터리소스/아멜리아_냠냠_2.png', (1212, 163)),
    'amelia_moved':  ('../@캐릭터리소스/아멜리아_슬픔_1.png', (1203, 171), '../@캐릭터리소스/아멜리아_슬픔_2.png', (1206, 180)),
    'sylvia_basic':     ('../@캐릭터리소스/실비아_기본_1.png', (1094, 152), '../@캐릭터리소스/실비아_기본_2.png', (1118, 146)),
    'sylvia_eating':    ('../@캐릭터리소스/실비아_냠냠_1.png', (1120, 143), '../@캐릭터리소스/실비아_냠냠_2.png', (1092, 148)),
    'sylvia_surprised': ('../@캐릭터리소스/실비아_놀람_1.png', (1121, 146), '../@캐릭터리소스/실비아_놀람_2.png', (1096, 153)),
    'sylvia_joy':       ('../@캐릭터리소스/실비아_기쁨_1.png', (1114, 148), '../@캐릭터리소스/실비아_기쁨_2.png', (1093, 149)),
    'sylvia_happy':     ('../@캐릭터리소스/실비아_행복_1.png', (1118, 149), '../@캐릭터리소스/실비아_행복_2.png', (1094, 153)),
    # 다야: 케이크 화면(원본 크기) 좌표로 생성 → 결과 화면에서 레이어 전체를 scale(1.05) (js/result/result-data.js)
    'daya_basic':  ('../@캐릭터리소스/다야_기본_1.png', (938, 207), '../@캐릭터리소스/다야_기본_2.png', (937, 207)),
    'daya_eating': ('../@캐릭터리소스/다야_냠냠_1.png', (989, 207), '../@캐릭터리소스/다야_냠냠_2.png', (954, 206)),
    'daya_sad':    ('../@캐릭터리소스/다야_슬픔_1.png', (940, 205), '../@캐릭터리소스/다야_슬픔_2.png', (940, 202)),
    'daya_joy':    ('../@캐릭터리소스/다야_기쁨_1.png', (960, 193), '../@캐릭터리소스/다야_기쁨_2.png', (955, 185)),
    'daya_happy':  ('../@캐릭터리소스/다야_행복_2.png', (941, 210), '../@캐릭터리소스/다야_행복_1.png', (943, 213)),
    # 셀리네: 케이크 화면(원본 크기) 좌표로 생성 → 결과 화면에서 레이어 전체를 scale(1.09) (시안 측정)
    'seline_basic':  ('../@캐릭터리소스/셀리네_기본_1.png', (1153, 154), '../@캐릭터리소스/셀리네_기본_2.png', (1148, 155)),
    'seline_eating': ('../@캐릭터리소스/셀리네_냠냠_1.png', (1153, 144), '../@캐릭터리소스/셀리네_냠냠_2.png', (1144, 145)),
    'seline_angry':  ('../@캐릭터리소스/셀리네_분노_1.png', (1163, 158), '../@캐릭터리소스/셀리네_분노_2.png', (1162, 154)),
    'seline_joy':    ('../@캐릭터리소스/셀리네_기쁨_1.png', (1156, 159), '../@캐릭터리소스/셀리네_기쁨_2.png', (1150, 158)),
    'seline_happy':  ('../@캐릭터리소스/셀리네_행복_1.png', (1153, 149), '../@캐릭터리소스/셀리네_행복_2.png', (1152, 146)),
    # 버터: 결과 화면 좌표 그대로 (원본 크기 1.0)
    'butter_basic':  ('../@캐릭터리소스/버터_기본_1.png', (1131, 197), '../@캐릭터리소스/버터_기본_2.png', (1083, 195)),
    'butter_eating': ('../@캐릭터리소스/버터_냠냠_1.png', (1106, 198), '../@캐릭터리소스/버터_냠냠_2.png', (1107, 193)),
    'butter_sad':    ('../@캐릭터리소스/버터_슬픔_1.png', (1156, 240), '../@캐릭터리소스/버터_슬픔_2.png', (1131, 236)),
    'butter_joy':    ('../@캐릭터리소스/버터_기쁨_1.png', (1119, 196), '../@캐릭터리소스/버터_기쁨_2.png', (1078, 194)),
    'butter_happy':  ('../@캐릭터리소스/버터_행복_2.png', (1084, 187), '../@캐릭터리소스/버터_행복_1.png', (1130, 174)),
}

DEFAULTS = dict(
    duration=1.8,      # 루프 길이(초)
    fps=30,            # 출력 프레임률
    lag=0.06,          # secondary motion 최대 위상 지연 (한 주기 대비 비율, 0.06 ≈ 0.1초)
    blend=0.16,        # t=0.5 주변에서 두 원본을 섞는 구간 반폭 (작을수록 선명, 너무 작으면 툭 바뀜)
    quality=78,        # WebP 품질 (78 ≈ 86 과 육안 차이 없음, 용량 약 20% 감소)
    fix_grow=45,       # '원화가 다른 영역'을 넓히는 크기(px). 경계에 이중 윤곽이 보이면 키움
    fix_motion=1.0,    # '원화가 다른 영역'이 따라가는 움직임 비율. 꼬리 등이 과하게 꺾이면 낮춤
)

# 포즈별 덮어쓰기 (명령줄 인자로 직접 지정하면 그 값이 우선)
POSE_OPTS = {
    # 냠냠: 꼬리 끝이 _1 은 둥근 고리, _2 는 위로 꺾인 갈고리라 끝까지 따라가면 과하게 꺾임 → 움직임 축소
    #       얼굴은 두 원화에서 눈·입 위치가 조금씩 달라 보간하면 일그러짐 → 얼굴을 한 덩어리로 고정
    #       (양쪽 볼 윤곽까지 완전히 덮도록 볼 타원을 따로 추가 — 경계가 볼 안에 오면 윤곽이 이중으로 보임.
    #        입가의 손은 덮지 않아 계속 움직임)
    'eating': {'fix_motion': 0.35, 'rigid': [(856, 430, 160, 112),     # 눈·눈썹·입
                                              (735, 500, 62, 58),      # 화면 왼쪽 볼
                                              (968, 485, 58, 58)]},    # 화면 오른쪽 볼
    # 사도: 얼굴은 한 덩어리로 이동. 책상(y=661) 뒤는 보이지 않으므로 crop_bottom 아래는 저장하지 않음(용량 절감)
    'butter': {'crop_bottom': 720, 'rigid': [(1378, 409, 140, 90)]},
    'daya':   {'crop_bottom': 720, 'rigid': [(1384, 397, 105, 90)]},
    'amelia': {'crop_bottom': 714, 'rigid': [(1376, 403, 135, 90)]},
    'sylvia': {'crop_bottom': 720, 'rigid': [(1388, 469, 105, 78)]},
    'seline': {'crop_bottom': 720, 'rigid': [(1365, 429, 120, 85)]},
    # 결과 화면: 탁자(y≈640~) 뒤는 보이지 않으므로 720 아래는 저장하지 않음. 얼굴은 한 덩어리로 이동
    'amelia_smug':   {'crop_bottom': 720, 'rigid': [(1419, 389, 120, 88)]},
    'amelia_happy':  {'crop_bottom': 720, 'rigid': [(1420, 381, 110, 85)]},
    'amelia_eating': {'crop_bottom': 720, 'rigid': [(1416, 404, 112, 88)]},
    'amelia_moved':  {'crop_bottom': 720, 'rigid': [(1405, 406, 115, 88)]},
    # 실비아: 꼬리가 탁자 오른쪽 바깥까지 내려와 보이므로 아래를 자르지 않음 (crop_bottom 없음)
    'sylvia_basic':     {'rigid': [(1397, 477, 100, 76)]},
    'sylvia_eating':    {'rigid': [(1396, 486, 100, 76)]},
    'sylvia_surprised': {'rigid': [(1396, 484, 100, 76)]},
    'sylvia_joy':       {'rigid': [(1395, 483, 100, 76)]},
    'sylvia_happy':     {'rigid': [(1395, 480, 100, 76)]},
    # 다야: 아래를 자르지 않음 (꼬리·머리카락이 탁자 옆으로 보일 수 있음). 얼굴 = 케이크 화면 다야 기준
    'daya_basic':  {'rigid': [(1384, 397, 105, 90)]},
    'daya_eating': {'rigid': [(1384, 397, 105, 90)]},
    'daya_sad':    {'rigid': [(1384, 397, 105, 90)]},
    'daya_joy':    {'rigid': [(1384, 390, 105, 90)]},
    'daya_happy':  {'rigid': [(1384, 400, 105, 90)]},
    # 셀리네: 긴 머리카락이 탁자 오른쪽 옆으로 내려오므로 자르지 않음. 얼굴 = 케이크 화면 셀리네 기준
    'seline_basic':  {'rigid': [(1365, 429, 120, 85)]},
    'seline_eating': {'rigid': [(1365, 419, 120, 85)]},
    'seline_angry':  {'rigid': [(1370, 433, 120, 85)]},
    'seline_joy':    {'rigid': [(1365, 434, 120, 85)]},
    'seline_happy':  {'rigid': [(1365, 424, 120, 85)]},
    # 버터: 얼굴 = 케이크 화면 버터 얼굴 영역을 결과 위치로 옮긴 값
    'butter_basic':  {'rigid': [(1391, 412, 140, 90)]},
    'butter_eating': {'rigid': [(1385, 415, 140, 90)]},
    'butter_sad':    {'rigid': [(1395, 455, 140, 90)]},
    'butter_joy':    {'rigid': [(1390, 412, 140, 90)]},
    'butter_happy':  {'rigid': [(1380, 405, 140, 90)]},
}
# rigid: [(cx, cy, rx, ry), ...]  오프닝 캔버스 좌표의 타원 (여러 개면 하나로 합쳐 같은 이동량 적용).
#        이 안은 Frame A 하나만 쓰고 형태 변형 없이 '통째로 이동'만 함 (머리 끄덕임은 유지, 얼굴 일그러짐 없음)


def load_rgba(path):
    return np.asarray(Image.open(path).convert('RGBA'), dtype=np.float32) / 255.0


def place(img, x, y, ox, oy, W, H):
    """공통 캔버스(W×H, 원점 ox,oy)에 img 를 (x,y) 캔버스 좌표로 배치"""
    c = np.zeros((H, W, 4), np.float32)
    h, w = img.shape[:2]
    c[y - oy:y - oy + h, x - ox:x - ox + w] = img
    return c


def flow_input(rgba):
    """흐름 계산용 그레이: 회색 배경 위에 합성 → 윤곽·실루엣이 잘 잡히도록"""
    a = rgba[..., 3:4]
    rgb = rgba[..., :3] * a + 0.5 * (1 - a)
    g = cv2.cvtColor((rgb * 255).astype(np.uint8), cv2.COLOR_RGB2GRAY)
    return g


def compute_flow(g0, g1):
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_ULTRAFAST)
    dis.setFinestScale(0)            # 원본 해상도까지 정밀 계산
    dis.setPatchSize(12)
    dis.setPatchStride(4)
    dis.setGradientDescentIterations(25)
    dis.setVariationalRefinementIterations(10)
    dis.setVariationalRefinementAlpha(20.0)
    dis.setVariationalRefinementDelta(5.0)
    dis.setVariationalRefinementGamma(10.0)
    dis.setUseMeanNormalization(True)
    dis.setUseSpatialPropagation(True)
    f = dis.calc(g0, g1, None)
    # 매끄럽게: 작은 노이즈 제거 (형태 찌그러짐 방지)
    f = np.dstack([cv2.bilateralFilter(np.ascontiguousarray(f[..., c]), 9, 6, 9) for c in range(2)])
    return f.astype(np.float32)


def warp(img, flow):
    """역방향 워핑: out(x) = img(x + flow(x))"""
    H, W = flow.shape[:2]
    gx, gy = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
    mx = gx + flow[..., 0]; my = gy + flow[..., 1]
    return cv2.remap(img, mx, my, interpolation=cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=0)


def premul(rgba):
    out = rgba.copy(); out[..., :3] *= rgba[..., 3:4]; return out


def unpremul(p):
    a = np.clip(p[..., 3:4], 0, 1)
    rgb = np.where(a > 1e-4, p[..., :3] / np.maximum(a, 1e-4), 0)
    return np.concatenate([np.clip(rgb, 0, 1), a], axis=-1)


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def build(pose, opt, preview=False):
    fa, pa, fb, pb = POSES[pose]
    A = load_rgba(os.path.join(SRC, fa)); B = load_rgba(os.path.join(SRC, fb))
    ox = min(pa[0], pb[0]); oy = min(pa[1], pb[1])
    W = max(pa[0] + A.shape[1], pb[0] + B.shape[1]) - ox
    H = max(pa[1] + A.shape[0], pb[1] + B.shape[0]) - oy
    pad = 24                                  # 움직임이 캔버스 밖으로 잘리지 않게 여유
    ox -= pad; oy -= pad; W += pad * 2; H += pad * 2
    A = place(A, pa[0], pa[1], ox, oy, W, H)
    B = place(B, pb[0], pb[1], ox, oy, W, H)

    gA, gB = flow_input(A), flow_input(B)
    F_ab = compute_flow(gA, gB)   # A 의 픽셀이 B 에서 어디로 갔는지
    F_ba = compute_flow(gB, gA)

    # '원화가 다르게 그려진 영역' 찾기: 중간 시점(t=0.5)으로 양쪽을 옮겨도 서로 다른 곳
    pA0, pB0 = premul(A), premul(B)
    mA = warp(pA0, -0.25 * F_ab + 0.25 * F_ba)
    mB = warp(pB0, 0.25 * F_ab - 0.25 * F_ba)
    D = cv2.GaussianBlur(np.abs(mA - mB).mean(axis=-1), (0, 0), 4)
    fixed = np.clip((D - 0.05) / 0.07, 0, 1)
    fixed = cv2.morphologyEx(fixed, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))   # 가는 윤곽선 차이는 제외
    fixed = cv2.dilate(fixed, np.ones((opt['fix_grow'], opt['fix_grow']), np.uint8))
    # 경계가 흐려지는 구간이 '두 원화가 같은 곳'에 오도록: 안쪽은 꽉 채우고 바깥으로만 부드럽게
    fixed = np.clip(cv2.GaussianBlur(fixed, (0, 0), opt['fix_grow'] / 2) * 2.2, 0, 1)
    # 이 영역은 항상 Frame A 하나만 사용(형태가 툭 바뀌지 않음) + 흐름을 크게 다듬어 주변과 함께 부드럽게 이동
    smooth_ab = cv2.GaussianBlur(F_ab, (0, 0), 18) * opt['fix_motion']
    smooth_ba = cv2.GaussianBlur(F_ba, (0, 0), 18) * opt['fix_motion']
    f3 = fixed[..., None]
    F_ab = F_ab * (1 - f3) + smooth_ab * f3
    F_ba = F_ba * (1 - f3) + smooth_ba * f3
    # 고정 영역(얼굴 등): 영역 안 흐름을 하나의 이동량(중앙값)으로 통일 → 모양은 그대로, 위치만 따라 움직임
    alpha_any = np.maximum(A[..., 3], B[..., 3])
    rigid_all = np.zeros((H, W), np.float32)
    if opt.get('rigid'):
        rm = np.zeros((H, W), np.float32)
        for (cx, cy, rx, ry) in opt['rigid']:
            cv2.ellipse(rm, (int(cx - ox), int(cy - oy)), (int(rx), int(ry)), 0, 0, 360, 1.0, -1)
        sel = (rm > 0.5) & (alpha_any > 0.5)
        v_ab = np.median(F_ab[sel], axis=0); v_ba = np.median(F_ba[sel], axis=0)   # 전체가 같은 이동량
        rm = np.clip(cv2.GaussianBlur(rm, (0, 0), 14) * 1.6, 0, 1)   # 바깥으로만 부드럽게 이어짐
        r3 = rm[..., None]
        F_ab = F_ab * (1 - r3) + v_ab * r3
        F_ba = F_ba * (1 - r3) + v_ba * r3
        fixed = np.maximum(fixed, rm)
        rigid_all = rm
        print(f'  rigid x{len(opt["rigid"])} move A→B = ({v_ab[0]:.1f}, {v_ab[1]:.1f})px')

    if preview:
        os.makedirs(os.path.join(OUT, '_preview'), exist_ok=True)
        Image.fromarray((fixed * 255).astype(np.uint8)).save(os.path.join(OUT, '_preview', pose + '_fixed_mask.png'))

    # secondary motion 지연 지도: 움직임이 큰 곳일수록 늦게 (0 ~ lag)
    mag = np.linalg.norm(F_ab, axis=-1) * np.maximum(A[..., 3], B[..., 3])
    ref = np.percentile(mag[mag > 0.5], 95) if (mag > 0.5).any() else 1.0
    lag = np.clip(mag / max(ref, 1e-3), 0, 1)
    lag = cv2.GaussianBlur(lag, (0, 0), 45)
    lag = lag / max(lag.max(), 1e-6) * opt['lag']
    if rigid_all.any():   # 고정 영역 안은 같은 시간으로 → 부위별 시차로 얼굴이 기울어지지 않게
        lag = lag * (1 - rigid_all) + float(lag[rigid_all > 0.9].mean()) * rigid_all

    pA, pB = premul(A), premul(B)
    n = int(round(opt['duration'] * opt['fps']))
    frames = []
    for i in range(n):
        phase = i / n
        t = (1 - np.cos(2 * np.pi * (phase - lag))) / 2          # 픽셀별 시간 (H×W)
        t3 = t[..., None]
        # 중간 시점에서 각 원본으로 거슬러 가는 흐름 (선형 운동 근사)
        F_tA = (-(1 - t3) * t3 * F_ab + t3 * t3 * F_ba)
        F_tB = ((1 - t3) * (1 - t3) * F_ab - t3 * (1 - t3) * F_ba)
        wA = warp(pA, F_tA)
        wB = warp(pB, F_tB)
        # 일반 영역: t≈0.5 주변에서 부드럽게 A→B 로 넘어감 (두 결과가 거의 같아 잔상 없음)
        # 원화가 다른 영역(fixed): 항상 A → 모양이 순간적으로 바뀌는 프레임이 없음
        m = smoothstep(0.5 - opt['blend'], 0.5 + opt['blend'], t) * (1 - fixed)
        m = m[..., None]                                                 # B 쪽 가중치
        frames.append(unpremul(wA * (1 - m) + wB * m))

    if opt.get('crop_bottom'):
        H = min(H, opt['crop_bottom'] - oy)
        frames = [f[:H] for f in frames]

    os.makedirs(OUT, exist_ok=True)
    out_path = os.path.join(OUT, pose + '.webp')
    ims = [Image.fromarray((f * 255 + 0.5).astype(np.uint8), 'RGBA') for f in frames]
    dur = int(round(1000 / opt['fps']))
    ims[0].save(out_path, save_all=True, append_images=ims[1:], duration=dur, loop=0,
                quality=opt['quality'], method=6, alpha_quality=100, lossless=False,
                minimize_size=True, allow_mixed=True)
    meta = {'pose': pose, 'x': ox, 'y': oy, 'w': W, 'h': H, 'frames': n, 'frameMs': dur,
            'src': 'assets/anim/' + pose + '.webp'}
    print(json.dumps(meta, ensure_ascii=False), os.path.getsize(out_path) // 1024, 'KB')

    if preview:
        prev_dir = os.path.join(OUT, '_preview'); os.makedirs(prev_dir, exist_ok=True)
        bg = Image.open(os.path.join(SRC, 'BG.png')).convert('RGBA').crop((ox, oy, ox + W, oy + H))
        for k in range(n):
            c = bg.copy(); c.alpha_composite(ims[k]); c.convert('RGB').save(os.path.join(prev_dir, f'{pose}_{k:03d}.jpg'), quality=90)
    return meta, frames, (A, B), (ox, oy, W, H)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('poses', nargs='+')
    ap.add_argument('--preview', action='store_true')
    for k, v in DEFAULTS.items():
        ap.add_argument('--' + k, type=type(v), default=None)
    a = ap.parse_args()
    for p in a.poses:
        opt = dict(DEFAULTS, **POSE_OPTS.get(p, {}))
        opt.update({k: getattr(a, k) for k in DEFAULTS if getattr(a, k) is not None})
        build(p, opt, a.preview)
