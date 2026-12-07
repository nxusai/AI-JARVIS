import sys, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
src,out=sys.argv[1],sys.argv[2]
F='/tmp/claude-0/s/658492208400/scratchpad/fnt/Cinzel.ttf'
ok=os.path.exists(F) and os.path.getsize(F)>50000
def font(sz,bold=True):
    if ok:
        f=ImageFont.truetype(F,sz)
        try: f.set_variation_by_axes([800 if bold else 500])
        except Exception: pass
        return f
    return ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf',sz)
W,H=1080,1350
im=Image.open(src).convert('RGB').resize((W,H),Image.LANCZOS)
# oscurecer arriba y abajo para que el texto se lea
ov=Image.new('L',(W,H),0); d=ImageDraw.Draw(ov)
for y in range(H):
    a=0
    if y<430: a=int(215*(1-y/430)**0.8)
    if y>1040: a=int(235*((y-1040)/310)**0.9)
    d.line([(0,y),(W,y)],fill=a)
im=Image.composite(Image.new('RGB',(W,H),(6,6,14)),im,ov)
def text(t,y,sz,fill,sp=0,bold=True,shadow=True):
    f=font(sz,bold); dr=ImageDraw.Draw(im)
    w=sum(dr.textlength(c,font=f) for c in t)+sp*(len(t)-1); x=(W-w)/2
    if shadow:
        sh=Image.new('RGBA',(W,H),(0,0,0,0)); ds=ImageDraw.Draw(sh); xx=x
        for c in t: ds.text((xx,y+4),c,font=f,fill=(0,0,0,220)); xx+=ds.textlength(c,font=f)+sp
        sh=sh.filter(ImageFilter.GaussianBlur(6)); im.paste(sh,(0,0),sh)
    dr=ImageDraw.Draw(im); xx=x
    for c in t: dr.text((xx,y),c,font=f,fill=fill); xx+=dr.textlength(c,font=f)+sp
GOLD=(232,190,104); WH=(245,240,228)
text('AURELIUS',58,58,GOLD,sp=14)
ImageDraw.Draw(im).line([(390,140),(690,140)],fill=GOLD,width=2)
text('REAPERTURA',158,30,WH,sp=12,bold=False)
text('FALTAN',224,54,WH,sp=10)
text('4 DÍAS',284,120,GOLD,sp=6)
text('VIERNES 11 DE DICIEMBRE · 5:00 PM',1150,38,WH,sp=3)
ImageDraw.Draw(im).line([(340,1212),(740,1212)],fill=GOLD,width=2)
text('CONQUISTANDO EL COME TODO',1230,34,GOLD,sp=5)
text('PLAZA PASAJE ALLENDE · COACALCO',1290,22,WH,sp=4,bold=False)
im.save(out,quality=95)
