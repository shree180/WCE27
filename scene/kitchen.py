"""LocalWorks kitchen. Every object is modelled here and rendered with Cycles.
Usage: python kitchen.py out.png --view desk --state broken --paint peacock --light day --w 1600 --samples 96
"""
import bpy, bmesh, math, random, argparse, warnings; warnings.filterwarnings('ignore')
from mathutils import Vector, Matrix
R = math.radians
ap = argparse.ArgumentParser()
ap.add_argument('out'); ap.add_argument('--view', default='desk'); ap.add_argument('--state', default='broken')
ap.add_argument('--paint', default='peacock'); ap.add_argument('--light', default='day')
ap.add_argument('--w', type=int, default=960); ap.add_argument('--samples', type=int, default=48)
ap.add_argument('--spin', type=float, default=None); ap.add_argument('--region', default=''); ap.add_argument('--fix', default=''); ap.add_argument('--lamp', default='auto'); ap.add_argument('--sun', type=int, default=1); ap.add_argument('--json', default=''); ap.add_argument('--hour', type=float, default=None); ap.add_argument('--tone', default='Khronos PBR Neutral'); ap.add_argument('--ev', type=float, default=None); ap.add_argument('--fanblur', type=int, default=0)
A = ap.parse_args()
fixed = A.state == 'fixed'
# How far each repair has got: 0 broken, 1 fixed, a little over 1 for the overshoot.
FIX = {k: (1. if fixed else 0.) for k in ('shelf', 'door', 'switch', 'fan')}
for pair in filter(None, A.fix.split(',')): k, q = pair.split('='); FIX[k] = float(q)
part = lambda k, broken: broken*(1-FIX[k])
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene

PAINT = {  # wall, tile, shutter, enamel
  'peacock': ('#0e8084', '#0a5c62', '#ffb81c', '#ffb81c'),
  'rani':    ('#d23b78', '#9c2456', '#ffd3c4', '#fff1dc'),
  'sky':     ('#4a9fd4', '#2174ab', '#e8442a', '#e8442a'),
}[A.paint]

def lin(h):
    c = [int(h[i:i+2], 16)/255 for i in (1, 3, 5)]
    return (*[x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in c], 1)

def mat(name, color, rough=.5, metal=0, coat=0, trans=0, emit=0, ior=1.5, bump=0, scale=40, vary=0, vscale=3, stretch=None, spec=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links; b = n.get('Principled BSDF')
    def put(k, v):
        if k in b.inputs: b.inputs[k].default_value = v
    put('Base Color', lin(color)); put('Roughness', rough); put('Metallic', metal); put('Coat Weight', coat); put('Coat Roughness', .05)
    put('Transmission Weight', trans); put('IOR', ior)
    if spec is not None: put('Specular IOR Level', spec)
    if emit: put('Emission Color', lin(color)); put('Emission Strength', emit)
    if bump or vary:
        co = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); l.new(co.outputs['Object'], mp.inputs[0])
        if stretch: mp.inputs['Scale'].default_value = stretch
    if vary:
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = vscale; t.inputs['Detail'].default_value = 8; t.inputs['Roughness'].default_value = .65
        l.new(mp.outputs[0], t.inputs['Vector']); hs = n.new('ShaderNodeHueSaturation'); hs.inputs['Color'].default_value = lin(color)
        r = n.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .3; r.inputs['From Max'].default_value = .7
        r.inputs['To Min'].default_value = 1-vary; r.inputs['To Max'].default_value = 1+vary
        l.new(t.outputs[0], r.inputs[0]); l.new(r.outputs[0], hs.inputs['Value']); l.new(hs.outputs[0], b.inputs['Base Color'])
    if bump:
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 6
        l.new(mp.outputs[0], t.inputs['Vector']); bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .01
        l.new(t.outputs[0], bp.inputs['Height']); l.new(bp.outputs[0], b.inputs['Normal'])
    return m

M = dict(
  wall=mat('wall', PAINT[0], .92, vary=.10, vscale=1.6, bump=.35, scale=14, spec=.2),
  grout=mat('grout', PAINT[1], .95), shutter=mat('shutter', PAINT[2], .42, coat=.25, bump=.05, scale=30),
  enamel=mat('enamel', PAINT[3], .22, coat=.8), white=mat('white', '#f3f1ec', .3, coat=.6),
  ceramic=mat('ceramic', '#f4f3ef', .12, coat=.9), brass=mat('brass', '#d9a441', .17, 1, bump=.02, scale=60),
  steel=mat('steel', '#c9cccd', .2, 1, bump=.03, scale=6, stretch=(1, 1, 60)), chrome=mat('chrome', '#dfe3e4', .06, 1),
  iron=mat('iron', '#1b1d1e', .55, .4), rubber=mat('rubber', '#141516', .7), dark=mat('dark', '#0c0d0e', .9),
  teak=mat('teak', '#8a5327', .42, coat=.25, vary=.38, vscale=5, stretch=(1.2, 9, 14), bump=.08, scale=20),
  leaf=mat('leaf', '#3f8f3a', .38, coat=.2, vary=.25, vscale=9), stem=mat('stem', '#5c8a3c', .6), soil=mat('soil', '#2c1d14', 1),
  terra=mat('terra', '#b9552f', .8, vary=.12, vscale=6), lentil=mat('lentil', '#e07a1f', .7, bump=.9, scale=160),
  rice=mat('rice', '#efe6d0', .7, bump=.9, scale=160), chilli=mat('chilli', '#c4231c', .28, coat=.6), lime=mat('lime', '#9fbf2f', .4, coat=.3, bump=.12, scale=120),
  glass=mat('glass', '#ffffff', .02, trans=1, ior=1.45), red=mat('red', '#d7261e', .3, emit=0), cord=mat('cord', '#1a1b1c', .6),
  bulb_off=mat('bulb_off', '#d9dcd6', .15, coat=.8), bulb_on=mat('bulb_on', '#ffd9a0', .3, emit=26),
)
# Glazed tiles: tone changes a little from tile to tile
t = mat('tile', PAINT[1], .1, coat=1, bump=.12, scale=9); n, l = t.node_tree.nodes, t.node_tree.links
oi = n.new('ShaderNodeObjectInfo'); hs = n.new('ShaderNodeHueSaturation'); mr = n.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = .72; mr.inputs['To Max'].default_value = 1.35
hs.inputs['Color'].default_value = lin(PAINT[1]); l.new(oi.outputs['Random'], mr.inputs[0]); l.new(mr.outputs[0], hs.inputs['Value']); l.new(hs.outputs[0], n['Principled BSDF'].inputs['Base Color']); M['tile'] = t
# Polished black stone with a fine fleck
g = mat('stone', '#121416', .09, coat=.4); n, l = g.node_tree.nodes, g.node_tree.links
co = n.new('ShaderNodeTexCoord'); v = n.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 130; cr = n.new('ShaderNodeValToRGB')
cr.color_ramp.elements[0].color = lin('#7d8486'); cr.color_ramp.elements[1].color = lin('#121416'); cr.color_ramp.elements[1].position = .16
l.new(co.outputs['Object'], v.inputs['Vector']); l.new(v.outputs['Distance'], cr.inputs[0]); l.new(cr.outputs[0], n['Principled BSDF'].inputs['Base Color']); M['stone'] = g

