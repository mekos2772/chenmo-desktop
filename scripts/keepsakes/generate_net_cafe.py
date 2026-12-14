"""Create the original low-key net-cafe snapshot used by the CH1 keepsakes."""

from pathlib import Path
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance


ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / 'public/assets/chapters/ch01/keepsakes/old-net-cafe-window.jpg'
W, H = 1024, 768


def polygon(draw, points, fill, outline=None, width=1):
    draw.polygon(points, fill=fill)
    if outline:
        draw.line(points + [points[0]], fill=outline, width=width, joint='curve')


def draw_crt(draw, x, y, scale=1.0, screen='#273443'):
    w = int(205 * scale)
    h = int(150 * scale)
    case = '#c4c2b4'
    edge = '#77786f'
    draw.rounded_rectangle((x, y, x + w, y + h), radius=int(13 * scale), fill=case, outline=edge, width=max(1, int(3 * scale)))
    draw.rounded_rectangle((x + int(12 * scale), y + int(10 * scale), x + w - int(12 * scale), y + int(112 * scale)), radius=int(16 * scale), fill='#777b78', outline='#4d514f', width=max(1, int(3 * scale)))
    draw.rounded_rectangle((x + int(19 * scale), y + int(17 * scale), x + w - int(19 * scale), y + int(105 * scale)), radius=int(13 * scale), fill=screen)
    draw.line((x + int(25 * scale), y + int(25 * scale), x + w - int(25 * scale), y + int(25 * scale)), fill='#66747a', width=max(1, int(2 * scale)))
    draw.ellipse((x + int(24 * scale), y + int(121 * scale), x + int(31 * scale), y + int(128 * scale)), fill='#8da78a')
    draw.rectangle((x + int(83 * scale), y + h, x + int(124 * scale), y + h + int(22 * scale)), fill='#a7a69a')
    draw.ellipse((x + int(55 * scale), y + h + int(14 * scale), x + int(151 * scale), y + h + int(34 * scale)), fill='#99988c')


