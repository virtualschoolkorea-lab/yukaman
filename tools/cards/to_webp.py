import os, sys
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
for f in sorted(os.listdir(src)):
    if f.endswith('.png'):
        Image.open(os.path.join(src, f)).convert('RGB').save(os.path.join(out, f[:-4] + '.webp'), 'WEBP', quality=86)
        os.remove(os.path.join(src, f))
