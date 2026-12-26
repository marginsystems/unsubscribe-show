"""A touring, brass and lacquer TV set. Inputs in metres, Y-up, +Z faces the lens.
Run under Blender 4.4. See README for the capture and runtime conventions.
"""
from collections import defaultdict
from math import sin, cos, pi, sqrt
from pathlib import Path
import hashlib, json, os, runpy, sys
import bpy
import numpy as np
from mathutils import Vector

HERE = Path(__file__).resolve().parent
BUNDLE = HERE.parents[1] / "public" / "stage"
CONFIG = json.loads((HERE / "studio.json").read_text())
OUTPUT = Path(os.environ.get("STUDIO_OUT", BUNDLE)).resolve()
OUTPUT.mkdir(parents=True, exist_ok=True)
MASTER = Path(os.environ.get("STUDIO_MASTER", OUTPUT.parent.parent.parent / "stage-masters"))
MASTER.mkdir(parents=True, exist_ok=True)
to_blender = lambda v: Vector((v[0], -v[2], v[1]))
tau = pi * 2
V = Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
for device in ("METAL", "OPTIX", "CUDA", "HIP"):
    try:
        prefs.compute_device_type = device
        prefs.get_devices()
        if any(d.type == device for d in prefs.devices):
            scene.cycles.device = "GPU"
            for d in prefs.devices:
                d.use = d.type == device
            print("Baking on", [d.name for d in prefs.devices if d.use])
            break
    except TypeError:
        pass
scene.cycles.max_bounces = 4
scene.cycles.diffuse_bounces = 4
scene.cycles.glossy_bounces = 3
scene.cycles.use_denoising = True
scene.cycles.use_adaptive_sampling = False
scene.cycles.sample_clamp_indirect = 6.0
scene.cycles.samples = CONFIG["samples"]
scene.cycles.seed = 723
scene.render.bake.use_selected_to_active = False
scene.render.bake.target = "IMAGE_TEXTURES"
scene.render.bake.use_clear = True
scene.world = bpy.data.worlds.new('Black box')
scene.world.color = (0.005, 0.008, 0.015)
scene.view_settings.view_transform = 'Standard'

# Linear RGB of painted coatings, alloys, glass and the camera-visible lamp envelopes.
materials = {}
def paint(name, rgb, rough=0.4, metal=0., emission=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.diffuse_color = (*rgb, 1)
    p = m.node_tree.nodes['Principled BSDF'].inputs
    p['Base Color'].default_value = (*rgb, 1)
    p['Metallic'].default_value = metal
    p['Roughness'].default_value = rough
    if emission:
        p['Emission Color'].default_value = (*emission, 1)
        p['Emission Strength'].default_value = 1
    materials[name] = m

paint("Velour", (.425, .019, .036), .86)
paint("Gold", (.95, .565, .212), .203, .96)
paint("Champagne", (.935, .768, .462), .25, .95)
paint("Bronze", (.464, .167, .048), .32, .86)
paint("Espresso", (.032, .012, .008), .30, .56)
paint("Claret", (.138, .006, .012), .28, .45)
paint("Ebony", (.009, .010, .017), .29, .53)
paint("Midnight", (.016, .068, .082), .293, .64)
paint("Blackout", (.004, .003, .008), .81)
paint("Tungsten", (.4, .259, .031), .12, .03, (6.2, 2.65, .83))
paint("Neon", (.3, .12, .04), .18, .12, (2.78, 1.03, .192))
paint("Blue", (.018, .16, .19), .15, .09, (.062, 1.92, 2.56))
paint("Lens", (.9, .6, .22), .12, .12, (14, 5.68, 1.72))
paint("Deck", (.016, .016, .023), .22, .33)

class Batch:
    """Append closed surfaces with shared normals only across rounded edges."""
    def __init__(self):
        self.verts, self.faces, self.shaded, self.uv = [], [], [], []
    def solid(self, rows, around=True, smooth=True, cap=False, uv=False, flip=False):
        n, m = len(rows), len(rows[0])
        k = len(self.verts)
        for row in rows:
            self.verts.extend(to_blender(p) for p in row)
        for j in range(n-1):
            for i in range(m if around else m-1):
                a = k+j*m+i
                b = k+j*m+(i+1)%m
                f = (a,b,b+m,a+m)
                self.faces.append(f[::-1] if flip else f)
                self.shaded.append(smooth)
                if uv:
                    self.uv.extend([(i/(m-1),j/(n-1)),((i+1)/(m-1),j/(n-1)),
                                    ((i+1)/(m-1),(j+1)/(n-1)),(i/(m-1),(j+1)/(n-1))])
        if cap:
            self.faces += [tuple(range(k,k+m))[::-1], tuple(range(k+(n-1)*m,k+n*m))]
            self.shaded.extend([False,False])
    def create(self, name):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts, [], self.faces)
        mesh.polygons.foreach_set("use_smooth", np.asarray(self.shaded, bool))
        if self.uv:
            mesh.uv_layers.new(name="Atlas").data.foreach_set("uv", np.asarray(self.uv, "f").ravel())
        obj = bpy.data.objects.new(name, mesh)
        scene.collection.objects.link(obj)
        mesh.materials.append(materials[name])
        mesh.update()
        return obj

