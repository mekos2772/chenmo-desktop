"""Additional in-game snapshots. All plates come from this project's own cast."""
from math import cos, sin, pi
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageOps
import numpy as np
from render_photos import (REF, CH1, FAMILY, GROUP, FANG, HAIR, AKAI,
                           LANCZOS, SIZE, camera, cut, place, read, rgb, arr, fit, write)


def noise(size, rng, scales):
    """Deterministic, spatially correlated luminance variations."""
    w, h = size
    result = np.zeros((h, w), dtype=np.float32)
    for sx, sy, weight in scales:
        sample = Image.fromarray(rng.normal(0, 1, (sy, sx)).astype('float32'))
        result += arr(sample.resize(size, Image.Resampling.BICUBIC)) * weight
    return result


def evening_sky(daylight=False):
    rng = np.random.default_rng(128 if daylight else 64)
    y, x = np.indices((1200,1600),dtype='float32')
    t = np.clip(y/1010,0,1)
    palette = ([(60,136,190),(138,193,219),(200,224,235),(231,237,231)] if daylight else
               [(44,61,95),(113,112,146),(235,164,146),(255,198,130)])
    tone = np.stack([np.interp(t,[0,.39,.76,1], values) for values in zip(*palette)],axis=-1)
    vapor = noise(SIZE,rng,[(5,9,.9),(11,29,.52),(27,49,.29),(60,130,.14),(120,270,.09),(450,830,.042)])
    rim = np.clip((vapor + .17)*4,0,1)
    mass = np.clip(vapor*2,0,1)
    shade = (np.clip(vapor,0,1)*.32 + .52)
    if daylight:
        cloud = tone * .23 + np.array([171,169,166]) + (1-shade)[...,None]*49
        tone += (cloud-tone) * mass[...,None] * .82
    else:
        sun = np.exp(-(((x-965)/464)**2+((y-845)/300)**2))
        tone += (sun * 86)[...,None] * [1,.75,.29]
        tone += ((rim-mass)*18)[...,None] * [1,.74,.41]
        tone *= 1-(mass * shade * .52)[...,None]
        tone += ((1-shade)*mass)[...,None] * [68,49,59]
    return rgb(tone)