def main():
    random.seed(20080602)
    yy, xx = np.mgrid[0:H, 0:W]
    wall = np.zeros((H, W, 3), dtype=np.uint8)
    wall[:, :, 0] = np.clip(197 - yy * 0.025, 0, 255)
    wall[:, :, 1] = np.clip(190 - yy * 0.020, 0, 255)
    wall[:, :, 2] = np.clip(169 - yy * 0.010, 0, 255)
    light = np.clip(1.0 - np.sqrt(((xx - 245) / 900) ** 2 + ((yy - 230) / 800) ** 2), 0, 1)
    wall = np.clip(wall.astype(np.float32) + light[:, :, None] * np.array([24, 27, 24]), 0, 255).astype(np.uint8)
    img = Image.fromarray(wall, 'RGB')
    d = ImageDraw.Draw(img)

    # Scuffed wall, with a bright but ordinary window at the left.
    d.rectangle((0, 0, W, 510), fill='#cbc6b3')
    d.rectangle((0, 0, W, 28), fill='#aaa697')
    d.rectangle((36, 48, 504, 447), fill='#56574f', outline='#827e70', width=8)
    d.rectangle((52, 63, 488, 431), fill='#a8b9b5')
    outside = Image.new('RGB', (436, 368), '#bac9c4')
    od = ImageDraw.Draw(outside)
    od.rectangle((0, 0, 436, 218), fill='#aebfbb')
    od.polygon([(0, 210), (436, 155), (436, 368), (0, 368)], fill='#82947b')
    for _ in range(90):
        cx = random.randrange(-10, 450)
        cy = random.randrange(145, 360)
        r = random.randrange(9, 36)
        green = random.choice(['#62775e', '#75896c', '#879378', '#536b56', '#9a9c7d'])
        od.ellipse((cx - r, cy - r, cx + r, cy + r), fill=green)
    od.rectangle((238, 35, 433, 195), fill='#c3c6be')
    for x in range(247, 434, 45):
        od.rectangle((x, 47, x + 5, 188), fill='#92978f')
    for y in (82, 125, 166):
        od.rectangle((238, y, 433, y + 4), fill='#969a91')
    outside = outside.filter(ImageFilter.GaussianBlur(5))
    img.paste(outside, (52, 63))
    d = ImageDraw.Draw(img)
    d.rectangle((266, 55, 278, 440), fill='#777467')
    d.rectangle((47, 233, 500, 248), fill='#777467')
    d.rectangle((42, 431, 510, 451), fill='#797669')
    d.rectangle((498, 78, 516, 483), fill='#afa99a')

    # A few other stations recede into the room; no people or signs.
    d.rectangle((735, 65, 976, 357), fill='#b7b1a2')
    for row in range(3):
        for col in range(3):
            x = 753 + col * 69
            y = 88 + row * 84
            d.rectangle((x, y, x + 48, y + 62), fill='#85887f', outline='#77776e', width=2)
            d.rectangle((x + 5, y + 5, x + 43, y + 48), fill='#a6b2aa')
    d.line((550, 80, 710, 80), fill='#b8b19f', width=8)

    # Worn wood desks. The nearest open place sits right beside the window.
    polygon(d, [(0, 491), (1024, 467), (1024, 622), (0, 662)], '#725d46', '#564838', 4)
    polygon(d, [(0, 501), (1024, 478), (1024, 584), (0, 626)], '#927552')
    for y in (518, 538, 564, 593, 611):
        d.line((22, y, 998, y - 24), fill=random.choice(['#987b58', '#a18662', '#8b7050']), width=random.choice([1, 2]))
    for _ in range(70):
        sx = random.randrange(0, W)
        sy = random.randrange(506, 585)
        length = random.randrange(6, 46)
        d.line((sx, sy, min(W, sx + length), sy - random.randrange(0, 2)), fill=random.choice(['#826a4e', '#a08764', '#8d7353']), width=1)
    for x in (300, 557, 817):
        d.rectangle((x, 601, x + 18, 745), fill='#594a3b')

    # The chair nearest the window is pulled back from the keyboard.
    d.rounded_rectangle((322, 558, 428, 662), radius=18, fill='#3e4545', outline='#2e3535', width=5)
    d.rounded_rectangle((306, 624, 445, 660), radius=16, fill='#4b5150', outline='#303535', width=4)
    d.line((328, 658, 315, 742), fill='#303536', width=9)
    d.line((421, 658, 434, 742), fill='#303536', width=9)
    d.line((314, 738, 435, 738), fill='#303536', width=8)

    draw_crt(d, 292, 341, 1.03, '#25313d')
    # A quiet, dark blue desktop glow and a soft reflection on the glass.
    d.polygon([(319, 369), (468, 369), (437, 392), (321, 392)], fill='#3b4b55')
    draw_crt(d, 653, 378, 0.78, '#313741')
    draw_crt(d, 867, 394, 0.56, '#2d3440')

    # Keyboard, mouse, and the ordinary wear of a busy public room.
    d.rounded_rectangle((346, 509, 510, 544), radius=5, fill='#4c504e', outline='#2c302f', width=2)
    for row in range(3):
        for col in range(13):
            x = 354 + col * 11
            y = 515 + row * 8
            d.rectangle((x, y, x + 7, y + 4), fill='#888980')
    d.rounded_rectangle((521, 510, 549, 540), radius=12, fill='#77766c', outline='#4b4b44', width=2)
    d.line((535, 512, 535, 523), fill='#4c4c47', width=2)
    d.rounded_rectangle((700, 516, 824, 545), radius=5, fill='#565955', outline='#343735', width=2)
    d.rounded_rectangle((832, 518, 855, 541), radius=10, fill='#77766c', outline='#4b4b44', width=2)

    # Faint ceiling light and modest floor detail; no labels, dates, or captions.
    d.rectangle((680, 25, 873, 35), fill='#e4dfc8')
    d.rectangle((683, 35, 870, 39), fill='#aaa692')
    polygon(d, [(0, 664), (1024, 623), (1024, 768), (0, 768)], '#625d50')
    for x in range(-200, 1300, 130):
        d.line((512 + (x - 512) * 0.25, 650, x, 768), fill='#716a5a', width=2)
    for y in (702, 737):
        d.line((0, y, W, y - 39), fill='#716a5a', width=2)

    # A compact-camera look: restrained softness, warm cast, fine sensor grain.
    img = img.filter(ImageFilter.GaussianBlur(0.8))
    arr = np.asarray(img).astype(np.float32)
    rng = np.random.default_rng(20080602)
    grain = rng.normal(0, 5.0, (H, W, 1))
    edge = np.sqrt(((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2)
    falloff = np.clip(1.0 - 0.055 * edge, 0.90, 1.0)
    arr = np.clip(arr * falloff[:, :, None] + grain, 0, 255).astype(np.uint8)
    img = Image.fromarray(arr, 'RGB')
    img = ImageEnhance.Color(img).enhance(0.88)
    img = ImageEnhance.Contrast(img).enhance(0.97)

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUTPUT, 'JPEG', quality=88, optimize=True, subsampling=1)
    print(OUTPUT)


if __name__ == '__main__':
    main()