parts = defaultdict(Batch)
lamps = []
def box(mat, xyz, size):
    x,y,z=xyz
    w,h,d=[k*.5 for k in size]
    parts[mat].solid([[(x-w,y-h,c),(x+w,y-h,c),(x+w,y+h,c),(x-w,y+h,c)]
                      for c in (z-d,z+d)], smooth=False, cap=True)

def turned(mat, base, axis, profile, sides):
    p = V(base)
    axis = V(axis).normalized()
    a = axis.orthogonal().normalized()
    b = axis.cross(a)
    dirs = [a*cos(i*tau/sides)+b*sin(i*tau/sides) for i in range(sides)]
    parts[mat].solid([[p+axis*z+u*r for u in dirs] for z,r in profile], cap=True)

def bulb(p, scale=1):
    x,y,z=p
    turned('Bronze', p, (0,0,1), [(0,.049*scale),(.014,.049*scale),(.023,.039*scale)], 12)
    turned('Tungsten', (x,y,z+.018), (0,0,1), [(scale*u,scale*w) for u,w in
           [(0,.030),(.022,.041),(.038,.040),(.053,.029),(.063,.006)]], 12)
    lamps.append([round(x,4),round(y,4),round(z+.065*scale,4),round(.42*scale,4)])

# Pleats with a slow variation in gather, two harmonics and a subtle pooled hem.
# Atlas UV is independent of tiled fabric.
curtain = []
for j in range(37):
    t=j/36
    row=[]
    for i in range(901):
        u = i/900
        x = (u-.5)*10.2
        h = t*5.2
        p = x*15.2 + .42*sin(x*4.25 + .46*t) + .34*cos(7*x) + .52*sin(x*2+t*1.64)
        fold = .116*sin(p) + .027*sin(2*p+.46) + .008*sin(3*p+.88) + .015*cos(1.91*p + h*.79)
        z = -3.35 + fold*(.9+.16*sin(x*2.83+h*.33)) + .095*(1-t)**14 + .027*cos(h*1.17+x)
        row.append((x,h,z))
    curtain.append(row)
parts['Velour'].solid(curtain,around=False,uv=True)

# Rounded, concentric arch extrusions. Outward normal followed by +Z crosses
# along the sweep tangent (running from stage right to stage left).
rx, ry, radius = 4.11, 3.59, .94
coreW, coreH = rx-radius, ry-radius
def circuit(d):
    r=radius+d
    for i in range(9):
        yield (coreW+r,coreH*i/9,1,0)
    for i in range(41):
        t=pi*.5*i/40
        yield (coreW+r*cos(t),coreH+r*sin(t),cos(t),sin(t))
    for i in range(1,24):
        yield (coreW*(1-2*i/24),coreH+r,0,1)
    for i in range(41):
        t=pi*.5*(1+i/40)
        yield (-coreW+r*cos(t),coreH+r*sin(t),cos(t),sin(t))
    for i in reversed(range(9)):
        yield (-(coreW+r),coreH*i/9,-1,0)

