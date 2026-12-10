# Junta las fotos recortadas en 4 hojas (2x2) sobre fondo oscuro para mejorarlas en Higgsfield, y guarda dónde quedó cada una.
from PIL import Image
import json
F='/home/user/AI-JARVIS/aurelius/menu/fotos/'
H={'h1':['papas','burger','alitas','tacos'],'h2':['quesadilla','flautas','pozole','tarro'],'h3':['cantarito','mango-habanero','tamarindo','gladiadora'],'h4':['chelada','michelada','batido']}
CW,CH,P=1200,800,50; pos={}
for h,ns in H.items():
    c=Image.new('RGB',(CW*2,CH*2),(20,22,11))
    for i,n in enumerate(ns):
        im=Image.open(F+n+'.png').convert('RGBA'); s=min((CW-2*P)/im.width,(CH-2*P)/im.height)
        im=im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS)
        x=(i%2)*CW+(CW-im.width)//2; y=(i//2)*CH+(CH-im.height)//2
        c.paste(im,(x,y),im); pos[n]=[h,x,y,im.width,im.height]
    c.save(h+'.jpg',quality=96)
json.dump(pos,open('pos.json','w'))
