import os; ROOTP=(os.environ.get('ROOT') or os.path.abspath(__file__+'/../../../..'))+'/'
# Looks fidelity r4: Lab of floor / wall face / wall rim patches, concept vs game at the concept's hero scale (`ref` shots of
# floors_geometry/shots.js), plus whole-frame content stats. python3 tools/measure/fidelity/looks_r4.py [--crops]
import sys,json,numpy as np
from PIL import Image
sys.path.insert(0,__file__.rsplit('/',1)[0]); from labc import *
REF=ROOTP+'study/refs/'; SH=os.environ.get('SHOTS',ROOTP+'frames/fidelity_r4/shots/').rstrip('/')+'/'; OUT=os.environ.get('BOXES_OUT',ROOTP+'frames/fidelity_r4/boxes/')
# GAME_BOXES=<json file>: the game's frames and boxes in place of the ones below (the r4 frames' boxes, which a later floor plan moves)
BOXES={
 'redbrick':{'ref':(REF+'ref_floor_redbrick.png',{
    'floor':[(100,640,250,700),(1090,545,1240,590),(530,470,690,525),(1200,520,1300,555)],
    'wall':[(640,355,700,385),(450,365,500,395),(1430,410,1470,450),(1190,370,1250,395)],
    'rim':[(20,600,60,660),(1150,660,1300,690),(260,665,330,690)]}),
  'game':{'redbrick_s7349273_f1_ref.png':{
    'floor':[(1000,500,1140,560),(820,610,1000,660),(350,110,600,170),(1310,520,1450,580)],
    'wall':[(860,350,950,385),(1150,360,1250,400),(1560,370,1640,400),(260,300,330,340)],
    'rim':[(140,570,300,585),(830,685,1090,700),(1500,690,1600,700),(430,255,550,272)]}}},
 'glacier':{'ref':(REF+'ref_floor_glacier.png',{
    'floor':[(560,640,660,700),(760,600,840,680),(1000,560,1080,640),(520,470,640,520)],
    'wall':[(440,400,560,440),(150,540,210,580),(1080,520,1130,550),(830,360,870,400)],
    'rim':[(430,690,520,730),(740,725,880,755),(1150,700,1260,740)]}),
  'game':{'glacier_s8064031_f1_ref.png':{
    'floor':[(600,560,760,640),(1350,610,1600,650),(250,480,400,540),(800,620,940,700)],
    'wall':[(830,310,960,350),(1240,850,1400,880),(470,370,600,410),(1580,420,1720,445)],
    'rim':[(600,725,900,740),(1060,660,1460,672),(210,620,330,640),(1040,890,1200,905)]}}}}
if os.environ.get('GAME_BOXES'):
  for look,g in json.load(open(os.environ['GAME_BOXES'])).items(): BOXES[look]['game']={n:{k:[tuple(b) for b in v] for k,v in bx.items()} for n,bx in g.items()}
def stats(a):
  L,C,H=LCH(a); A=lab(a); p=lambda v:[round(float(x),1) for x in np.percentile(v,[10,50,90])]
  g=np.abs(np.diff(L.reshape(-1)))  # crude
  return dict(L=p(L),C=p(C),a=round(float(np.median(A[1])),1),b=round(float(np.median(A[2])),1),Lsd=round(float(L.std()),1))
def patch(path,boxes):
  im=load(path); return np.concatenate([im[y0:y1,x0:x1].reshape(-1,3) for x0,y0,x1,y1 in boxes])
def texture(path,boxes):
  im=load(path); L=lab(im)[0]; e=[]
  for x0,y0,x1,y1 in boxes:
    q=L[y0:y1,x0:x1]; e.append(float(np.mean(np.abs(np.diff(q,axis=0)))+np.mean(np.abs(np.diff(q,axis=1)))))
  return round(float(np.mean(e)),2)
def content(path,bg_L=8):
  a=load(path).reshape(-1,3); L,C,H=LCH(a); m=L>bg_L; L,C,H=L[m],C[m],H[m]
  return dict(share=round(float(m.mean()),3),L=[round(float(x),1) for x in np.percentile(L,[10,25,50,75,90])],dark=round(float((L<20).mean()),3),
    warm=round(float(((H<90)|(H>330))[C>25].size and (((H<90)|(H>330))&(C>25)).mean()),3),cold=round(float(((H>180)&(H<300)&(C>8)).mean()),3),
    hot=round(float(((L>70)&(C>40)).mean()),4))
if __name__=='__main__':
  res={}
  for look,d in BOXES.items():
    rp,rb=d['ref']; res[look]={'ref':{k:stats(patch(rp,v))|{'tex':texture(rp,v)} for k,v in rb.items()}}
    for gname,gb in d['game'].items(): res[look]['game']={k:stats(patch(SH+gname,v))|{'tex':texture(SH+gname,v)} for k,v in gb.items()}
    if '--crops' in sys.argv:
      os.makedirs(OUT,exist_ok=True)
      for tag,(p,bx) in (('ref',(rp,rb)),('game',(SH+list(d['game'])[0],list(d['game'].values())[0]))):
        im=Image.open(p).convert('RGB'); tiles=[im.crop(b).resize((160,60),Image.NEAREST) for k in bx for b in bx[k]]
        sheet=Image.new('RGB',(160*4+12,60*3+8),(255,0,255))
        for i,t in enumerate(tiles): sheet.paste(t,((i%4)*164,(i//4)*64))
        sheet.save(OUT+f'{look}_{tag}.png')
  for look in res:
    for side in ('ref','game'):
      for k,v in res[look][side].items(): print(look,side,k,json.dumps(v))
  print('content (L>8):')
  print('ref redbrick',content(REF+'ref_floor_redbrick.png')); print('ref glacier',content(REF+'ref_floor_glacier.png'))
  for f in sorted(os.listdir(SH)):
    if f.endswith('_ref.png') or f.endswith('_wide.png'): print(f[:-4],content(SH+f))
def pools(path,bg_L=8,r=48):
  # light pools: lit-floor value at the scale of a lamp's pool, masked to content; spread p90-p10 and the share of content in deep shade
  from PIL import ImageFilter
  a=load(path); L=lab(a)[0]; m=(L>bg_L).astype(float)
  def bl(q):
    c=np.cumsum(np.cumsum(np.pad(q,((r+1,r),(r+1,r))),0),1); k=2*r+1
    return (c[k:,k:]-c[:-k,k:]-c[k:,:-k]+c[:-k,:-k])/(k*k)
  num=bl(L*m); den=bl(m); ok=(den>0.6)&(m>0); v=(num/np.maximum(den,1e-3))[ok]
  return dict(p10=round(float(np.percentile(v,10)),1),p90=round(float(np.percentile(v,90)),1),spread=round(float(np.percentile(v,90)-np.percentile(v,10)),1),shade=round(float((v<18).mean()),3))
if __name__=='__main__' and '--pools' in sys.argv:
  print('pools ref redbrick',pools(REF+'ref_floor_redbrick.png')); print('pools ref glacier',pools(REF+'ref_floor_glacier.png'))
  for f in sorted(os.listdir(SH)):
    if f.endswith('_ref.png'): print('pools',f[:-4],pools(SH+f))
