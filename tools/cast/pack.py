"""Fit a measured Mixamo performance to a moving plinth and pack its PBR costume."""
import io
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter


def fit(doc, buf, raw, name):
    anim, = doc['animations']
    def values(idx):
        a = doc['accessors'][idx]
        b = doc['bufferViews'][a['bufferView']]
        assert a['componentType'] == 5126 and 'byteStride' not in b
        offset = b.get('byteOffset', 0) + a.get('byteOffset', 0)
        dim = {'SCALAR':1, 'VEC3':3, 'VEC4':4}[a['type']]
        return np.frombuffer(buf, dtype='<f4', count=a['count']*dim, offset=offset).reshape((-1,dim))

    # Measurements start at t=0, while a Blender take may start at frame 1.
    # Read the actual hip timeline before normalizing sampler times below.
    hip, = [anim['samplers'][ch['sampler']] for ch in anim['channels']
            if ch['target']['path'] == 'translation'
            and doc['nodes'][ch['target']['node']]['name'].endswith('Hips')]
    times = values(hip['input'])[:, 0]
    first = round(float(times[0]) * 30)
    track = values(hip['output'])
    frames = raw['frames'][first:first + len(times)]
    if (first < 0 or len(frames) != len(times) or len(track) != len(times)
            or not np.allclose(times * 30, first + np.arange(len(times)), atol=1e-4)):
        raise ValueError(f'{name}: expected matching 30 fps hip keys and pose measurements')
    boxes = np.array([frame['box'] for frame in frames])
    hips = np.array([frame['bones'][0] for frame in frames])
    head = np.array([frame['bones'][1] for frame in frames])
    correction = np.zeros_like(hips)
    phase = np.linspace(0, 1, len(hips))
    for axis in (0, 2):
        motion = hips[:, axis]
        travel = (motion[-1] - motion[0]) * phase
        drift = motion - travel
        if np.ptp(drift) > 0.44:
            # Remove multi-step travel, preserving fast hip swings.
            r = np.arange(-30, 31)
            smooth = np.exp(-0.5 * (r / 10.0) ** 2)
            slow = np.convolve(np.pad(drift[:-1], 30, mode='wrap'),
                               smooth / smooth.sum(), mode='valid')
            travel += np.append(slow, slow[0])
        else:
            travel += (drift.min()+drift.max()) * .5
        correction[:, axis] = -travel
    # The calibrated skin, including shoe thickness, determines support.
    # Keep airborne segments of jumping jacks.
    floor = boxes[:, 2]
    if name == 'guard':
        ground = np.quantile(floor, .35)
        correction[:, 1] = .001 - np.minimum(floor, ground + .012)
    else:
        correction[:, 1] = .001 - floor
    correction[-1] = correction[0] + hips[0] - hips[-1]
    # Scale to a consistent head height, retaining outstretched hands.
    scale = 1.83 / np.max(boxes[:, 3] - floor)
    if name in ('swat','mutant','guard'):
        scale = min(2.06 / np.max(boxes[:, 3] + correction[:, 1]),
                    1.60 / np.max(head[:, 1] + correction[:, 1]))
    scene = doc['scenes'][doc['scene']]
    doc['nodes'].append(dict(name='Performer', scale=[float(scale)]*3, children=scene['nodes']))
    scene['nodes'] = [len(doc['nodes'])-1]
    for index in {s['input'] for s in anim['samplers']}:
        times = values(index)
        times[:] -= times[0,0]
        doc['accessors'][index].update(min=[float(times.min())],max=[float(times.max())])
    track[:] += correction @ np.array(raw['inv']).reshape(4,4)[:3,:3]
    track[-1] = track[0]
    boxes += np.repeat(correction,2,axis=1)
    stats = {
        'id':name, 'clip':anim['name'], 'duration':(len(hips)-1)/30, 'bones':len(doc['skins'][0]['joints']),
        'triangles':sum(doc['accessors'][p['indices']]['count']//3 for m in doc['meshes'] for p in m['primitives']),
        'headPeak':np.max(head[:,1]+correction[:,1])*scale,
        'height':boxes[:,3].max()*scale,
        'hipRadius':np.max(np.abs((hips+correction)[:,[0,2]]))*scale,
        'minY':boxes[:,2].min()*scale, 'maxMinY':boxes[:,2].max()*scale,
    }
    return {k:(round(v,5) if isinstance(v,float) else v) for k,v in stats.items()}


def pack(src, dest):
    name = src.name
    glb = (src/'rig.glb').read_bytes()
    end = 20 + struct.unpack_from('<I', glb, 12)[0]
    doc = json.loads(glb[20:end])
    buf = bytearray(glb[end+8:])
    stats = fit(doc, buf, json.loads((src/'bounds.json').read_text()), name)
    doc.update(images=[], textures=[])
    stats['maps']=[]
    channels = json.loads((src/'materials.json').read_text())

    def image(im, title, png=False, quality=94):
        tmp = io.BytesIO()
        if png:
            im.save(tmp,'PNG')
        else:
            im.convert('RGB').save(tmp,'JPEG',quality=quality,subsampling=0)
        data = tmp.getvalue()
        doc['images'].append(dict(bufferView=len(doc['bufferViews']),name=title,
                                  mimeType='image/png' if png else 'image/jpeg'))
        doc['bufferViews'].append(dict(buffer=0, byteOffset=len(buf), byteLength=len(data)))
        buf.extend(data)
        buf.extend(b'\0' * (-len(buf)%4))
        doc['textures'].append(dict(source=len(doc['images'])-1))
        return dict(index=len(doc['textures'])-1)

    for i, m in enumerate(doc['materials']):
        label=m['name']
        c=channels[label]
        m.clear()
        m.update(name=label)
        if label=='Lens_MAT':
            # Polarised visor, a weakly ribbed hard coat over a blue tint.
            u,v = np.meshgrid(np.arange(1024)/1024,np.arange(1024)/1024)
            layer = np.clip(27+16*v+9*np.cos((u+v)*8), 0, 255).astype('uint8')
            base = Image.fromarray(np.stack([layer,layer+60,layer+84],-1))
            m.update(alphaMode='BLEND', doubleSided=True)
        else:
            base = Image.open(src/c['Base Color'])
        if 'Alpha' in c:
            m.update(alphaMode='MASK', alphaCutoff=.42, doubleSided=True)
            # A shared RGBA decal already carries opacity in its alpha channel.
            if c['Alpha'] != c['Base Color'] or 'A' not in base.getbands():
                mask = Image.open(src/c['Alpha']).convert('L')
                if mask.size != base.size:
                    raise ValueError(f'{label}: opacity mask dimensions do not match base color')
                base = base.convert('RGB')
                base.putalpha(mask)
        pbr = dict(baseColorTexture=image(base,label+' color','Alpha' in c),metallicFactor=0)
        if label=='Lens_MAT':
            pbr['baseColorFactor'] = [1,1,1,.32]
        if 'Color' in c:
            normal = Image.open(src/c['Color']).convert('RGB')
        else:
            detail=np.asarray(base.convert('L').filter(ImageFilter.GaussianBlur(1)),dtype='float32')/255
            dy,dx=np.gradient(detail)
            normal=Image.fromarray(np.clip(np.stack([128-60*dx,128+60*dy,254-12*(dx*dx+dy*dy)],-1),
                                           0,255).astype('uint8'))
        m['normalTexture']=image(normal,label+' tangent',quality=96)
        if 'Roughness' in c:
            assert 'gloss' in c['Roughness'].lower()
            rough = Image.open(src/c['Roughness']).convert('L').point(lambda x: 220-.65*x)
        elif 'Specular IOR Level' in c:
            shiny = Image.open(src/c['Specular IOR Level']).convert('L')
            rough = shiny.point(lambda x: 198-.55*x)
        elif label=='Lens_MAT':
            rough = base.convert('L').point(lambda x: 28+x*.23)
        else:
            # No measured roughness for the mutant or facial decals.
            # Derive fitted variation from their painted surface and bump.
            gray = base.convert('L')
            grain = normal.getchannel(2)
            rough = Image.blend(gray.point(lambda x: 180-.36*x),
                                grain.point(lambda x: 240-.45*x), .24)
        zero=Image.new('L',base.size,0)
        assert rough.size==base.size==normal.size and min(base.size)>=1024
        assert rough.getextrema()[1] > rough.getextrema()[0]
        packed=Image.merge('RGB',(zero,rough,zero))
        pbr['metallicRoughnessTexture']=image(packed,label+' roughness',quality=94)
        m['pbrMetallicRoughness']=pbr
        if 'Emission Color' in c:
            emission = Image.open(src/c['Emission Color'])
            m['emissiveTexture']=image(emission,label+' lamps')
            m['emissiveFactor']=[1,1,1]
        stats['maps'].append([label,base.width,base.height,rough.getextrema()])
    doc['buffers'][0]['byteLength']=len(buf)
    data=json.dumps(doc, separators=(',',':')).encode('utf-8')
    data+=b' ' * (-len(data)%4)
    out=dest / (name+'.glb')
    with out.with_suffix('.part').open('wb') as f:
        f.write(struct.pack('<4sIII4s', b'glTF',2,28+len(data)+len(buf),len(data),b'JSON'))
        f.write(data)
        f.write(struct.pack('<I4s',len(buf),b'BIN\0'))
        f.write(buf)
    out.with_suffix('.part').replace(out)
    print(stats,flush=True)
    (src/'stats.json').write_text(json.dumps(stats,indent=2))

if __name__=='__main__':
    output=Path(sys.argv[1])
    output.mkdir(exist_ok=True,parents=True)
    for source in sys.argv[2:]:
        pack(Path(source), output)
