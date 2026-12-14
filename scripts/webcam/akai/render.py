"""Render the fictional QQ feed from the supplied portrait, without a camera."""
from pathlib import Path
import math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'public/assets/chapters/ch01/camera/akai'
OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(20080606)
portrait = Image.open(ROOT / '要求/assets/source/characters/akai-2008-reference.png').convert('RGB')
house = Image.open(ROOT / 'public/assets/chapters/ch01/images/family-photo-2008.jpg')
W, H = 320, 240
y, x = np.mgrid[:H, :W].astype(np.float32)


def image(rgb):
    return Image.fromarray(np.clip(rgb, 0, 255).astype('uint8'))


def room():
    # Bare plaster and a wood door jamb from the project's 2008 home photo.
    bg = house.crop((102, 0, 340, 265)).resize((640, 480))
    bg.paste(house.crop((933, 0, 1253, 365)).resize((203, 242)), (437, 0))
    bg.paste(house.crop((933, 280, 1253, 365)).resize((203, 238)), (437, 242))
    d = ImageDraw.Draw(bg)
    d.rectangle((0, 65, 186, 480), (63, 43, 29))
    d.rectangle((0, 58, 192, 66), (137, 87, 56))
    d.rectangle((173, 67, 187, 479), (115, 74, 49))
    for bottom in (190, 317, 448):
        left = -8
        while left < 154:
            wide = int(rng.integers(6, 17))
            top = bottom - int(rng.integers(65, 112))
            spine = [(165, 164, 145), (117, 91, 65), (88, 101, 121), (166, 72, 58), (51, 78, 91), (222, 196, 155)][rng.integers(6)]
            d.rectangle((left, top, left + wide - 2, bottom), spine)
            for row in [top + 7, top + 11, bottom - 15]:
                d.line((left, row, left + wide - 2, row), (92, 77, 60), 2)
            left += wide
        d.rectangle((0, bottom, 174, bottom+9), (141, 93, 57))
    d.rectangle((300, 172, 351, 236), (148, 135, 103))
    d.rectangle((301, 168, 349, 230), (207, 192, 157))
    d.rectangle((302, 168, 348, 180), (169, 59, 30))
    for r in range(5):
        for c in range(7):
            px, py = 307 + c*6, 192 + r*7
            d.rectangle((px, py, px+2, py+2), (113, 88, 67))
    # Half-open door, with a soft tungsten spill from the adjoining room.
    d.polygon([(637, 33), (640, 480), (554, 480), (556, 58)], (89, 55, 36))
    d.line([(554, 58), (554, 480)], (153, 110, 63), 7)
    d.ellipse((561, 293, 576, 311), (166, 135, 67))
    d.line((562, 298, 567, 296), (245, 232, 163), 3)
    d.line((185, 447, 457, 447), (117, 77, 44), 29)
    d.line((185, 432, 457, 432), (134, 93, 62), 4)
    bg = np.asarray(bg.resize((W, H)).filter(ImageFilter.GaussianBlur(1.25)), dtype='f')
    light = np.exp(-((x-263)/115)**2-((y-44)/176)**2)
    return bg * ([.26, .28, .34] + light[:,:,None] * [.49, .32, .12]) + [1, 2, 6]


background = room()
matte = Image.new('L', portrait.size)
ImageDraw.Draw(matte).polygon([
    (0,1112),(81,1044),(204,986),(336,910),(353,905),(341,772),(317,723),
    (302,645),(284,647),(265,638),(255,604),(255,546),(232,497),(217,394),
    (213,349),(233,272),(276,218),(352,164),(427,116),(502,99),(527,86),
    (626,135),(692,153),(744,217),(774,236),(792,286),(832,324),(835,400),
    (806,493),(783,559),(765,602),(757,645),(746,666),(716,670),(690,748),
    (682,793),(687,847),(734,869),(758,869),(825,903),(1024,998),
    (1024,1536),(0,1536)
], 255)
# Extend the cropped sleeves past the portrait's left and right edges.
src = np.asarray(portrait.filter(ImageFilter.GaussianBlur(1.1)), dtype='f')
alpha = np.asarray(matte.filter(ImageFilter.GaussianBlur(4)), dtype='f') / 255
vignette = (1 - .19 * ((x-160)/168)**2 - .14*((y-113)/130)**2)[:,:,None]


def smooth(v):
    v = np.clip(v, 0, 1)
    return v*v*(3-2*v)


