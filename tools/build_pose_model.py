"""Packs Google's own pose models into the bundle that MediaPipe Tasks expects.

Usage: python3 tools/build_pose_model.py PACKAGE_DIR
PACKAGE_DIR is the unpacked npm package @mediapipe/pose (Google, Apache-2.0).
The weights are untouched. Only the input scaling is written down as metadata,
which the newer runtime reads instead of assuming. Needs `pip install mediapipe`.
"""
import os
import re
import sys
import zipfile

import flatbuffers
from mediapipe.tasks.metadata import metadata_schema_py_generated as M
from mediapipe.tasks.metadata import schema_py_generated as T

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'models', 'pose_lite.task')


def with_scaling(model, mean, std, outputs):
    t = M.TensorMetadataT()
    t.name = 'image'
    t.content = M.ContentT()
    t.content.contentProperties = M.ImagePropertiesT()
    t.content.contentProperties.colorSpace = M.ColorSpaceType.RGB
    t.content.contentPropertiesType = M.ContentProperties.ImageProperties
    p = M.ProcessUnitT()
    p.optionsType = M.ProcessUnitOptions.NormalizationOptions
    p.options = M.NormalizationOptionsT()
    p.options.mean, p.options.std = [mean], [std]
    t.processUnits = [p]
    s = M.StatsT()
    s.max, s.min = [(255 - mean) / std], [(0 - mean) / std]
    t.stats = s
    outs = []
    for i in range(outputs):
        o = M.TensorMetadataT()
        o.name = f'output_{i}'
        outs.append(o)
    g = M.SubGraphMetadataT()
    g.inputTensorMetadata, g.outputTensorMetadata = [t], outs
    m = M.ModelMetadataT()
    m.name = 'pose'
    m.subgraphMetadata = [g]
    b = flatbuffers.Builder(0)
    b.Finish(m.Pack(b), b'M001')
    net = T.ModelT.InitFromObj(T.Model.GetRootAsModel(bytearray(model), 0))
    buf = T.BufferT()
    buf.data = bytearray(b.Output())
    net.buffers.append(buf)
    entry = T.MetadataT()
    entry.name, entry.buffer = 'TFLITE_METADATA', len(net.buffers) - 1
    net.metadata = [x for x in (net.metadata or []) if x.name not in (b'TFLITE_METADATA', 'TFLITE_METADATA')] + [entry]
    f = flatbuffers.Builder(len(model) + 4096)
    f.Finish(net.Pack(f), b'TFL3')
    return bytes(f.Output())


loader = open(os.path.join(SRC, 'pose_solution_packed_assets_loader.js')).read()
a, b = map(int, re.search(r'pose_detection\.tflite", "start": (\d+), "end": (\d+)', loader).groups())
detector = open(os.path.join(SRC, 'pose_solution_packed_assets.data'), 'rb').read()[a:b]
landmarks = open(os.path.join(SRC, 'pose_landmark_lite.tflite'), 'rb').read()
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_STORED) as z:
    for name, data in (('pose_detector.tflite', with_scaling(detector, 127.5, 127.5, 2)), ('pose_landmarks_detector.tflite', with_scaling(landmarks, 0.0, 255.0, 5))):
        i = zipfile.ZipInfo(name, (2023, 1, 1, 0, 0, 0))
        z.writestr(i, data)
print('wrote', os.path.getsize(OUT), 'bytes')
