#!/usr/bin/env python3
"""Split the nine approved young paintings (tools/art/young/*.png) into rig layers.

Each painting is one flat RGBA image. This tool cuts it into a torso, feet,
optional arms, a face and one tile per leaf blade (Editions.parts order), and
restores what each layer hides of the one below it. Every tile keeps the
painting's own frame, so drawing all tiles at the same place gives the painting
back; the tool measures that and refuses to write when it does not.

  python3 tools/rig-young.py            # writes <species>-young.webp and young-rig-data.js
  python3 tools/rig-young.py --review D # also writes per-species layer sheets into D

Needs numpy, Pillow, opencv-python-headless.
"""
import json, os, sys
import numpy as np, cv2
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, 'tools/art/young')
OUT = os.path.join(ROOT, 'app/src/main/assets/web/assets/forest/species')
DATA = os.path.join(ROOT, 'app/src/main/assets/web/young-rig-data.js')
CAP = 384  # largest tile edge

def E(cx, cy, rx, ry, rot=0):
    return ('e', cx, cy, rx, ry, rot)
def P(*pts):
    return ('p', pts)

# All coordinates are pixels of the source painting.
#  feet: front bumps [left, right]; arms likewise (Bayrichii only)
#  hidden: the torso's outline where leaves cover it
#  leaves: bottom-to-top paint order. blade = index in Editions.parts.
#          seeds = strokes that lie inside that leaf (watershed markers)
#          under = how far it continues beneath the leaves painted over it
#          grow  = extra shapes it continues into (only where it is hidden)
# Where the birth tree tints the new shoot: layer -> [tip x, tip y, end x, end y, half width]
TIPS = {
 'ridley': {'sprout': [(140, 8, 142, 62, 40)]}, 'bonbon': {'right': [(300, 60, 245, 100, 38)]},
 'neolbi': {'rear': [(540, 15, 540, 110, 120)]}, 'bosong': {'right': [(350, 25, 290, 120, 45)]},
 'jureong': {'curlR': [(470, 250, 428, 244, 60)]},
 'duri': {'left': [(40, 200, 35, 160, 22)], 'right': [(300, 195, 305, 160, 22)]},
 'superbum': {'crown': [(20, 110, 60, 110, 30), (105, 10, 110, 50, 35)]},
 'maria': {'frontL': [(20, 205, 50, 160, 26)]}, 'madi': {'rear': [(430, 15, 375, 70, 30)]},
}

