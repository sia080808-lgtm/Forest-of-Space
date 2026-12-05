"""Prepare seasonal foliage, snow caps and readable sapling ink from the tree paintings."""
from pathlib import Path

import math
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ART = Path(__file__).resolve().parents[1] / 'app/src/main/assets/web/assets/forest/seasons'
SEEDS = {'zelkova': 18, 'cherry': 22, 'willow': 27}
# Leaf retention and palette shift for late summer and autumn paintings.
PHASES = {
    'early': {1: (.83, -.12), 2: (.95, -.57)},
    'late': {1: (.93, .34), 2: (.35, .29)},
}
# Approximate twig tips on the shared bare paintings, with directions in image space.
BUD_SITES = {
    'zelkova': [(.18,.37,-2.58),(.24,.41,-1.94),(.13,.59,2.64),(.35,.66,2.54),
                (.47,.12,-1.85),(.53,.075,-1.17),(.67,.15,-.88),(.74,.65,.38),
                (.81,.56,.26),(.91,.48,.14),(.88,.31,-.81),(.56,.41,-1.42)],
    'willow': [(.089,.51,1.88),(.165,.61,1.79),(.262,.57,1.68),(.336,.66,1.49),
               (.442,.76,1.55),(.602,.65,1.61),(.688,.71,1.56),(.758,.79,1.41),
               (.851,.73,1.41),(.945,.62,1.37),(.887,.41,1.26)],
    'cherry': [(.102,.48,-2.70),(.165,.383,-2.50),(.229,.549,2.82),(.284,.311,-2.69),
               (.337,.214,-1.94),(.440,.171,-1.76),(.567,.114,-1.93),(.601,.082,-1.12),
               (.657,.181,-.72),(.736,.195,-.47),(.822,.327,-.56),(.898,.378,-.27),
               (.948,.436,-.22),(.846,.552,.44),(.728,.575,.71)],
}


