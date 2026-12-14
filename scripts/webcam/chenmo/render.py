"""Offline render of Chen Mo's fictional QQ preview. Run with Pillow and numpy."""
from pathlib import Path
from math import sin, pi, ceil
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[3]
DEST = ROOT / 'public/assets/chapters/ch01/camera/chenmo'
QA = ROOT / 'artifacts/ch1-r18/chenmo'
DEST.mkdir(parents=True, exist_ok=True)
QA.mkdir(parents=True, exist_ok=True)
W, H = 480, 360
Y, X = np.indices((H, W), dtype='f')
reference = Image.open(ROOT / '要求/assets/source/characters/chenmo-2008-reference.png').convert('RGB')
near = Image.open(ROOT / 'artifacts/visual-story-r14/chenmo-closeup.png').convert('RGB')
face = np.asarray(reference, 'f')
lean = np.asarray(near, 'f')


def unit(x):
    return np.clip(x, 0, 1)


def curve(x):
    x = unit(x)
    return x*x*(3-2*x)


def mix(a, b, amount):
    return a + (b-a)*amount[..., None]


def img(pixels):
    return Image.fromarray(np.clip(pixels, 0, 255).astype('uint8'))


def sample(src, x, y):
    # Texture lookups use sub-pixel coordinates throughout the performance.
    x, y = np.clip(x, 0, src.shape[1]-1.01), np.clip(y, 0, src.shape[0]-1.01)
    l, t = x.astype('int32'), y.astype('int32')
    fx, fy = (x-l).astype('f'), (y-t).astype('f')
    return mix(mix(src[t,l], src[t,l+1], fx), mix(src[t+1,l], src[t+1,l+1], fx), fy)


def cutout(shot, points, feather):
    alpha = Image.new('L', shot.size)
    ImageDraw.Draw(alpha).polygon(points, 255)
    return np.asarray(alpha.filter(ImageFilter.GaussianBlur(feather)), 'f')[:,:,None]/255


# Individual mattes for skull and upper body allow the jaw to pass over the neck.
skull = cutout(reference, [(188,373),(192,313),(221,254),(255,216),(309,158),(367,129),
    (430,103),(478,86),(509,91),(530,111),(565,93),(615,102),(688,142),(751,200),
    (787,249),(812,315),(830,393),(821,478),(793,544),(797,571),(781,619),(768,669),
    (753,693),(724,698),(701,771),(680,808),(630,858),(581,899),(550,912),(476,912),
    (435,896),(384,854),(343,809),(324,765),(304,688),(275,689),(256,677),(226,602),
    (222,552),(228,532),(206,511),(192,445)], 3.5)
body = cutout(reference, [(0,1064),(268,942),(339,847),(339,704),(672,703),(674,849),
    (744,938),(980,1038),(1024,1070),(1024,1536),(0,1536)], 4)
front = cutout(near, [(186,0),(146,101),(134,267),(167,402),(208,476),(199,535),
    (241,678),(302,705),(327,804),(260,824),(0,933),(0,1254),(1254,1254),(1254,936),
    (985,827),(1022,694),(1069,681),(1112,502),(1173,373),(1197,144),(1161,0)], 7)


def make_room():
    # Rebuild the occluded wall from the room's own cupboard, curtain and CRT.
    wall = sample(face, 200+X, 14+Y*.113)
    cupboard = sample(face, 2+X*1.38, Y*3.04+5)
    curtain = sample(face, 1021-(W-X)*1.32, Y*3.25+7)
    room = mix(wall, cupboard, curve((130-X)/15))
    room = mix(room, curtain, curve((X-333)/28))
    room = np.asarray(img(room).filter(ImageFilter.GaussianBlur(1.55)), 'f')
    room = (room-18)*np.array([.384,.35,.337],'f')+np.array([4,6,12],'f')
    # Narrow warm spill from the adjacent room. Light on the actor comes from the monitor.
    room += np.exp(-((X-70)/142)**2-((Y-67)/194)**2)[:,:,None]*np.array([34,18,4],'f')
    return room


ROOM = make_room()


def eyes(tex, x, y, blink, gaze, glance, stare):
    for cx,cy,tilt in [(420,555,.105),(627,558,-.06)]:
        roi = (abs(x-cx)<74) & (abs(y-cy)<63)
        u,v = x[roi]-cx, y[roi]-cy
        arch = curve((1-(u/46)**2)*1.7)**.48
        top = tilt*u+6 - 21*arch
        base = tilt*u+6 + 10*arch
        # A blink slides the upper lid over the eyeball, leaving the lash line.
        closure = .62*gaze + (1-.62*gaze)*blink
        edge = top+(base-top)*closure - 5*stare*arch
        edge2 = base - 3*blink*arch + 2*stare*arch
        ins = curve((v-edge+1)/2)*curve((edge2-v)/3)*arch
        # Stretch just the thin skin below the brow over the moving lid.
        anchor = top-19
        skin_y = anchor + (v-anchor)*19/np.maximum(5,edge-anchor)
        skin = sample(face, cx+u, cy+np.minimum(skin_y,top-3))
        iris = sample(face, cx+u-glance, cy+v-8*gaze+2*stare)
        # Extend the white of the eye across the small exposed edge of a saccade.
        iris = mix(iris, np.array([159,142,136],'f'), curve((v-edge2+1)/4)*.3)
        out = mix(tex[roi], skin, curve((edge+5-v)/6)*arch*curve((v-anchor+1)/6))
        out = mix(out, iris, ins)
        out *= (1-.43*arch*np.exp(-((v-edge)/2.65)**2))[:,None]
        tex[roi] = out


