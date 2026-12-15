#!/usr/bin/env python3
"""Bake the upright north-bamboo soil and transparent understory.

python3 tools/bake-bamboo-floor.py soil.png understory.png
The floor is painted without plants. All plant roots use the same cell pivot.
"""
import argparse
import json
from pathlib import Path

from PIL import Image, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[1] / 'app/src/main/assets/web/assets/forest/regions/bamboo-grove'
X0, X1, Y0, Y1 = -.25, 3.30, -3.83, -.10
GROVE_ENTRY = -.83
CELL, ROOT_X, ROOT_Y = 320, 160, 278


def smooth(value):
    t = max(0, min(1, value))
    return t * t * (3 - 2 * t)


def trail_knots():
    placement = json.loads((ROOT / 'placement.json').read_text())
    knots = {
        (GROVE_ENTRY - 3 * (panel['offsetY'] + row['y']) / 5193, X0 + (X1 - X0) * row['x'] / 3840)
        for panel in placement['panels'] for row in panel['path']
    }
    return sorted(knots)


def trail_x(y, knots):
    if y > GROVE_ENTRY:
        t = smooth((-.25 - y) / .58)
        return .63 + (1.585 - .63) * t
    if y <= knots[0][0]:
        return knots[0][1]
    for (a, x0), (b, x1) in zip(knots, knots[1:]):
        if y <= b:
            return x0 + (x1 - x0) * (y - a) / (b - a)
    return knots[-1][1]


def grove_palette(size):
    # Preserve the original broad pockets of moss-green shade and ochre soil.
    # Build a low-resolution pigment map, with no plant shapes or old ground grain.
    originals = ('Bamboo-Grove-03-Opening', 'Bamboo-Grove-02-Clearing', 'Bamboo-Grove-01-Entrance')
    width, band = 96, 43
    palette = Image.new('RGB', (width, band * len(originals)))
    for i, name in enumerate(originals):
        with Image.open(ROOT / f'terrain/{name}.webp') as art:
            section = art.convert('RGB').resize((width, band), Image.Resampling.BOX)
            palette.paste(ImageOps.flip(section), (0, i * band))
    pigment = palette.filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.GaussianBlur(1.8))
    return pigment.resize(size, Image.Resampling.BICUBIC)


def bake_floor(path):
    width = 1920
    height = round(width * (Y1 - Y0) * 576 / ((X1 - X0) * 360))
    with Image.open(path) as img:
        paper = ImageOps.fit(img.convert('L'), (width, height), Image.Resampling.LANCZOS)
    source = paper.tobytes()
    grove_height = round(height * (GROVE_ENTRY - Y0) / (Y1 - Y0))
    grove = grove_palette((width, grove_height)).tobytes()
    target = bytearray(width * height * 4)
    knots = trail_knots()
    x_coords = [X0+(X1-X0)*x/(width-1) for x in range(width)]
    for row in range(height):
        y = Y0 + (Y1 - Y0) * row / (height - 1)
        depth = Y1 - y
        center = trail_x(y, knots)
        opening = smooth((depth - .10) / 1.28)
        shoulder = .30 + 2.52 * opening
        # Lead the olive wash into the bend before the grove's own pigments appear.
        ochre = smooth((depth - .33) / 1.20)
        ink_depth = smooth((depth + .025) / 1.58)
        ink_wash = 4 * ink_depth * (1 - ink_depth)
        edge = smooth(depth / .44) * smooth((y - Y0) / .16)
        moss_r,moss_g,moss_b = 248 - 23*ochre, 235 - 29*ochre, 220 - 49*ochre
        start = row * width
        pigment_start = min(row, grove_height - 1) * width * 3
        mean = sum(source[start:start + width]) / width
        for col, x in enumerate(x_coords):
            distance = abs(x-center)
            paper_tone = (source[start+col] - mean) * .69
            spread = max(0, distance + paper_tone*.013)
            core = 1 - smooth(spread / (.33 + .32*opening))
            feather = 1 - smooth(spread / (.77 + .62*opening))
            seep = ink_wash * (.14 + .51*feather + .35*core)
            # Start the shared pigments along the path; the banks follow gradually.
            inside = smooth((depth - .64 - .14*smooth(distance/.86)) / .60)
            p = pigment_start + col * 3
            r = moss_r-23*seep
            g = moss_g-11*seep
            b = moss_b-17*seep
            alpha = edge * smooth((shoulder+.25-distance)/.46)
            i = (start+col) * 4
            target[i] = max(0,min(255,round(r+(grove[p]-r)*inside+paper_tone)))
            target[i+1] = max(0,min(255,round(g+(grove[p+1]-g)*inside+paper_tone)))
            target[i+2] = max(0,min(255,round(b+(grove[p+2]-b)*inside+paper_tone)))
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