SPEC = {
 'ridley': dict(file='01-ridley',
  feet=[E(84, 268, 23, 16), E(228, 268, 24, 16)], floor=262,
  hidden=[E(165, 205, 122, 72), P((205, 112), (150, 170), (120, 250), (270, 250), (262, 160), (228, 124)), P((206, 112), (222, 100), (244, 104), (258, 122), (262, 160), (215, 150))],
  leaves=[
   dict(name='sprout', blade=0, seeds=[[(140, 20), (140, 60)], [(144, 82), (144, 96)], [(110, 40), (170, 40)]], under=14,
        grow=[P((134, 88), (154, 88), (158, 132), (132, 132))]),
   dict(name='front', blade=1, seeds=[[(60, 150), (150, 120), (205, 95)], [(30, 190), (60, 215)], [(100, 105), (150, 100)], [(60, 130), (120, 112)], [(110, 160), (180, 150)], [(45, 205), (40, 180)]], under=10, share=['curl']),
   dict(name='curl', blade=2, seeds=[], exact=[P((222, 60), (295, 60), (295, 145), (236, 145), (228, 108))], under=12,
        grow=[P((196, 80), (222, 70), (228, 104), (200, 110))]),
  ]),
 'bonbon': dict(file='02-bonbon',
  feet=[E(76, 447, 28, 22), E(243, 447, 28, 22)], floor=438,
  hidden=[E(205, 255, 150, 128, -0.5), E(150, 300, 140, 120)],
  leaves=[
   dict(name='left', blade=0, seeds=[[(90, 40), (150, 80)], [(165, 120), (180, 135)], [(110, 90), (140, 50)]], under=16,
        grow=[P((150, 118), (196, 122), (200, 170), (150, 170))]),
   dict(name='right', blade=1, seeds=[[(250, 70), (300, 90)], [(225, 110), (215, 128)], [(260, 100), (290, 70)]], under=16,
        grow=[P((196, 122), (248, 118), (250, 170), (200, 170))]),
   dict(name='cap', blade=2, seeds=[[(60, 250), (150, 170), (240, 150)], [(40, 290), (100, 270)], [(120, 200), (200, 160)]], under=0),
  ]),
 'neolbi': dict(file='03-neolbi', behind=['rear'], purify=[('rear', 'front')], round=True, feet=[E(256, 738, 56, 34), E(551, 738, 56, 34)], floor=722,
  hidden=[E(407, 560, 345, 210), E(500, 480, 175, 158)],
  leaves=[
   dict(name='rear', blade=0, seeds=[[(380, 60), (560, 40), (700, 160), (750, 280)], [(300, 110), (420, 95)]], under=150, fringe=5, blunt=131, bound=[E(508, 272, 259, 266)],
        grow=[E(508, 272, 259, 266)]),
   dict(name='front', blade=1, seeds=[[(60, 440), (200, 250), (380, 170), (560, 230), (600, 300)], [(230, 180), (300, 138), (360, 128)], [(100, 470), (300, 420)], [(520, 380), (575, 372)]], under=26, blunt=35, clean='rear', share=['curl']),
   # The rolled end is its own piece: it rolls out along the leaf when the umbrella opens.
   dict(name='curl', blade=1, seeds=[], under=0, exact=[E(697, 415, 107, 107)]),
  ]),
 'bosong': dict(file='04-bosong', feet=[E(124, 815, 40, 42), E(330, 822, 44, 44)], floor=790,
  arms=[E(46, 708, 42, 58, 0.35), E(432, 696, 42, 60, -0.35)], side=E(245, 640, 195, 200),
  hidden=[E(245, 640, 195, 200), P((60, 640), (440, 640), (440, 790), (100, 790)), E(150, 610, 112, 150)],
  leaves=[
   dict(name='left', blade=0, seeds=[[(110, 130), (150, 200), (185, 300)], [(90, 180), (150, 150)]], under=18,
        grow=[P((150, 290), (250, 290), (250, 400), (150, 400))]),
   dict(name='right', blade=1, seeds=[[(330, 40), (260, 150), (215, 300)], [(300, 110), (350, 60)]], under=18,
        grow=[P((190, 290), (270, 280), (270, 400), (190, 400))]),
   dict(name='wrap', blade=2, seeds=[[(40, 560), (120, 440), (300, 370), (370, 330)], [(30, 620), (50, 520)], [(280, 300), (330, 320)]], under=0),
  ]),
 'jureong': dict(file='05-jureong', feet=[E(163, 398, 32, 20), E(341, 398, 32, 20)], floor=390,
  hidden=[E(255, 285, 202, 122)],
  leaves=[
   dict(name='inner', blade=1, seeds=[], under=14,
        exact=[P((70, 176), (82, 150), (108, 124), (140, 98), (150, 86), (200, 74), (245, 72), (278, 90), (300, 112), (318, 140), (312, 140), (296, 116), (270, 100), (245, 96), (215, 102), (190, 118), (175, 140), (135, 151), (100, 163), (70, 180))]),
   dict(name='arch', blade=2, seeds=[[(100, 150), (160, 60), (250, 25), (310, 45)], [(120, 110), (80, 165)]], under=16, share=['archR'],
        ),
   dict(name='band', blade=0, seeds=[[(150, 170), (250, 150), (310, 165)], [(120, 190), (160, 180)], [(300, 150), (340, 190)]], under=14, share=['curlL']),
   dict(name='archR', blade=2, seeds=[], under=12, share=['curlR'],
        exact=[P((319, 142), (336, 160), (351, 185), (363, 210), (370, 236), (380, 260), (515, 260), (515, 110), (345, 30), (300, 108))]),
   dict(name='curlR', blade=2, seeds=[], under=0, exact=[E(432, 245, 73, 73)]),
   dict(name='curlL', blade=0, seeds=[], under=0, exact=[E(72, 246, 67, 67)]),
  ]),
 'duri': dict(file='06-duri', feet=[E(100, 240, 22, 14), E(240, 240, 23, 14)], floor=233,
  hidden=[E(172, 190, 128, 72), E(172, 160, 95, 62), E(238, 178, 66, 52), E(106, 178, 66, 52)],
  leaves=[
   dict(name='right', blade=2, seeds=[], under=14,
        exact=[P((182, 15), (205, 25), (215, 45), (228, 60), (255, 65), (256, 82), (246, 100), (240, 107), (250, 135), (270, 155), (295, 170), (293, 210), (340, 210), (340, 0), (182, 0))]),
   dict(name='left', blade=0, seeds=[], under=14,
        exact=[P((0, 45), (66, 50), (100, 56), (107, 75), (95, 97), (125, 92), (118, 110), (108, 125), (116, 140), (60, 165), (45, 215), (0, 215))]),
   dict(name='middle', blade=1, seeds=[[(90, 40), (160, 20), (200, 40), (225, 80)], [(150, 70), (200, 90), (235, 100)], [(120, 50), (190, 55)], [(160, 100), (230, 105)]], under=0),
  ]),
 'superbum': dict(file='07-superbum', feet=[E(96, 258, 26, 15), E(232, 258, 26, 15)], floor=252,
  hidden=[E(165, 210, 102, 68), P((60, 250), (60, 190), (80, 150), (120, 126), (165, 120), (210, 126), (250, 150), (268, 190), (268, 250))],
  leaves=[
   dict(name='crown', blade=0, seeds=[[(60, 60), (110, 30), (165, 60), (220, 30), (270, 60)], [(30, 110), (60, 90)], [(295, 105), (270, 90)], [(100, 75), (230, 75)]], under=26,
        grow=[P((40, 80), (290, 80), (290, 170), (40, 170))]),
   dict(name='left', blade=1, seeds=[], under=10, exact=[P((0, 192), (48, 192), (80, 185), (80, 262), (0, 262))]),
   dict(name='right', blade=2, seeds=[], under=10, exact=[P((326, 192), (278, 192), (246, 185), (246, 262), (326, 262))]),
   dict(name='brim', blade=0, seeds=[], under=0,
        exact=[P((30, 150), (45, 145), (62, 140), (75, 125), (95, 105), (125, 90), (162, 84), (200, 90), (232, 104), (252, 122), (268, 140), (290, 148), (300, 160), (298, 175), (280, 191), (246, 184), (246, 200), (80, 200), (80, 184), (46, 191), (28, 176), (26, 160))]),
  ]),
 'maria': dict(file='08-maria', feet=[E(92, 263, 27, 16), E(240, 263, 27, 16)], floor=256,
  hidden=[E(165, 205, 140, 82), P((175, 105), (120, 160), (230, 160))],
  leaves=[
   dict(name='fanL', blade=0, seeds=[[(90, 50), (140, 30), (160, 80)], [(100, 80), (150, 90)]], under=12,
        grow=[P((140, 80), (176, 84), (178, 112), (148, 112))]),
   dict(name='fanR', blade=1, seeds=[[(260, 50), (210, 30), (190, 80)], [(250, 80), (200, 90)]], under=12,
        grow=[P((176, 84), (212, 80), (204, 112), (174, 112))]),
   dict(name='frontL', blade=2, seeds=[[(20, 200), (60, 150), (130, 110), (165, 105)], [(40, 215), (60, 190)]], under=8,
        grow=[P((160, 90), (186, 90), (186, 140), (160, 140))]),
   dict(name='frontR', blade=3, seeds=[[(310, 200), (270, 150), (210, 115), (182, 105)], [(290, 215), (275, 190)]], under=0),
  ]),
 'madi': dict(file='09-madi', behind=['rear'], blunt=31, feet=[], floor=388,
  hidden=[E(280, 345, 140, 80), E(278, 372, 172, 62)],
  leaves=[
   # The dome is a whole dome: its lower half is hidden behind the front leaf and rounds off there.
   dict(name='rear', blade=0, seeds=[], under=120, fringe=4,
        exact=[P((96, 203), (109, 194), (122, 184), (136, 179), (151, 171), (175, 158), (200, 148), (225, 141), (250, 136), (275, 133), (300, 133), (340, 139), (390, 151), (421, 163), (440, 178), (464, 200), (479, 215), (504, 225), (545, 225), (545, 0), (60, 0), (60, 203))],
        bound=[E(303, 215, 204, 124)], grow=[E(303, 215, 204, 124)]),
   dict(name='front', blade=1, seeds=[[(40, 310), (100, 240), (250, 170), (400, 180), (520, 260), (545, 320)], [(150, 340), (200, 370)], [(430, 370), (480, 340)], [(200, 230), (300, 200)], [(380, 250), (480, 260)], [(60, 340), (120, 300)], [(260, 250), (330, 240)]], under=0),
  ]),
}

