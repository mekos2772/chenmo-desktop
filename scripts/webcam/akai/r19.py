"""Render a revised Akai webcam performance from project-provided photos.

All output is isolated to akai19/ and artifacts/ch1-r19/akai/. The runtime
manifest and existing Akai atlases are intentionally left untouched.
"""
from pathlib import Path
import math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'public/assets/chapters/ch01/camera/akai19'
REVIEW = ROOT / 'artifacts/ch1-r19/akai'
OUT.mkdir(parents=True, exist_ok=True)
REVIEW.mkdir(parents=True, exist_ok=True)

REFERENCE = Image.open(ROOT / '要求/assets/source/characters/akai-2008-reference.png').convert('RGB')
FAMILY = Image.open(ROOT / 'public/assets/chapters/ch01/images/family-photo-2008.jpg').convert('RGB')
HOUSE = Image.open(ROOT / 'public/assets/chapters/ch01/images/family-photo-2008.jpg').convert('RGB')
W, H = 320, 240
rng = np.random.default_rng(20081206)
y, x = np.mgrid[:H, :W].astype(np.float32)


def image(rgb):
    return Image.fromarray(np.clip(rgb, 0, 255).astype('uint8'))


def color_match_patch(patch, reference_patch):
    """Match the patch's edge skin tones to the portrait around the mouth."""
    donor = np.asarray(patch, dtype=np.float32)
    target = np.asarray(reference_patch, dtype=np.float32)
    h, w = donor.shape[:2]
    border = np.zeros((h, w), dtype=bool)
    band_x, band_y = max(8, w // 12), max(6, h // 10)
    border[:, :band_x] = True
    border[:, -band_x:] = True
    border[:band_y, :] = True
    border[-band_y:, :] = True
    d = donor[border]
    t = target[border]
    d_mean, t_mean = d.mean(axis=0), t.mean(axis=0)
    d_std, t_std = d.std(axis=0), t.std(axis=0)
    scale = np.clip(t_std / np.maximum(d_std, 1), .78, 1.28)
    return image((donor - d_mean) * scale + t_mean)


def neutral_portrait():
    """Use the same character's closed-mouth family-photo expression."""
    result = REFERENCE.copy()
    # The family photo's face is about half the reference crop's scale. Keeping
    # this patch tight makes its mouth width match the reference instead of
    # shrinking the lips into a pucker.
    donor_box = (430, 235, 540, 291)
    target_box = (400, 630, 632, 744)
    donor = FAMILY.crop(donor_box).resize(
        (target_box[2] - target_box[0], target_box[3] - target_box[1]),
        Image.Resampling.LANCZOS,
    )
    target = REFERENCE.crop(target_box)
    donor = color_match_patch(donor, target)
    mask = Image.new('L', REFERENCE.size)
    ImageDraw.Draw(mask).ellipse((404, 640, 628, 738), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(12))
    result.paste(donor, target_box[:2], mask.crop(target_box))
    return result


# The room remains the original virtual camera room; only the performance art changes.
def room():
    bg = HOUSE.crop((102, 0, 340, 265)).resize((640, 480))
    bg.paste(HOUSE.crop((933, 0, 1253, 365)).resize((203, 242)), (437, 0))
    bg.paste(HOUSE.crop((933, 280, 1253, 365)).resize((203, 238)), (437, 242))
    d = ImageDraw.Draw(bg)
    d.rectangle((0, 65, 186, 480), (63, 43, 29))
    d.rectangle((0, 58, 192, 66), (137, 87, 56))
    d.rectangle((173, 67, 187, 479), (115, 74, 49))
    for bottom in (190, 317, 448):
        left = -8
        while left < 154:
            wide = int(rng.integers(6, 17))
            top = bottom - int(rng.integers(65, 112))
            spine = [(165, 164, 145), (117, 91, 65), (88, 101, 121),
                     (166, 72, 58), (51, 78, 91), (222, 196, 155)][rng.integers(6)]
            d.rectangle((left, top, left + wide - 2, bottom), spine)
            for row in (top + 7, top + 11, bottom - 15):
                d.line((left, row, left + wide - 2, row), (92, 77, 60), 2)
            left += wide
        d.rectangle((0, bottom, 174, bottom + 9), (141, 93, 57))
    d.rectangle((300, 172, 351, 236), (148, 135, 103))
    d.rectangle((301, 168, 349, 230), (207, 192, 157))
    d.rectangle((302, 168, 348, 180), (169, 59, 30))
    for r in range(5):
        for c in range(7):
            px, py = 307 + c * 6, 192 + r * 7
            d.rectangle((px, py, px + 2, py + 2), (113, 88, 67))
    d.polygon([(637, 33), (640, 480), (554, 480), (556, 58)], (89, 55, 36))
    d.line([(554, 58), (554, 480)], (153, 110, 63), 7)
    d.ellipse((561, 293, 576, 311), (166, 135, 67))
    d.line((562, 298, 567, 296), (245, 232, 163), 3)
    d.line((185, 447, 457, 447), (117, 77, 44), 29)
    d.line((185, 432, 457, 432), (134, 93, 62), 4)
    bg = np.asarray(bg.resize((W, H)).filter(ImageFilter.GaussianBlur(1.25)), dtype='f')
    light = np.exp(-((x - 263) / 115) ** 2 - ((y - 44) / 176) ** 2)
    return bg * ([.26, .28, .34] + light[:, :, None] * [.49, .32, .12]) + [1, 2, 6]


BACKGROUND = room()
PORTRAIT_NEUTRAL = neutral_portrait()
MATTE = Image.new('L', REFERENCE.size)
ImageDraw.Draw(MATTE).polygon([
    (0, 1112), (81, 1044), (204, 986), (336, 910), (353, 905), (341, 772),
    (317, 723), (302, 645), (284, 647), (265, 638), (255, 604), (255, 546),
    (232, 497), (217, 394), (213, 349), (233, 272), (276, 218), (352, 164),
    (427, 116), (502, 99), (527, 86), (626, 135), (692, 153), (744, 217),
    (774, 236), (792, 286), (832, 324), (835, 400), (806, 493), (783, 559),
    (765, 602), (757, 645), (746, 666), (716, 670), (690, 748), (682, 793),
    (687, 847), (734, 869), (758, 869), (825, 903), (1024, 998), (1024, 1536), (0, 1536)
], 255)
ALPHA = np.asarray(MATTE.filter(ImageFilter.GaussianBlur(4)), dtype='f') / 255
SRC_NEUTRAL = np.asarray(PORTRAIT_NEUTRAL.filter(ImageFilter.GaussianBlur(1.1)), dtype='f')
SRC_SMILE = np.asarray(REFERENCE.filter(ImageFilter.GaussianBlur(1.1)), dtype='f')
VIGNETTE = (1 - .19 * ((x - 160) / 168) ** 2 - .14 * ((y - 113) / 130) ** 2)[:, :, None]
GRAIN = rng.normal(0, 1.0, (H, W, 1)) + rng.normal(0, .55, (H, W, 3))


def smooth(v):
    v = np.clip(v, 0, 1)
    return v * v * (3 - 2 * v)


def render(dx=0, dy=0, tilt=0, scale=1, gaze=0, down=0, blink=0,
           breath=0, smile=0, turn=0, rise=0, brow=0):
    k = .185 * scale
    u = (x - 154 - dx) / k + 512
    v = (y - 99 - dy) / k + 492
    head = smooth((1050 - v) / 340)
    # The torso trails a standing head by a little, preserving the source silhouette.
    u += (1 - head) * (dx * 1.45 if not rise else 73 * rise)
    v += (1 - head) * breath * 9
    u, v = (u + (v - 838) * tilt * head, v - (u - 514) * tilt * head)
    depth = np.exp(-((u - 516) / 272) ** 2 - ((v - 556) / 331) ** 2)
    u -= turn * (depth * 95 + 14 * head)
    v -= down * 13 * depth
    for cx, cy, angle in ((425, 482, .09), (623, 492, .025)):
        ex, ey = u - cx, v - cy - (u - cx) * angle
        core = np.exp(-(ex / 40) ** 4 - (ey / 11.5) ** 4)
        u -= core * gaze * 8.5
        v -= core * down * 5
        lid = ey - 4.5 + (ex / 52) ** 2 * 2
        v += blink * np.tanh(lid / 1.7) * 15 * np.exp(-(ex / 46) ** 4 - (lid / 22) ** 2)
        # A restrained smile only softens the lower lids; the mouth stays closed.
        v += (smile * 2.0 + brow * 1.2) * np.exp(-(ex / 65) ** 2 - ((ey + 60) / 23) ** 2)
        # Slightly raised inner brows register attention without a startled caricature.
        v += brow * 4.0 * np.exp(-(ex / 39) ** 2 - ((ey + 58) / 10) ** 2)
    lip = v - 687 - (u - 516) * .075 + ((u - 516) / 92) ** 2 * 6
    v += smile * 2.5 * np.exp(-((np.abs(u - 516) - 78) / 27) ** 2 - (lip / 19) ** 2)

    outside = np.maximum(0, np.maximum(-u, u - 1023))
    m = np.clip(np.where(u < 0, -u, np.where(u > 1023, 2046 - u, u)), 0, 1023).astype(int)
    n = np.where(v > 1535, 1300 + np.abs((v - 1535) % 470 - 235), np.maximum(0, v)).astype(int)
    neutral = SRC_NEUTRAL[n, m].copy()
    if smile > 0:
        neutral = neutral * (1 - smile * .16) + SRC_SMILE[n, m] * (smile * .16)
    mask = ALPHA[n, m]
    sleeve = v - np.where(u < 0, 1105, 993)
    extent = np.maximum(0, sleeve) * .21 + 71 * (1 - np.exp(-np.maximum(0, sleeve) / 92))
    extension = smooth((extent - outside + 8) / 16) * smooth((sleeve + 12) / 26)
    mask = np.where(outside > 0, extension, mask)
    mask *= smooth(v / 75)
    shade = .55 + .25 * np.exp(-((u - 431) / 306) ** 2 - ((v - 620) / 310) ** 2) - .23 * smooth((v - 905) / 350)
    rim = np.exp(-((u - 826) / 180) ** 2 - ((v - 670) / 500) ** 2)
    neutral *= shade[:, :, None] * [.89, .96, 1.07] + rim[:, :, None] * [.37, .21, .04]
    neutral += [0, 1, 4]
    rgb = BACKGROUND + mask[:, :, None] * (neutral - BACKGROUND)
    rgb = np.asarray(image(rgb).filter(ImageFilter.GaussianBlur(.52)), dtype='f')
    rgb *= VIGNETTE
    return image(rgb + GRAIN)


def write_atlas(name, frames):
    cols = 4
    sheet = Image.new('RGB', (W * cols, H * math.ceil(len(frames) / cols)), (25, 26, 31))
    for i, frame in enumerate(frames):
        sheet.paste(frame, (W * (i % cols), H * (i // cols)))
    path = OUT / name
    sheet.save(path, quality=92, optimize=True, subsampling=0)
    print(f'{path.relative_to(ROOT)}: {len(frames)} frames, {sheet.width}x{sheet.height}, 320x240/frame')
    return sheet


def keys(i, points):
    xs = [point[0] for point in points]
    ys = [point[1] for point in points]
    return float(np.interp(i, xs, ys))


def idle(i):
    t = i * math.tau / 32
    gaze = keys(i, [(0, 0), (3, -.10), (6, -.16), (9, -.05), (12, .06),
                    (15, .08), (18, -.08), (21, -.18), (24, -.05), (28, .02), (31, 0)])
    down = keys(i, [(0, .04), (4, .03), (6, .25), (8, .18), (10, .04),
                    (15, .02), (18, .08), (20, .04), (24, .20), (27, .12), (31, .04)])
    blink = keys(i, [(0, 0), (4, 0), (5, .35), (6, 1), (7, .32), (8, 0),
                     (15, 0), (16, .25), (17, 1), (18, .25), (19, 0),
                     (25, 0), (26, .4), (27, 1), (28, .25), (29, 0), (31, 0)])
    brow = keys(i, [(0, 0), (10, -.03), (12, .16), (14, .12), (16, 0),
                    (19, .03), (22, .07), (25, 0), (31, 0)])
    smile = keys(i, [(0, .015), (5, .01), (9, 0), (12, 0), (16, .015),
                     (20, .035), (22, .055), (24, .03), (28, .015), (31, .015)])
    return render(
        dx=1.3 * math.sin(t), dy=1.1 * math.sin(2 * t) + down * 1.1,
        tilt=.018 * math.sin(t + .4), scale=1 + .008 * math.sin(t),
        gaze=gaze, down=down, blink=blink, breath=.36 * math.sin(t),
        smile=smile, turn=.035 * math.sin(t + 1.1), brow=brow,
    )


def connect(i):
    # One-shot transition: notices the other person, offers a small polite smile,
    # then lets it fade as he hesitates and glances aside.
    t = i / 15
    gaze = keys(i, [(0, -.16), (2, -.10), (4, .04), (6, .08), (8, .05),
                    (10, -.12), (12, -.20), (14, -.08), (15, 0)])
    down = keys(i, [(0, .17), (2, .08), (4, .02), (7, 0), (9, .05),
                    (11, .23), (13, .18), (15, .05)])
    smile = keys(i, [(0, 0), (2, .015), (4, .065), (6, .09), (7, .075),
                     (9, .035), (11, 0), (15, 0)])
    brow = keys(i, [(0, .02), (3, .10), (5, .12), (7, .05), (10, -.02), (12, -.05), (15, 0)])
    blink = keys(i, [(0, 0), (3, 0), (4, .25), (5, .9), (6, .15), (7, 0),
                     (13, 0), (14, .25), (15, 0)])
    return render(dx=1.2 * math.sin(t * math.pi * 2), dy=-.4 * math.sin(t * math.pi),
                  tilt=.012 * math.sin(t * math.pi * 2), gaze=gaze, down=down,
                  blink=blink, breath=.25 * math.sin(t * math.tau), smile=smile,
                  turn=.025 * math.sin(t * math.tau), brow=brow)


IDLE = [idle(i) for i in range(32)]
CONNECT = [connect(i) for i in range(16)]
write_atlas('idle.jpg', IDLE)
write_atlas('connect.jpg', CONNECT)

# Departure: gather himself, rise, turn slightly and recede toward the doorway.
leave_keys = [
    (0, 0, 0, 0, 1.00, 0), (1, 1, -1, .01, 1.00, .08),
    (2, 4, -2, .025, .99, .18), (3, 10, -4, .05, .98, .34),
    (4, 22, -7, .09, .95, .52), (5, 44, -10, .12, .91, .70),
    (6, 78, -13, .13, .87, .82), (7, 128, -16, .12, .82, .92),
    (8, 188, -18, .10, .77, 1.0), (9, 252, -20, .07, .72, 1.0),
    (10, 322, -21, .04, .67, 1.0), (11, 398, -22, .02, .62, 1.0),
]
LEAVE = [render(dx=dx, dy=dy, tilt=tilt, scale=scale,
                gaze=-.10 if i < 3 else 0, down=.05 if i < 2 else 0,
                breath=0, smile=0, turn=.11 if i >= 4 else .015 * i,
                rise=rise, brow=-.02 if i < 2 else 0)
         for i, (i, dx, dy, tilt, scale, rise) in enumerate(leave_keys)]
write_atlas('leave.jpg', LEAVE)

# Return: re-enter from camera-right, slow down, glance at the screen and sit.
return_steps = [398, 340, 278, 222, 172, 128, 91, 61, 38, 20, 8, 0]
RETURN = []
for i, dx in enumerate(return_steps):
    progress = i / (len(return_steps) - 1)
    RETURN.append(render(
        dx=dx,
        dy=-22 * (1 - progress) + (2 * math.sin(progress * math.pi) if i < 10 else 0),
        tilt=.02 * (1 - progress), scale=.62 + .38 * progress,
        gaze=-.12 * (1 - progress) + .025 * progress,
        down=.08 * (1 - progress), blink=1 if i == 8 else .25 if i == 7 else 0,
        breath=.12 * math.sin(progress * math.pi), smile=.012 * progress,
        turn=.02 * (1 - progress), rise=1 - progress, brow=.01,
    ))
write_atlas('return.jpg', RETURN)


def frame_from(sheet, index):
    left, top = W * (index % 4), H * (index // 4)
    return sheet.crop((left, top, left + W, top + H))


def label(draw, xy, text):
    draw.text(xy, text, fill=(238, 238, 242), font=ImageFont.load_default())


def compare_idle():
    old = Image.open(ROOT / 'public/assets/chapters/ch01/camera/akai/idle.jpg').convert('RGB')
    before_frames, after_frames = (0, 7, 12, 20), (0, 6, 12, 22)
    scale = 1.5
    cell_w, cell_h = int(W * scale), int(H * scale)
    pad, head = 18, 38
    out = Image.new('RGB', (cell_w * 2 + pad * 3, head + 4 * (cell_h + pad)), (34, 36, 42))
    d = ImageDraw.Draw(out)
    label(d, (pad, 12), 'BEFORE  original idle / open-mouth smile')
    label(d, (cell_w + pad * 2, 12), 'AFTER  r19 idle / neutral performance')
    for row, (a, b) in enumerate(zip(before_frames, after_frames)):
        top = head + row * (cell_h + pad)
        old_frame = frame_from(old, a).resize((cell_w, cell_h), Image.Resampling.LANCZOS)
        new_frame = frame_from(Image.open(OUT / 'idle.jpg'), b).resize((cell_w, cell_h), Image.Resampling.LANCZOS)
        out.paste(old_frame, (pad, top))
        out.paste(new_frame, (cell_w + pad * 2, top))
        label(d, (pad + 6, top + 6), f'frame {a:02d}')
        label(d, (cell_w + pad * 2 + 6, top + 6), f'frame {b:02d}')
    path = REVIEW / 'idle-comparison.jpg'
    out.save(path, quality=92, optimize=True, subsampling=0)
    print(f'{path.relative_to(ROOT)}: {out.width}x{out.height}')


def motion_samples():
    samples = [
        ('LEAVE 00', LEAVE[0]), ('LEAVE 04', LEAVE[4]), ('LEAVE 08', LEAVE[8]), ('LEAVE 11', LEAVE[11]),
        ('RETURN 00', RETURN[0]), ('RETURN 04', RETURN[4]), ('RETURN 08', RETURN[8]), ('RETURN 11', RETURN[11]),
    ]
    scale, pad, head = 1.5, 12, 34
    cw, ch = int(W * scale), int(H * scale)
    out = Image.new('RGB', (cw * 4 + pad * 5, head + 2 * (ch + pad)), (34, 36, 42))
    d = ImageDraw.Draw(out)
    for index, (name, frame) in enumerate(samples):
        col, row = index % 4, index // 4
        left, top = pad + col * (cw + pad), head + row * (ch + pad)
        out.paste(frame.resize((cw, ch), Image.Resampling.LANCZOS), (left, top))
        label(d, (left + 6, top + 6), name)
    path = REVIEW / 'leave-return-samples.jpg'
    out.save(path, quality=92, optimize=True, subsampling=0)
    print(f'{path.relative_to(ROOT)}: {out.width}x{out.height}')


compare_idle()
motion_samples()
print('Sources: project-provided Akai reference portrait and 2008 family photo; no external generation or network calls.')
