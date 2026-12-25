#!/usr/bin/env python3
"""쏙쏙이·돌돌이·달팽이의 관절 다시 나누기.

tools/art/small-neighbors의 원화 한 칸에서 부위를 떼어, 겹치는 자리까지 같은 부위의 픽셀로 채운 레이어를 만든 뒤
게임이 쓰는 칸으로 굽는다. 다리는 친구들처럼 몸 뒤로 깊이 겹쳐 움직여도 틈이 나지 않는다. 새로 그리는 것은 없다.

  python3 tools/rig-small-neighbors.py [--sheet out.png]
"""
import math, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / 'tools/art/small-neighbors'
OUT = ROOT / 'app/src/main/assets/web/assets/forest'
K = 4  # 네 배로 키워 돌리고 줄인다


def load(name, cell=0, size=160):
    im = Image.open(ART / name).convert('RGBA')
    if size:
        im = im.crop((cell * size, 0, (cell + 1) * size, size))
    return np.asarray(im).astype(float)


def grid(shape):
    y, x = np.mgrid[:shape[0], :shape[1]].astype(float)
    return x + .5, y + .5


def ellipse(shape, cx, cy, rx, ry, turn=0):
    """가장자리가 부드러운 타원 마스크(0~1)."""
    x, y = grid(shape)
    x, y = x - cx, y - cy
    c, s = math.cos(turn), math.sin(turn)
    u, v = (x * c + y * s) / rx, (-x * s + y * c) / ry
    d = np.hypot(u, v)
    return np.clip((1 - d) * min(rx, ry) + .5, 0, 1)


def above(shape, line):
    """점들을 잇는 매끈한 선 위쪽이면 1."""
    x, y = grid(shape)
    xs, ys = zip(*sorted(line))
    return np.clip(np.interp(x, xs, ys) - y + .5, 0, 1)


def fill(src, valid, mask):
    """mask 안에서 valid가 아닌 곳을 가장 가까운 가장자리에 비춘 같은 부위의 픽셀로 채운다."""
    valid = valid & (src[..., 3] > 235)
    idx = ndimage.distance_transform_edt(~valid, return_distances=False, return_indices=True)
    yy, xx = np.indices(valid.shape)
    my, mx = 2 * idx[0] - yy, 2 * idx[1] - xx
    ok = (my >= 0) & (mx >= 0) & (my < valid.shape[0]) & (mx < valid.shape[1])
    my, mx = np.where(ok, my, idx[0]), np.where(ok, mx, idx[1])
    good = valid[my, mx]
    rgb = np.where(good[..., None], src[my, mx, :3], src[idx[0], idx[1], :3])
    rgb = np.where(valid[..., None], src[..., :3], rgb)
    return np.dstack([rgb, mask * 255])


def soften(src, valid, mask, sigma=7):
    """넓게 가려진 자리: 둘레 색을 이어 번지게 하고 원화의 종이 결을 얹는다."""
    valid = valid & (src[..., 3] > 235)
    v = valid.astype(float)
    near = ndimage.distance_transform_edt(~valid, return_distances=False, return_indices=True)
    flat = src[near[0], near[1], :3]
    blur = lambda im, w: np.dstack([ndimage.gaussian_filter(im[..., i] * w, sigma) for i in range(3)]) / np.maximum(ndimage.gaussian_filter(w, sigma), 1e-4)[..., None]
    base = blur(flat, .02 + v)
    fine = np.dstack([ndimage.gaussian_filter(src[..., i], 1.6) for i in range(3)])
    grain = np.where(ndimage.binary_erosion(valid, iterations=3)[..., None], src[..., :3] - fine, 0)
    ys, xs = np.nonzero(ndimage.binary_erosion(valid, iterations=9))
    cy, cx, n = int(ys.mean()), int(xs.mean()), 9
    yy, xx = np.indices(valid.shape)
    tile = lambda k, c: c + np.abs((k % (4 * n)) - 2 * n) - n
    rgb = base + grain[tile(yy, cy), tile(xx, cx)]
    return np.dstack([np.where(valid[..., None], src[..., :3], rgb), mask * 255])


