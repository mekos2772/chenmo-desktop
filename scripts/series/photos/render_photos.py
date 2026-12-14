"""Build fictional in-game camera JPEGs offline from the supplied project artwork.

Run with Python 3, Pillow and NumPy. Only the independent camera JPEG receives the
five backs and the P01 chair. The viewer never imports these production layers.
"""
from pathlib import Path
from hashlib import sha256
import json
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'public/assets/series/photos'
ART = ROOT / 'artifacts/series-photos'
SOURCE = ROOT / 'assets/source/photos'
CH1 = ROOT / 'public/assets/chapters/ch01/images'
REF = ROOT / '要求/assets/source/characters'
OUT.mkdir(parents=True, exist_ok=True)
ART.mkdir(parents=True, exist_ok=True)
SIZE = (1600, 1200)
LANCZOS = Image.Resampling.LANCZOS
GROUP = SOURCE / 'class-photo-2-r5-source.png'
FANG = REF / 'linwei-2011-reference.png'
AKAI = REF / 'akai-2008-reference.png'
CHAIR = CH1 / 'chair-stage2.jpg'
FAMILY = SOURCE / 'family-photo-2008-source.png'
DATES = {'night':'2011:05:14 22:16:08','original':'2011:05:14 22:16:08',
         'soft':'2011:05:14 22:16:08','faded':'2011:05:14 22:16:08',
         'campus':'2011:10:17 15:45:09','sunset':'2026:06:08 19:42:00',
         'family':'2026:06:06 18:35:18','room':'2024:10:18 15:17:05',
         'flower-market':'2025:04:06 10:52:12',
         'trip':'2013:08:04 15:39:01','couple':'2026:05:22 17:21:31',
         'dinner':'2008:06:08 18:08:14','class':'2008:06:08 16:40:32',
         'chair':'2008:06:06 22:18:00'}


def read(path):
    with Image.open(path) as photo:
        return photo.convert('RGB')


def rgb(array):
    return Image.fromarray(np.clip(np.rint(array), 0, 255).astype('uint8'))


def arr(image):
    return np.asarray(image, dtype=np.float32)


def fit(image, size=SIZE, center=(.5, .5)):
    return ImageOps.fit(image, size, LANCZOS, centering=center)


def polygon(size, points, feather=0):
    mask = Image.new('L', size)
    ImageDraw.Draw(mask).polygon(points, fill=255)
    return mask.filter(ImageFilter.GaussianBlur(feather)) if feather else mask


def cut(image, points, feather=1):
    layer = image.convert('RGBA')
    layer.putalpha(polygon(layer.size, points, feather))
    return layer


def place(bg, image, xy):
    bg.paste(image, xy, image.getchannel('A'))


def camera(image, seed=3, grain=1.2, falloff=.16):
    data = arr(image.convert('RGB'))
    yy, xx = np.indices(data.shape[:2], dtype='float32')
    gain = 1 - falloff * (((xx / image.width - .5) * 2) ** 2 + ((yy / image.height - .49) * 2) ** 2)
    data *= gain[..., None]
    rng = np.random.default_rng(seed)
    data += rng.normal(0, grain, size=(*data.shape[:2], 1)).astype('float32')
    data += rng.normal(0, grain * .36, size=data.shape).astype('float32')
    return rgb(data)


def write(image, key, quality=93):
    exif = Image.Exif()
    if key in DATES:
        exif[306] = DATES[key]
        exif[34665] = {36867: DATES[key], 36868: DATES[key]}
    image.convert('RGB').save(OUT / (key + '.jpg'), exif=exif, quality=quality,
                              subsampling=0, optimize=True)


