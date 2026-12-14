"""Render the game's low-resolution display copies from the existing school stills."""
from pathlib import Path
from PIL import Image, ImageEnhance, ImageFilter

assets = Path(__file__).resolve().parents[3] / 'public' / 'assets'
stills = assets / 'chapters' / 'ch01' / 'images'
out = assets / 'series' / 'early'
out.mkdir(exist_ok=True, parents=True)
yard, room = [Image.open(stills / f'class-photo-{n}.jpg').convert('RGB') for n in (1, 2)]

# Each frame is the same on the card, in Explorer, and after a successful write.
# The crops include the hoop, the classroom window and a stack of exercise books.
roll = [
    (yard, (0, 279, 1254, 1115), 0, 1, 0),
    (yard, (610, 288, 1243, 710), 2.4, 1.07, 1),
    (yard, (22, 304, 592, 684), -2, .92, 0),
    (yard, (833, 49, 1244, 323), -1.3, 1.16, 0),
    (room, (0, 67, 1254, 903), 0, 1, 0),
    (room, (4, 9, 355, 243), -2.7, .96, .4),
    (room, (380, 964, 806, 1248), 1.4, .91, 0),
    (room, (690, 139, 1242, 507), 2.6, 1.03, 0),
    (yard, (249, 619, 978, 1105), -1.6, 1.04, 0),
    (room, (229, 111, 829, 511), 0, 1.11, .4),
    (yard, (4, 6, 622, 418), 0, 1.18, 1.4),
    (room, (54, 197, 591, 555), -3, .85, 1.95),
]
for index, (source, rect, angle, brightness, blur) in enumerate(roll):
    image = source.crop(rect)
    if angle:
        inset = round(image.width * .047)
        image = image.rotate(angle, Image.Resampling.BICUBIC).crop((inset, inset, image.width - inset, image.height - inset))
    image = image.resize((1152, 768), Image.Resampling.LANCZOS)
    if blur:
        image = image.filter(ImageFilter.GaussianBlur(blur))
    image = ImageEnhance.Brightness(image).enhance(brightness)
    image.save(out / f'card-{index}.jpg', quality=89, optimize=True)
    if index == 0:
        image.resize((480, 320), Image.Resampling.LANCZOS).save(out / 'album-0607.jpg', quality=48, optimize=True)
