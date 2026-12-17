import os; ROOTP=(os.environ.get('ROOT') or os.path.abspath(__file__+'/../../../..'))+'/'
# Every game frame of floors_geometry/shots.js beside the look's concept at the same hero scale (concept hero 61 px brick, 82 glacier;
# game hero at zoom z is SIZES.hero*z): the concept is scaled so its hero matches the frame's, cut to the frame's size around the
# concept's middle hall. Half size output. python3 tools/measure/fidelity/looks_pairs_r4.py
import json
from PIL import Image
SH=ROOTP+'frames/fidelity_r4/shots/'; OUT=ROOTP+'frames/fidelity_r4/pairs_all/'; os.makedirs(OUT,exist_ok=True)
REF={'redbrick':('study/refs/ref_floor_redbrick.png',61),'glacier':('study/refs/ref_floor_glacier.png',82)}
HERO_VIEW=82  # game hero height in view px at zoom 1 (shots.js REF_ZOOM: 0.75 brick, 1 glacier make it the concept's)
ZOOM={'wide':0.5,'ref':None,'play_hall':1,'play_chamber':1,'play_spawn':1}
REFZ={'redbrick':0.75,'glacier':1}
for f in sorted(os.listdir(SH)):
  if not f.endswith('.png'): continue
  look=f.split('_')[0]; kind=f[:-4].split('_',3)[3] if f.count('_')>=3 else ''
  z=ZOOM.get(kind) or REFZ[look]; rp,rh=REF[look]
  k=HERO_VIEW*z/rh; r=Image.open(ROOTP+rp).convert('RGB'); r=r.resize((round(r.width*k),round(r.height*k)),Image.LANCZOS)
  g=Image.open(SH+f).convert('RGB'); W,H=g.size
  cx,cy=r.width//2,r.height//2; box=(cx-W//2,cy-H//2,cx+W//2,cy+H//2)
  canvas=Image.new('RGB',(W,H)); canvas.paste(r,(-box[0],-box[1]))
  out=Image.new('RGB',(W*2+8,H),(255,0,255)); out.paste(canvas,(0,0)); out.paste(g,(W+8,0))
  out.resize((out.width//2,out.height//2),Image.LANCZOS).save(OUT+f)
print(len(os.listdir(OUT)),'pairs →',OUT)