def big(layer):
    """미리 곱한 알파로 네 배 확대."""
    a = layer[..., 3:] / 255
    pre = np.dstack([layer[..., :3] * a, layer[..., 3]])
    return np.dstack([ndimage.zoom(pre[..., i], K, order=1, grid_mode=True, mode='nearest') for i in range(4)])


def place(layer, turn=0, pivot=(0, 0), move=(0, 0), scale=(1, 1)):
    """pivot을 중심으로 돌리고 늘인 뒤 옮긴다(원본 픽셀 단위)."""
    c, s = math.cos(turn), math.sin(turn)
    fwd = np.array([[c * scale[0], -s * scale[1]], [s * scale[0], c * scale[1]]])
    inv = np.linalg.inv(fwd)
    p = np.array(pivot) * K - .5
    q = p + np.array(move) * K
    swap = inv[::-1, ::-1]
    off = p[::-1] - swap @ q[::-1]
    return np.dstack([ndimage.affine_transform(layer[..., i], swap, off, order=1) for i in range(4)])


def over(*layers):
    out = np.zeros_like(layers[0])
    for l in layers:
        out = l + out * (1 - l[..., 3:] / 255)
    return out


def small(pre):
    h, w = pre.shape[0] // K, pre.shape[1] // K
    s = pre.reshape(h, K, w, K, 4).mean((1, 3))
    a = s[..., 3:] / 255
    rgb = np.where(a > .004, s[..., :3] / np.maximum(a, .004), 0)
    return np.dstack([rgb, np.where(s[..., 3] < 2, 0, s[..., 3])]).clip(0, 255).round().astype(np.uint8)


def save(frames, path, **kw):
    im = Image.fromarray(np.hstack(frames), 'RGBA')
    im.save(OUT / path, **kw)
    print(path, im.size)
    return frames


ease = lambda u: (lambda x: x * x * (3 - 2 * x))(min(1, max(0, u)))
TAU = 2 * math.pi


def ease_a(u):
    u = np.clip(u, 0, 1)
    return u * u * (3 - 2 * u)