def render(dx=0, dy=0, tilt=0, scale=1, gaze=0, down=0, blink=0, breath=0, grin=0, turn=0, rise=0):
    k = .185 * scale
    u = (x - 154 - dx)/k + 512
    v = (y - 99 - dy)/k + 492
    head = smooth((1050 - v) / 340)
    # The upper torso lags behind the neck as he leans forward to get up.
    u += (1-head) * (dx*1.45 if not rise else 73*rise)
    v += (1-head) * breath*12
    u, v = (u + (v-838)*tilt*head, v - (u-514)*tilt*head)
    depth = np.exp(-((u-516)/272)**2-((v-556)/331)**2)
    u -= turn*(depth*95 + 14*head)
    v -= down*13*depth
    for cx, cy, angle in [(425, 482, .09), (623, 492, .025)]:
        ex, ey = u - cx, v - cy - (u-cx)*angle
        core = np.exp(-(ex/40)**4 - (ey/11.5)**4)
        u -= core*gaze*8.5
        v -= core*down*5
        # Eyelids meet at the lower third of the eye. Brows lift separately.
        lid = ey - 4.5 + (ex/52)**2*2
        v += blink*np.tanh(lid/1.7)*15*np.exp(-(ex/46)**4-(lid/22)**2)
        v += (1-blink)*grin*5*np.exp(-(ex/65)**2-((ey+60)/23)**2)
    lip = v-687-(u-516)*.075 + ((u-516)/92)**2*6
    v += (1-grin)*np.tanh(lip/7)*9*np.exp(-((u-516)/83)**4-(lip/38)**2)
    v += grin*7*np.exp(-((np.abs(u-516)-89)/29)**2-(lip/35)**2)
    # Extrapolate sports-shirt material only, keeping the arms' outer contour.
    outside = np.maximum(0, np.maximum(-u, u-1023))
    m = np.clip(np.where(u<0,-u,np.where(u>1023,2046-u,u)),0,1023).astype(int)
    n = np.where(v>1535,1300+np.abs((v-1535)%470-235),np.maximum(0,v)).astype(int)
    body = src[n, m].copy()
    mask = alpha[n, m]
    sleeve = v - np.where(u<0,1105,993)
    extent = np.maximum(0,sleeve)*.21 + 71*(1-np.exp(-np.maximum(0,sleeve)/92))
    extension = smooth((extent - outside + 8)/16) * smooth((sleeve+12)/26)
    mask = np.where(outside>0, extension, mask)
    mask *= smooth(v/75)
    shade = (.55 + .25*np.exp(-((u-431)/306)**2-((v-620)/310)**2) - .23*smooth((v-905)/350))
    rim = np.exp(-((u-826)/180)**2-((v-670)/500)**2)
    body *= shade[:,:,None]*[.89,.96,1.07] + rim[:,:,None]*[.37,.21,.04]
    body += [0,1,4]
    if rise:
        body *= 1 - .17*rise
    rgb = background + mask[:,:,None]*(body - background)
    rgb = np.asarray(image(rgb).filter(ImageFilter.GaussianBlur(.52)), dtype='f')
    rgb *= vignette
    rgb += rng.normal(0, 2.7, (H, W, 1)) + rng.normal(0, 1.6, (H,W,3))
    return image(rgb)


def write(name, frames):
    sheet = Image.new('RGB', (W*4, H*((len(frames)+3)//4)))
    for i, frame in enumerate(frames):
        sheet.paste(frame, (W*(i%4), H*(i//4)))
    sheet.save(OUT / name, quality=85, optimize=True, subsampling=2)
    print(name, len(frames), sheet.size)


def idle(i):
    t = i*math.tau/32
    g = float(np.interp(i,[0,4,5,10,12,14,20,21,27,28,31], [0,0,.72,.68,.15,.1,.12,-.62,-.55,0,0]))
    down = float(np.interp(i,[0,5,7,10,13,17,20,27,31],[0,0,.85,1,.35,0,0,.1,0]))
    blink = {11:.33,12:1,13:.18}.get(i,0)
    return render(3.3*math.sin(t), 2*math.sin(2*t)+down*2, .037*math.sin(t),
                  1+.015*math.sin(t),g,down,blink,math.sin(t),.5-.44*math.cos(t),.12*math.sin(t))


write('idle.jpg',[idle(i) for i in range(32)])
leaving = [
    (0,0,0,1,0,0), (1,1,.01,1,1,.05), (4,4,.035,1,1,.21),
    (11,8,.09,1.03,1,.49), (25,4,.125,1.09,1,.76), (46,-14,.17,1.14,1,1),
    (76,-57,.17,1.16,1,1), (109,-117,.13,1.14,1,1), (150,-177,.06,1.09,1,1),
    (205,-206,0,1.04,1,1), (265,-202,0,1,1,1), (380,-189,0,1,1,1)
]
write('leave.jpg',[render(a,b,c,d,e,.4 if 1<i<5 else 0,0,0,.06,f,min(1,i/6))
                   for i,(a,b,c,d,e,f) in enumerate(leaving)])