def shape_mask(shape, h, w):
    m = np.zeros((h, w), np.uint8)
    if shape[0] == 'e':
        _, cx, cy, rx, ry, rot = shape
        cv2.ellipse(m, (int(round(cx)), int(round(cy))), (int(round(rx)), int(round(ry))), np.degrees(rot), 0, 360, 255, -1, cv2.LINE_AA)
    else:
        cv2.fillPoly(m, [np.array(shape[1], np.int32)], 255, cv2.LINE_AA)
    return m

def classify(a):
    rgb = a[..., :3].astype(np.float32); solid = a[..., 3] > 40
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    bright = solid & (r > 205) & (g > 190) & (b > 160) & (r - b < 70) & (r - b > 12)
    # Skin is brown and a leaf is yellow-green: split on chroma, not on value,
    # so a leaf's own shadow stays with the leaf.
    lab = cv2.cvtColor(cv2.GaussianBlur(a[..., :3], (0, 0), 1.2), cv2.COLOR_RGB2LAB).astype(np.float32)
    feat = np.stack([lab[..., 1], lab[..., 2]], -1)
    pick = solid & ~bright
    crit = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 40, .2)
    _, lab2, cen = cv2.kmeans(feat[pick], 2, None, crit, 4, cv2.KMEANS_PP_CENTERS)
    brown = int(np.argmax(cen[:, 0] - cen[:, 1]))  # more red, less yellow
    d0 = np.linalg.norm(feat - cen[brown], axis=-1); d1 = np.linalg.norm(feat - cen[1 - brown], axis=-1)
    skin = solid & ~bright & (d0 < d1)
    # The face is the pale marks enclosed by skin; a pale leaf is not.
    n, cl, stats, _ = cv2.connectedComponentsWithStats(bright.astype(np.uint8), 8)
    face = np.zeros_like(skin)
    for i in range(1, n):
        part = cl == i
        edge = cv2.dilate(part.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
        rim = edge & ~cv2.dilate(part.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool) & solid
        if stats[i, cv2.CC_STAT_AREA] < 0.012 * solid.sum() and rim.sum() and (rim & skin).sum() > 0.9 * rim.sum():
            face |= part
    return skin, face, solid

def grain(rgb, known, fill, seed):
    """Give a restored patch the paper grain of the pixels around it."""
    if not fill.any():
        return rgb
    f = rgb.astype(np.float32)
    hi = f - cv2.GaussianBlur(f, (0, 0), 2.2)
    sd = hi[known].std() if known.any() else 2
    rng = np.random.default_rng(seed)
    n = rng.normal(0, 1, rgb.shape[:2]).astype(np.float32)
    n = 0.62 * cv2.GaussianBlur(n, (0, 0), .8) / .35 + .38 * cv2.GaussianBlur(rng.normal(0, 1, rgb.shape[:2]).astype(np.float32), (0, 0), 2.4) / .12
    n *= sd / max(1e-3, n.std())
    out = f.copy()
    out[fill] += n[fill][:, None] * np.array([1, .96, .9], np.float32)
    return np.clip(out, 0, 255).astype(np.uint8)

def restore(rgb, own, want, seed):
    """Continue a layer's paint from `own` into `want`.

    The hidden part of a wash is the same wash: carry the colour in from the
    visible paint at growing radii, then lay the paper grain back over it.
    Pixels on the layer's edge are mixed with its neighbour and are not used.
    """
    fill = want & ~own
    if not fill.any():
        return rgb.copy()
    core = cv2.erode(own.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    if core.sum() < 30:
        core = own
    f = rgb.astype(np.float32); out = f.copy(); done = own.copy()
    wgt = core.astype(np.float32)
    for sigma in (3, 6, 12, 24, 48, 96):
        num = cv2.GaussianBlur(f * wgt[..., None], (0, 0), sigma); den = cv2.GaussianBlur(wgt, (0, 0), sigma)
        ok = fill & ~done & (den > .02)
        out[ok] = (num / np.maximum(den, 1e-4)[..., None])[ok]; done |= ok
        if not (fill & ~done).any():
            break
    left = fill & ~done
    if left.any():
        out[left] = f[core].mean(0)   # too far from any paint of its own: the leaf's mean wash
    # blend the first few pixels so the seam with the real paint cannot be seen
    near = np.clip(cv2.distanceTransform((~own).astype(np.uint8), cv2.DIST_L2, 3) / 6, 0, 1)
    soft = cv2.GaussianBlur(out, (0, 0), 2)
    out = np.where(fill[..., None], soft * near[..., None] + out * (1 - near[..., None]), out)
    return grain(np.clip(out, 0, 255).astype(np.uint8), core, fill, seed)

def feather(mask, r=1.0):
    return cv2.GaussianBlur(mask.astype(np.float32), (0, 0), r)

def build(sp, review=None):
    cfg = SPEC[sp]
    oy0 = 0
    a = np.array(Image.open(os.path.join(ART, cfg['file'] + '.png')).convert('RGBA'))
    h, w = a.shape[:2]; rgb = a[..., :3].copy(); alpha = a[..., 3].astype(np.float32) / 255
    skin, face, solid = classify(a)
    face_wide = cv2.dilate(face.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    leafy = solid & ~skin & ~face_wide
    skin_all = solid & ~leafy  # includes the face
    # thin leaf-coloured specks inside the body belong to the body
    n, lab, stats, _ = cv2.connectedComponentsWithStats(leafy.astype(np.uint8), 8)
    for i in range(1, n):
        if stats[i, cv2.CC_STAT_AREA] < 40:
            leafy[lab == i] = False; skin_all[lab == i] = True
    n, lab, stats, _ = cv2.connectedComponentsWithStats((skin_all & ~face_wide).astype(np.uint8), 8)
    big = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
    for i in range(1, n):
        if i != big and stats[i, cv2.CC_STAT_AREA] < 60:
            skin_all[lab == i] = False; leafy[lab == i] = True

    # --- leaves: watershed from the hand-placed strokes ---------------------
    marks = np.zeros((h, w), np.int32)
    marks[~leafy] = 1
    leaves = cfg['leaves']
    for i, leaf in enumerate(leaves):
        for stroke in leaf['seeds']:
            cv2.polylines(marks, [np.array(stroke, np.int32)], False, i + 2, max(2, w // 160))
    exact = np.zeros((h, w), np.int32)
    for i, leaf in enumerate(leaves):
        for sh in leaf.get('exact', []):
            exact[(shape_mask(sh, h, w) > 127) & leafy] = i + 2
    marks[exact > 0] = 1
    marks[~leafy] = 1
    smooth = cv2.bilateralFilter(rgb, 7, 28, 5)
    cv2.watershed(smooth, marks)
    # watershed lines (-1) go to the nearest leaf
    lab = marks.copy()
    line = ((lab == -1) | ((lab == 1) & (exact == 0))) & leafy
    if line.any():
        best = np.full((h, w), 1e9, np.float32); pick = np.zeros((h, w), np.int32)
        for i in range(len(leaves)):
            d = cv2.distanceTransform((lab != i + 2).astype(np.uint8), cv2.DIST_L2, 3)
            pick = np.where(d < best, i + 2, pick); best = np.minimum(best, d)
        lab[line] = pick[line]
    # a watershed edge is as rough as the paper grain; settle it
    score = np.stack([cv2.GaussianBlur((lab == i + 2).astype(np.float32), (0, 0), max(1.5, w / 160)) for i in range(len(leaves))])
    lab = np.where(leafy, score.argmax(0) + 2, 0)
    lab[exact > 0] = exact[exact > 0]
    lab[~leafy] = 0
    # Two leaves of clearly different colour (Elephan's dark rear leaf and pale front leaf): along their border
    # the paint decides, not the smoothed label, so neither leaf carries a chip of the other.
    # A leaf is a body of paint, not a thread. Hairs and crumbs of one leaf's label lying along another's edge are
    # blended edge pixels; they go to the leaf they lie on, so no layer carries a stray line into motion.
    ids = [i + 2 for i in range(len(leaves))]
    for it in range(2):
        loose = np.zeros((h, w), bool)
        for i in ids:
            mk = (lab == i).astype(np.uint8)
            if not mk.any():
                continue
            body = cv2.morphologyEx(mk, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
            n6, cl6, st6, _ = cv2.connectedComponentsWithStats(body, 8)
            big = np.zeros((h, w), np.uint8)
            for j in range(1, n6):
                if st6[j, cv2.CC_STAT_AREA] >= max(30, .02 * mk.sum()):
                    big[cl6 == j] = 1
            keep = (cv2.dilate(big, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))) > 0) & (mk > 0)
            loose |= (mk > 0) & ~keep
        if not loose.any():
            break
        lab[loose] = 0
        best = np.full((h, w), 1e9, np.float32); pick = np.zeros((h, w), np.int32)
        for i in ids:
            if (lab == i).any():
                d = cv2.distanceTransform((lab != i).astype(np.uint8), cv2.DIST_L2, 3)
                closer = d < best; best[closer] = d[closer]; pick[closer] = i
        lab[loose] = pick[loose]
    for na, nb in cfg.get('purify', []):
        ia = [l['name'] for l in leaves].index(na) + 2; ib = [l['name'] for l in leaves].index(nb) + 2
        f32 = cv2.GaussianBlur(rgb, (0, 0), 1).astype(np.float32)
        core = lambda i: cv2.erode((lab == i).astype(np.uint8), np.ones((15, 15), np.uint8)) > 0
        ca, cb = np.median(f32[core(ia)], 0), np.median(f32[core(ib)], 0)
        closer_b = np.linalg.norm(f32 - cb, axis=-1) < np.linalg.norm(f32 - ca, axis=-1)
        band = (cv2.distanceTransform((lab != ib).astype(np.uint8), cv2.DIST_L2, 5) < 16) & (cv2.distanceTransform((lab != ia).astype(np.uint8), cv2.DIST_L2, 5) < 16)
        lab[band & (lab == ia) & closer_b] = ib
        lab[band & (lab == ib) & ~closer_b] = ia
        # no slivers either: a hair of one leaf running along the other's edge belongs to that edge
        ker = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11))
        for i, j in ((ia, ib), (ib, ia)):
            mk = (lab == i).astype(np.uint8)
            lab[(mk > 0) & (cv2.morphologyEx(mk, cv2.MORPH_OPEN, ker) == 0) & band] = j
        # no crumbs: a chip cut off from its own leaf joins the other
        for i, j in ((ia, ib), (ib, ia)):
            n2, cl2, st2, _ = cv2.connectedComponentsWithStats((lab == i).astype(np.uint8), 8)
            if n2 > 2:
                main = 1 + np.argmax(st2[1:, cv2.CC_STAT_AREA])
                lab[(cl2 > 0) & (cl2 != main) & band] = j
    if review:
        edges = np.zeros((h, w), bool)
        edges[:-1] |= lab[:-1] != lab[1:]; edges[:, :-1] |= lab[:, :-1] != lab[:, 1:]
        big = cv2.resize(rgb, None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC) if w < 600 else rgb.copy()
        f3 = big.shape[1] / w
        eb = cv2.resize(edges.astype(np.uint8), (big.shape[1], big.shape[0]), interpolation=cv2.INTER_NEAREST) > 0
        big[eb] = (255, 0, 0)
        st = 25 if w < 600 else 50
        for x in range(0, w, st):
            cv2.line(big, (int(x * f3), 0), (int(x * f3), big.shape[0]), (0, 0, 255), 1); cv2.putText(big, str(x), (int(x * f3) + 2, 12), cv2.FONT_HERSHEY_SIMPLEX, .4, (0, 0, 200), 1)
        for y in range(0, h, st):
            cv2.line(big, (0, int(y * f3)), (big.shape[1], int(y * f3)), (0, 0, 255), 1); cv2.putText(big, str(y), (2, int(y * f3) + 12), cv2.FONT_HERSHEY_SIMPLEX, .4, (0, 0, 200), 1)
        os.makedirs(review, exist_ok=True); Image.fromarray(big).save(os.path.join(review, sp + '-edges.png'))
    order = cfg.get('order') or [l['name'] for l in leaves]
    rank = {n: i for i, n in enumerate(order)}
    tiles = []   # (name, role, rgb, alpha)
    torn = {}
    seed = sum(map(ord, sp))

    # --- torso --------------------------------------------------------------
    feet = [shape_mask(s, h, w) > 127 for s in cfg['feet']]
    arms = [shape_mask(s, h, w) > 127 for s in cfg.get('arms', [])]
    # An arm is all of the bump: whatever of it the ellipse missed would stay on the trunk as a chip when the arm
    # swings. The trunk's own outline is smooth, so what an opening removes beside an arm belongs to the arm.
    spur = np.zeros((h, w), bool)
    if arms:
        # Layers are made, not carved. The arm is a whole ellipse with the painted bump it covers; the trunk's side
        # behind it is a new smooth line joining the outline above the arm to the outline below it. The arm goes in
        # behind the trunk with room to spare, so the crook is where two clean curves cross.
        ell = shape_mask(cfg['side'], h, w) > 127
        smooth = np.zeros((h, w), bool)
        xs = np.arange(w)
        for i, m in enumerate(arms):
            rows = np.where(m.any(1))[0]; y0, y1 = max(0, rows.min() - 16), min(int(min(f_[2] - f_[4] for f_ in cfg['feet'])) - 8, rows.max() + 34)
            left = np.where(m.any(0))[0].mean() < w / 2
            edge = lambda mask, y: (np.where(mask[y])[0].min() if left else np.where(mask[y])[0].max())
            x0, x1 = edge(skin_all, y0), edge(skin_all, y1)
            band = np.zeros((h, w), bool); inside = np.zeros((h, w), bool)
            mid = int(np.where(ell.any(0))[0].mean())
            for y in range(y0, y1 + 1):
                t = (y - y0) / (y1 - y0)
                xe = x0 + (x1 - x0) * t + (-3 if left else 3) * np.sin(np.pi * t)
                half = xs < mid if left else xs >= mid
                band[y] = half
                inside[y] = half & ((xs >= xe) if left else (xs <= xe))
            outside = band & ~inside & skin_all
            ek = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
            fat = cv2.morphologyEx(outside.astype(np.uint8), cv2.MORPH_OPEN, ek(17)) > 0
            spur |= outside
            smooth |= inside
            arms[i] = (m & skin_all) | fat
    limb = np.zeros((h, w), bool)
    for m in feet + arms:
        limb |= m & skin_all
    limb |= spur
    # A foot or arm is a bump on the outline. Where the bump meets the trunk
    # both keep the paint, so nothing opens when it moves.
    trunk_seen = skin_all & ~limb
    hidden = np.zeros((h, w), bool)
    for s in cfg['hidden']:
        hidden |= shape_mask(s, h, w) > 127
    # Every body keeps a margin of its own under the leaves that rest on it, whatever shapes were given: a leaf that
    # nods must find body beneath its edge, never sky.
    mr = max(8, int(round(min(h, w) * .045)))
    hidden |= cv2.dilate(trunk_seen.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * mr + 1, 2 * mr + 1))) > 0
    hull = np.zeros((h, w), np.uint8)
    pts = cv2.findNonZero(trunk_seen.astype(np.uint8))
    cv2.fillConvexPoly(hull, cv2.convexHull(pts), 255)
    floor = cfg['floor']
    below = np.zeros((h, w), bool); below[floor:] = True
    # a leaf the rig draws behind the body shows through wherever the painting shows it
    behind = cfg.get('behind', [])
    back = np.zeros((h, w), bool)
    for i, leaf in enumerate(leaves):
        if leaf['name'] in behind:
            back |= lab == i + 2
    armed = np.zeros((h, w), bool)
    for m in arms:
        armed |= m & skin_all
    armed |= spur
    # under an arm the trunk is its own smooth outline, not the hull's straight chord
    trunk_want = (trunk_seen | (hidden & leafy) | ((hull > 0) & (leafy | (limb & ~armed))) | (smooth & skin_all if arms else False)) & ~back
    # the trunk never reaches outside the painting
    trunk_want &= solid
    trunk_want = cv2.morphologyEx(trunk_want.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)) > 0
    # the margin is a rounded mass: no corner of a given polygon, no tail along a leaf's edge
    # A body that stands on the lower edge of the painting goes on below it: rounding must not take its base corners.
    pad = 2 * mr + 2
    tw = cv2.copyMakeBorder(trunk_want.astype(np.uint8), 0, pad, 0, 0, cv2.BORDER_REPLICATE)
    trunk_want = cv2.morphologyEx(tw, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (4 * mr + 1, 4 * mr + 1)))[:trunk_want.shape[0]] > 0
    trunk_want |= trunk_seen
    if cfg.get('round'):
        # a dent in the body's outline that only a leaf was hiding is filled: the body is a round mass
        hullm = np.zeros((h, w), np.uint8)
        cv2.fillConvexPoly(hullm, cv2.convexHull(cv2.findNonZero(trunk_want.astype(np.uint8))), 255)
        hk = max(31, int(min(h, w) * .22) | 1)
        hullm = cv2.copyMakeBorder(hullm, 0, hk, 0, 0, cv2.BORDER_REPLICATE)
        hullm = cv2.morphologyEx(hullm, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (hk, hk)))[:h]
        trunk_want = ((hullm > 0) | trunk_seen) & solid
    if cfg.get('blunt'):
        # thin points of body left showing between leaves are not part of the body's shape
        kb = cfg['blunt']
        trunk_want = cv2.morphologyEx(trunk_want.astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (kb, kb))) > 0
    # paint right at a leaf's edge is a blend of both; the trunk does not keep it
    own = trunk_seen & ~face_wide & ~(cv2.dilate(leafy.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0)
    trunk_rgb = restore(rgb, own, trunk_want, seed)
    ta = np.where(trunk_seen & trunk_want, alpha, 0)
    grown = trunk_want & ~trunk_seen
    ta = np.maximum(ta, feather(trunk_want, 1.1) * grown * np.minimum(1, alpha * 1.2))
    tiles.append(('torso', 'skin', trunk_rgb, ta))

    # --- limbs: the bump plus a root that stays under the trunk --------------
    limb_rgb = np.zeros_like(rgb); la = np.zeros((h, w), np.float32)
    joints = {}
    for kind, masks, shapes in (('foot', feet, cfg['feet']), ('arm', arms, cfg.get('arms', []))):
        for i, m in enumerate(masks):
            _, cx, cy, rx, ry, rot = shapes[i]
            whole = shape_mask(shapes[i], h, w) > 127
            seen = m & skin_all
            piece = restore(rgb, seen & ~face_wide, whole & solid | seen, seed + 7 * i + (3 if kind == 'arm' else 0))
            pa = np.where(seen, alpha, 0)
            pa = np.maximum(pa, feather(whole, 1.2) * (whole & ~seen & solid))
            limb_rgb = np.where((pa > la)[..., None], piece, limb_rgb); la = np.maximum(la, pa)
            joints[kind + 'LR'[i]] = [cx, cy - ry * .55 if kind == 'foot' else cy - ry * .7]
    if feet or arms:
        tiles.append(('limbs', 'skin', limb_rgb, la))

    # --- leaves ---------------------------------------------------------------
    masks = {l['name']: lab == i + 2 for i, l in enumerate(leaves)}
    for i, leaf in enumerate(leaves):
        name = leaf['name']; own = masks[name]
        above = np.zeros((h, w), bool)
        for other in leaves:
            if rank[other['name']] > rank[name]:
                above |= masks[other['name']]
        want = own.copy(); real = own.copy()
        if leaf.get('under'):
            near = cv2.distanceTransform((~own).astype(np.uint8), cv2.DIST_L2, 5) < leaf['under']
            want |= near & above
            # the same leaf cut in two for movement: both pieces keep the paint at the cut
            for other in leaf.get('share', []):
                want |= near & masks[other]; real |= near & masks[other]
        for s in leaf.get('grow', []):
            want |= (shape_mask(s, h, w) > 127) & above
        # the hidden part keeps to the leaf's own outline
        if leaf.get('bound'):
            # the hidden part fills out the leaf's own outline: what shows of it, rounded out, plus the given shape
            hullm = np.zeros((h, w), np.uint8)
            cv2.fillConvexPoly(hullm, cv2.convexHull(cv2.findNonZero(own.astype(np.uint8))), 255)
            inside = hullm > 0
            for sh in leaf['bound']:
                inside |= shape_mask(sh, h, w) > 127
            want = own | (inside & (above | own | (skin_all if name in behind else False)))
            for sh in leaf.get('keepout', []):
                want &= own | ~(shape_mask(sh, h, w) > 127)
        if leaf.get('bound'):
            # where the outline runs along the cover's edge it leaves slivers; a leaf has none
            ker = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41))
            want = own | (cv2.morphologyEx(want.astype(np.uint8), cv2.MORPH_OPEN, ker) > 0)
        if leaf.get('blunt'):
            # a thin point of this leaf showing past the leaf over it is not part of its shape
            kb = leaf['blunt']
            body = cv2.morphologyEx(want.astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (kb, kb))) > 0
            want &= body; own = own & body; real = real & body
        if leaf.get('clean'):
            # paint of the leaf behind caught in this leaf's rim is washed over with this leaf's own colour
            f32 = cv2.GaussianBlur(rgb, (0, 0), 1).astype(np.float32)
            mine = np.median(f32[cv2.erode(own.astype(np.uint8), np.ones((15, 15), np.uint8)) > 0], 0)
            their = np.median(f32[cv2.erode(masks[leaf['clean']].astype(np.uint8), np.ones((15, 15), np.uint8)) > 0], 0)
            rim = (cv2.distanceTransform(own.astype(np.uint8), cv2.DIST_L2, 5) < 12) & (cv2.distanceTransform((~masks[leaf['clean']]).astype(np.uint8), cv2.DIST_L2, 5) < 14)
            foreign = np.linalg.norm(f32 - their, axis=-1) < np.linalg.norm(f32 - mine, axis=-1)
            real = real & ~(cv2.dilate((rim & foreign & own).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0)
        # close to its own paint only: a restored patch must be attached
        n, cl = cv2.connectedComponents(want.astype(np.uint8), connectivity=8)
        keep = np.unique(cl[own]); want &= np.isin(cl, keep)
        # Paint right at the edge of whatever lies over this leaf is a blend of the two. Under the cover it would
        # show as a pale line the moment the cover moves, so the leaf's own wash is carried through it instead.
        cover = above.copy()
        for other in leaf.get('share', []):
            cover &= ~masks[other]
        if name in behind:
            cover |= skin_all
        r = leaf.get('fringe', 2)
        real &= ~(cv2.dilate(cover.astype(np.uint8), np.ones((2 * r + 1, 2 * r + 1), np.uint8)) > 0)
        if name in behind:
            want |= (cv2.distanceTransform((~own).astype(np.uint8), cv2.DIST_L2, 5) < 14) & skin_all
        # A leaf drawn over another is whole: where the lower leaf's stem or edge bites a notch into it, the notch is
        # filled with this leaf's own wash and the lower leaf goes in behind.
        lower = np.zeros((h, w), bool)
        for other in leaves:
            if rank[other['name']] < rank[name]:
                lower |= masks[other['name']]
        nk = max(9, int(round(min(h, w) * .07)) | 1)
        closed = cv2.morphologyEx(own.astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (nk, nk))) > 0
        notch = closed & ~own & solid
        n7, cl7, st7, _ = cv2.connectedComponentsWithStats(notch.astype(np.uint8), 8)
        for j in range(1, n7):
            # a bite, not a bay: small, and mostly the lower leaf's
            part = cl7 == j
            if st7[j, cv2.CC_STAT_AREA] > max(60, .03 * own.sum()) or (part & lower).sum() < .25 * part.sum():
                notch &= ~part
        # likewise a leaf's hidden margin: rounded, attached, never a sliver or a tail
        lk = max(9, int(round(min(h, w) * .05)) | 1)
        want = own | (cv2.morphologyEx(want.astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (lk, lk))) > 0)
        n5, cl5 = cv2.connectedComponents(want.astype(np.uint8), connectivity=8)
        if n5 > 2:
            keep = np.unique(cl5[own]); want &= np.isin(cl5, keep[keep > 0])
        want |= notch
        lrgb = restore(rgb, real, want, seed + 31 * (i + 1))
        own = (masks[name] | real) & want
        la2 = np.where(own, alpha, 0)
        la2 = np.maximum(la2, feather(want, 1.0) * (want & ~own))
        tiles.append((name, leaf['blade'], lrgb, la2))
        # two places on the leaf's own outline where it can tear, and where it is mended
        rim = own & (cv2.dilate((~solid).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0)
        ys, xs = np.nonzero(rim); cuts = []
        if len(xs) > 20:
            my, mx = np.nonzero(own); cy0, cx0 = my.mean(), mx.mean()
            ang = np.arctan2(ys - cy0, xs - cx0); soft = cv2.GaussianBlur(own.astype(np.float32), (0, 0), 4)
            gy, gx = np.gradient(soft)
            for target in (-2.2, -.9):
                j = int(np.argmin(np.abs(np.angle(np.exp(1j * (ang - target))))))
                x, y = int(xs[j]), int(ys[j])
                cuts.append((x, y, float(np.degrees(np.arctan2(gy[y, x], gx[y, x])))))
            torn[name] = dict(cuts=cuts, patch=(float(cx0), float(cy0)))

    # --- Elephan: the length of leaf that is rolled up in the curl ---------------
    if sp == 'neolbi':
        # Read the wash along the blade just above its lower edge, and lay it out
        # flat: this is what comes out of the roll.
        L, T = 340, 76   # strip size in tile pixels (drawn 1.5x longer)
        k0 = min(1, CAP / max(h, w))
        p0, p1 = np.array([130., 345.]), np.array([585., 292.])
        ax = (p1 - p0) / np.linalg.norm(p1 - p0); nx = np.array([-ax[1], ax[0]])
        span = np.linalg.norm(p1 - p0); deep = 112.
        us = np.linspace(0, 1, L)[None, :]; vs = np.linspace(-.5, .5, T)[:, None]
        X = (p0[0] + ax[0] * us * span + nx[0] * vs * deep).astype(np.float32)
        Y = (p0[1] + ax[1] * us * span + nx[1] * vs * deep).astype(np.float32)
        blade = masks['front']
        fill = restore(rgb, blade, np.ones((h, w), bool), seed + 99)
        strip = cv2.remap(fill, X, Y, cv2.INTER_LINEAR).astype(np.float32)
        # the leaf's underside shows along the lower edge, as it does beside the curl
        pale = rgb[blade & (np.arange(h)[:, None] < 300)].mean(0); under_c = rgb[(lab == 3) & shape_mask(P((560, 385), (700, 345), (760, 330), (760, 372), (600, 420)), h, w).astype(bool)].mean(0)
        v = np.linspace(0, 1, T)[:, None]
        edge = np.clip((v - .64) / .12, 0, 1); edge = edge * edge * (3 - 2 * edge)
        strip = strip * (1 - edge[..., None]) + (strip * (under_c / pale)) * edge[..., None]
        # outline: round at the root, narrowing to a round tip
        u = np.linspace(0, 1, L)[None, :]
        half = .5 * (1 - .52 * np.clip((u - .55) / .45, 0, 1) ** 1.4)
        d = np.abs(v - .5) - half
        tipr = half[0, -1] * T
        px = np.arange(L)[None, :]; py = (np.arange(T)[:, None] - T / 2)
        end = np.hypot(np.maximum(0, px - (L - 1 - tipr)), py) - tipr
        sa = np.clip(-d * T, 0, 1) * np.clip(-end + .5, 0, 1) * np.where(px > L - 1 - tipr, np.clip(-end + .5, 0, 1), 1)
        tile_rgb = np.zeros_like(rgb); tile_a = np.zeros((h, w), np.float32)
        # park the strip in the empty top of the tile, at tile scale
        Ls, Ts = int(L / k0), int(T / k0)
        big = cv2.resize(np.clip(strip, 0, 255).astype(np.uint8), (Ls, Ts), interpolation=cv2.INTER_CUBIC)
        biga = cv2.resize(sa.astype(np.float32), (Ls, Ts), interpolation=cv2.INTER_LINEAR)
        x0s, y0s = int(20 / k0), int(8 / k0)
        tile_rgb[y0s:y0s + Ts, x0s:x0s + Ls] = big; tile_a[y0s:y0s + Ts, x0s:x0s + Ls] = biga
        tiles.append(('tongue', 1, tile_rgb, tile_a))
        extra = dict(tongue=[20, round(8 + (max(h, w) - h) * k0, 2), L, T])
    else:
        extra = {}

    # --- face -----------------------------------------------------------------
    cream = rgb[face].astype(np.float32).mean(0) if face.any() else np.array([250, 235, 215], np.float32)
    base = trunk_rgb.astype(np.float32)
    for kind_rgb, kind_a in ((limb_rgb, la),):
        pass
    d = cream - base; t = ((rgb.astype(np.float32) - base) * d).sum(-1) / np.maximum(1, (d * d).sum(-1))
    fa = np.clip(t, 0, 1) * face_wide
    frgb = np.where((fa > .85)[..., None], rgb, np.broadcast_to(cream.astype(np.uint8), rgb.shape))
    tiles.append(('face', 'face', frgb, fa))

    # --- check: the tiles put together are the painting ------------------------
    comp = np.zeros((h, w, 3), np.float32); ca = np.zeros((h, w), np.float32)
    def over(c, a2):
        nonlocal comp, ca
        comp = c.astype(np.float32) * a2[..., None] + comp * (1 - a2[..., None]); ca = a2 + ca * (1 - a2)
    byname = {t[0]: t for t in tiles}
    for name in behind + ['torso', 'limbs', 'face'] + [n for n in order if n != 'tongue' and n not in behind]:
        if name in byname:
            over(byname[name][2], byname[name][3])
    ref = rgb.astype(np.float32) * alpha[..., None]
    diff = np.abs(comp - ref).max(-1)
    bad = (diff > 26) & (alpha > .5)
    stats = dict(mean=float(diff[alpha > .5].mean()), bad=float(bad.sum() / max(1, (alpha > .5).sum())))

    # --- pack -----------------------------------------------------------------
    side = max(h, w); k = min(1, CAP / side); n = int(round(side * k))
    ox, oy = (side - w) / 2, side - h  # feet stay on the bottom edge
    strip = Image.new('RGBA', (n * len(tiles), n))
    for i, (name, role, c, a2) in enumerate(tiles):
        full = np.zeros((side, side, 4), np.uint8)
        x0, y0 = int(round(ox)), int(round(oy))
        full[y0:y0 + h, x0:x0 + w, :3] = c; full[y0:y0 + h, x0:x0 + w, 3] = np.clip(a2 * 255, 0, 255)
        # keep colour under transparent texels so scaling does not darken edges
        im = Image.fromarray(full).resize((n, n), Image.LANCZOS) if k < 1 else Image.fromarray(full)
        strip.paste(im, (i * n, 0))
    conv = lambda x, y: [round((x + round(ox)) * k, 2), round((y + round(oy)) * k, 2)]
    meta = dict(size=n, scale=round(k, 5), tiles=[t[0] for t in tiles], roles=[t[1] if isinstance(t[1], int) else (-1 if t[1] == 'skin' else -2) for t in tiles],
                order=order, behind=behind, joints={k2: conv(*v) for k2, v in joints.items()}, floor=conv(0, floor)[1],
                box=conv(0, 0) + conv(w, h), check=stats, **extra)
    f = lambda x, y: [round((x + round(ox)) / side, 4), round((y + round(oy)) / side, 4)]
    meta['torn'] = {k2: dict(cuts=[f(x, y) + [round(a2), .05, .036] for x, y, a2 in v['cuts']], patch=f(*v['patch']) + [-15, .08]) for k2, v in torn.items()}
    meta['tips'] = {k2: [f(a2, b2) + f(c2, d2) + [round(r2 / side, 4)] for a2, b2, c2, d2, r2 in v] for k2, v in TIPS[sp].items()}
    if face.any():
        n2, fl, st, cen = cv2.connectedComponentsWithStats(face.astype(np.uint8), 8)
        marks_out = []
        for i in range(1, n2):
            x, y, ww, hh, area = st[i]
            if area < 6: continue
            ys, xs = np.nonzero(fl == i)
            cov = np.cov(np.stack([xs, ys])); ev, evec = np.linalg.eigh(cov)
            ang = float(np.arctan2(evec[1, 1], evec[0, 1]))
            marks_out.append(dict(c=conv(*cen[i]), box=conv(x, y) + conv(x + ww, y + hh), len=round(float(4 * np.sqrt(ev[1])) * k, 2), wid=round(float(4 * np.sqrt(ev[0])) * k, 2), ang=round(ang, 3), area=int(area)))
        meta['face'] = sorted(marks_out, key=lambda m: m['c'][0])
        meta['ink'] = '#%02x%02x%02x' % tuple(int(v) for v in cream)
    if review:
        os.makedirs(review, exist_ok=True)
        cells = []
        for name, role, c, a2 in tiles:
            bg = np.zeros((h, w, 3), np.float32) + np.array([255, 120, 200], np.float32)
            cells.append((c * a2[..., None] + bg * (1 - a2[..., None])).astype(np.uint8))
        seg = np.zeros((h, w, 3), np.uint8) + 255
        pal = [(230, 90, 90), (90, 160, 230), (240, 200, 60), (120, 200, 120), (180, 110, 220)]
        for i in range(len(leaves)):
            seg[lab == i + 2] = pal[i % len(pal)] if i < 5 else (60, 60, 60)
        seg[skin_all] = (150, 100, 70); seg[face] = (255, 255, 255)
        seg = (seg * .6 + rgb * .4).astype(np.uint8)
        dd = np.clip(diff * 6, 0, 255).astype(np.uint8); dd = np.stack([dd] * 3, -1)
        cells = [seg] + cells + [np.clip(comp + (1 - ca[..., None]) * 255, 0, 255).astype(np.uint8), dd]
        cw = 480; f = cw / max(h, w); out = []
        for c in cells:
            c = cv2.resize(c, None, fx=f, fy=f, interpolation=cv2.INTER_AREA if f < 1 else cv2.INTER_CUBIC)
            t = np.zeros((cw, cw, 3), np.uint8) + 255; t[:c.shape[0], :c.shape[1]] = c; out.append(t)
        while len(out) % 4: out.append(np.zeros((cw, cw, 3), np.uint8) + 255)
        Image.fromarray(np.vstack([np.hstack(out[i:i + 4]) for i in range(0, len(out), 4)])).save(os.path.join(review, sp + '-layers.png'))
    return strip, meta

def main():
    review = sys.argv[sys.argv.index('--review') + 1] if '--review' in sys.argv else None
    only = [a for a in sys.argv[1:] if a in SPEC]
    data = {}
    for sp in only or SPEC:
        strip, meta = build(sp, review)
        print(sp, meta['size'], meta['tiles'], 'mean %.2f bad %.4f' % (meta['check']['mean'], meta['check']['bad']))
        if meta['check']['bad'] > .004 and not review:
            raise SystemExit(sp + ': the layers no longer add up to the painting')
        data[sp] = meta
        if not only:
            strip.save(os.path.join(OUT, sp + '-young.webp'), lossless=False, quality=94, method=6, exact=True)
    if not only:
        with open(DATA, 'w') as f:
            f.write('// Written by tools/rig-young.py from tools/art/young. Do not edit by hand.\n')
            f.write('(function(root,data){if(typeof module===\'object\')module.exports=data;else root.ForestYoungData=data;})(globalThis,')
            f.write(json.dumps(data, separators=(',', ':'), default=lambda o: o.item()))
            f.write(');\n')

if __name__ == '__main__':
    main()