def rail(mat,d,z,w,dep=None,flat=False):
    """Circular staff moulding or rebated backing channel."""
    dep=dep or w
    if flat:
        profile=[(-w,-dep),(w,-dep),(w,dep),(-w,dep)]
    else:
        profile=[(w*cos(tau*i/14),dep*sin(tau*i/14)) for i in range(14)]
    parts[mat].solid([[(x+nx*p,y+ny*p,z+q) for p,q in profile] for x,y,nx,ny in circuit(d)],
                     smooth=not flat, flip=True)
def marquee(d,z,pitch,scale):
    r = radius+d
    arc = pi*r*.5
    half = coreW+arc+coreH
    n = round(half/pitch)
    for i in range(-n+1,n):
        v=abs(i)*half/n
        s= -1 if i<0 else 1
        if v<coreW:
            p=(v*s,ry+d,z)
        elif v<coreW+arc:
            a=(v-coreW)/r
            p=((coreW+r*sin(a))*s,coreH+r*cos(a),z)
        else:
            p=((rx+d)*s,half-v,z)
        bulb(p,scale)

# Deep stepped brass surround with inlaid coloured glass and walnut-red enamel.
rail("Bronze",.18,-2.84,.187,.31,True)
rail("Gold",-.015,-2.56,.031)
rail("Neon",.029,-2.544,.011)
rail("Espresso",.161,-2.54,.109,.039,True)
rail("Champagne",.066,-2.49,.017)
rail("Gold",.255,-2.49,.025)
marquee(.159,-2.505,.177,1.16)
rail("Claret",.37,-2.53,.12,.12,True)
rail("Gold",.315,-2.404,.016)
rail("Neon",.355,-2.404,.013)
rail("Gold",.397,-2.405,.016)
rail("Midnight",.60,-2.43,.146,.21,True)
rail("Gold",.455,-2.225,.047)
rail("Blue",.533,-2.216,.016)
rail("Bronze",.615,-2.214,.041)
rail("Blue",.696,-2.216,.016)
rail("Gold",.777,-2.186,.036)
rail("Espresso",.942,-2.24,.155,.218,True)
rail("Champagne",.82,-2.022,.022)
marquee(.927,-2.026,.211,1.18)
rail("Gold",1.046,-2.035,.055)
rail("Neon",1.135,-2.026,.019)
rail("Blackout",1.226,-2.132,.146,.088,True)

# A polished, shallow three-tier riser with recessed strip lighting.
for i in range(3):
    w=8.205
    h=.108
    y=h*(i+.5)
    z=-2.485-.181*i
    box("Ebony",(0,y,z-.7),(w,h,1.4))
    box("Bronze",(0,y+.032,z),(w,.035,.019))
    box("Gold",(0,y+.042,z+.015),(w,.015,.018))
    box("Neon" if i==2 else "Gold",(0,y+.010,z+.004),(w,.007,.01))
    for x in (-w*.334, 0, w*.334):
        box("Bronze",(x,y-.012,z+.003),(.005,.069,.009))