# Hand rotoscoped at the original reference coordinates. Hair and clothing use
# different feather widths to keep contact edges in a flash photograph.
HAIR = [(0,1060),(33,1003),(70,971),(139,943),(176,922),(125,915),(160,861),
        (169,793),(191,680),(194,579),(192,532),(204,423),(235,333),(269,251),
        (348,171),(430,128),(497,126),(537,112),(581,109),(647,130),(696,161),
        (741,209),(797,312),(829,418),(843,542),(848,641),(872,789),(852,921),
        (897,950),(958,970),(1024,1005),(1024,1536),(0,1536)]
GROUP_EDGE = [(0,571),(8,577),(22,585),(90,567),(102,550),(115,544),(113,487),
   (101,482),(88,463),(83,433),(77,410),(80,362),(96,331),(126,305),(142,285),
   (175,276),(202,270),(224,274),(248,285),(271,298),(296,328),(313,366),(317,396),
   (313,421),(303,443),(295,473),(278,496),(271,513),(299,493),(343,484),(373,475),
   (371,444),(357,430),(353,404),(345,379),(343,351),(350,324),(362,289),
   (398,255),(417,246),(418,237),(438,239),(455,228),(471,237),(488,234),(497,245),
   (516,249),(547,278),(563,315),(588,312),(607,305),(605,282),(601,259),
   (603,220),(612,195),(630,169),(658,145),(693,133),(723,129),(750,137),(780,156),
   (809,191),(819,223),(817,262),(804,289),(788,310),(816,328),(846,351),
   (869,370),(889,376),(876,342),(872,313),(880,280),(894,261),(919,229),
   (950,203),(988,194),(1028,192),(1050,207),(1078,232),(1097,275),(1104,320),
   (1103,351),(1096,373),(1106,379),(1120,361),(1162,355),(1216,354),(1254,353),
   (1254,1254),(0,1254)]