def mouth(tex, x, y, smile):
    if smile <= 0:
        return
    roi = (abs(x-521)<130) & (abs(y-781)<86)
    dx, dy = x[roi]-521, y[roi]-781
    f = dx/(72+18*smile)
    move = 23*smile*np.minimum(1.3, f*f)-2*smile
    feather = curve((126-abs(dx))/47)*curve((85-abs(dy))/46)
    lips = sample(face, 521+dx/(1+.18*smile), 781+dy+move)
    # Use the real visible teeth and lip edge in the forward-leaning reference.
    teeth = sample(lean, 659+f*146, 927+(dy+move)*1.76 - f*f*19)
    teeth = teeth*np.array([1.24,1.25,1.19],'f')+np.array([25,16,13],'f')
    amount = curve((1.17-abs(f))/.45)*curve((39-abs(dy+move))/17)*smile
    lips = mix(lips, teeth, amount)
    tex[roi] = mix(tex[roi], lips, feather)


def render(frame, breath=0., sway=0., blink=0., gaze=0., pitch=0., glance=0.,
           smile=0., stare=0., reach=0., tilt=0., exposure=0.):
    # Perspective camera. The lens approaches the brow faster than the shoulders.
    bscale = .285/(1-.44*reach)
    bx = (X-237-sway*.43-8*reach)/bscale+512
    by = (Y-267+breath*2-33*reach)/bscale+1060
    by += (bx-512)*(.037+.015*breath) - .09*abs(bx-512)*reach
    spill = np.maximum(abs(bx-512)-482,0)
    bx = np.clip(bx,0,1023)
    by -= spill*.93
    torso = sample(face, bx, by)
    am = sample(body, bx, by)[:,:,0]*curve((693-spill)/300)
    am *= curve((169-spill+.45*(by-1150))/18)
    # Geometric shadow beneath the moving jaw.
    shade = 1 - .30*curve((1040-by+pitch*109)/122)*curve((238-np.abs(bx-513))/75)
    neck = curve((222-np.abs(bx-512))/71)*curve((1335-by-abs(bx-512)*1.55)/40)
    torso *= (shade*(.604-.00018*abs(bx-512)+.072*neck))[:,:,None]
    torso *= np.array([.87,.93,1.06],'f')
    base = mix(ROOM,torso,am)
    scale = .249/(1-.718*reach)
    xx = (X-236-sway-13*reach+5*pitch)/scale
    yy = (Y-151+breath*1.18-21*pitch+14*reach)/scale
    angle = -.044+tilt+.053*reach+.035*pitch
    u,v = xx*np.cos(angle)+yy*np.sin(angle), yy*np.cos(angle)-xx*np.sin(angle)
    # Head depth includes the nose, cheeks and hair. Inverse-project a pitched head.
    x,y = u+514, v+555
    for _ in range(2):
        bulge = np.sqrt(unit(1-((x-513)/331)**2-((y-501)/454)**2))
        z = 196*bulge + 56*np.exp(-((x-519)/48)**2-((y-669)/77)**2)
        perspective = 1-(z-100)*(.00011+.00065*reach)
        x = 514+u*perspective + sway*.04*z
        y = 555+(v*perspective-z*.275*pitch)/(1-.04*pitch)
    # Head and shoulders move independently. Tighten the cheeks and raise one brow.
    cheek = np.exp(-((abs(x-519)-132)/60)**2-((y-712)/102)**2)
    ty = y+smile*(cheek*12 + 5*np.exp(-((x-410)/80)**2-((y-488)/30)**2))
    head = sample(face,x,ty)
    eyes(head,x,ty,blink,gaze,glance,stare)
    mouth(head,x,ty,smile)
    alpha = sample(skull,x,y)[:,:,0]
    # Cool screen, warm side light and an overhanging fringe.
    light = (.80 + .00035*(y-552) - .00000095*(x-490)**2 - .068*pitch + .08*reach)
    light -= .12*np.exp(-((y-472-37*pitch)/94)**2)*curve((264-abs(x-518))/60)
    head *= np.clip(light,.34,.926)[:,:,None]*np.array([.935,.966,1.065],'f')
    head += np.exp(-((x-300)/66)**2-((y-582)/216)**2)[:,:,None]*np.array([19,10,4],'f')
    base = mix(base,head,alpha)
    if reach:
        # Reproject the second real pose at the same interpupillary distance.
        # It already contains the foreshortened jaw, lower ears and forward shoulders.
        pu = (X-236-9*reach)/(scale*1.022)*1.827
        pv = (Y-151+14*reach)/(scale*1.022)*1.827
        nx = 657+pu+pv*(angle-.015)
        ny = 510+pv-pu*(angle-.015)
        near_rgb = sample(lean,nx,ny)
        near_rgb *= np.array([1.05,1.01,1.08],'f')
        near_alpha = sample(front,nx,ny)[:,:,0]*curve((nx+2)/24)*curve((1256-nx)/24)
        near_alpha *= curve((1256-ny)/58)*curve((ny+15)/30)
        near_alpha *= curve((1087-np.abs(nx-650)*.61-ny)/120 + 1.65*reach)
        base = mix(base,near_rgb,near_alpha*curve((reach-.23)/.56))
    # Small-camera lens falloff, gain noise and interlacing. No desktop overlays.
    vignette = 1-.15*((X-W/2)/(W/2))**2-.13*((Y-H/2)/(H/2))**2
    base = base*(vignette+exposure)[:,:,None]+np.array([3,6,9],'f')
    rng = np.random.default_rng(20080606+frame)
    base += rng.normal(0,2.6,(H,W,1)).astype('f') + rng.normal(0,1.2,(H,1,1)).astype('f')
    base[::2] *= .976
    return img(base).filter(ImageFilter.GaussianBlur(.48))


