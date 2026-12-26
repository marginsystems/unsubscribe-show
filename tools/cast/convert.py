"""Read a WITH SKIN FBX take from the same Mixamo character. Blender 4.4 background."""
import json
import sys
from pathlib import Path

import bpy


def export(source, target):
    source = Path(source).resolve()
    target = Path(target).resolve() / source.stem.split('-')[0]
    target.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(source), use_image_search=False,
                             automatic_bone_orientation=False, use_anim=True)
    scene = bpy.context.scene
    rig, = [o for o in scene.objects if o.type == "ARMATURE"]
    take = rig.animation_data.action
    assert len(bpy.data.actions) == 1 and scene.render.fps == 30
    assert rig.data.bones[0].name.endswith("Hips")
    take.name = source.stem.split('-')[1]
    mesh_objs = [o for o in scene.objects if o.type == 'MESH']
    print('Start', target.name, len(rig.data.bones), take.frame_range[:], flush=True)
    images = {}
    materials = {}
    canonical = {}
    for m in bpy.data.materials:
        channels = {}
        for n in m.node_tree.nodes:
            if n.type != 'TEX_IMAGE' or not n.image:
                continue
            image = n.image
            if image.name not in images:
                filename = Path(image.filepath).name
                if image.packed_file:
                    (target / filename).write_bytes(image.packed_file.data)
                else:
                    raise RuntimeError('Missing embedded texture ' + filename)
                images[image.name] = filename
            for socket in n.outputs:
                for link in socket.links:
                    channels[link.to_socket.name] = images[image.name]
        materials[m.name] = channels
        if channels:
            canonical.setdefault(json.dumps(channels,sort_keys=True), m)
        m.node_tree.nodes.clear()
        m.use_nodes = False
        m.diffuse_color = (1,1,1,1)
    (target / 'materials.json').write_text(json.dumps(materials, indent=2))
    bpy.ops.object.select_all(action='DESELECT')
    for o in mesh_objs:
        assert o.find_armature() == rig, o.name
        for i,m in enumerate(o.data.materials):
            if materials[m.name]:
                o.data.materials[i] = canonical[json.dumps(materials[m.name],sort_keys=True)]
        uvs = o.data.uv_layers
        assert len(uvs), o.name
        print(o.name, len(uvs), uvs.active_index, [mat.name for mat in o.data.materials])
        # Mixamo exports duplicate mapping sets on some costumes.
        while len(uvs)>1:
            uvs.remove(uvs[-1] if uvs.active_index != len(uvs)-1 else uvs[0])
        uvs[0].name = 'UVMap'
        o.select_set(True)
    bpy.context.view_layer.objects.active = mesh_objs[0]
    if len(mesh_objs)>1:
        bpy.ops.object.join()
    mesh_objs[0].name = 'Costume'
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.export_scene.gltf(filepath=str(target/'rig.glb'), export_format='GLB',
                              use_selection=True, export_animations=True,
                              export_animation_mode="ACTIONS",
                              export_frame_range=False, export_tangents=True,
                              export_force_sampling=True, export_rest_position_armature=True)
    print('Exported', target.name, flush=True)


dest, *files = sys.argv[sys.argv.index('--')+1:]
for f in files:
    export(f, dest)