# Wall and ceiling enclosure, fluted wings, front-of-house baffles.
box("Blackout",(0,3.35,-4.0),(16,6.8,.2))
box("Blackout",(0,6.55,1.8),(16,.2,13.7))
box("Blackout",(0,3.35,8.4),(16,6.8,.2))
for s in (-1,1):
    box("Blackout",(s*7.34,3.38,2),(.24,6.82,12.7))
    box("Midnight",(s*6.36,2.86,-2.423),(2.22,5.73,.42))
    for i in range(17):
        x=s*(5.39+i*.112)
        turned(["Bronze","Gold","Ebony","Ebony"][i%4], (x,0,-2.214), (0,1,0),
               [(0,.057),(5.51,.057)],14)
    for j in range(4):
        z=-1.64+j*1.91
        box("Claret",(s*6.12,2.85,z+.932),(.34,5.7,1.86))
        for t in (-.13,0,.13):
            turned('Gold' if t else 'Blue', (s*5.94,0,z+t), (0,1,0),
                   [(0,.042),(5.7,.042)],14)
    # Raked base of each column.
    for y,w,h,d,m in ((.066,1.17,.132,.9,"Ebony"),(.147,1.15,.03,.89,"Gold"),
                      (.19,1.09,.052,.82,"Bronze"),(.232,1.04,.03,.81,"Gold")):
        box(m,(4.72*s,y,-2.383),(w,h,d))
    # Fresnel floor cans. Wound base, yoke, ventilation rings, bezel, glass.
    for i in range(2):
        x = s*(3.66+i*.352)
        z = -2.244-i*.01
        y = .217+i*.206
        turned('Ebony',(x,0,z),(0,1,0),[(0,.158),(.071,.158),(.092,.12)],24)
        for side in (-1,1):
            box('Bronze',(x+side*.125,y*.5,z),(.023,y,.055))
        axis=V((-s*.34, .142+.14*i, 1)).normalized()
        p=V((x,y,z))
        turned("Ebony",p,axis,[(-.143,.099),(-.12,.119),(.117,.119),(.124,.114)],24)
        for d in (-.08,-.053,-.026,.041,.077):
            turned('Bronze',p,axis,[(d,.122),(d+.011,.122)],24)
        turned("Gold",p,axis,[(.101,.127),(.144,.127),(.15,.114)],32)
        turned("Lens",p,axis,[(.149,.096),(.153,.088),(.164,.045)],32)
        lamps.append([*(round(a,4) for a in (p+axis*.169)),1.5])
    # FOH channel rails and recessed ceiling fixtures (seen in the floor).
    for y in (4.49, 5.55, 6.03):
        box('Bronze',(s*3.25,y,7.8),(6.5,.054,.054))
    for z in (-1.38, 1.64, 4.62):
        box("Ebony",(s*3.42,6.156,z),(6.827,.154,.27))
        for i in range(6):
            x=s*(.42+i*1.125)
            turned('Bronze',(x,6.165,z),(0,-1,0),[(0,.14),(.23,.14)],16)
            turned('Tungsten',(x,5.934,z),(0,-1,0),[(0,.104),(.01,.1)],16)

objects = {name: batch.create(name) for name,batch in parts.items()}
print("Studio geometry",sum(len(a.verts) for a in parts.values()),"vertices", flush=True)

# Independent area lights are used only for the static illumination and the
# diffuse receivers. The key lights for the dancers are live in the game.
def fixture(name, xyz, aim, color, power, size, angle=None):
    data = bpy.data.lights.new(name, "SPOT" if angle else "AREA")
    data.color = color
    data.energy = power
    if angle:
        data.spot_size=angle
        data.spot_blend=.89
        data.shadow_soft_size=size
    else:
        data.shape = 'DISK'
        data.size=size
    light=bpy.data.objects.new(name,data)
    light.location=to_blender(xyz)
    light.rotation_euler=(to_blender(aim)-light.location).to_track_quat('-Z','Y').to_euler()
    scene.collection.objects.link(light)

for x in (-3.35, 0, 3.35):
    fixture("Top wash", (x,3.42,-1.53), (x*.96,1.28,-3.42), (1,.54,.33), 128, .143, 1.12)
for x in (-3.45,-1.64,0,1.64,3.45):
    fixture("Uplight", (x,.406,-2.706), (x*.982,1.74,-3.25), (1,.207,.061), 26, .073, 1.02)
for s in (-1,1):
    fixture("Stage rim",(s*3.23,3.35,-1.21), (s*1.98,.42,.12), (.343,.667,1), 104, 1.08)
    fixture("Edge bounce",(s*4.08,1.61,-2.06), (s*2.83,.21,.53), (1,.429,.091), 48, 1.65)
    fixture("Box wash",(s*3.42,4.636,2.75), (s*2.57,.89,-.41), (1,.78,.53), 125, 2.05)
fixture("Softbox",(-1.5,5.81,.18), (0,0,-.3), (1,.801,.678), 156, 2.15)

def export():
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects.values():
        obj.select_set(True)
    bpy.context.view_layer.objects.active=objects["Velour"]
    bpy.ops.export_scene.gltf(filepath=str(OUTPUT/"studio.glb"), use_selection=True,
                              export_format="GLB", export_animations=False,
                              export_materials='EXPORT',export_extras=False)
    (OUTPUT/"bulbs.json").write_text(json.dumps(lamps, separators=(',',':'))+'\n')