# ---------------------------------------------------------------- 쏙쏙이
def rove():
    src = load('rove-beetle.png')
    S = src.shape[:2]
    x, y = grid(S)
    r, g, b = src[..., 0], src[..., 1], src[..., 2]
    lum = src[..., :3].mean(-1)
    orange = (r - b > 62) & (r > 135)
    wing_line = y > np.interp(x, [96, 113.6], [65.5, 83.2])
    tail = orange & ~((x < 114) & wing_line)

    head_m = ellipse(S, 47.6, 101.4, 29.2, 25.2)
    eyes = ellipse(S, 29.2, 105.2, 4.2, 7) + ellipse(S, 45.7, 107.8, 4.2, 7)
    inside = (ellipse(S, 47.6, 101.4, 27.6, 23.6) > .9) & ~((x > 50) & (y > 118))
    head = soften(src, inside & (eyes < .02), head_m)
    head[eyes > 0, :3] = src[eyes > 0, :3]

    body_m = ellipse(S, 94.5, 102, 33.6, 22)
    dark = (ellipse(S, 94.5, 102, 32, 20.4) > .9) & (lum < 118) & (x > 78) & (y < 112) & ~tail
    body = soften(src, dark, body_m)
    tan = orange & ~tail & (y < 97) & (x > 52)
    tan = ndimage.binary_opening(tan, iterations=1)
    wing_m = np.clip(ndimage.gaussian_filter(ndimage.binary_closing(tan, iterations=3).astype(float), .8) * 2 - .5, 0, 1)
    # 머리 뒤로도 겹치게 등딱지를 앞쪽으로 조금 이어 둔다.
    wing_m = np.maximum(wing_m, ellipse(S, 82, 87, 27, 16) * (x < 78) * (y < 92))
    wing = fill(src, ndimage.binary_erosion(tan), wing_m)

    # 꽁무니 세 마디. 앞 마디가 뒤 마디를 덮고, 가려진 쪽까지 타원으로 채운다.
    seg = [dict(e=(117.2, 79.0, 20.5, 11.6, .74), pin=(113, 86)),
           dict(e=(125.0, 64.2, 18.8, 13.6, .66), pin=(121, 73)),
           dict(e=(125.0, 45.6, 18.2, 12.2, .93), pin=(127, 56))]
    masks = [ellipse(S, *q['e']) for q in seg]
    layers = []
    # 원화의 바깥 윤곽은 그대로 두고, 앞 마디에 가려진 쪽만 타원으로 잇는다.
    def deep(e):
        u, v = x - e[0], y - e[1]
        c, z = math.cos(e[4]), math.sin(e[4])
        return np.hypot((u * c + v * z) / e[2], (-u * z + v * c) / e[3])
    d = [deep(q['e']) for q in seg]
    owner = np.where(d[0] < 1, 0, np.where(d[1] < 1, 1, np.where(d[2] < 1, 2, np.argmin(np.dstack(d), 2))))
    tail_a = src[..., 3] / 255 * ndimage.binary_dilation(tail, iterations=1) * (x > 98) * (y < 97)
    masks = [np.maximum(m, np.clip(ndimage.gaussian_filter(tail_a * (owner == i), .8) * 1.6 - .3, 0, 1)) for i, m in enumerate(masks)]
    for i, q in enumerate(seg):
        core = ellipse(S, q['e'][0], q['e'][1], q['e'][2] - 1.6, q['e'][3] - 1.6, q['e'][4]) > .9
        own = core & tail
        for j in range(i):
            own &= ellipse(S, seg[j]['e'][0], seg[j]['e'][1], seg[j]['e'][2] + 1, seg[j]['e'][3] + 1, seg[j]['e'][4]) < .1
        layers.append(big(fill(src, own, masks[i])))

    # 발은 원화의 둥근 발에 같은 색 다리를 이어 몸 뒤로 숨긴다.
    foot_src = np.roll(src, (0, 0), (0, 1))
    ball = ellipse(S, 67.8, 122.2, 5.5, 5.4)
    stem = np.clip(4.6 - np.abs(x - 67.8), 0, 1) * (y > 100) * (y < 122)
    foot = big(fill(foot_src, ellipse(S, 67.8, 122.6, 4.4, 4.2) > .9, np.maximum(ball, stem)))

    # 더듬이는 머리 뒤에서 나온다.
    feel = []
    for box, pin in (((20, 66, 38, 79.5), (36.5, 81)), ((40, 60, 53, 78), (50.5, 80))):
        m = (x > box[0]) & (x < box[2] + 1) & (y > box[1]) & (y < box[3] + 5) & (lum < 150)
        lay = src.copy()
        lay[..., 3] *= m
        feel.append((big(lay), pin))
    H, B, W = big(head), big(body), big(wing)

    def pose(t, raised=0):
        """t는 걸음 0~1, raised는 꽁무니를 든 정도."""
        bob = 0 if raised else .7 * math.sin(2 * TAU * t)
        sway = .035 * math.sin(TAU * t)
        turn, at, tails = 0, np.array([0., bob]), []
        # 마디를 하나씩 이어 돌린다: 뒤 마디는 앞 마디의 회전을 물려받는다.
        chain = []
        M, T = np.eye(2), np.array([0., bob])
        for i, q in enumerate(seg):
            a = -(raised * (.30, .55, .62)[i]) + sway * (i + 1) * .7
            R = np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]])
            pin = np.array(q['pin'], float)
            T = T + M @ (pin - R @ pin)
            M = M @ R
            chain.append((math.atan2(M[1, 0], M[0, 0]), T.copy()))
        for lay, (a, tr) in reversed(list(zip(layers, chain))):
            tails.append(place(lay, a, (0, 0), tr))
        legs = []
        for i, hx in enumerate((71, 91, 111)):
            p = TAU * (t + (0, .5, .16)[i])
            swing = 0 if raised else .30 * math.sin(p)
            lift = 0 if raised else max(0, math.cos(p)) * 2.4
            legs.append(place(foot, swing, (67.8, 107), (hx - 67.8, -lift + 1.6)))
        nod = 0 if raised else .4 * math.sin(2 * TAU * t + 1)
        bow = raised * 2.2
        whisk = [place(l, .12 * math.sin(TAU * t + i * 1.6) - raised * .22, pin, (0, bob + nod + bow)) for i, (l, pin) in enumerate(feel)]
        return small(over(*tails, *legs, place(B, 0, (0, 0), (0, bob)), place(W, 0, (0, 0), (0, bob)), *whisk,
                          place(H, 0, (0, 0), (0, bob + nod + bow))))

    walk = save([pose(i / 6) for i in range(6)], 'creatures/rove-beetle.png', optimize=True)
    up = save([pose(0, ease(i / 7) * 1) for i in range(8)], 'creatures/rove-beetle-raise.png', optimize=True)
    return [walk, up]


