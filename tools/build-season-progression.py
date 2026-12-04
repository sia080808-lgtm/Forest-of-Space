"""Prepare phased tree tiles from the original four-season paintings."""
from pathlib import Path

import numpy as np
from PIL import Image

ART = Path(__file__).resolve().parents[1] / 'app/src/main/assets/web/assets/forest/seasons'
# Cell order is spring, summer, autumn, winter, as in the source sheets.
STAGES = {
    'zelkova': ((3, 0, .25), (0, 1, .89), (1, 2, .41), (3, 3, 0),
                (0, 1, .49), (1, 2, .15), (3, 2, .30), (3, 3, 1)),
    'cherry': ((3, 0, .34), (1, 1, 1), (1, 2, .50), (3, 3, 0),
               (1, 0, .42), (1, 2, .17), (3, 2, .28), (3, 3, 1)),
    'willow': ((3, 0, .43), (0, 1, .89), (1, 2, .36), (3, 3, 0),
               (0, 1, .53), (1, 2, .14), (3, 2, .39), (3, 3, 1)),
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


def tiles(name, src):
    w, h = src.width // 2, src.height // 2
    source = [src.crop((i % 2 * w, i // 2 * h, (i % 2 + 1) * w, (i // 2 + 1) * h)) for i in range(4)]
    y, x = np.meshgrid(np.arange(h) / h, np.arange(w) / w, indexing='ij')
    samples = np.random.default_rng({'zelkova': 18, 'cherry': 22, 'willow': 27}[name]).random((44, 44))
    frequencies = ((11, 4), (26, 8)) if name == 'willow' else ((6, 7), (13, 16))
    texture = .64 * noise(x, y, *frequencies[0], samples) + .28 * noise(x, y, *frequencies[1], samples)
    texture += .08 * noise(x, y, 41, 40, samples)
    for phase, (base, incoming, amount) in enumerate(STAGES[name]):
        under = np.asarray(source[base], dtype=np.float32).copy()
        if base == 3 and phase != 7:
            # The branch painting supplies the shape; take the snow off its light strokes.
            frost = .71 * ease(184, 235, under[..., 1]) * (1 - ease(.57, .76, y))
            under[..., :3] += (np.array([161, 149, 132]) - under[..., :3]) * frost[..., None]
        result = Image.fromarray(under.astype(np.uint8))
        if base != incoming:
            top = np.asarray(source[incoming], dtype=np.float32).copy()
            leaf = ease(-.17, .15, amount - texture + (.46 - y) * .15)
            edge = ease(.66, .83, y)
            top[..., 3] *= leaf * (1 - edge) + edge
            result = Image.alpha_composite(result, Image.fromarray(top.astype(np.uint8)))
        if name == 'cherry' and phase % 4 == 2:
            copper = np.asarray(result, dtype=np.float32).copy()
            red, green, blue = (copper[..., i] for i in range(3))
            strength = ease(31, 76, red - blue) * ease(135, 193, red) * (1 - ease(.59, .76, y))
            red += .16 * (203 - red) * strength
            green -= 19 * strength
            blue -= 9 * strength
            result = Image.fromarray(np.clip(copper, 0, 255).astype(np.uint8))
        yield result


def main():
    for name in STAGES:
        src = Image.open(ART / f'{name}-seasons.webp').convert('RGBA')
        prepared = list(tiles(name, src))
        w, h = prepared[0].size
        for start, phase in ((0, 'early'), (4, 'late')):
            sheet = Image.new('RGBA', src.size)
            for i, tile in enumerate(prepared[start:start + 4]):
                sheet.paste(tile, (i % 2 * w, i // 2 * h))
            sheet.save(ART / f'{name}-seasons-{phase}.webp', quality=88, method=6)


if __name__ == '__main__':
    main()
