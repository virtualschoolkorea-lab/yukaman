# 카드 한눈에 보기: python sheet.py <카드 폴더> <저장 파일> <글id> [글id …]
import os, sys, re
from PIL import Image
d, out, ids = sys.argv[1], sys.argv[2], sys.argv[3:]
fs = []
for i in ids:
    got = sorted([f for f in os.listdir(d) if re.match(re.escape(i) + r'-\d+\.webp$', f)], key=lambda f: int(f.rsplit('-', 1)[1].split('.')[0]))
    fs += got
cols = 7; W, H = 270, 338
rows = (len(fs) + cols - 1) // cols
s = Image.new('RGB', (cols * (W + 8) + 8, rows * (H + 8) + 8), '#b8bfcc')
for k, f in enumerate(fs):
    s.paste(Image.open(os.path.join(d, f)).convert('RGB').resize((W, H), Image.LANCZOS), (8 + (k % cols) * (W + 8), 8 + (k // cols) * (H + 8)))
s.save(out, quality=88)
print(len(fs))
