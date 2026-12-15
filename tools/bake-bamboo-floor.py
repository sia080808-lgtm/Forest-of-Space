#!/usr/bin/env python3
"""Bake the upright north-bamboo soil and transparent understory.

python3 tools/bake-bamboo-floor.py soil.png understory.png
The floor is painted without plants. All plant roots use the same cell pivot.
"""
import argparse
import json
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1] / 'app/src/main/assets/web/assets/forest/regions/bamboo-grove'
X0, X1, Y0, Y1 = -.25, 3.30, -3.83, -.10
CELL, ROOT_X, ROOT_Y = 320, 160, 278


def smooth(value):
    t = max(0, min(1, value))
    return t * t * (3 - 2 * t)


def trail_knots():
    placement = json.loads((ROOT / 'placement.json').read_text())
    knots = {
        (-.83 - 3 * (panel['offsetY'] + row['y']) / 5193, X0 + (X1 - X0) * row['x'] / 3840)
        for panel in placement['panels'] for row in panel['path']
    }
    return sorted(knots)


def trail_x(y, knots):
    if y > -.83:
        t = smooth((-.25 - y) / .58)
        return .63 + (1.585 - .63) * t
    if y <= knots[0][0]:
        return knots[0][1]
    for (a, x0), (b, x1) in zip(knots, knots[1:]):
        if y <= b:
            return x0 + (x1 - x0) * (y - a) / (b - a)
    return knots[-1][1]


def bake_floor(path):
    width = 1920
    height = round(width * (Y1 - Y0) * 576 / ((X1 - X0) * 360))
    with Image.open(path) as img:
        paper = ImageOps.fit(img.convert('L'), (width, height), Image.Resampling.LANCZOS)
    source = paper.tobytes()
    target = bytearray(width * height * 4)
    knots = trail_knots()
    x_coords = [X0+(X1-X0)*x/(width-1) for x in range(width)]
    for row in range(height):
        y = Y0 + (Y1 - Y0) * row / (height - 1)
        depth = Y1 - y
        center = trail_x(y, knots)
        opening = smooth((depth - .10) / 1.28)
        shoulder = .30 + 2.52 * opening
        # Pale moss-side paper, the soft olive entrance wash, and dry ochre soil.
        ochre = smooth((depth - .33) / 1.20)
        ink_depth = smooth((depth - .13) / 1.30)
        ink_wash = 4 * ink_depth * (1 - ink_depth)
        edge = smooth(depth / .44) * smooth((y - Y0) / .16)
        base = (248 - 23*ochre, 235 - 29*ochre, 220 - 49*ochre)
        start = row * width
        mean = sum(source[start:start + width]) / width
        for col, x in enumerate(x_coords):
            distance = abs(x-center)
            paper_tone = (source[start+col] - mean) * .73
            worn = 4.0 * (1 - smooth(distance / .42)) * opening
            bank = smooth((distance-.14)/.57) * (1-smooth((distance-1.18)/.90))
            shade = 8.0 * bank * ochre
            # Pigment follows the bend and diffuses toward its shoulders rather
            # than forming a second shape over the floor. Fibers break up its edge.
            spread = (distance + paper_tone*.011) / (.61 + .54*opening)
            seep = ink_wash * (.38 + .62*(1-smooth(spread)))
            tone = paper_tone + worn - shade
            alpha = edge * smooth((shoulder+.22-distance)/.40)
            i = (start+col) * 4
            target[i] = min(255, round(base[0]+tone-16*seep))
            target[i+1] = min(255, round(base[1]+tone-10*seep))
            target[i+2] = min(255, round(base[2]+tone-15*seep))
            target[i+3] = round(255*alpha)
    image = Image.frombytes('RGBA', (width, height), bytes(target))
    image.save(ROOT / 'terrain/north-bamboo-floor.webp', 'WEBP', quality=86, method=6)


def bake_understory(path):
    with Image.open(path) as image:
        if 'A' not in image.getbands():
            raise ValueError('The understory source needs a transparent background.')
        atlas = image.convert('RGBA')
    columns,rows = 3,2
    cw,ch = atlas.width // columns, atlas.height // rows
    output = Image.new('RGBA', (columns * CELL, rows * CELL))
    for row in range(rows):
        for col in range(columns):
            cell = atlas.crop((col*cw,row*ch,(col+1)*cw,(row+1)*ch))
            box = cell.getchannel('A').point(lambda value: 255 if value >= 20 else 0).getbbox()
            if not box:
                raise ValueError(f'Empty understory cell {col + 1}, {row + 1}.')
            left,top,right,bottom = box
            crop = cell.crop((max(0,left-7),max(0,top-7),min(cw,right+7),min(ch,bottom+7)))
            crop.thumbnail((280,260),Image.Resampling.LANCZOS)
            output.alpha_composite(crop,(col*CELL+ROOT_X-crop.width//2,row*CELL+ROOT_Y-crop.height+6))
    output.save(ROOT / 'sprites/north-bamboo-understory.webp','WEBP',quality=92,method=6,exact=True)


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('soil',type=Path)
    parser.add_argument('understory',type=Path)
    args=parser.parse_args()
    bake_floor(args.soil)
    bake_understory(args.understory)
