"""Run under Blender's Python on its own blank scene:
blender -b --factory-startup --python-exit-code 1 -P tools/check_glb.py
"""
from pathlib import Path
import bpy,math
root=Path(__file__).resolve().parents[1]
path=root/'assets/Nuomi-Rig.glb'
assert bpy.app.background,'Use a clean background Blender instance.'
# A separate, empty scene keeps this diagnostic isolated from the startup scene.
scene=bpy.data.scenes.new('Rig inspection')
bpy.context.window.scene=scene
args={'filepath':str(path)}
if 'disable_bone_shape' in bpy.ops.import_scene.gltf.get_rna_type().properties:
    args['disable_bone_shape']=True
assert bpy.ops.import_scene.gltf(**args)=={'FINISHED'}
rigs=[o for o in scene.objects if o.type=='ARMATURE']
# Some Blender builds add a separate Icosphere to visualize bones.
# Only the skinned mesh children are components of the exported model.
parts=[o for o in scene.objects if o.type=='MESH' and o.parent in rigs]
assert len(rigs)==1 and len(rigs[0].data.bones)==21
assert len(parts)==15,len(parts)
assert sum(o.data.shape_keys is not None for o in parts)==2
assert all(len(o.vertex_groups)==21 for o in parts)
assert all(any(m.type=='ARMATURE' and m.object==rigs[0] for m in o.modifiers) for o in parts)
assert all(o.data.color_attributes for o in parts)
for part in ['ear','cheek','back','paw','tail']:
    assert any(a.name.startswith(part) for a in bpy.data.actions),part
scene.frame_set(1)
for p in parts:
    assert all(math.isfinite(x) and x<2 for x in p.dimensions)
print('PASS: Blender',bpy.app.version_string, '21 joints, 2 eyelid keys, 5 clips,',len(parts),'coloured skinned parts.')
print('Actions:', [a.name for a in bpy.data.actions])