def store(name, frames):
    sheet = Image.new('RGB', (W*4,H*ceil(len(frames)/4)))
    for i, picture in enumerate(frames):
        sheet.paste(picture,(W*(i%4),H*(i//4)))
    sheet.save(DEST/(name+'.jpg'), quality=89, subsampling=0, optimize=True)


def main():
    idle,down,smile,rush = [],[],[],[]
    for i in range(32):
        a = i/32*2*pi
        idle.append(render(i,breath=sin(a),sway=2.3*sin(a)+.69*sin(3*a),
            tilt=.019*sin(2*a), blink={10:.23,11:1.,12:.27}.get(i,0),
            gaze=.14*(1-np.cos(a)), glance=(5.5 if 5<=i<11 else -6 if 11<=i<23 else 0),
            exposure=.014*sin(3*a)))
    store('idle',idle)
    for i in range(8):
        f = i/7
        down.append(render(32+i, pitch=curve(f), gaze=curve(f*2.5), glance=-2*curve(f),
            blink={1:.2,2:.65,3:.13}.get(i,0)))
    down[0] = idle[0]
    store('down',down)
    for i in range(16):
        lift = curve((i-1)/3)
        ease = curve((i-5)/10)
        smile.append(render(40+i, pitch=1-.85*ease,gaze=1-lift,stare=lift,
            glance=-2*(1-lift),smile=curve((i-5)/9.5),tilt=.055*ease))
    smile[0] = down[-1]
    store('smile',smile)
    for i,reach in enumerate([0,.165,.426,.70,.899,1]):
        pic = render(56+i,reach=reach,smile=curve(reach*1.93),stare=curve(reach*2.8))
        if 0<i<5:
            # Finite shutter exposure around the forward motion.
            blur = Image.new('RGB', pic.size)
            for j in range(5):
                s = (j-2)*(.008+.01*reach)
                part = pic.transform(pic.size,Image.Transform.AFFINE,
                    (1-s,0,W*.5*s,0,1-s,H*.4*s),Image.Resampling.BILINEAR)
                blur = Image.blend(blur,part,1/(j+1))
            blur = Image.composite(blur,pic,img(255*curve((180-np.abs(Y-180))/13)*curve((240-np.abs(X-240))/16)))
            pic = blur
        rush.append(pic)
    rush[0] = idle[0]
    store('rush',rush)
    rush[-1].save(DEST/'still.jpg',quality=89,subsampling=0,optimize=True)
    with Image.open(DEST/'rush.jpg') as sheet, Image.open(DEST/'still.jpg') as still:
        assert np.array_equal(np.asarray(sheet.crop((W,H,2*W,2*H))),np.asarray(still))
    review = [idle[0], idle[11], down[4], down[7], smile[3], smile[8], smile[12], smile[-1],
              rush[1],rush[2],rush[3],rush[4]]
    contact = Image.new('RGB',(3*W,4*H))
    for i,pic in enumerate(review):
        contact.paste(pic, (i%3*W,i//3*H))
    contact.save(QA/'review.jpg',quality=94)
    for f in sorted(DEST.glob('*.jpg')):
        print(f.name,Image.open(f).size,f.stat().st_size,flush=True)


if __name__ == '__main__':
    main()