def select(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active=obj

def preview():
    bpy.ops.object.camera_add()
    cam=bpy.context.object
    scene.camera=cam
    cam.location = to_blender((0,1.8,7.3))
    cam.rotation_euler = (to_blender((0,1.15,0))-cam.location).to_track_quat('-Z','Y').to_euler()
    scene.render.resolution_x=1440
    scene.render.resolution_y=810
    scene.render.resolution_percentage=100
    cam.data.lens=29.42
    scene.cycles.samples=12
    scene.render.filepath=str(OUTPUT/"check.jpg")
    scene.render.image_settings.file_format='JPEG'
    scene.view_settings.view_transform='AgX'
    bpy.ops.render.render(write_still=True)
    scene.cycles.samples=CONFIG["samples"]
    scene.view_settings.view_transform='Standard'

def atlas(obj, name, w, h):
    select(obj)
    m=obj.data.materials[0]
    image=bpy.data.images.new(name, width=w, height=h, float_buffer=True)
    image.colorspace_settings.name="Non-Color"
    target=m.node_tree.nodes.new("ShaderNodeTexImage")
    target.image=image
    m.node_tree.nodes.active=target
    result=bpy.ops.object.bake(type="DIFFUSE",pass_filter={"DIRECT","INDIRECT"}, margin=4)
    if 'FINISHED' not in result:
        raise RuntimeError("No "+name)
    image.filepath_raw=str(MASTER/(name+".exr"))
    image.file_format='OPEN_EXR'
    image.save()
    pixels=np.empty(w*h*4,dtype=np.float32)
    image.pixels.foreach_get(pixels)
    rgba=pixels.reshape(-1,4)
    peak=float(rgba[:,:3].max())
    if not np.isfinite(rgba).all() or peak<=0:
        raise ValueError(name+" bad samples")
    print(name,"peak",peak,"quartiles",np.percentile(rgba[:,:3],[0,25,50,75,95,99]),flush=True)
    rgba[:,:3]/=peak
    rgba[:,3]=1
    image.pixels.foreach_set(pixels)
    image.filepath_raw=str(OUTPUT/(name+".png"))
    image.file_format='PNG'
    image.save()
    m.node_tree.nodes.remove(target)
    bpy.data.images.remove(image)
    return peak

def panorama():
    bpy.ops.object.camera_add()
    cam=bpy.context.object
    scene.camera=cam
    cam.location=to_blender((0,1.20,0))
    cam.rotation_euler=(pi/2,0,0)
    cam.data.type='PANO'
    cam.data.panorama_type='EQUIRECTANGULAR'
    scene.render.resolution_x=2048
    scene.render.resolution_y=1024
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='HDR'
    scene.render.filepath=str(OUTPUT/"studio.hdr")
    bpy.ops.render.render(write_still=True)

args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['export','curtain','floor','probes','pano']
if 'export' in args:
    export()
bpy.ops.mesh.primitive_plane_add(size=1, location=(0,0,0))
floor=bpy.context.object
floor.scale=(CONFIG['atlas'][2],CONFIG['atlas'][3],1)
floor.data.materials.append(materials['Deck'])
if 'preview' in args:
    preview()
if "probes" in args:
    capture=runpy.run_path(str(HERE.parent/"kit"/"probes.py"))["capture"]
    capture(CONFIG,OUTPUT/"probes.bin")
if "curtain" in args:
    CONFIG['velourRange']=atlas(objects['Velour'],"velour",*CONFIG['velourResolution'])
if 'floor' in args:
    CONFIG['range']=atlas(floor,"light",CONFIG["resolution"],CONFIG["resolution"])
if 'pano' in args:
    panorama()
if set(['curtain','floor','probes']).issubset(args):
    files=[HERE/'studio.py', HERE/'studio.json', HERE.parent/'kit'/'probes.py']
    CONFIG['sourceSHA256']={f.name: hashlib.sha256(f.read_bytes()).hexdigest() for f in files}
    (OUTPUT/"grid.json").write_text(json.dumps(CONFIG,indent=2)+"\n")