# ---------------------------------------------------------------- 돌돌이
def pillbug():
    src = load('pillbug.png')
    S = src.shape[:2]
    x, y = grid(S)
    lum = src[..., :3].mean(-1)
    head_e = (45.4, 96.8, 22.2, 21)
    head_m = ellipse(S, *head_e)
    head = fill(src, (ellipse(S, 45.4, 96.8, 20.6, 19.4) > .9) & ~((x > 54) & (y > 112)), head_m)

    floor = [(20, 112), (45, 115), (60, 116.6), (75, 117), (90, 116.2), (102, 114.4), (114, 111.8), (124, 109), (134, 106.6), (141, 102), (147, 93), (160, 60)]
    first = ellipse(S, 60.5, 87.2, 29, 29.6)
    dome = np.clip(np.maximum(src[..., 3] / 255 * ((x > 60) | ((x > 46.6) & (y < 62))), first), 0, 1)
    part = 30 + (y - 62) * .5
    whisk_m = [((x > 14) & (x < part) & (y > 64) & (y < 84)), ((x > part) & (x < 47) & (y > 63) & (y < 84))]
    dark = lum < 112
    antenna = ndimage.binary_dilation((whisk_m[0] | whisk_m[1]) & (lum < 122), iterations=2)
    solid = src[..., 3] > 250
    valid = solid & (ellipse(S, 45.4, 96.8, 24, 22.8) < .05) & ~antenna & (above(S, [(a, b - 3) for a, b in floor]) > .9)
    solid_m = ndimage.binary_erosion(ndimage.binary_closing(np.pad(dome > .5, 6), iterations=4)[6:-6, 6:-6], iterations=2)
    dome_m = np.maximum(dome, solid_m) * above(S, floor)
    plates = soften(src, ndimage.binary_erosion(valid, iterations=1), dome_m)

    ball = ellipse(S, 87.4, 118.4, 5.1, 5)
    stem = np.clip(4.2 - np.abs(x - 87.4), 0, 1) * (y > 102) * (y < 118)
    foot = big(fill(src, (ellipse(S, 87.4, 118.4, 3.8, 3.7) > .9) & (y > 119), np.maximum(ball, stem)))
    feel = []
    for m, pin in zip(whisk_m, ((38, 84), (45, 82))):
        lay = src.copy()
        lay[..., 3] *= np.clip((132 - lum) / 24, 0, 1) * m
        feel.append((big(lay), pin))
    H, P = big(head), big(plates)

    # 배 가운데를 축으로 등판을 부채처럼 펼치면 앞뒤 끝이 배 밑에서 만나 공이 된다.
    CX, CY, BALL, GROUND = 88.5, 109., 37., 123.
    gy, gx = np.mgrid[:P.shape[0], :P.shape[1]]
    gx, gy = (gx + .5) / K, (gy + .5) / K
    angles = np.linspace(-.12, math.pi + .12, 400)
    edge = []
    for a in angles:
        ray = np.arange(0, 90, .2)
        px, py = CX + np.cos(a) * ray, CY - np.sin(a) * ray
        v = ndimage.map_coordinates(dome_m, [py - .5, px - .5], order=1)
        edge.append(ray[np.nonzero(v > .5)[0][-1]] if (v > .5).any() else 1)
    edge = ndimage.gaussian_filter1d(np.array(edge), 5)
    lo, hi = -.12, math.pi + .12

    def curl(e):
        if e <= 0:
            return P, (lambda px, py: (px, py)), 1
        open_ = (math.pi + .24) / 2
        span = open_ + (math.pi - open_) * e       # 가운데(위)에서 양쪽으로 벌어진 각
        far = lambda th: np.interp(th, angles, edge)
        size = lambda src_th: far(src_th) * (1 - e) + BALL * e
        # 공의 바닥이 늘 땅에 닿는다.
        low = (GROUND - 6) * (1 - e) + GROUND * e
        cy = CY * (1 - e) + (GROUND - BALL) * e
        cx = CX
        dx, dy = gx - cx, cy - gy
        rho, th = np.hypot(dx, dy), np.arctan2(dy, dx) - math.pi / 2
        th = (th + math.pi) % TAU - math.pi        # 위가 0, 왼쪽(앞)이 +
        s_th = math.pi / 2 + th * open_ / span
        k = rho / np.maximum(size(s_th), 1)
        s_r = k * far(s_th)
        # 아직 벌어진 배 쪽은 앞뒤 끝 마디 색을 이어 부드러운 그늘로 받친다. 배는 땅에 닿은 채 말려 올라간다.
        out = np.abs(th) - span
        gap = np.clip(out / .06 + .5, 0, 1)
        s_th = np.clip(s_th, lo + .1, hi - .1)
        sx, sy = CX + np.cos(s_th) * s_r, CY - np.sin(s_th) * s_r
        # 배의 밑선은 앞 끝과 뒤 끝을 잇는 완만한 곡선이고, 다 말리면 공의 둘레와 같아진다.
        half = math.pi - min(span, math.pi)
        rf, rr = float(size(hi - .1)), float(size(lo + .1))
        fx, fy = cx - math.sin(half) * rf, cy + math.cos(half) * rf
        ex, ey = cx + math.sin(half) * rr, cy + math.cos(half) * rr
        u = np.clip((gx - fx) / max(ex - fx, .5), 0, 1)
        sag = (rf + rr) / 2 * (1 - math.cos(half)) * e * e + 2 * (1 - e)
        base = np.minimum(fy + (ey - fy) * u + 4 * u * (1 - u) * sag, GROUND)
        rim = np.clip((1 - k) * size(s_th) * K + .5, 0, 1)
        rim = rim * (1 - gap) + gap * np.clip((base - gy) * K + .5, 0, 1) * np.clip((rho < BALL * 1.4) * 1., 0, 1)
        # 끝 마디와 배 사이에 남는 홈을 메워 윤곽을 둥글게 잇고, 땅 아래로는 내려가지 않는다.
        if e < .97:
            far_out = lambda m: ndimage.distance_transform_edt(~np.pad(m, 80))[80:-80, 80:-80]
            near_in = lambda m: ndimage.distance_transform_edt(np.pad(m, 80, constant_values=True))[80:-80, 80:-80]
            grown = far_out(rim > .5) < 16 * K
            closed = np.clip(near_in(grown) - 16 * K + .5, 0, 1)
            core = near_in(closed > .5) > 3 * K
            rim = np.clip(3 * K - far_out(core) + .5, 0, 1) * np.clip((GROUND - gy) * K + .5, 0, 1)
        body = np.dstack([ndimage.map_coordinates(FULL[..., i], [np.clip(sy * K - .5, 0, None), sx * K - .5], order=1, mode='nearest') for i in range(3)])
        turn = np.clip((th % TAU - span) / max(TAU - 2 * span, .01), 0, 1)[..., None]
        under = FRONT * (1 - turn) + REAR * turn
        body = body * (1 - gap[..., None]) + under * gap[..., None]
        near = ease_a((out + .5) / .75) * ease_a((rho - 3) / 24) * min(1, e * 4)
        shade = 1 - .27 * near
        warp = np.dstack([body * (rim * shade)[..., None], 255 * rim])

        def go(px, py):
            a = math.atan2(CY - py, px - CX) - math.pi / 2
            a = (a + math.pi) % TAU - math.pi
            rr = math.hypot(px - CX, py - CY) / max(1, float(far(math.pi / 2 + a)))
            t = a * span / open_
            q = rr * float(size(math.pi / 2 + a))
            return cx - math.sin(t) * q, cy - math.cos(t) * q
        return warp, go, span / open_

    # 알파와 상관없이 읽을 수 있는 등판 색
    FULL = big(np.dstack([soften(src, ndimage.binary_erosion(valid, iterations=1), np.ones(S))[..., :3], np.full(S, 255.)]))

    tint = lambda px, py: FULL[int(py * K) - 14:int(py * K) + 14, int(px * K) - 14:int(px * K) + 14, :3].mean((0, 1))
    FRONT, REAR = tint(62, 108), tint(136, 97)

    def pose(t, e=0):
        bob = .5 * math.sin(2 * TAU * t) if not e else 0
        warp, go, turn = curl(e)
        legs, tuck = [], ease(e / .4)
        for i, (hx, hy) in enumerate(((66, 118.6), (87.4, 119.2), (106.2, 115), (125, 111.8))):
            p = TAU * (t + i * .27)
            swing, lift = (0, 0) if e else (.24 * math.sin(p), max(0, math.cos(p)) * 1.7)
            if tuck < 1:
                legs.append(place(foot, swing, (87.4, 104), (hx - 87.4 + (CX - hx) * .25 * tuck, hy - 118.4 - lift - 11 * tuck)))
        nod = .5 * math.sin(2 * TAU * t + 1.2) if not e else 0
        out = [*legs, place(warp, 0, (0, 0), (0, bob))]
        hide = ease((e - .5) / .42)
        if hide < 1:
            hx, hy = go(45.4, 96.8)
            small_ = 1 - .30 * ease(e / .7)
            mv = (hx - 45.4 + 7 * ease(e), hy - 96.8 + bob + nod - 4 * ease(e))
            a = -1.15 * ease(e / .8)
            for i, (l, pin) in enumerate(feel):
                fold = ease(e / .35)
                if fold < 1:
                    off = np.array(pin) - np.array([45.4, 96.8])
                    out.append(place(l, .10 * math.sin(TAU * t + i * 1.7) * (not e) + .9 * fold + a, pin,
                                     (mv[0] + off[1] * -math.sin(a) + off[0] * (math.cos(a) - 1), mv[1] + off[0] * math.sin(a) + off[1] * (math.cos(a) - 1)), (1 - .7 * fold,) * 2))
            head_l = place(H, a, (45.4, 96.8), mv, (small_, small_))
            if e:  # 등판 밖으로는 나오지 않고 안으로 숨는다
                # 앞 마디의 둥근 테두리가 이마부터 덮어 내려오고, 바로 아래에 옅은 그늘이 진다.
                ox, oy = CX + 6, hy - 44
                d = np.hypot(gx - ox, gy - oy)
                edge_r = math.hypot(hx + 7 * ease(e) - ox, hy - 4 * ease(e) - oy) - 24 * small_ + 50 * small_ * hide
                if hide > 0:
                    head_l = head_l * np.clip((d - edge_r) * K / 2 + .5, 0, 1)[..., None]
                    head_l[..., :3] *= (1 - .3 * np.clip(1 - (d - edge_r) / 5, 0, 1))[..., None]
            if e:
                head_l = head_l * np.clip((GROUND - gy) * K + .5, 0, 1)[..., None]
            out.append(head_l)
        return small(over(*out))

    walk = save([pose(i / 6) for i in range(6)], 'creatures/pillbug.png', optimize=True)
    roll = save([pose(0, i / 11) for i in range(12)], 'creatures/pillbug-curl.png', optimize=True)
    return [walk, roll]