def add(name, me, m, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, bevel=0, seg=3, angle=35):
    o = bpy.data.objects.new(name, me); S.collection.objects.link(o)
    if m: me.materials.append(M[m] if isinstance(m, str) else m)
    o.location = loc; o.rotation_euler = [R(a) for a in rot]
    if parent: o.parent = parent
    me.shade_smooth()
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = R(30); b.harden_normals = True
    else: me.set_sharp_from_angle(angle=R(angle))
    return o

def empty(loc=(0, 0, 0), rot=(0, 0, 0), parent=None, scale=1):
    o = bpy.data.objects.new('e', None); S.collection.objects.link(o); o.location = loc; o.rotation_euler = [R(a) for a in rot]; o.scale = (scale,)*3
    if parent: o.parent = parent
    return o

def box(size, m, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, bevel=.004, seg=3):
    x, y, z = [s/2 for s in size]; me = bpy.data.meshes.new('box')
    me.from_pydata([(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)], [], [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
    return add('box', me, m, loc, rot, parent, bevel, seg)

def lathe(profile, m, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, seg=72, angle=35):
    vs, fs = [], []
    for r, z in profile:
        for i in range(seg): a = 2*math.pi*i/seg; vs.append((max(r, 1e-5)*math.cos(a), max(r, 1e-5)*math.sin(a), z))
    for j in range(len(profile)-1):
        for i in range(seg): k = (i+1) % seg; fs.append((j*seg+i, j*seg+k, (j+1)*seg+k, (j+1)*seg+i))
    me = bpy.data.meshes.new('lathe'); me.from_pydata(vs, [], fs)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    return add('lathe', me, m, loc, rot, parent, angle=angle)

def cyl(r, h, m, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, c=.003, seg=64):
    c = min(c, r*.45, h*.45)
    p = [(0, -h/2)] + [(r-c+c*math.sin(a), -h/2+c-c*math.cos(a)) for a in (0, .4, .8, 1.2, math.pi/2)] + [(r-c+c*math.cos(a), h/2-c+c*math.sin(a)) for a in (0, .4, .8, 1.2, math.pi/2)] + [(0, h/2)]
    return lathe(p, m, loc, rot, parent, seg, 50)

def ball(r, m, loc=(0, 0, 0), parent=None, sc=(1, 1, 1), rot=(0, 0, 0)):
    o = lathe([(r*math.sin(a*math.pi/24), -r*math.cos(a*math.pi/24)) for a in range(25)], m, loc, rot, parent, 48); o.scale = sc; return o

def tube(pts, r, m, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, smooth=True, cyclic=False, res=24):
    cu = bpy.data.curves.new('tube', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 6; cu.resolution_u = res; cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER' if smooth else 'POLY'); P = sp.bezier_points if smooth else sp.points; P.add(len(pts)-1)
    for p, q in zip(P, pts):
        if smooth: p.co = q; p.handle_left_type = p.handle_right_type = 'AUTO'
        else: p.co = (*q, 1)
    sp.use_cyclic_u = cyclic; o = bpy.data.objects.new('tube', cu); S.collection.objects.link(o); cu.materials.append(M[m]); cu.splines[0].use_smooth = True
    o.location = loc; o.rotation_euler = [R(a) for a in rot]
    if parent: o.parent = parent
    return o

def ring(r, w, m, loc=(0, 0, 0), rot=(90, 0, 0), parent=None):
    return tube([(r*math.cos(a*math.pi/16), r*math.sin(a*math.pi/16), 0) for a in range(32)], w, m, loc, rot, parent, False, True)

# ---------- fixtures ----------
def tap(loc, parent=None, scale=1):
    e = empty(loc, parent=parent, scale=scale)
    for x in (-.11, .11):
        lathe([(0, 0), (.036, 0), (.036, .006), (.027, .016), (.017, .024), (.017, .07), (0, .07)], 'brass', (x, 0, 0), (90, 0, 0), e)
        ball(.026, 'brass', (x, -.075, 0), e); cyl(.014, .05, 'brass', (x, -.075, .035), parent=e)
        h = empty((x, -.075, .072), (0, 0, 22 if x < 0 else -14), e); cyl(.017, .02, 'brass', parent=h)
        for a in (0, 90): cyl(.0065, .105, 'brass', rot=(90, 0, a), parent=h)
        for a in range(4): ball(.0125, 'brass', (.054*math.cos(a*math.pi/2), .054*math.sin(a*math.pi/2), 0), h)
        ball(.0125, 'white', (0, 0, .012), h, (1, 1, .6))
    cyl(.0185, .2, 'brass', (0, -.075, 0), (0, 90, 0), e); cyl(.028, .046, 'brass', (0, -.075, .0), parent=e)
    lathe([(0, 0), (.022, 0), (.022, .012), (.0165, .02), (.0165, .03), (0, .03)], 'brass', (0, -.075, .02), parent=e)
    tube([(0, -.075, .04), (0, -.075, .19), (0, -.1, .262), (0, -.16, .292), (0, -.222, .262), (0, -.245, .195)], .0145, 'brass', parent=e)
    lathe([(0, 0), (.0135, 0), (.0195, .002), (.0195, .024), (.015, .03), (0, .03)], 'brass', (0, -.246, .168), parent=e)
    return e

def lamp(loc, on, top=4):
    e = empty(loc)
    prof = [(.026, .2), (.034, .196), (.036, .165), (.06, .14), (.115, .105), (.158, .055), (.178, .004), (.184, 0)]
    lathe(prof, 'enamel', parent=e); lathe([(r-.004, z-.001) for r, z in prof], 'white', parent=e); ring(.184, .0035, 'iron', rot=(0, 0, 0), parent=e)
    cyl(.02, .05, 'brass', (0, 0, .215), parent=e); cyl(.017, .05, 'brass', (0, 0, .095), parent=e)
    tube([(0, 0, .24), (0, 0, top-loc[2])], .0045, 'cord', parent=e, smooth=False)
    ball(.042, 'bulb_on' if on else 'bulb_off', (0, 0, .03), e, (1, 1, 1.15))
    if on:
        d = bpy.data.lights.new('lamp', 'POINT'); d.energy = 34 if A.light == 'day' else 46; d.color = (1, .62, .3); d.shadow_soft_size = .045
        o = bpy.data.objects.new('lamp', d); S.collection.objects.link(o); o.location = (loc[0], loc[1], loc[2]-.045)
    return e

def fan(loc, spin=0, tilt=0, r=.27):
    e = empty(loc, (0, tilt, 9)); 
    cyl(.05, .03, 'white', (0, .2, -.0), (90, 0, 0), e, .008); tube([(0, .19, 0), (0, .14, -.02), (0, .09, 0)], .016, 'white', parent=e)
    lathe([(0, 0), (.05, 0), (.075, .012), (.082, .05), (.078, .09), (.05, .11), (0, .112)], 'white', (0, .1, 0), (90, 0, 0), e)
    b = empty((0, -.045, 0), (0, spin, 0), e)
    if A.fanblur:
        for fr, k in ((0, -1), (2, 1)): b.rotation_euler = (0, R(spin+k*A.fanblur), 0); b.keyframe_insert('rotation_euler', frame=fr)
        S.frame_set(1); S.render.use_motion_blur = True; S.render.motion_blur_shutter = 1.0
    for k in range(3):
        vs, fs = [], []; N, W = 14, 8
        for i in range(N+1):
            u = i/N; rad = .035+u*(r*.86-.035); wide = .03+.125*math.sin(math.pi*min(1, u*.62+.18))**1.2*(1-.55*max(0, u-.8)/.2*u)
            for j in range(W+1):
                q = j/W-.5; ang = q*wide*2.1/max(rad, .1)*.62+u*.38; vs.append((rad*math.sin(ang), -q*.05*(1.15-u*.4)+.012*math.cos(q*3), rad*math.cos(ang)))
        for i in range(N):
            for j in range(W): a = i*(W+1)+j; fs.append((a, a+1, a+W+2, a+W+1))
        me = bpy.data.meshes.new('blade'); me.from_pydata(vs, [], fs); o = add('blade', me, 'enamel', rot=(0, 120*k, 0), parent=b); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .003
    lathe([(0, 0), (.042, 0), (.045, .01), (.038, .03), (.02, .042), (0, .045)], 'brass', (0, .02, 0), (90, 0, 0), b)
    for rr, y in ((r, -.03), (r*.985, .02)): ring(rr, .0052, 'chrome', (0, y, 0), parent=e)
    for rr in (.66, .33): ring(r*rr, .0022, 'chrome', (0, -.03-.055*math.cos(rr*1.5), 0), parent=e)
    for k in range(28):
        a = 2*math.pi*k/28; f = lambda s, y: (r*s*math.cos(a), y, r*s*math.sin(a))
        tube([f(.14, -.088), f(.5, -.075), f(.85, -.052), f(1, -.03)], .0019, 'chrome', parent=e, res=8); tube([f(1, .02), f(.6, .06), f(.25, .08)], .0019, 'chrome', parent=e, res=6)
    cyl(r*.15, .012, 'enamel', (0, -.09, 0), (90, 0, 0), e, .005)
    return e

def dabba(h, r, loc, parent=None, m='steel'):
    e = empty(loc, parent=parent)
    lathe([(0, 0), (r-.004, 0), (r, .004), (r, h*.3), (r+.0018, h*.31), (r, h*.32), (r, h)], m, parent=e)
    lathe([(r+.004, h-.028), (r+.004, h), (r-.001, h+.007), (r*.8, h+.01), (0, h+.011)], m, parent=e); ball(.011, 'brass', (0, 0, h+.02), e)
    return e

def jar(h, r, loc, fill, parent=None):
    e = empty(loc, parent=parent); lathe([(0, .004), (r-.005, .004), (r-.005, h*.72), (r*.5, h*.75), (0, h*.755)], fill, parent=e)
    lathe([(0, 0), (r, 0), (r, h*.9), (r*.86, h*.96), (r*.86, h), (r*.83, h), (r*.83, h*.95), (r-.003, h*.885), (r-.003, .003), (0, .003)], 'glass', parent=e); cyl(r*.93, .02, 'enamel', (0, 0, h+.004), parent=e); return e

def leaf(s, loc, rot, parent=None):
    out = [(0, 0), (.3, -.16), (.5, .1), (.44, .45), (.24, .8), (0, 1.12)]; vs, fs = [], []
    for i, (w, y) in enumerate(out):
        for q in (-1, -.5, 0, .5, 1): vs.append((w*q*s, y*s, (-.16*abs(q)*w-.1*(y*y)+(0 if q else -.02))*s))
    for i in range(5):
        for j in range(4): a = i*5+j; fs.append((a, a+1, a+6, a+5))
    me = bpy.data.meshes.new('leaf'); me.from_pydata(vs, [], fs); o = add('leaf', me, 'leaf', loc, rot, parent, angle=180); o.modifiers.new('s', 'SUBSURF').render_levels = 2; return o

def plant(loc, parent=None, trails=((-.05, -.6), (.06, -.42), (.14, -.75), (-.15, -.28))):
    e = empty(loc, parent=parent); lathe([(0, 0), (.052, 0), (.07, .1), (.078, .1), (.078, .125), (.068, .125), (.064, .1), (0, .1)], 'terra', parent=e)
    for i, (dx, dz) in enumerate(trails):
        P = [(0, 0, .1), (dx*.5, -.08, .15), (dx*.9, -.13, .04), (dx*1.1, -.13, dz*.5), (dx, -.125, dz)]; tube(P, .0028, 'stem', parent=e)
        n = int(5+abs(dz)*13)
        for k in range(n):
            u = k/(n-1)*(len(P)-1); a, b = P[min(int(u), 3)], P[min(int(u), 3)+1]; f = u-min(int(u), 3); p = [a[j]+(b[j]-a[j])*f for j in range(3)]
            leaf(random.uniform(.052, .085), p, (random.uniform(40, 95), random.uniform(-25, 25), random.choice((-1, 1))*random.uniform(100, 165)), e)
    for k in range(13): a = k*2.4; leaf(random.uniform(.07, .1), (.025*math.cos(a), .025*math.sin(a), .11), (random.uniform(15, 65), 0, math.degrees(a)), e)
    return e

def shelf(loc, tilt, w=1.15):
    e = empty((loc[0]-w*.38, loc[1], loc[2])); p = empty(rot=(0, tilt, 0), parent=e)
    box((w, .23, .036), 'teak', (w*.38, -.125, 0), parent=p, bevel=.005)
    for x, tl in ((0, 0), (w*.76, part('shelf', -19))):
        b = empty((x, 0, -.02 if x == 0 else -.02-part('shelf', .055)), (0, tl, 0), e); box((.028, .008, .19), 'brass', (0, -.004, -.095), parent=b, bevel=.002); box((.028, .2, .008), 'brass', (0, -.1, -.001), parent=b, bevel=.002)
        tube([(0, -.008, -.17), (0, -.07, -.09), (0, -.17, -.008)], .0065, 'brass', parent=b)
        for z in (-.05, -.15): cyl(.0075, .006, 'steel', (0, -.01, z), (90, 0, 0), b)
    return p, w

def switchboard(loc, tilt):
    e = empty(loc, (0, tilt, 0)); f = FIX['switch']; y = -.012-.023*(1-min(f, 1))
    box((.25, .018, .165), 'white', (0, y, 0), parent=e, bevel=.012, seg=5); y -= .0095
    for i, x in enumerate((-.088, -.046)): box((.033, .008, .062), 'ceramic', (x, y-.002, .022), (7 if i else -7, 0, 0), e, .003)
    cyl(.0065, .004, 'red', (-.067, y-.001, -.042), (90, 0, 0), e, .001)
    cyl(.043, .006, 'ceramic', (.055, y, -.002), (90, 0, 0), e, .002)
    for x, z, r in ((0, .02, .0075), (-.017, -.012, .0055), (.017, -.012, .0055)): cyl(r, .004, 'dark', (.055+x, y-.0022, z-.002), (90, 0, 0), e, .0005)
    for x in (-.108, .108): cyl(.0045, .003, 'steel', (x, y, 0), (90, 0, 0), e, .001)
    if f < .75:
        for dx, m in ((-.03, 'chilli'), (0, 'cord'), (.03, 'lime')): tube([(dx, .06, .05), (dx*1.4, .0, .1), (dx*1.2, -.006, .083)], .0035, m, parent=e)
    return e

def shutter(w, h, hinge, tilt=0, swing=0, right=False):
    s = -1 if right else 1; e = empty(hinge, (0, tilt, swing)); c = (s*w/2, 0, -h/2)
    box((w-.008, .02, h-.008), 'shutter', c, parent=e, bevel=.003)
    for x in (-1, 1): box((.055, .012, h-.008), 'shutter', (c[0]+x*(w/2-.0315), -.014, c[2]), parent=e, bevel=.003)
    for z in (-1, 1): box((w-.118, .012, .055), 'shutter', (c[0], -.014, c[2]+z*(h/2-.0315)), parent=e, bevel=.003)
    lathe([(0, 0), (.008, 0), (.007, .014), (.017, .022), (.018, .03), (.011, .036), (0, .037)], 'brass', (c[0]+s*(w/2-.032), -.02, c[2]+h*.24), (90, 0, 0), e); return e

def sink(x0, x1, zt, h=.27, d=.6):
    w = x1-x0; me = bpy.data.meshes.new('sink'); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x*w, v.co.y*d, v.co.z*h))
    top = [f for f in bm.faces if f.normal.z > .9]; bmesh.ops.inset_region(bm, faces=top, thickness=.032); r = bmesh.ops.extrude_face_region(bm, geom=top); vs = [v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=vs, vec=(0, 0, -h*.8)); bmesh.ops.delete(bm, geom=top, context='FACES'); bm.to_mesh(me); bm.free()
    add('sink', me, 'ceramic', ((x0+x1)/2, -.34, zt-h/2), bevel=.016, seg=5); lathe([(0, 0), (.03, 0), (.042, .004), (.044, .001)], 'brass', ((x0+x1)/2, -.36, zt-h*.8+h*-.0+.002))

def kettle(loc, m='brass', s=1):
    e = empty(loc, (0, 0, -16), scale=s); lathe([(0, 0), (.085, 0), (.108, .02), (.115, .055), (.1, .1), (.066, .135), (.045, .142), (.045, .148), (0, .149)], m, parent=e)
    lathe([(.049, .143), (.049, .15), (.03, .162), (0, .166)], m, parent=e); ball(.013, 'teak', (0, 0, .178), e)
    tube([(.09, 0, .045), (.14, 0, .075), (.165, 0, .128), (.198, 0, .15)], .0145, m, parent=e); tube([(-.07, 0, .13), (-.075, 0, .22), (0, 0, .262), (.075, 0, .22), (.07, 0, .13)], .0065, m, parent=e); tube([(-.045, 0, .25), (0, 0, .262), (.045, 0, .25)], .0125, 'teak', parent=e)

def stove(loc, w=.72):
    e = empty(loc); box((w, .36, .075), 'steel', (0, 0, .055), parent=e, bevel=.01, seg=4)
    for x in (-w*.24, w*.24):
        cyl(.095, .006, 'iron', (x, .02, .095), parent=e); cyl(.036, .022, 'brass', (x, .02, .104), parent=e)
        for a in range(4): box((.075, .009, .012), 'iron', (x+.075*math.cos(a*math.pi/2+.78), .02+.075*math.sin(a*math.pi/2+.78), .118), (0, 0, math.degrees(a*math.pi/2+.78)), e, .002)
        cyl(.021, .02, 'iron', (x, -.188, .055), (90, 0, 0), e); box((.005, .008, .028), 'white', (x, -.2, .055), parent=e, bevel=.001)
    for x in (-.3, .3):
        for y in (-.13, .13): cyl(.014, .02, 'rubber', (x, y, .01), parent=e)

def vessel(loc, r=.12, h=.1, m='steel'):
    lathe([(0, 0), (r*.78, 0), (r*.93, h*.12), (r, h*.45), (r*.97, h), (r*1.1, h*1.03), (r*1.1, h*1.05), (r*.95, h*1.02), (r*.97, h*.45), (r*.75, h*.08), (0, h*.06)], m, loc)

def hammer(loc, rot, parent=None, s=1):
    e = empty(loc, rot, parent, s); lathe([(0, 0), (.0135, .002), (.0165, .03), (.0125, .11), (.0145, .19), (.011, .3), (0, .302)], 'teak', parent=e)
    h = empty((0, 0, .285), (0, 90, 0), e); lathe([(0, -.062), (.0135, -.062), (.0155, -.058), (.0155, -.042), (.011, -.036), (.012, .018), (0, .018)], 'steel', parent=h)
    for q in (-1, 1): tube([(0, q*.004, .01), (-.004, q*.009, .045), (.022, q*.0125, .085)], .0062, 'steel', parent=h)
    cyl(.0145, .034, 'steel', parent=h); return e
def spanner(loc, rot, parent=None, s=1):
    e = empty(loc, rot, parent, s); box((.022, .009, .23), 'chilli', (0, 0, .115), parent=e, bevel=.004); box((.034, .015, .055), 'steel', (0, 0, .24), parent=e, bevel=.005)
    box((.062, .017, .02), 'steel', (.016, 0, .272), parent=e, bevel=.004); box((.018, .017, .04), 'steel', (-.006, 0, .295), (0, 8, 0), e, .004); box((.04, .015, .015), 'steel', (.026, 0, .318), parent=e, bevel=.004); cyl(.009, .02, 'brass', (.012, 0, .25), (90, 0, 0), e); return e
def driver(loc, rot, m='enamel', parent=None, s=1):
    e = empty(loc, rot, parent, s); lathe([(0, 0), (.012, .001), (.0155, .01), (.0155, .07), (.011, .085), (.012, .1), (.006, .104), (0, .104)], m, parent=e, seg=8, angle=20); cyl(.0036, .13, 'chrome', (0, 0, .165), parent=e); return e
def toolbox(loc, rot=0, s=1):
    e = empty(loc, (0, 0, rot), scale=s); W_, D, H = .42, .19, .15
    for size, at in (((W_, .006, H), (0, -D/2, H/2)), ((W_, .006, H), (0, D/2, H/2)), ((.006, D, H), (-W_/2, 0, H/2)), ((.006, D, H), (W_/2, 0, H/2)), ((W_, D, .006), (0, 0, .003))): box(size, 'chilli', at, parent=e, bevel=.0025)
    for x in (-1, 1): box((.008, .05, .2), 'chilli', (x*(W_/2-.012), 0, .19), parent=e, bevel=.003)
    tube([(-W_/2+.012, 0, .272), (W_/2-.012, 0, .272)], .0125, 'teak', parent=e, smooth=False)
    for x in (-.12, .12): box((.028, .008, .05), 'brass', (x, -D/2-.005, H-.03), parent=e, bevel=.003)
    hammer((-.13, .02, .02), (8, -14, 10), e); spanner((.07, .03, .0), (6, 16, -12), e); driver((-.03, -.04, .235), (180, 9, 0), 'enamel', e); driver((.0, .04, .25), (180, -6, 0), 'lime', e); driver((.03, -.05, .23), (180, 14, 0), 'white', e); return e

# ---------- room ----------
W = 11
def room(front=True, x_sink=1.38, doors=True):
    box((W, .1, 7), 'wall', (0, .05, 3.0), bevel=0)
    tm = None; s = .1; z0 = .92
    for r in range(5):
        for c in range(int(W/s)):
            if tm is None: o = box((s-.004, .012, s-.004), 'tile', bevel=.0035); tm = o.data; B = [(m.name, m.width) for m in o.modifiers]
            else:
                o = bpy.data.objects.new('t', tm); S.collection.objects.link(o); b = o.modifiers.new('b', 'BEVEL'); b.width = .0035; b.segments = 3; b.harden_normals = True
            o.location = (-W/2+s*(c+.5), -.006, z0+s*(r+.5)); o.rotation_euler = (R(random.gauss(0, .9)), 0, R(random.gauss(0, .9)))
    box((W, .008, .52), 'grout', (0, -.0, z0+.25), bevel=0); box((W, .02, .014), 'brass', (0, -.012, z0+.507), bevel=.004)
    a, b = x_sink-.41, x_sink+.41
    for x0, x1 in ((-W/2, a), (b, W/2)): box((x1-x0, .66, .045), 'stone', ((x0+x1)/2, -.33, .9), bevel=.01, seg=4)
    box((.84, .07, .045), 'stone', (x_sink, -.02, .9), bevel=.004); sink(a, b, .925)
    w = .47
    for x0, x1, z in ((-W/2, a, .87), (b, W/2, .87), (a, b, .64)): box((x1-x0, .5, z), 'dark', ((x0+x1)/2, -.3, z/2), bevel=0)
    if doors:
        for k in range(-11, 11):
            x = a-(k+1)*w if k >= 0 else b+(-k-1)*w; hang = k == 0
            shutter(w, .74, (x, -.585, .868), part('door', 7.5) if hang else 0, part('door', -9) if hang else 0)
        for x0 in (a, a+.41): shutter(.41, .5, (x0, -.6, .64))
    box((W, .5, .1), 'stone', (0, -.28, .05), bevel=0)

def towel(loc, w=.3, h=.46):
    N, K = 40, 24; vs = [((i/N-.5)*w*(1-.1*(1-j/K)), -.02-.016*math.sin(i*.72+j*.05)*(.35+j/K)-.004*math.sin(i*1.9), -h*j/K) for j in range(K+1) for i in range(N+1)]
    fs = [(j*(N+1)+i, j*(N+1)+i+1, (j+1)*(N+1)+i+1, (j+1)*(N+1)+i) for j in range(K) for i in range(N)]
    me = bpy.data.meshes.new('towel'); me.from_pydata(vs, [], fs); m = mat('towel', '#f6f1e6', .95, bump=.4, scale=300); n, l = m.node_tree.nodes, m.node_tree.links
    co = n.new('ShaderNodeTexCoord'); sp = n.new('ShaderNodeSeparateXYZ'); l.new(co.outputs['Generated'], sp.inputs[0]); cr = n.new('ShaderNodeValToRGB'); cr.color_ramp.interpolation = 'CONSTANT'; E = cr.color_ramp.elements
    st = [(0, '#c92a1e'), (.05, '#f6f1e6'), (.08, '#c92a1e'), (.2, '#f6f1e6'), (.23, '#c92a1e'), (.26, '#f6f1e6'), (.9, '#c92a1e'), (.93, '#f6f1e6')]
    while len(E) < len(st): E.new(.5)
    for e, (q, h_) in zip(E, st): e.position = q; e.color = lin(h_)
    l.new(sp.outputs[2], cr.inputs[0]); l.new(cr.outputs[0], n['Principled BSDF'].inputs['Base Color']); o = add('towel', me, m, loc, angle=180); o.modifiers.new('s', 'SOLIDIFY').thickness = .004
    tube([(-w*.62, 0, .0), (-w*.62, -.03, 0), (w*.62, -.03, 0), (w*.62, 0, 0)], .007, 'brass', loc, smooth=False)

# ---------- views ----------
night = A.light == 'night'
def cam(loc, look, lens, ratio, shift=(0, 0), fstop=0, focus=None):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); S.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(look)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); c.lens = lens; c.shift_x, c.shift_y = shift; S.camera = o
    c.sensor_fit = 'HORIZONTAL'; S.render.resolution_x = A.w; S.render.resolution_y = round(A.w/ratio)
    if fstop: c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = focus

