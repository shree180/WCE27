"""Turns the rendered PNGs into the web files in public/img. python scene/pack.py <renders> <img folder>"""
import sys, os, json
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
src, dst = sys.argv[1:3]; os.makedirs(dst, exist_ok=True)
here = os.path.dirname(os.path.abspath(__file__)); code = open(f'{here}/render_all.py').read()
REG = eval(code[code.index('REG = ')+6:code.index('SIZE = ')])
have = lambda n: os.path.exists(f'{src}/{n}.png')
op = lambda n: Image.open(f'{src}/{n}.png').convert('RGB')
def save(im, name, q): im.save(f'{dst}/{name}.webp', quality=q, method=6)
def fit(im, w): return im if im.width <= w else im.resize((w, round(im.height*w/im.width)), Image.LANCZOS)
for v, sizes in (('desk', (2400, 1500)), ('phone', (1080, 720))):
    for b in '01':
        if have(f'{v}-b{b}'):
            im = op(f'{v}-b{b}')
            for w in sizes: save(fit(im, w), f'{v}-{b}-{w}', 88)
    if have(f'{v}-shade'): save(fit(op(f'{v}-shade'), 800 if v == 'desk' else 480), f'{v}-shade', 70)
    for part, n in (('shelf', 5), ('door', 4), ('switch', 4), ('fan', 8)):
        for lamp in '01':
            names = [f'{v}-{part}{lamp}-{i}' for i in range(n)]; lit = lamp == '1' and part in ('door', 'fan')
            if lit: names = [k.replace(part+'1', part+'0') for k in names]
            if not all(map(have, names)) or (lit and not (have(f'{v}-b0') and have(f'{v}-b1'))): continue
            fr = [op(k) for k in names]
            if lit: # relight: multiply by how much the lamp brightens this part of the room
                W, H = op(f'{v}-b0').size; x0, x1, y0, y1 = REG[v][part]; box = [round(x0*W), round((1-y1)*H)]; box += [box[0]+fr[0].width, box[1]+fr[0].height]
                a, b = [np.asarray(op(f'{v}-b{q}').crop(box).filter(ImageFilter.GaussianBlur(14)), float)+2 for q in '01']; fr = [Image.fromarray((np.asarray(f, float)*b/a).clip(0, 255).astype('uint8')) for f in fr]
            if v == 'desk': fr = [f.resize((f.width*3//4, f.height*3//4), Image.LANCZOS) for f in fr]
            w, h = fr[0].size; e = max(4, round(min(w, h)*.045)); x0, x1, y0, y1 = REG[v][part]
            # Soft edges, so a repaired piece melts into the picture. Edges on the frame's border stay hard.
            m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).rectangle((0 if x0 == 0 else e, 0 if y1 == 1 else e, w if x1 == 1 else w-e-1, h if y0 == 0 else h-e-1), fill=255)
            pad = Image.new('L', (w+4*e, h+4*e), 0); pad.paste(m, (2*e, 2*e))
            for a, box in ((x0 == 0, (0, 2*e, 2*e, h+2*e)), (x1 == 1, (w+2*e, 2*e, w+4*e, h+2*e)), (y0 == 0, (2*e, h+2*e, w+2*e, h+4*e))):
                if a: pad.paste(255, box)
            m = pad.filter(ImageFilter.GaussianBlur(e*.45)).crop((2*e, 2*e, w+2*e, h+2*e))
            strip = Image.new('RGBA', (w, h*n))
            for i, f in enumerate(fr): f = f.copy(); f.putalpha(m); strip.paste(f, (0, i*h))
            save(strip, f'{v}-{part}-{lamp}', {'fan': 56, 'shelf': 76}.get(part, 84))
for k in ('tap', 'electrical', 'carpentry'):
    if have(k): save(op(k), k, 88); save(fit(op(k), 800), f'{k}-800', 86)
for k, w, s in (('night', 2400, 1400), ('night-phone', 1080, 720)):
    if have(k): save(fit(op(k), w), k, 88); save(fit(op(k), s), f'{k}-{s}', 86)
for i in range(7):
    if have(f'hour-{i}'): save(op(f'hour-{i}'), f'hour-{i}', 84); save(op(f'hour-{i}').crop((330, 0, 1440, 810)).resize((760, 555), Image.LANCZOS), f'hour-{i}-s', 82)
for p in ('rani', 'sky'):
    if have(f'paint-{p}'): save(op(f'paint-{p}').crop((560, 20, 1200, 660)), p, 88)
if have('desk-b0'): save(op('desk-b0').crop((1120, 40, 2400, 1320)).resize((640, 640), Image.LANCZOS), 'peacock', 88)
meta = {v: {'regions': {k: [r[0], round(1-r[3], 4), round(r[1]-r[0], 4), round(r[3]-r[2], 4)] for k, r in REG[v].items()}, 'points': json.load(open(f'{src}/{v}.json')) if os.path.exists(f'{src}/{v}.json') else {}} for v in REG}
print(json.dumps(meta))