def club_group(corridor=False):
    group = read(GROUP)
    edge = polygon(group.size, GROUP_EDGE, 1.25)
    data = arr(group)
    # Select cool cotton under flash. Re-tone each member's clothing separately
    # while retaining original folds, textile texture, skin and hand shadows.
    panels = [([(0,260),(1254,260),(1254,1050),(0,1050)],(.75,.73,.69)),
              ([(125,413),(538,372),(754,644),(557,1060),(125,1060)],(.93,.79,.65)),
              ([(0,530),(115,500),(238,512),(219,551),(223,573),(235,586),(232,609),
                (237,638),(246,646),(260,653),(276,666),(285,686),(280,726),(269,765),
                (259,796),(238,833),(220,885),(201,945),(161,1080),(0,1100)],(.41,.51,.61)),
              ([(533,260),(801,246),(910,359),(925,576),(786,603),(703,619),(687,577),
                (662,544),(622,516),(578,507),(525,484),(510,465)],(.49,.62,.57)),
              ([(884,347),(1138,301),(1254,286),(1254,1050),(1091,782),(1080,680),
                (1034,629),(935,594),(914,551),(895,506),(867,446),(846,414)],(.61,.34,.35)),
              ([(539,934),(652,731),(766,652),(927,603),(1001,615),(1045,655),(1088,706),
                 (1120,764),(1129,822),(1220,1080),(853,1091)],(.88,.90,.90))]
    r, g, b = np.moveaxis(data.copy(), 2, 0)
    select = np.clip((b - r + 9) / 12, 0, 1) * np.clip((b - 55) / 41, 0, 1)
    for points, color in panels:
        weight = (arr(polygon(group.size, points, 1.2)) / 255 * select)[...,None]
        luminance = (r * .22 + g * .65 + b * .13)
        dyed = (luminance + np.clip((b-r)*.24,0,22))[...,None] * color
        data = data * (1 - weight) + dyed * weight
    boys = rgb(data * [1.025,1,.965]).convert('RGBA')
    boys.putalpha(edge)
    layer = Image.new('RGBA', SIZE)
    layer.alpha_composite(boys.resize((1600,1600), LANCZOS), (0,-88 if corridor else 107))
    if corridor:
        return layer
    # Continue the knit at both shoulders past the portrait plate's frame. The
    # shoulders fall out of the camera frame on a curve instead of a vertical cut.
    subject = read(FANG)
    sweater = Image.new('RGBA',(1364,1536))
    sweater.paste(ImageOps.mirror(subject.crop((0,0,170,1536))), (0,0))
    sweater.paste(subject,(170,0))
    sweater.paste(ImageOps.mirror(subject.crop((854,0,1024,1536))),(1194,0))
    edge = [(x+170,y) for x,y in HAIR[:-2]]
    edge += [(1238,1043),(1274,1097),(1288,1155),(1315,1265),(1334,1536),
             (46,1536),(79,1355),(94,1275),(113,1185),(134,1123)]
    girl = cut(sweater,edge,3.6).resize((544,612), LANCZOS)
    girl = ImageEnhance.Brightness(girl).enhance(.9).filter(ImageFilter.GaussianBlur(.54))
    girl = girl.rotate(-4, Image.Resampling.BICUBIC)
    # The reader is leaning towards the compact camera in the foreground.
    shadow = Image.new('RGBA',girl.size,(7,7,10))
    shadow.putalpha(girl.getchannel('A').filter(ImageFilter.GaussianBlur(9)).point(lambda n: n//3))
    layer.alpha_composite(shadow,(366,679))
    layer.alpha_composite(girl, (354,676))
    return layer


def glass_base():
    # Window surfaces and reflections take their texture from the same activity
    # room as the woman. The bright tube is an actual feature of the reference.
    source = read(FANG)
    pane = source.crop((0,57,175,515)).resize((530,1100), LANCZOS)
    sheet = Image.new('RGB', SIZE, (11,13,15))
    for idx in range(4):
        sheet.paste(pane if idx % 2 == 0 else ImageOps.mirror(pane), (idx * 530,-95))
    data = arr(sheet.filter(ImageFilter.GaussianBlur(6)))
    y,x = np.indices((SIZE[1], SIZE[0]))
    data = data * [.061,.066,.073] + [7.8,9.2,10.4]
    data += (3*np.cos((x+y*.044)/193) + 1.7*np.sin(y/124))[...,None]
    data += (10 * np.exp(-((x-900)**2 + (y-308)**2) / 150000))[...,None]
    data *= (1 - .36 * np.exp(-((x-240)**2 + (y-310)**2) / 70000))[...,None]
    return rgb(data)


def backs():
    boys = read(AKAI)
    girl = read(FANG)
    # Actual figures seen from behind in the two supplied character plates.
    a = cut(boys, [(816,930),(820,848),(823,803),(834,781),(851,771),(850,754),
       (848,727),(854,712),(863,708),(874,711),(883,723),(883,743),(880,756),
       (890,772),(904,776),(921,802),(923,875),(922,926)], 1).crop((816,706,924,927))
    b = cut(boys, [(747,864),(747,773),(752,757),(765,751),(762,734),(762,720),
      (769,713),(786,713),(791,730),(788,749),(801,763),(810,800),(801,872)], .8).crop((746,710,811,875))
    # Complete the shoulder cut off by the edge of the crowd plate.
    half = cut(boys, [(924,981),(933,808),(944,795),(963,788),(972,781),(971,745),
       (981,732),(994,727),(1023,720),(1023,1010)], 1).crop((924,707,996,988))
    c = Image.new('RGBA',(144,281))
    c.paste(half,(0,0))
    c.paste(ImageOps.mirror(half),(72,0))
    c = c.rotate(5, Image.Resampling.BICUBIC, expand=True)
    d = cut(girl, [(0,696),(22,657),(30,604),(37,584),(57,560),(71,557),
      (83,550),(106,541),(139,546),(160,559),(171,585),(166,625),(166,652),
      (185,661),(184,889),(0,889)], 1.8).crop((0,535,185,889))
    return [a,d,b,ImageOps.mirror(a),c]


def chair_cut():
    # Cut the actual three slats and legs out of P01, including the missing
    # corner and yellow tape. Keeping the spaces open lets the glass show through.
    master = read(CHAIR)
    mask = Image.new('L', master.size)
    pen = ImageDraw.Draw(mask)
    pen.polygon([(502,368),(521,342),(578,331),(779,327),(787,716),(813,716),
        (852,764),(850,789),(828,790),(837,1163),(808,1167),(793,942),(784,942),
        (783,1015),(763,1017),(761,940),(545,938),(544,1012),(518,1016),
        (517,1165),(479,1167),(482,793),(461,793),(461,765),(497,717),(514,713)],255)
    for quad in [[(533,381),(589,379),(591,637),(541,638)],[(611,379),(639,378),(644,638),(614,638)],
                 [(662,377),(692,376),(697,636),(665,638)],[(713,376),(753,376),(757,637),(719,637)],
                 [(542,665),(758,665),(758,711),(541,711)],[(546,816),(762,816),(761,878),(545,875)],
                 [(550,906),(754,905),(755,945),(547,945)],[(517,948),(796,947),(797,1168),(516,1168)]]:
        pen.polygon(quad,0)
    master = master.convert('RGBA')
    master.putalpha(mask.filter(ImageFilter.GaussianBlur(1)))
    return master.crop((458,324,854,1170))


def glass_details(glass):
    base = glass.copy()
    # From left to right: the vacant reflection, cream polo, long hair, green
    # linen, light grey cotton and the leaning figure in red.
    poses = [((449,118),(200,420),(.114,.10,.087)),
             ((620,136),(183,344),(.115,.111,.1)),
             ((791,41),(179,408),(.083,.113,.11)),
             ((1009,134),(214,447),(.125,.132,.14)),
             ((1220,80),(225,423),(.14,.085,.088))]
    for back,(xy,size,color) in zip(backs(),poses):
        back = back.resize(size,LANCZOS)
        # Smooth the clipped bottoms into the shadow cast by the foreground.
        raw = arr(back)
        w = np.linspace(0, 1, size[1])
        alpha = raw[...,3] * np.clip((1-w[:,None])*5,0,1)
        back = rgb(raw[...,:3] * color + [1,2,3]).convert('RGBA')
        back.putalpha(rgb(alpha))
        place(base, back.filter(ImageFilter.GaussianBlur(1.1)), xy)
    chair = chair_cut().resize((143,306), LANCZOS)
    original = arr(chair)
    reflected = rgb(original[...,:3] * [.048,.046,.042] + [2.1,2.1,1.9]).convert('RGBA')
    reflected.putalpha(chair.getchannel('A').point(lambda x: int(x*.76)))
    place(base,reflected.filter(ImageFilter.GaussianBlur(.65)),(186,176))
    return base


def frame(glass):
    # Painted window mullions use a softly uneven highlight from the real
    # painted classroom frame. Keep the reflection regions unobstructed.
    result = glass.copy()
    finish = read(GROUP).crop((118,0,140,244)).resize((22,1200), LANCZOS)
    for x in (35,385,988,1516):
        post = rgb(arr(finish) * [.34,.35,.35])
        result.paste(post,(x,0))
        pen = ImageDraw.Draw(result)
        pen.line((x-3,0,x-3,1200),fill=(15,16,18),width=6)
        pen.line((x+20,0,x+20,1200),fill=(113,111,104),width=2)
        pen.line((x+25,0,x+25,1200),fill=(12,14,15),width=6)
    pen = ImageDraw.Draw(result)
    for y in (21,565):
        pen.line((0,y+11,1600,y-5),fill=(22,24,22),width=24)
        pen.line((0,y+9,1600,y-7),fill=(67,67,61),width=13)
        pen.line((0,y+17,1600,y+1),fill=(99,95,88),width=3)
    lights = Image.new('RGB', SIZE)
    draw = ImageDraw.Draw(lights)
    for x,y,w in ((98,75,188),(1037,53,143),(1420,48,109)):
        draw.line((x,y,x+w,y-3),fill=(111,123,122),width=6)
    for x,y in ((96,173),(107,174),(342,240),(1444,327),(1464,323),(1491,313),(1566,222)):
        draw.ellipse((x-4,y-5,x+4,y+5),fill=(102,77,43))
    result = rgb(arr(result) + arr(lights.filter(ImageFilter.GaussianBlur(2))) + .35 * arr(lights.filter(ImageFilter.GaussianBlur(9))))
    return result.filter(ImageFilter.GaussianBlur(1.2))


FACES = [(135,563,376,841),(459,514,699,764),(793,344,1016,590),
         (525,789,726,1032),(908,697,1169,990),(1156,415,1416,693)]


def torn_collage(disk):
    result = disk.copy()
    chen = disk.crop(FACES[0])
    for index, box in enumerate(FACES[1:]):
        x,y,r,b = box
        size = r-x,b-y
        image = chen.resize(size, LANCZOS)
        if index % 2:
            image = ImageOps.mirror(image)
        image = image.rotate([2,-6,3,10,13][index], Image.Resampling.BICUBIC)
        mask = polygon((100,100),[(1,30),(8,19),(4,11),(26,9),(35,3),(50,8),(68,4),
            (79,9),(96,5),(91,22),(99,28),(94,41),(98,48),(91,63),(88,76),(79,81),
            (71,93),(60,92),(51,98),(39,95),(22,86),(13,83),(14,69),(9,54),(4,50)],.5)
        result.paste(image,(x,y),mask.resize(size,LANCZOS))
    return result


def night_family():
    people = club_group()
    matte = people.getchannel('A')
    matte.save(OUT / 'night-mask.png', optimize=True)
    blank = glass_base()
    for name, plate in [('night',blank),('original',glass_details(blank))]:
        scene = frame(plate)
        place(scene, people, (0,0))
        photographed = camera(scene.filter(ImageFilter.GaussianBlur(.36)), falloff=.118, grain=1.05)
        write(photographed, name, quality=96)
        if name == 'night':
            mask = Image.new('L', SIZE)
            ImageDraw.Draw(mask).ellipse((151,587,360,830),fill=255)
            mask = mask.filter(ImageFilter.GaussianBlur(15))
            faded = Image.composite(photographed.filter(ImageFilter.GaussianBlur(24)),photographed,mask)
            write(faded,'faded',96)
            write(torn_collage(photographed),'night-collage',94)
            disk = read(OUT/'night.jpg')
            write(Image.composite(disk,disk.filter(ImageFilter.GaussianBlur(19.6)),matte),'soft',94)


def exposure(photo, ev):
    v = np.arange(256, dtype=float)/255
    light = np.where(v <= .04045, v/12.92, ((v+.055)/1.055)**2.4) * (2**ev)
    lut = np.clip(np.rint(np.where(light <= .0031308, 12.92*light, 1.055*light**(1/2.4)-.055)*255),0,255).astype('uint8')
    return Image.fromarray(lut[np.asarray(photo)])


def inspect_night():
    sheet = Image.new('RGB',(1600,1670),(26,26,26))
    for index, name in enumerate(('night','original')):
        photo = read(OUT/(name+'.jpg'))
        for row, ev in enumerate([0,1.5,3.5,5]):
            adjusted = exposure(photo,ev)
            sheet.paste(adjusted.crop((0,0,1600,590)).resize((800,295),LANCZOS),(800*index,row*320+23))
            ImageDraw.Draw(sheet).text((800*index+16,320*row+4),f'{name}.jpg    +{ev} EV',fill='white')
        sheet.paste(exposure(photo,3.5).crop((114,125,377,495)),(800*index+260,1282))
    sheet.save(ART/'exposure-proof.png')


def corridor():
    source = read(GROUP)
    left = source.crop((0,0,365,265)).resize((1050,850),LANCZOS)
    hallway = Image.new('RGB',SIZE, (201,200,192))
    hallway.paste(left,(0,-32))
    hallway.paste(ImageOps.mirror(left),(970,-92))
    # The campus plate uses a different camera height. Keep the shoulder and
    # hand in view for the narrow live tile, without any of the night window.
    wall = read(CH1/'chair-stage1.jpg').crop((65,30,428,360)).resize((690,987),LANCZOS)
    hallway.paste(wall,(967,0))
    wall = source.crop((365,2,565,195)).resize((144,700),LANCZOS)
    hallway.paste(wall,(941,0))
    hall = rgb(arr(hallway.filter(ImageFilter.GaussianBlur(4))) * [.93,.96,.97])
    place(hall,club_group(corridor=True),(0,0))
    write(camera(rgb(arr(hall) * [1.02,1.025,1.08]),grain=1.7,falloff=.06),'campus')


def parents():
    photo = read(FAMILY)
    # The two adults on the sofa are isolated as a single connected cutout.
    outlines = [(0,1201),(263,1189),(314,1102),(281,1044),(296,934),(341,816),(370,752),(390,714),(448,680),
        (544,625),(561,598),(541,564),(529,526),(527,464),(534,417),(554,385),
        (593,352),(644,336),(691,339),(731,358),(750,380),(767,421),(764,498),
        (753,529),(739,576),(738,612),(776,640),(815,661),(848,675),(876,615),
        (873,567),(851,507),(850,462),(879,415),(907,399),(956,380),(1012,395),
        (1053,428),(1072,464),(1069,530),(1054,603),(1080,644),(1119,686),
        (1230,711),(1254,721),(1254,1254),(0,1254)]
    cropped = cut(photo,outlines,1.45)
    data = arr(photo)
    grey = arr(photo.convert('L'))
    heads = Image.new('L',photo.size)
    draw = ImageDraw.Draw(heads)
    draw.ellipse((510,316,773,559),255)
    draw.ellipse((830,358,1093,605),255)
    # Light-catching grey strands and more local contrast around the eyes.
    rng = np.random.default_rng(52)
    coverage = arr(heads.filter(ImageFilter.GaussianBlur(8)))/255
    strands = rng.normal(136,78,size=(1254,1254))
    strands = arr(rgb(strands).resize((1254,545),LANCZOS).resize((1254,1254),LANCZOS))/255
    y,x = np.indices(grey.shape)
    brows = (((y>435)&(x>565)&(x<733))|((y>468)&(x>893)&(x<1031)))
    salt = coverage*np.clip((118-grey)/65,0,1)*strands*(~brows)
    data += salt[...,None] * [67,70,72]
    details = arr(photo) - arr(photo.filter(ImageFilter.GaussianBlur(2.4)))
    data += details * .36
    skin = np.clip((data[:,:,0]-data[:,:,2]-5)/30,0,1)
    weight = np.where((y<675)&(x>405),0,np.where(y<1150,.85,0)) * (1-skin)
    data *= (1-weight[...,None]*[.1,.005,.03])
    image = rgb(data).convert('RGBA')
    image.putalpha(cropped.getchannel('A'))
    base = photo.crop((0,40,178,955)).resize((464,1180),LANCZOS)
    wall = photo.crop((825,23,1150,367)).resize((1254,740),LANCZOS)
    cushion = photo.crop((0,949,89,1190)).resize((1254,650),LANCZOS)
    wall.paste(base,(0,-240))
    base = Image.new('RGB',photo.size)
    base.paste(wall,(0,0))
    base.paste(cushion,(0,740))
    base = base.filter(ImageFilter.GaussianBlur(6))
    place(base,image,(0,0))
    shot = base.crop((106,283,1254,1144)).resize(SIZE,LANCZOS)
    write(camera(rgb(arr(shot) * [.95,.965,1]),seed=5,falloff=.07),'family')


def school():
    source = read(SOURCE/'class-photo-1-source.png')
    shot = fit(source,center=(.5,.84))
    write(camera(ImageEnhance.Contrast(shot).enhance(1.07),seed=17,falloff=.06),'class')
    write(fit(read(CH1/'chair-stage1.jpg')),'chair')


def everyday():
    school()
    corridor()
    parents()


def catalogue():
    chair = CH1 / 'chair-stage1.jpg'
    club = [GROUP, FANG]
    entries = {
        'night': (club, '硬盘版。提取五名同学和一名女生，重建衣料、玻璃与窗框。'),
        'original': (club+[AKAI, CHAIR], '独立原片。在六人同构图的玻璃暗部合成五个背影和 P01 木椅，直接编码为 JPEG。'),
        'soft': ([OUT/'night.jpg', OUT/'night-mask.png'], '按六人轮廓保护前景并虚化背景。'),
        'faded': (club, '对夜拍底片中陈默的脸做羽化虚焦。'),
        'night-collage': (club, '纪念册中短暂显示的六张同脸拼贴。'),
        'night-mask': (club, '六人前景的单通道灰度保护掩膜。'),
        'class': ([SOURCE/'class-photo-1-source.png'], '裁切项目班级照，调整亮度与镜头暗角。'),
        'campus': ([GROUP, chair], '走廊的日间合影。房间图片仅取墙面纹理。'),
        'room': ([chair, GROUP, FAMILY], '重建卧室墙角与打开的纸箱，加入书堆，模拟手机翻拍纸照。'),
        'chair': ([chair], '从第一章木椅画面裁切。'),
        'family': ([FAMILY], '重新构图父母合影，处理头发与室内背景。'),
        'flower-market': ([REF/'mother-2008-reference.png', REF/'father-2008-reference.png', AKAI],
                          '用母亲参考照、叶片及窗台纹理合成花市，程序绘制近景花朵。'),
        'couple': ([FAMILY, FANG, AKAI], '双人合影，由角色参考照、旧合照与校园背景合成。'),
        'dinner': ([FAMILY], '取桌面木纹，以高度场和程序绘制合成番茄炒蛋及两只碗。'),
        'sunset': ([], '程序生成晚霞、架空电线与居民楼群。'),
        'trip': ([], '程序生成江边、远景楼群、倒影、码头和柳叶。'),
    }
    sheet = Image.new('RGB',(4*400,4*330),(27,28,31))
    assets = []
    for index, (key, (sources, notes)) in enumerate(entries.items()):
        path = OUT / (key + ('.png' if key == 'night-mask' else '.jpg'))
        with Image.open(path) as image:
            assert image.size == SIZE, path
            assert all(item.is_file() for item in sources), key
            stamp = image.getexif().get(306)
            assert stamp == DATES.get(key), path
            assets.append({
                'id': key, 'runtimePath': '/' + path.relative_to(ROOT/'public').as_posix(),
                'source': [item.relative_to(ROOT).as_posix() for item in sources], 'notes': notes,
                'width': image.width, 'height': image.height, 'format': image.format,
                'fictionalDateTime': stamp, 'sha256': sha256(path.read_bytes()).hexdigest(),
                'licenseStatus': '内部游戏道具，商用发行前需另行核实素材授权。',
            })
            x,y = index%4*400,index//4*330
            sheet.paste(image.convert('RGB').resize((392,294),LANCZOS), (x+4,y+4))
            ImageDraw.Draw(sheet).text((x+9,y+305),path.name,fill='#f3f3ee')
    sheet.save(ART/'contact-sheet.jpg',quality=93,subsampling=0)
    report = {'scope':'游戏虚构道具。时间信息仅用于叙事。全部图片在本地合成或处理。',
              'generator':'scripts/series/photos/render_photos.py', 'assets':assets}
    (ART/'photo-metadata.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')


if __name__ == '__main__':
    night_family()
    inspect_night()
    everyday()
    from album import additional_photos
    additional_photos()
    catalogue()