def ease(a, b, value):
    t = np.clip((value - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def noise(x, y, sx, sy, sample):
    x, y = x * sx, y * sy
    ix, iy = x.astype(int), y.astype(int)
    u, v = ease(0, 1, x - ix), ease(0, 1, y - iy)
    top = sample[iy, ix] * (1 - u) + sample[iy, ix + 1] * u
    bottom = sample[iy + 1, ix] * (1 - u) + sample[iy + 1, ix + 1] * u
    return top * (1 - v) + bottom * v


def leaf_detail(rgb, y, flowering, autumn):
    r, g, b = [rgb[..., i] for i in range(3)]
    crown = 1 - ease(.57, .77, y)
    if flowering:
        return crown * ease(8, 27, r - g) * ease(131, 172, r) * ease(3, 21, r - b)
    if autumn:
        return crown * ease(31, 57, r - b) * ease(117, 157, r)
    return crown * ease(9, 25, g - b) * (1 - ease(20, 39, r - g)) * ease(78, 111, g)


def thaw(source, y):
    tile = np.asarray(source, dtype=np.float32).copy()
    frost = .71 * ease(163, 227, tile[..., 1]) * (1 - ease(.57, .76, y))
    tile[..., :3] += (np.array([150, 137, 117]) - tile[..., :3]) * frost[..., None]
    return Image.fromarray(tile.astype(np.uint8))


def as_image(tile):
    return Image.fromarray(np.clip(tile, 0, 255).astype(np.uint8))


def tapered_mark(draw, x, y, heading, length, breadth, fill):
    forward = (math.cos(heading), math.sin(heading))
    across = (-forward[1], forward[0])
    # The wash broadens above the stem and curls slightly toward the point.
    steps = [i / 12 for i in range(13)]
    points = []
    for along, sign in [(t, -1) for t in steps] + [(t, 1) for t in reversed(steps[1:-1])]:
        side = sign * .64 * math.sin(math.pi * along)**1.18 + .10 * along**2
        points.append((x + along * length * forward[0] + side * breadth * across[0],
                       y + along * length * forward[1] + side * breadth * across[1]))
    draw.polygon(points, fill=fill)


def twig_buds(bare, name):
    w, h = bare.size
    alpha = np.asarray(bare.getchannel('A'))
    twig_y, twig_x = np.where(alpha > 72)
    layer = Image.new('RGBA', (w * 2, h * 2))
    draw = ImageDraw.Draw(layer)
    for i, (u, v, angle) in enumerate(BUD_SITES[name]):
        distance = (twig_x - u * w)**2 + (twig_y - v * h)**2
        nearest = distance.argmin()
        if distance[nearest] > (h * .053)**2:
            continue
        x, y = 2 * twig_x[nearest], 2 * twig_y[nearest]
        unit = 2 * h * (1 + .095 * (i % 4 - 1.5))
        if name == 'zelkova':
            tapered_mark(draw, x, y, angle - .52, .036 * unit, .015 * unit, (111, 135, 71, 175))
            tapered_mark(draw, x, y, angle + .78, .029 * unit, .012 * unit, (157, 174, 97, 196))
        elif name == 'willow':
            tapered_mark(draw, x, y, angle - .19, .051 * unit, .011 * unit, (138, 155, 72, 183))
            tapered_mark(draw, x, y, angle + .48, .035 * unit, .008 * unit, (163, 178, 94, 175))
        else:
            tapered_mark(draw, x, y, angle, .025 * unit, .012 * unit, (143, 101, 79, 187))
            tapered_mark(draw, x, y, angle + .63, .016 * unit, .008 * unit, (172, 129, 104, 162))
    return layer.resize((w, h), Image.Resampling.LANCZOS)


def branch_neighborhood(bare, reach):
    w, h = bare.size
    grid = bare.getchannel('A').point(lambda a: 255 if a >= 110 else 0)
    grid = grid.resize((max(1, w // 4), max(1, h // 4)), Image.Resampling.BILINEAR)
    radius = max(1, round(grid.height * reach))
    grid = grid.filter(ImageFilter.MaxFilter(2 * radius + 1))
    grid = grid.filter(ImageFilter.GaussianBlur(grid.height * .022))
    return np.asarray(grid.resize((w, h), Image.Resampling.BILINEAR), dtype=np.float32) / 255


def spring(source, bare, near_branch, name, phase, y, texture):
    tile = np.asarray(source, dtype=np.float32).copy()
    flowering = name == 'cherry'
    leaves = leaf_detail(tile[..., :3], y * (.83 if name == 'willow' else 1), flowering, False)
    foliage = ease(.06, .64, leaves)
    if phase == 'early':
        # Small leaf clusters near the twig tips leave the branch ink visible.
        tip_light = 1 - ease(.43, .76, y)
        clusters = ease(.39, .68, texture + .09 * tip_light)
        foliage *= near_branch * clusters * (.66 if flowering else .96)
        if not flowering:
            tile[..., :3] += np.array([5, 16, -15]) * (foliage * tip_light)[..., None]
    else:
        clusters = ease(.27, .71, texture)
        foliage *= near_branch * (.82 + .18 * clusters)
        if phase == 'late' and flowering:
            # Thin the pale blooms unevenly and tint the remaining foliage toward leaf green.
            fade = .48 * (1 - ease(.23, .73, texture)) * leaves
            tile[..., :3] += (np.array([171, 178, 128]) - tile[..., :3]) * fade[..., None]
            foliage *= 1 - .38 * (1 - clusters)
        elif phase == 'late':
            tile[..., :3] += np.array([1, -7, -11]) * leaves[..., None]
    tile[..., 3] *= foliage
    return Image.alpha_composite(bare, as_image(tile))


def snow_caps(bare, y, texture, name):
    tile = np.asarray(bare, dtype=np.float32).copy()
    height = tile.shape[0]
    alpha = tile[..., 3] / 255
    depth = max(2, round(height * (.011 if name == 'zelkova' else .014)))
    above = np.zeros_like(alpha)
    above[depth:] = alpha[:-depth]
    upper = ease(.04, .66, alpha - above) * (1 - ease(.67, .88, y))
    if name == 'zelkova':
        # Only limbs with wood below the rim can hold a cap. Fine twigs keep their original ink.
        support = max(2, round(height * .016))
        below = np.zeros_like(alpha)
        core = np.asarray(bare.getchannel('A').filter(ImageFilter.MinFilter(5)), dtype=np.float32) / 255
        below[:-support] = core[support:]
        upper *= ease(.22, .70, np.minimum(alpha, below))
    settled = upper * (.62 + .38 * ease(.32, .71, texture))
    # The cool underside separates the light dusting from a pale snowy background.
    shade = np.zeros_like(settled)
    shade[depth:] = settled[:-depth]
    edge = .30 * shade * (1 - settled)
    tile[..., :3] += (np.array([111, 114, 107]) - tile[..., :3]) * edge[..., None]
    tile[..., :3] += (np.array([240, 245, 242]) - tile[..., :3]) * settled[..., None]
    return as_image(tile)


def prepare(source, bare, near_branch, name, season, phase, y, texture):
    if season == 0:
        return spring(source, bare, near_branch, name, phase, y, texture)
    if season == 3:
        return bare if phase == 'early' else snow_caps(bare, y, texture, name)
    if phase == 'main':
        return source
    tile = np.asarray(source, dtype=np.float32).copy()
    keep, tone = PHASES[phase][season]
    leaf = leaf_detail(tile[..., :3], y, False, season == 2)
    tile[..., :3] += (leaf * tone)[..., None] * np.array([22, -13, -9])
    if season == 2 and phase == 'late':
        clusters = ease(.46, .65, 1 - texture)
        tile[..., 3] *= leaf * near_branch * clusters * (1 - ease(.55, .69, y))
        return Image.alpha_composite(bare, as_image(tile))
    tile[..., 3] *= 1 - .22 * ease(keep - .09, keep + .045, texture) * leaf
    return as_image(tile)


def strengthen_sapling(tile, kind, winter):
    w, h = tile.size
    y = np.arange(h)[:, None] / h
    paint = np.asarray(tile, dtype=np.float32).copy()
    alpha = paint[..., 3] / 255
    shoulder = 1 - ease(.35, .58, y)
    ink = (1 - alpha) * ease(.18, .73, alpha)
    paint[..., 3] += 255 * ink * (.42 + .35 * shoulder)
    twig = np.array([105, 88, 61])
    # A straight sage-green crown, a warm fork and long hanging olive leaves stay recognisable.
    leaves = {'zelkova': [99, 120, 65], 'cherry': [135, 108, 75], 'willow': [102, 115, 57]}
    foliage = leaf_detail(paint[..., :3], y, False, False) * (0 if winter else shoulder)
    tint = twig + (np.array(leaves[kind]) - twig) * foliage[..., None]
    paint[..., :3] += (tint - paint[..., :3]) * (.11 + .27 * shoulder)[..., None]
    # A very narrow pen edge survives the smallest camera zoom without changing the tree footprint.
    spread = np.asarray(tile.getchannel('A').filter(ImageFilter.MaxFilter(5)), dtype=np.float32) / 255
    outline = np.zeros_like(paint)
    outline[..., :3] = tint
    outline[..., 3] = np.maximum(0, spread - alpha) * (62 + 40 * shoulder)
    return Image.alpha_composite(as_image(outline), as_image(paint))


def growth_art():
    src = Image.open(ART / 'tree-growth.webp').convert('RGBA')
    w, h = src.width // 6, src.height // 6
    for row, name in enumerate(('cherry', 'zelkova', 'willow')):
        y = 2 * row * h
        for col in range(6):
            x = col * w
            tile = src.crop((x, y, x + w, y + h))
            src.paste(strengthen_sapling(tile, name, col in (3, 4)), (x, y))
    src.save(ART / 'tree-growth-readable.webp', quality=90, method=6)


def main():
    early_only = '--early-spring' in sys.argv[1:]
    for name, seed in SEEDS.items():
        src = Image.open(ART / f'{name}-seasons.webp').convert('RGBA')
        w, h = src.width // 2, src.height // 2
        y, x = np.meshgrid(np.arange(h) / h, np.arange(w) / w, indexing='ij')
        sample = np.random.default_rng(seed).random((44, 44))
        frequencies = ((14, 7), (27, 13)) if name == 'willow' else ((9, 11), (18, 22))
        texture = .74 * noise(x, y, *frequencies[0], sample) + .26 * noise(x, y, *frequencies[1], sample)
        bare = thaw(src.crop((w, h, 2 * w, 2 * h)), y)
        buds = twig_buds(bare, name)
        if name == 'cherry':
            dormant = Image.new('RGBA', src.size)
            dormant.paste(Image.alpha_composite(snow_caps(bare, y, texture, name), buds), (0, h))
            dormant.paste(Image.alpha_composite(bare, buds), (w, h))
            dormant.save(ART / 'cherry-seasons-budding.webp', quality=88, method=6)
        spring_branches = branch_neighborhood(bare, .115 if name == 'willow' else .092)
        autumn_branches = branch_neighborhood(bare, .046)
        for phase in (('early',) if early_only else ('early', 'main', 'late')):
            sheet = Image.new('RGBA', src.size)
            for season in range(4):
                left, top = season % 2 * w, season // 2 * h
                original = src.crop((left, top, left + w, top + h))
                near_branch = spring_branches if season == 0 else autumn_branches
                art = prepare(original, bare, near_branch, name, season, phase, y, texture)
                if season == 0 and phase == 'early':
                    art = Image.alpha_composite(art, buds)
                sheet.paste(art, (left, top))
            label = 'aligned' if phase == 'main' else phase
            sheet.save(ART / f'{name}-seasons-{label}.webp', quality=88, method=6)
    if not early_only:
        growth_art()


if __name__ == '__main__':
    main()