def lights(gobo_at, window=(2.3, 1.7)):
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']
    n, l = w.node_tree.nodes, w.node_tree.links; tc = n.new('ShaderNodeTexCoord'); sp = n.new('ShaderNodeSeparateXYZ'); mr = n.new('ShaderNodeMapRange'); cr = n.new('ShaderNodeValToRGB')
    mr.inputs['From Min'].default_value = -1; l.new(tc.outputs['Generated'], sp.inputs[0]); l.new(sp.outputs[2], mr.inputs[0]); l.new(mr.outputs[0], cr.inputs[0]); l.new(cr.outputs[0], bg.inputs[0])
    stops = [(0, '#0b0f18'), (.5, '#1a2438'), (.62, '#31456b'), (1, '#18233a')] if night else [(0, '#4a3524'), (.46, '#8a725a'), (.54, '#f4f8f8'), (.72, '#dcebf0'), (1, '#a9cbd8')]
    while len(cr.color_ramp.elements) < len(stops): cr.color_ramp.elements.new(.5)
    for el, (q, h) in zip(cr.color_ramp.elements, stops): el.position = q; el.color = lin(h)
    bg.inputs[1].default_value = .5 if night else .95
    def area(loc, look, size, e, color):
        d = bpy.data.lights.new('a', 'AREA'); d.size = size; d.energy = e; d.color = lin(color)[:3]; o = bpy.data.objects.new('a', d); S.collection.objects.link(o); o.location = loc
        o.rotation_euler = (Vector(look)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
    area((-3.2, -3.4, 2.2), (.6, 0, 1.3), .7, 4 if night else 34, '#a9c0ff' if night else '#ffffff')
    area((-3.5, -4.5, 4.5), (0, 0, 1.4), 3, 9 if night else 120, '#9fb9ff' if night else '#fff3e0'); area((4.5, -4, 2.5), (1, 0, 1), 2.5, 3 if night else 24, '#bcd4ff')
    if A.light != 'day' or not A.sun: return
    d = bpy.data.lights.new('sun', 'SUN'); d.energy = 13.5; d.color = (1, .83, .58); d.angle = .0062; o = bpy.data.objects.new('sun', d); S.collection.objects.link(o)
    v = Vector((.86, .8, -.33))
    if A.hour is not None:
        q = (A.hour-13)/4; v = Vector((-1.02*q, 1, -.62+.34*q*q)); warm = abs(q)**1.6
        d.color = (1, .93-.2*warm, .84-.5*warm*(1.15 if q > 0 else .8)); d.energy = 13-3*warm
    o.rotation_euler = v.to_track_quat('-Z', 'Y').to_euler()
    # A pierced jaali screen, out of shot. The sun comes through it onto the wall.
    m = bpy.data.materials.new('jaali'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear()
    out = n.new('ShaderNodeOutputMaterial'); mix = n.new('ShaderNodeMixShader'); df = n.new('ShaderNodeBsdfDiffuse'); tr = n.new('ShaderNodeBsdfTransparent'); df.inputs[0].default_value = (0, 0, 0, 1)
    co = n.new('ShaderNodeTexCoord'); sep = n.new('ShaderNodeSeparateXYZ'); l.new(co.outputs['Object'], sep.inputs[0])
    def math_(op, a, b=0.):
        q = n.new('ShaderNodeMath'); q.operation = op
        for i, k in enumerate((a, b)):
            if isinstance(k, (int, float)): q.inputs[i].default_value = k
            else: l.new(k, q.inputs[i])
        return q.outputs[0]
    P = .3; U, V = sep.outputs[1 if A.hour is None else 0], sep.outputs[2]
    fu, fv = [math_('SUBTRACT', math_('FRACT', math_('ADD', math_('DIVIDE', k, P), 50.)), .5) for k in (U, V)]
    au, av = math_('ABSOLUTE', fu), math_('ABSOLUTE', fv)
    # four petals and a centre stud
    petal = math_('MULTIPLY', math_('LESS_THAN', math_('POWER', math_('ADD', math_('MULTIPLY', au, au), math_('MULTIPLY', av, av)), .5), .435), math_('GREATER_THAN', math_('ABSOLUTE', math_('SUBTRACT', au, av)), .055))
    petal = math_('MULTIPLY', petal, math_('GREATER_THAN', math_('ADD', au, av), .16))
    inside = math_('MULTIPLY', math_('LESS_THAN', math_('ABSOLUTE', U), window[0]/2), math_('LESS_THAN', math_('ABSOLUTE', V), window[1]/2))
    l.new(math_('MULTIPLY', petal, inside), mix.inputs[0]); l.new(df.outputs[0], mix.inputs[1]); l.new(tr.outputs[0], mix.inputs[2]); l.new(mix.outputs[0], out.inputs[0])
    # The screen stands in the side wall, so its light falls across the kitchen on a slant.
    if A.hour is None: g = box((.001, 80, 80), m, Vector(gobo_at)-v*9, bevel=0)
    else: g = box((80, .001, 80), m, (0, -2.4, 3.05), bevel=0)
    g.visible_camera = g.visible_glossy = g.visible_diffuse = g.visible_transmission = False

lit = A.lamp == 'on' or (A.lamp == 'auto' and (fixed or night))
spin = A.spin if A.spin is not None else 18
if A.view in ('desk', 'phone'):
    P = A.view == 'phone'
    room(x_sink=.18 if P else 1.42)
    if P:
        cam((0, -8.4, 2.12), (0, 0, 2.12), 1, 390/760); S.camera.data.lens = 36/(2*(1.02/8.4)); S.camera.data.shift_y = .02
        lights((.15, 0, 1.6), (1.5, 1.7)); sx = .18
        lamp((.7, -.34, 2.36), lit); fan((-.56, -.23, 2.3), spin, part('fan', 6), .25); p, w = shelf((.36, 0, 1.8), part('shelf', 6.5), .98); switchboard((-.62, 0, 1.66), part('switch', -13))
    else:
        cam((0, -8.6, 1.78), (0, 0, 1.78), 1, 16/9); S.camera.data.lens = 36/(2*(2.95/8.6)); S.camera.data.shift_y = 0
        lights((1.75, 0, 1.62), (3.1, 1.75)); sx = 1.42
        lamp((.86, -.36, 2.42), lit); fan((2.28, -.23, 2.74), spin, part('fan', 6), .29); p, w = shelf((1.62, 0, 2.02), part('shelf', 6.5), 1.3); switchboard((.62, 0, 1.72), part('switch', -13))
        towel((-.36, -.6, .8)); stove((-1.42, -.33, .922)); kettle((-1.6, -.31, 1.046)); vessel((-1.245, -.31, 1.046), .105, .1)
        for i, (h, r, x, y) in enumerate(((.25, .085, -2.62, -.2), (.2, .075, -2.42, -.26), (.14, .062, -2.24, -.34))): dabba(h, r, (x, y, .922))
        vessel((-.52, -.36, .922), .15, .075, 'brass')
        for i, (x, y, z, m) in enumerate(((-.58, -.36, .99, 'lime'), (-.5, -.4, .99, 'lime'), (-.47, -.31, .995, 'lime'), (-.54, -.33, 1.045, 'lime'))): ball(.042, m, (x, y, z), sc=(1, 1, .92))
        for i in range(5): tube([(-.3+i*.018, -.45+i*.012, .932+i*.004), (-.24+i*.02, -.46+i*.01, .936+i*.004), (-.17+i*.016, -.44-i*.006, .932+i*.003)], .0085, 'chilli')
        if night: toolbox((2.32, -.3, .922), -10)
        if not night: jar(.2, .062, (2.32, -.24, .922), 'lentil'); jar(.16, .055, (2.5 if not night else 2.86, -.32, .922), 'rice'); dabba(.22, .08, (2.72, -.22, .922))
    tap((sx, -.012, 1.16), scale=1.5)
    lathe([(0, 0), (.085, 0), (.1, .012), (.108, .09), (.118, .094), (.118, .098), (.104, .094), (.096, .014), (0, .008)], 'steel', (sx, -.36, .722))
    top = .02; slide = part('shelf', .03)
    dabba(.19, .07, (w*.03+slide, -.12, top), p); dabba(.15, .06, (w*.17+slide, -.13, top), p); jar(.17, .052, (w*.295+slide, -.12, top), 'lentil', p)
    if not P: jar(.14, .05, (w*.4+slide, -.12, top), 'rice', p)
    plant((w*.72, -.12, top), p, ((-.05, -.42), (.07, -.3), (.13, -.56), (-.14, -.2)))
elif A.view == 'tap':
    room(x_sink=0, doors=False); cam((-.62, -1.75, 1.5), (.04, -.12, 1.27), 50, 1.25, fstop=3.2, focus=1.85); lights((.1, 0, 1.5), (1.4, 1.4)); tap((0, -.012, 1.16), scale=1.5)

elif A.view == 'electrical':
    room(x_sink=2.2); cam((-1.05, -2.5, 1.62), (.02, -.1, 2.02), 40, 1.25, fstop=4, focus=2.45); lights((.35, 0, 1.75), (2.2, 1.6))
    lamp((-.42, -.36, 2.0), lit); fan((.42, -.23, 2.12), spin, part('fan', 6), .3); switchboard((-.02, 0, 1.62), part('switch', -13))
elif A.view == 'carpentry':
    room(x_sink=2.6); cam((-.85, -2.3, 1.78), (.03, -.12, 1.55), 42, 1.25, fstop=4, focus=2.2); lights((.2, 0, 1.55), (2.2, 1.7))
    p, w = shelf((.06, 0, 1.82), part('shelf', 6.5), 1.25); slide = part('shelf', .03)
    dabba(.19, .07, (.05+slide, -.12, .02), p); jar(.17, .052, (.2+slide, -.12, .02), 'lentil', p); plant((w*.7, -.12, .02), p, ((-.05, -.3), (.07, -.26), (.13, -.4), (-.14, -.2)))
    toolbox((-.18, -.3, .922), 14, 1.15); hammer((.24, -.42, .94), (90, 0, 62), None, 1.15); box((.12, .05, .05), 'enamel', (.62, -.32, .95), (0, 0, 20), bevel=.012, seg=4)
    for i in range(7): cyl(.003, .035, 'brass', (.42+.03*math.cos(i*2.1), -.46+.025*math.sin(i*2.7), .926), (90, 0, i*47))

if A.json:
    import json
    from bpy_extras.object_utils import world_to_camera_view as wv
    bpy.context.view_layer.update(); sx_ = .18 if A.view == 'phone' else 1.42; L = A.view == 'phone'
    P3 = dict(tap=(sx_, -.2, 1.36), spout=(sx_, -.381, 1.41), basin=(sx_, -.36, .8), lamp=((.7, -.34, 2.44) if L else (.86, -.36, 2.5)), fan=((-.56, -.26, 2.3) if L else (2.28, -.26, 2.74)), shelf=((.3, -.1, 1.82) if L else (1.62, -.1, 2.05)), switch=((-.62, 0, 1.66) if L else (.62, 0, 1.72)), door=((-.46, -.6, .52) if L else (.79, -.6, .52)))
    seen = {k: wv(S, S.camera, Vector(v)) for k, v in P3.items()}
    json.dump({k: [round(q.x, 4), round(1-q.y, 4)] for k, q in seen.items()}, open(A.json, 'w'), indent=1)

r = S.render; r.engine = 'CYCLES'; S.cycles.samples = A.samples; S.cycles.use_denoising = True; S.cycles.max_bounces = 7; S.cycles.sample_clamp_indirect = 6; S.cycles.use_adaptive_sampling = True
S.view_settings.view_transform = A.tone
looks = [i.name for i in S.view_settings.bl_rna.properties['look'].enum_items]
for want in () if A.tone != 'AgX' else ('AgX - Punchy', 'AgX - Medium High Contrast', 'Medium High Contrast'):
    try: S.view_settings.look = want; break
    except TypeError: pass
S.view_settings.exposure = -.22 if not night else .55
if A.ev is not None: S.view_settings.exposure = A.ev
r.image_settings.file_format = 'PNG'; r.filepath = A.out; r.film_transparent = False; r.use_persistent_data = True
if A.region: r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = map(float, A.region.split(','))
bpy.ops.render.render(write_still=True)