# ---------------------------------------------------------------- 달팽이
def snail(name, line, mouth, lip, path, size=160, shrink=1, **kw):
    """껍데기와 몸을 나누고, 몸을 껍데기 입구(mouth)로 끌어들인다. 껍데기는 바닥까지 내려앉는다."""
    src = load(name, kw.pop('cell', 0), size)
    if shrink != 1:
        h, w = src.shape[:2]
        im = Image.fromarray(src.astype(np.uint8), 'RGBA').resize((int(w * shrink), int(h * shrink)), Image.LANCZOS)
        src = np.asarray(im).astype(float)
        line = [(a * shrink, b * shrink) for a, b in line]
        mouth = (mouth[0] * shrink, mouth[1] * shrink)
        lip *= shrink
    S = src.shape[:2]
    x, y = grid(S)
    a = src[..., 3] / 255
    cut = above(S, line) * (x < max(p[0] for p in line) + .5)
    shell = src.copy()
    shell[..., 3] = 255 * a * cut
    flesh = src.copy()
    # 몸은 껍데기 뒤로 조금 이어 둔다.
    skin = (cut < .02) & (a > .95)
    under = np.clip(np.minimum(a, above(S, [(p, q) for p, q in line])), 0, 1) * (y > np.interp(x, *zip(*sorted((p, q - 9) for p, q in line))))
    flesh = fill(src, skin, np.maximum(a * (1 - cut), under * (x < max(p[0] for p in line))))
    keep = (cut < .5) & (a > 0)
    flesh[keep, :3] = src[keep, :3]
    # 입구 안쪽: 껍데기를 볼록하게 마저 이은 자리를 껍데기 색의 그늘로 채운다.
    from scipy.spatial import ConvexHull
    from PIL import ImageDraw
    pts = np.argwhere(shell[..., 3] > 128)[:, ::-1]
    hull = pts[ConvexHull(pts).vertices]
    im = Image.new('L', (S[1] * 4, S[0] * 4))
    ImageDraw.Draw(im).polygon([((p[0] + .5) * 4, (p[1] + .5) * 4) for p in hull], fill=255)
    full = np.asarray(im.resize((S[1], S[0]), Image.BOX)).astype(float) / 255
    full = np.maximum(shell[..., 3] / 255, full * (1 - above(S, line)) * (x > lip))
    hollow = fill(src, (cut > .98) & (a > .98), full)
    hollow[..., :3] *= .42
    bottom = lambda alpha: np.nonzero(alpha.max(1) > 128)[0][-1]
    A, F, G = big(shell), big(flesh), big(hollow)
    ground, start = bottom(F[..., 3]), bottom(G[..., 3])

    def pose(d):
        s = 1 - .97 * ease(d / .82)
        sink = ease((d - .3) / .7)
        tilt = .17 * sink          # 몸이 다 들어가면 입구를 바닥 쪽으로 기울여 내려앉는다
        low = bottom(place(G, tilt, mouth)[..., 3]) if sink else start
        down = (start + (ground - start) * sink - low) / K
        inside = np.zeros_like(F)
        if s > .05:
            inside = place(F, .10 * ease(d), mouth, (0, down), (s, 1 - .9 * ease((d - .12) / .75)))
        return small(over(place(G, tilt, mouth, (0, down)) * ease(d / .3), inside, place(A, tilt, mouth, (0, down))))

    return save([pose(i / 7) for i in range(8)], path, **kw)


