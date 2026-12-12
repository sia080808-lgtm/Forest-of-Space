"""Paint a transparent atlas of meadow grasses and shoreline reeds."""
from pathlib import Path
import random
import sys

from PIL import Image, ImageDraw, ImageFilter


CELL = 128
ROOT_Y = 104
OLIVE = [(125, 130, 88), (143, 143, 97), (161, 151, 107), (152, 153, 113)]
STRAW = [(147, 133, 95), (163, 149, 110), (180, 163, 121), (186, 171, 137)]
REED = [(103, 119, 85), (134, 145, 102), (155, 151, 101), (124, 114, 80)]


def paint(seed, reed):
    rng = random.Random(seed)
    art = Image.new('RGBA', (CELL, CELL))
    draw = ImageDraw.Draw(art, 'RGBA')
    for i in range(11 if reed else 19):
        ox = rng.uniform(38, 90)
        oy = ROOT_Y + rng.uniform(-5, 6)
        tall = i < 8 if reed else i < 12
        length = rng.uniform(43, 79) if reed and tall else rng.uniform(11, 45)
        lean = rng.uniform(-16, 15) if reed and tall else rng.uniform(-32, 32)
        width = rng.uniform(2.2, 3.5) if reed else rng.uniform(1.8, 3.0)
        color = rng.choice(REED if reed else STRAW)
        if not reed and i % 3 == 0:
            color = rng.choice(OLIVE)

        left, right = [], []
        for j in range(13):
            t = j / 12
            x, y = ox + lean * t**1.6, oy - length * t
            half = .5 * width * (1 - .90 * t)
            left.append((x - half, y))
            right.append((x + half, y))
        draw.polygon(left + right[::-1], fill=(*color, rng.randrange(135, 210)))
        x, y = ox + lean, oy - length

        if reed and i in (0, 2, 4, 6):
            draw.rounded_rectangle((x - 2.4, y - 7, x + 1.8, y + 3),
                                   radius=2, fill=(127, 103, 72, 217))
            draw.line((x - .7, y - 5, x - .7, y), fill=(174, 147, 105, 140), width=1)
        elif not reed and tall:
            for k in range(3):
                dx = rng.uniform(-3.5, 3.5)
                dy = rng.uniform(-4, 2) + k * 1.6
                draw.line((x, y + 4, x + dx, y + dy), fill=(*color, 138), width=1)
                draw.ellipse((x + dx - 1.4, y + dy - 1.3, x + dx + .8, y + dy + .7),
                             fill=(*color, 186))

    return art.filter(ImageFilter.GaussianBlur(.65))


def seasonal_reeds(seed, season):
    """Keep the summer tile's root line and scale with a silhouette for each season."""
    rng = random.Random(seed)
    art = Image.new('RGBA', (CELL, CELL))
    draw = ImageDraw.Draw(art, 'RGBA')

    def blade(x, root, tip, reach, width, color, bend):
        sides = ([], [])
        for step in range(13):
            t = step / 12
            mid = min(91, max(35, x + (tip - x) * t ** bend))
            y = root - reach * t
            half = width * (1 - .91 * t) / 2
            sides[0].append((mid - half, y))
            sides[1].append((mid + half, y))
        draw.polygon(sides[0] + sides[1][::-1], fill=color)

    def stalk(i, height, color, head=None):
        x = 41 + (47 * i / 7) + rng.uniform(-2, 2)
        root = ROOT_Y + rng.uniform(-4, 4)
        tip = min(89, max(37, x + rng.uniform(-13, 12)))
        blade(x, root, tip, height, rng.uniform(1.7, 2.8), color, 1.48)
        if head:
            y = root - height
            draw.rounded_rectangle((tip - 2.5, y - 6, tip + 2.0, y + 3), radius=1.7, fill=head)
            draw.line((tip - .9, y - 4, tip - .75, y + 1), fill=(196, 158, 103, 133), width=1)

    if season == 'winter':
        for i, height in enumerate((63, 43, 74, 35, 56, 74, 48, 64)):
            stalk(i, height + rng.uniform(-5, 5), (126, 111, 85, rng.randint(150, 197)),
                  (106, 87, 68, 184) if i in (0, 2, 5, 7) else None)
        for i in range(6):
            blade(rng.uniform(41, 85), rng.uniform(99, 109), rng.uniform(35, 93),
                  rng.uniform(9, 23), 2.1, (162, 143, 108, 130), 1.8)
    elif season == 'spring':
        for i in (0, 3, 6):
            stalk(i, rng.uniform(28, 53), (146, 125, 92, 145))
        for i in range(14):
            x = rng.uniform(49, 78)
            tip = x + rng.uniform(-26, 25)
            green = rng.choice(((95, 132, 78), (116, 148, 94), (150, 166, 94), (83, 119, 77)))
            blade(x, rng.uniform(99, 108), tip, rng.uniform(19, 57), rng.uniform(3.2, 5.5),
                  (*green, rng.randint(159, 210)), 1.5)
    else:
        for i, height in enumerate((69, 48, 78, 52, 70, 76, 49, 63)):
            stalk(i, height + rng.uniform(-4, 4), (153, 126, 78, rng.randint(155, 200)),
                  (126, 86, 58, 222) if i in (0, 2, 4, 5, 7) else None)
        for i in range(11):
            x = rng.uniform(42, 84)
            gold = rng.choice(((173, 133, 73), (154, 127, 82), (190, 158, 98), (128, 128, 87)))
            blade(x, rng.uniform(99, 109), x + rng.uniform(-27, 23), rng.uniform(14, 53),
                  rng.uniform(2.2, 4.1), (*gold, rng.randint(140, 186)), 2.05)

    return art.filter(ImageFilter.GaussianBlur(.66))


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1] / 'app/src/main/assets/web/assets/forest'
    if '--reed-seasons' not in sys.argv:
        atlas = Image.new('RGBA', (4 * CELL, CELL))
        for i, seed in enumerate((38, 91, 28, 62)):
            atlas.paste(paint(seed, i >= 2), (i * CELL, 0))
        atlas.save(root / 'meadow-plants.webp', lossless=True, method=6)
    atlas = Image.new('RGBA', (6 * CELL, CELL))
    for i, season in enumerate(('spring', 'autumn', 'winter')):
        for j, seed in enumerate((28, 62)):
            atlas.paste(seasonal_reeds(seed, season), ((i * 2 + j) * CELL, 0))
    atlas.save(root / 'seasons' / 'reed-seasons.webp', lossless=True, method=6)