def skyline(pic, rng, y0, width, color, lamps):
    draw = ImageDraw.Draw(pic)
    x = -15
    while x < 1600:
        w = int(rng.uniform(.54,1.54)*width)
        top = y0 - int(rng.uniform(.42,2.9)*width)
        c = tuple(int(v*rng.uniform(.92,1.09)) for v in color)
        draw.rectangle((x,top,x+w,1200),fill=c)
        draw.rectangle((x+w*.76,top,x+w,1200),fill=tuple(max(v-6,0) for v in c))
        draw.rectangle((x+w*.25,top-8,x+w*.77,top),fill=c)
        draw.line((x+w*.32,top,x+w*.32,top-int(w*.26)),fill=c,width=2)
        step = max(w//8,5)
        for j in range(top+10,1200,step):
            for k in range(x+4,x+w-step,step):
                shade = tuple(v+int(rng.integers(-5,9)) for v in c)
                if lamps and rng.random() < .14:
                    shade = (192,138,77) if rng.random()<.72 else (153,156,158)
                draw.rectangle((k,j,k+step*.42,j+step*.57),fill=shade)
        x += w+int(rng.integers(0,36))


def landscapes():
    rng = np.random.default_rng(92)
    sunset = evening_sky()
    skyline(sunset,rng,1189,81,(93,79,94),False)
    skyline(sunset,rng,1315,185,(43,40,53),True)
    pen = ImageDraw.Draw(sunset)
    for base,depth in ((151,3),(168,3),(259,5),(267,3)):
        pen.line([(x,base + .52*x - .00019*x*x) for x in range(-8,1620,3)],(24,26,33),width=depth)
    for base in (86,124):
        pen.line([(x,base+.3*x-.00010*x*x) for x in range(-8,1620,3)],(32,35,39),width=2)
    write(camera(sunset.filter(ImageFilter.GaussianBlur(.89)),grain=1.4,falloff=.09),'sunset')
    river = evening_sky(True)
    skyline(river,rng,812,60,(132,147,151),False)
    horizon = 769
    draw = ImageDraw.Draw(river)
    for x in range(-8,1630,3):
        radius = rng.uniform(7,21)
        c = tuple(int(v*rng.uniform(.9,1.1)) for v in (63,88,65))
        draw.ellipse((x-radius,horizon-radius-15,x+radius,horizon+radius),fill=c)
    draw.rectangle((0,horizon-7,1600,horizon+6),fill=(90,88,78))
    sky = arr(river)
    y,x = np.indices((1200-horizon,1600),dtype='float32')
    jitter = noise((1600,1200-horizon),rng,[(90,350,7),(350,430,4),(24,128,7)])
    light = sky[np.clip((horizon-y+jitter).astype(int),0,1199),x.astype(int)]
    water = light * [.39,.46,.46] + [33,54,55] + jitter[...,None]*.96
    sky[horizon:,:,:] = water
    river = rgb(sky)
    dock = ImageDraw.Draw(river)
    for x in (85,140,380,432,1170):
        w = rng.uniform(11,20)
        top = rng.integers(874,940)
        dock.polygon([(x,top),(x+w,top-2),(x+w+5,1199),(x+2,1199)],fill=(66,62,50))
        dock.ellipse((x,top-3,x+w,top+4),fill=(127,115,89))
    dock.polygon([(0,1034),(843,1185),(891,1200),(0,1200)],(86,75,58))
    for k in range(10):
        dock.line((0,1040+k*18,816,1185+k*18), fill=(115,105,84),width=2)
    # A single strand of trailing foliage, intentionally soft near the lens.
    fronds = Image.new('RGBA',SIZE)
    brush = ImageDraw.Draw(fronds)
    for n in range(24):
        origin = rng.uniform(-32,443)
        length = rng.uniform(56,430)*(1-origin/760)
        curve = rng.uniform(-.09,.31)
        stem = [(origin+t*curve+13*sin(t/88),t) for t in range(0,int(length),4)]
        brush.line(stem,fill=(49,68,40),width=3)
        for xx,yy in stem[2::3]:
            width = rng.uniform(11,32)*rng.choice([-1,1])
            height = rng.uniform(36,69)
            tint = rng.uniform(.53,1.08)
            brush.polygon([(xx,yy),(xx+width*.54-6,yy+.44*height),(xx+width,yy+height),
                       (xx+width*.54+6,yy+.43*height)],fill=tuple(int(v*tint) for v in (69,103,46)))
    place(river,fronds.filter(ImageFilter.GaussianBlur(2.6)),(0,0))
    write(camera(river.filter(ImageFilter.GaussianBlur(1.1)),seed=16,grain=2.5,falloff=.11),'trip',89)


def paper_print():
    # Rebuild the storage corner in a different composition, then place a
    # slightly rotated glossy print on the dining table with reflected light.
    source = read(CH1/'chair-stage1.jpg')
    print_size = (1380,978)
    left = ImageOps.mirror(source.crop((265,140,573,1080))).resize((685,978),LANCZOS)
    right = source.crop((278,140,1040,1080)).resize((792,978),LANCZOS)
    corner = Image.new('RGB',print_size)
    corner.paste(left,(0,0))
    corner.paste(right,(588,0))
    cabinet = source.crop((0,40,270,1000)).resize((272,978),LANCZOS)
    corner.paste(cabinet,(0,0))
    # Direct and diffuse shadows land on the tiled floor. The book stack sits
    # against the box, with the bottom pages crossing the contact shadow.
    shadow = Image.new('L',print_size)
    pen = ImageDraw.Draw(shadow)
    pen.polygon([(175,570),(577,550),(762,742),(504,810),(184,787)],147)
    pen.ellipse((448,756,943,872),fill=125)
    shadow = shadow.filter(ImageFilter.GaussianBlur(16))
    corner = rgb(arr(corner)*(1-arr(shadow)[...,None]/255))
    blank = corner.copy()
    pen = ImageDraw.Draw(corner)
    # Carton flaps bend in different directions, with a dark unlit interior.
    pen.polygon([(239,447),(515,475),(517,805),(233,746)],(144,104,70))
    pen.polygon([(516,475),(760,439),(754,753),(517,805)],(104,80,60))
    pen.polygon([(239,447),(468,393),(760,439),(515,475)],(49,36,32))
    pen.polygon([(239,447),(468,393),(475,436),(367,455)],(77,57,42))
    pen.polygon([(468,393),(757,437),(739,347),(705,343),(493,301),(457,314)],(150,114,80))
    pen.polygon([(239,447),(470,393),(445,336),(414,314),(294,333),(196,372)],(182,143,96))
    pen.polygon([(517,475),(762,438),(837,493),(606,544),(546,491)],(178,139,91))
    pen.line((518,477,763,439),fill=(221,183,131),width=3)
    pen.line((601,544,835,493),fill=(98,76,52),width=3)
    pen.polygon([(549,530),(557,541),(623,690),(631,718),(626,685)], (119,91,67))
    pen.polygon([(562,603),(711,580),(705,601),(570,629)],(137,111,82))
    pen.polygon([(540,517),(638,510),(749,486),(748,504),(647,529),(566,547)],(97,73,51))
    pen.line((249,569,241,735,357,760),fill=(113,80,50),width=2)
    pen.polygon([(248,486),(504,488),(483,600),(298,569),(244,552)],(89,58,38))
    pen.polygon([(242,455),(524,488),(486,576),(189,522)],(163,119,78))
    pen.line((238,461,519,489),fill=(198,149,107),width=4)
    pen.line((524,489,519,802),fill=(171,127,92),width=3)
    pen.polygon([(310,591),(404,601),(405,656),(310,646)],(211,191,155))
    for k in range(4):
        pen.line((324,604+8*k,391-5*k,611+8*k),fill=(104,95,80),width=2)
    # Surface fibres, corrugation and broader uneven light on the cardboard.
    rng = np.random.default_rng(917)
    y,x = np.indices((978,1380),dtype='float32')
    fold = 1.2*np.sin(x*1.6+y*.014) + noise(print_size,rng,[(24,27,3.4),(220,130,2.2),(850,710,5)])
    fold += 13*np.exp(-((x-462)/200)**2 - ((y-331)/314)**2) - np.maximum(y-490,0)*.062
    fold -= 14*np.exp(-((x-716)/106)**2 - ((y-621)/180)**2)
    carton = np.any(arr(blank)!=arr(corner),axis=2)
    corner = rgb(arr(corner)+(carton*fold)[...,None])
    books = read(GROUP)
    stack = cut(books,[(285,1041),(354,1016),(443,991),(587,972),(718,984),(749,1001),
        (738,1034),(732,1056),(666,1098),(576,1126),(309,1105),(292,1080)],1.7).crop((280,970,753,1132))
    # A single cut from the photographed stack retains the original uneven
    # page edges, folded covers and differently coloured exercise books.
    item = stack.resize((483,179),LANCZOS).rotate(1.5,Image.Resampling.BICUBIC,expand=True)
    shadow = Image.new('RGBA',item.size,(20,15,10))
    shadow.putalpha(item.getchannel('A').filter(ImageFilter.GaussianBlur(7)).point(lambda n:round(n*.64)))
    place(corner,shadow,(467,700))
    place(corner,item,(476,684))
    photo = camera(ImageEnhance.Color(corner).enhance(.68).filter(ImageFilter.GaussianBlur(1.1)),grain=4,falloff=.18)
    paper = ImageOps.expand(rgb(arr(photo)*[.91,.88,.76]+[23,21,18]),24,(236,231,217))
    paper = paper.convert('RGBA').rotate(-4,Image.Resampling.BICUBIC,expand=True)
    bg = fit(read(FAMILY).crop((25,1209,446,1254)),SIZE)
    shade = Image.new('RGBA',paper.size,(38,24,18))
    shade.putalpha(paper.getchannel('A').filter(ImageFilter.GaussianBlur(12)).point(lambda n:round(n*.71)))
    xy = ((1600-paper.width)//2,(1200-paper.height)//2)
    place(bg,shade,(xy[0]+9,xy[1]+16))
    place(bg,paper,xy)
    y,x = np.indices((1200,1600))
    sheen = np.exp(-((x-1330+.29*y)/243)**2 - ((y-143)/408)**2)*67
    sheen += 31*np.exp(-((x-.4*y-627)/53)**2 - ((y-170)/251)**2)
    write(camera(rgb(arr(bg)+sheen[...,None]),falloff=.07),'room')


def market():
    rng = np.random.default_rng(58)
    cast = read(REF/'mother-2008-reference.png')
    outline = [(0,1145),(52,1038),(136,998),(283,932),(281,881),(303,779),(322,722),
        (333,695),(304,661),(273,601),(269,555),(235,476),(241,371),(284,294),
        (333,244),(386,194),(487,153),(543,145),(639,175),(722,235),(777,322),
        (797,397),(787,478),(801,505),(785,580),(763,640),(800,697),(809,808),
        (798,888),(1024,976),(1024,1536),(0,1536)]
    mom = cut(cast,outline,3.4)
    y,x = np.indices((1536,1024),dtype='float32')
    coverage = np.clip((115-arr(cast.convert('L')))/60,0,1) * np.clip((630-y)/90,0,1)
    coverage *= np.clip((420-y+np.abs(x-512)*.48)/47,0,1)
    salt = coverage * (noise(cast.size,rng,[(420,91,.10),(710,820,.08)])+.34)
    hair = rgb(arr(cast)*[.96,.988,.97] + salt[...,None]*[101,102,100]).convert('RGBA')
    hair.putalpha(mom.getchannel('A'))
    # Pink blossom and foliage samples come from the original windowsill and
    # schoolyard. Repeated crops create the racks behind the portrait.
    blossom = read(REF/'father-2008-reference.png').crop((0,0,167,182))
    leaf = read(AKAI).crop((0,185,210,479))
    market = fit(leaf)
    for j in range(6):
        for k in range(14):
            xx = int(k*133+rng.integers(-129,8))
            yy = int(j*221+rng.integers(-110,58))
            sample = leaf if rng.random()<.35 else blossom
            sample = ImageOps.mirror(sample) if j%2 else sample
            data = arr(sample)
            color = [1.28,.98,1.05] if rng.random() <.7 else [.9,1.23,.97]
            sample = rgb(data*color).resize((252,274),LANCZOS)
            sample = ImageEnhance.Color(sample).enhance(1.7).convert('RGBA')
            samp_y,samp_x = np.indices((274,252))
            sample.putalpha(rgb(np.clip(1.7-((samp_x-126)/116)**2-((samp_y-137)/125)**2,0,1)*235))
            place(market,sample,(xx,yy))
    stand = ImageDraw.Draw(market)
    stand.polygon([(0,0),(1600,0),(1600,137),(0,86)],fill=(81,39,42))
    stand.line((264,0,293,1200),fill=(68,69,65),width=22)
    stand.line((280,0,307,1200),fill=(152,144,133),width=8)
    stand.line((0,660,1600,706),fill=(116,87,61),width=41)
    stand.line((0,656,1600,702),fill=(159,129,94),width=17)
    market = market.filter(ImageFilter.GaussianBlur(6))
    # Mirror the knit fabric beyond the reference so the shoulders curve away.
    wide = Image.new('RGBA',(1364,1536))
    wide.paste(hair,(170,0))
    wide.paste(ImageOps.mirror(hair.crop((0,0,170,1536))),(0,0))
    wide.paste(ImageOps.mirror(hair.crop((854,0,1024,1536))),(1194,0))
    border = [(x+170,y) for x,y in outline[:-2]] + [(1230,1010),(1268,1097),(1336,1536),
        (40,1536),(88,1254),(145,1174)]
    wide = cut(wide,border,3).resize((1036,1168),LANCZOS)
    place(market,wide,(358,61))
    # Spring flower baskets nearest the lens, with oblique petals and layered
    # highlights. These never participate in the night glass composition.
    blooms = Image.new('RGBA',SIZE)
    pen = ImageDraw.Draw(blooms)
    for index in range(320):
        cx = int(rng.integers(-93,580))
        cy = int(rng.integers(850,1270) + cx*.25)
        radius = rng.uniform(14,61)
        depth = rng.uniform(.72,1)
        c = rng.choice([[236,225,215],[227,151,151],[220,104,127],[247,229,199]])
        for petals in (16,9,6):
            for n in range(petals):
                angle = 2*pi*(n+rng.random()*.27)/petals
                th = 2*pi/petals*.54
                r = radius*(petals/16)*rng.uniform(.83,1.2)
                points = [(cx,cy)] + [(cx+r*rr*cos(theta),cy+r*.67*rr*sin(theta)) for rr,theta in
                        [(.78,angle-th),(1,angle-th*.5),(1.05,angle),(.98,angle+th*.5),(.72,angle+th)]]
                fill = tuple(np.clip(c*depth*rng.uniform(.9,1.2),0,255).astype(int))
                pen.polygon(points,fill=fill)
        pen.ellipse((cx-8,cy-5,cx+8,cy+5),fill=(219,162,76))
    place(market,blooms.filter(ImageFilter.GaussianBlur(3.2)),(0,0))
    write(camera(rgb(arr(market)*[.79,.8,.82]),seed=34,grain=1.3,falloff=.085),'flower-market')


def partners():
    # Tightly framed phone photo in front of the school trees. The same two
    # character plates keep their likenesses consistent with the other years.
    boy = read(FAMILY)
    # Patch the old group shot's foreground head with the navy knit of his
    # other shoulder before fitting the couple into their new camera frame.
    boy.paste(boy.crop((236,399,492,723)),(519,338))
    sweater = cut(boy,[(130,738),(178,467),(215,364),(249,319),(371,285),(402,273),
          (391,236),(375,207),(371,161),(369,104),(388,60),(429,30),(483,24),(536,32),
          (589,71),(604,136),(588,205),(581,224),(570,246),(559,261),(553,277),
          (542,290),(531,302),(527,308),(557,322),(580,337),(710,351),(691,475),
          (501,663),(342,807),(178,886)],1.55).crop((100,0,774,826))
    background = fit(read(AKAI).crop((0,0,215,580))).filter(ImageFilter.GaussianBlur(6))
    man = sweater.resize((1700,2083),LANCZOS)
    place(background,man,(-474,45))
    boundary = [(x-16 if x>640 and y<440 else x,y) for x,y in HAIR]
    girl = cut(read(FANG),boundary,3).resize((1080,1620),LANCZOS)
    place(background,girl,(655,99))
    shot = background.crop((0,0,1600,1200))
    write(camera(rgb(arr(shot)*[.95,.98,.99]),grain=1.7,falloff=.11),'couple')


def stir_fry(data, rng):
    """Model folded egg curds and tomato wedges with a local height field."""
    # Food pieces overlap in layers. The camera looks obliquely down at them.
    for index in range(132):
        angle = rng.uniform(0,2*pi)
        dist = np.sqrt(rng.random()) * (1 if index < 86 else .77)
        cx = int(806+dist*370*cos(angle))
        cy = int(643+dist*249*sin(angle))
        tomato = index%4 == 0
        a,b = rng.uniform(60,118),rng.uniform(39,71)
        if not tomato:
            a,b = a*.78,b*.84
        span = int(a+b*.8)
        xy = slice(cy-span,cy+span), slice(cx-span,cx+span)
        y,x = np.indices((span*2,span*2),dtype='float32') - span
        theta = rng.uniform(-pi,pi)
        u = (x*cos(theta)+y*sin(theta))/a
        v = (y*cos(theta)-x*sin(theta))/b
        rough = noise((span*2,span*2),rng,[(7,6,.72),(18,14,.39),(48,37,.16),(149,110,.06)])
        if tomato:
            # Curved tomato skin with a lighter cut face and seed pockets.
            v += .37*(1-u*u)
            r = np.hypot(u,v) + .033*rough
            depth = np.sqrt(np.clip(1-r*r,0,1))*(1+.043*rough)
            pocket = np.clip(1.15-np.hypot((np.abs(u)-.37)*3.1,(v+.15)*1.95),0,1)
            base = np.array([208.,52.,22.]) + (pocket*1.2+np.maximum(0,.75-r)*.45)[...,None]*[39,58,16]
            base += np.clip((v-.53)*5,0,1)[...,None]*[-23,-21,-17]
            seeds = np.clip((rough-.46)*3,0,1)*pocket
            base += seeds[...,None]*[35,69,32]
        else:
            r = np.hypot(u,v) + .18*rough + .08*np.cos(6*np.arctan2(v,u))
            depth = np.sqrt(np.clip(1-r*r,0,1))*(1+.21*rough)
            base = np.array([234.,171.,66.]) + np.clip(.49+rough*.36,0,1)[...,None]*[26,47,43]
        dy,dx = np.gradient(depth*24)
        scale = np.sqrt(1+dy*dy+dx*dx)
        brightness = np.maximum(0,(.72 + dx*.27 + dy*.64)/scale)
        specular = np.maximum(0,(.93+dx*.14+dy*.34)/scale)**26
        portion = base * (.34+.73*brightness)[...,None] + (specular[...,None] * (63 if tomato else 24))
        region = data[xy]
        # A soft contact shadow, then a narrow glint along the cooked edge.
        alpha = np.clip((1-r)*13,0,1)
        shadow = np.roll(arr(rgb(alpha*255).filter(ImageFilter.GaussianBlur(6))),(12,5),axis=(0,1))/255
        region *= (1-shadow*.56)[...,None]
        region[:] = portion*alpha[...,None] + region*(1-alpha[...,None])
    pen = rgb(data)
    garnish = ImageDraw.Draw(pen)
    for _ in range(34):
        t,d = rng.uniform(0,2*pi),np.sqrt(rng.random())
        x,y = int(800+385*cos(t)*d),int(645+249*sin(t)*d)
        w,h = int(rng.uniform(7,14)),int(rng.uniform(4,9))
        garnish.ellipse((x-w,y-h+4,x+w,y+h+5),fill=(74,85,27))
        garnish.ellipse((x-w,y-h,x+w,y+h),fill=(111,144,48),outline=(151,175,81),width=3)
        garnish.ellipse((x-w*.45,y-h*.35,x+w*.45,y+h*.35),fill=(87,101,31))
    return pen


def dinner():
    # A hazy compact-camera canteen shot. The table top uses the family's wood
    # grain, with hand-built porcelain shading and a blue double rim.
    rng = np.random.default_rng(51)
    photo = read(FAMILY)
    table = photo.crop((0,1209,441,1254)).resize(SIZE,LANCZOS)
    data = arr(table) * [1.31,1.36,1.33]
    data += noise(SIZE,rng,[(16,140,.8),(31,240,3),(500,950,2)])[...,None]
    y,x = np.indices((1200,1600),dtype='float32')
    for cx,cy,w,h,food in [(1450,115,446,319,'rice'),(178,87,371,280,'greens'),(812,678,601,409,'eggs')]:
        u,v = (x-cx)/w,(y-cy)/h
        r = np.hypot(u,v)
        data *= (1-.52*np.clip((1.11-np.hypot(u-.03,v-.08))*8,0,1))[...,None]
        shade = 212 - 16*v + 17*u + 29*np.exp(-((r-.986)/.02)**2) - 39*np.exp(-((r-.75)/.12)**2)
        shade -= 95*np.exp(-((r-.948)/.008)**2)
        rim_color = np.clip(shade[...,None]*[.95,1,1.017],0,255)
        rim_color[(r>.89)&(r<.903)] *= [.34,.45,.74]
        data = np.where((r<1)[...,None],rim_color,data)
        texture = noise(SIZE,rng,[(36,81,.75),(115,213,.48),(310,520,.29),(780,890,.18)])
        fine = noise(SIZE,rng,[(160,260,.65),(480,570,.4),(1230,1170,.29)])
        if food=='rice':
            portion = (218 + fine*19 + texture*8 - r*12)[...,None]*[1.05,1.015,.98]
        elif food=='greens':
            portion = (100 + fine*21 + texture*39)[...,None]*[.56,1,.27]
        else:
            portion = [183,79,29]*(1+texture*.16+fine*.04)[...,None]
        data = np.where((r < (.705 if food=='eggs' else .75) + texture*.032)[...,None],portion,data)
    meal = stir_fry(data,rng)
    pen = ImageDraw.Draw(meal)
    for i in (0,39):
        pen.line((1370+i,1221,1081+i,388),fill=(58,36,25),width=21)
        pen.line((1372+i,1220,1083+i,388),fill=(129,88,49),width=9)
    blurred = meal.resize((790,593),LANCZOS).filter(ImageFilter.GaussianBlur(.76)).resize(SIZE,LANCZOS)
    write(camera(blurred,grain=4.6,falloff=.17),'dinner',82)


def additional_photos():
    market()
    landscapes()
    paper_print()
    partners()
    dinner()