def snails():
    return [
        snail('life-snail.png', [(30, 88), (46, 96), (52.2, 99.4), (58.8, 103.6), (68.3, 105.2), (77.8, 102.8), (83.5, 99), (89.2, 93.7), (94.9, 89.6), (103.2, 86.2)],
              (80, 92), 66, 'lake/life-snail-tuck.png', optimize=True),
        snail('land-snail.png', [(26, 84), (38, 101), (43, 107), (53.5, 111.8), (66.8, 113), (79.1, 109.8), (85.7, 107.2), (94.3, 104.8), (99, 100.2), (104.7, 93.4), (112.3, 86.8), (118.4, 83)],
              (88, 94), 72, 'south-neighbors/land-snail-tuck.png', cell=2, optimize=True),
        snail('river-snail.webp', [(40, 150), (85, 207), (108, 227), (136.6, 237), (170.7, 240), (199, 232), (219, 219), (239, 199), (262, 182), (290, 169.5), (307, 170), (314, 180)],
              (225, 175), 150, 'creek-neighbors/river-snail-tuck.webp', size=0, shrink=.5, quality=92, method=6),
    ]


if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(3) as pool:
        rows = sum((job.result() for job in [pool.submit(f) for f in (rove, pillbug, snails)]), [])
    if '--sheet' in sys.argv:
        k = 2
        w = max(sum(f.shape[1] for f in r) for r in rows)
        o = Image.new('RGBA', (w * k, sum(r[0].shape[0] for r in rows) * k), (226, 216, 200, 255))
        top = 0
        for r in rows:
            im = Image.fromarray(np.hstack(r), 'RGBA')
            im = im.resize((im.width * k, im.height * k), Image.BICUBIC)
            o.alpha_composite(im, (0, top))
            top += im.height
        o.convert('RGB').save(sys.argv[sys.argv.index('--sheet') + 1])
