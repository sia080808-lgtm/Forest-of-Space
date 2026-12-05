"""Paint a transparent atlas of meadow grasses and shoreline reeds."""
from pathlib import Path
import random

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


if __name__ == '__main__':
    atlas = Image.new('RGBA', (4 * CELL, CELL))
    for i, seed in enumerate((38, 91, 28, 62)):
        atlas.paste(paint(seed, i >= 2), (i * CELL, 0))
    root = Path(__file__).resolve().parents[1] / 'app/src/main/assets/web/assets/forest'
    atlas.save(root / 'meadow-plants.webp', lossless=True, method=6)
