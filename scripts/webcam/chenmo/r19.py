"""Render a second camera take. The camera stays fixed while the actor leans in."""
from math import ceil, sin, pi
from PIL import Image
import numpy as np
import render as rig

out = rig.DEST.parent / 'chenmo19'
out.mkdir(exist_ok=True)
review = rig.ROOT / 'artifacts/ch1-r19/chenmo'
review.mkdir(parents=True, exist_ok=True)


def store(name, frames):
    sheet = Image.new('RGB', (rig.W*4, rig.H*ceil(len(frames)/4)))
    for index, image in enumerate(frames):
        sheet.paste(image, (rig.W*(index % 4), rig.H*(index // 4)))
    sheet.save(out / (name + '.jpg'), quality=89, subsampling=0, optimize=True)


def take():
    # The original close pose has an open smile. Keep the original head mesh
    # instead. Pitch and move the eyes before lifting the weight of the head.
    rig.front.fill(0)
    lowering, approach = [], []
    for i in range(12):
        t = i/11
        lowering.append(rig.render(120+i, gaze=rig.curve(t*2.6), pitch=.15+rig.curve(t)*.95,
            glance=-4*t, stare=1-rig.curve(t*2), tilt=.055-.08*t, sway=-5*t,
            blink={2:.32, 3:.68, 4:.23}.get(i,0), smile=1-.76*rig.curve((t-.08)*1.25)))
    store('delayed', lowering)
    for i in range(20):
        # Tension gathers in the neck, weight shifts towards the left elbow.
        # The eyes move from the bottom of the monitor to the lens at the end.
        t = i/19
        weight = rig.curve((t-.18)/.7)
        lift = rig.curve((t-.78)*5)
        approach.append(rig.render(160+i, pitch=.9*rig.curve(t*3)-.38*lift,
            gaze=.93*rig.curve(t*4)*(1-lift), glance=6*sin(pi*t),
            reach=.953*weight, stare=lift*.96, smile=.03*lift,
            tilt=-.04*weight, sway=-2*weight, breath=-.85*weight,
            exposure=-.138*weight))
    store('lean', approach)
    approach[-1].save(out/'still.jpg', quality=89, subsampling=0, optimize=True)
    with Image.open(out/'lean.jpg') as sheet, Image.open(out/'still.jpg') as still:
        assert np.array_equal(np.asarray(sheet.crop((3*rig.W,4*rig.H,4*rig.W,5*rig.H))),np.asarray(still))
    samples = [lowering[i] for i in (0,5,11)] + [approach[i] for i in (4,10,13,16,18,19)]
    contact = Image.new('RGB', (3*rig.W, 3*rig.H))
    for i, image in enumerate(samples):
        contact.paste(image,(i%3*rig.W,i//3*rig.H))
    contact.save(review/'take.jpg',quality=92)


if __name__ == '__main__':
    take()
