import json
P='/tmp/claude-0/s/658492208400/scratchpad/karaoke/proxy/k%s.json'
def W(src,a,t0,lo,hi,fix=None):
  d=json.load(open(P%src));out=[]
  for w in d['words']:
    if w['type']!='word' or not(lo<=w['start']<hi) or w['text'].startswith('['): continue
    tx=w['text'].strip('"').rstrip('.,"')
    out.append([round(t0+w['start']-a,2),round(t0+w['end']-a,2),tx])
  if fix:
    for i,f in fix.items(): out[i][2]=f
  return out
def tl(v): return json.load(open(f'{v}/tl.json'))
C={}
# ---------- V1 ----------
T=tl('v1');cut=[x['t0'] for x in T];D=T[-1]['t1']
C['v1']=dict(dur=D,cuts=cut,cta=T[-1]['t0'],
 punch=[0.55,1.25,3.86,6.78,13.28,15.6,20.4,21.3,22.9],shake=[13.28,15.6,20.4],
 badge=[2.3,T[-1]['t0']],
 txt=[
  dict(t=[0.12,2.15],y=300,s=84,k='w',x='CUANDO TE DAN EL MICRÓFONO'),
  dict(t=[0.55,2.15],y=420,s=96,k='g',x='EN AURELIUS 😂'),
  dict(t=[2.35,5.1],y=330,s=70,k='sticker',r=-3,x='NERVIOS NIVEL: 💯'),
  dict(t=[6.7,8.3],y=560,s=170,k='g',r=-4,x='¡BRAVO!'),
  dict(t=[7.1,8.6],y=330,s=74,k='w',x='EL PÚBLICO 👏👏👏'),
  dict(t=[9.0,11.15],y=330,s=74,k='w',x='Y AHÍ EMPEZÓ'),
  dict(t=[9.25,11.15],y=440,s=92,k='g',x='EL CONCIERTO 🎤'),
  dict(t=[13.28,15.0],y=380,s=130,k='sticker',r=4,x='YA NO PUDO 💀'),
  dict(t=[15.6,19.9],y=320,s=72,k='w',x='SE FUE LA VOZ…'),
  dict(t=[16.6,19.9],y=430,s=80,k='g',x='SE QUEDÓ LA RISA 😂'),
  dict(t=[20.0,22.7],y=320,s=64,k='sticker',r=-3,x='2 MINUTOS DESPUÉS…'),
  dict(t=[20.6,22.7],y=440,s=86,k='w',x='SIGUE RIENDO 🤣'),
  dict(t=[22.95,28.7],y=300,s=82,k='w',x='AQUÍ NADIE CANTA BIEN…'),
  dict(t=[24.6,28.7],y=410,s=88,k='g',x='…Y POR ESO ES LO MEJOR 🎉'),
 ],
 cap=[
  dict(w=W('4117',2.4,2.2,3,6),lyr=0),
  dict(w=W('4119',10.6,5.2,10.9,11.6),lyr=0),
  dict(w=W('4119',29.6,11.2,29.7,32),lyr=1),
 ],
 cards=[],tags=[],
 tagline='¡VEN A CANTAR!',
 vo=[('v1a',0.05),('v1b',22.95),('v1c',T[-1]['t0']+0.25)],
 sfx=[('pop',0.12),('pop',0.55),('scratch',2.2),('whoosh',5.15),('crowd',6.75),('ding',6.78),('whoosh',11.15),('boing',13.28),('whoosh',14.98),('pop',15.6),('scratch',19.95),('horn',22.77),('pop',24.6),('whoosh',T[-1]['t0']-0.05),('ding',T[-1]['t0']+0.75)],
 music=dict(start=T[-1]['t0']-0.3,vol=0.22,full=False),
)
# ---------- V2 ----------
T=tl('v2');cut=[x['t0'] for x in T];D=T[-1]['t1']
C['v2']=dict(dur=D,cuts=cut,cta=T[-1]['t0'],
 punch=[0.3,5.42,7.35,16.5,25.0,32.2,35.3],shake=[16.5,32.2],
 badge=[2.6,T[-1]['t0']],
 txt=[
  dict(t=[0.1,2.55],y=290,s=80,k='w',x='CALIFICAMOS A NUESTROS'),
  dict(t=[0.4,2.55],y=395,s=92,k='g',x='MESEROS CANTANDO'),
  dict(t=[1.5,2.55],y=520,s=70,k='sticker',r=-4,x='SIN PIEDAD 😈'),
  dict(t=[5.42,6.6],y=560,s=150,k='g',r=5,x='¡OH!'),
  dict(t=[24.7,27.5],y=330,s=72,k='w',x='EL JURADO… MUY SERIO 😂'),
 ],
 cap=[
  dict(w=W('4117',38.5,2.6,38.8,41),lyr=1),
  dict(w=W('4119',15,10.87,16.3,18),lyr=1),
  dict(w=W('4121',3,20.1,3.5,7),lyr=1),
 ],
 tags=[
  dict(t=[2.8,6.5],n='CONCURSANTE #1',who='EL MESERO 🎙️'),
  dict(t=[12.3,16.3],n='CONCURSANTE #2',who='LA COCINERA 👩‍🍳'),
  dict(t=[20.3,24.5],n='CONCURSANTE #3',who='LA MESERA 💃'),
  dict(t=[30.3,32.1],n='LA COCINERA',who='SEGUNDA OPORTUNIDAD 🙏'),
  dict(t=[33.9,35.2],n='CONCURSANTE #4',who='EL QUE NO CANTA, BAILA'),
 ],
 cards=[
  dict(t=[7.35,10.8],rows=[['SENTIMIENTO','11/10']],stamp='DRAMA: NIVEL TELENOVELA',st=5),
  dict(t=[16.5,20.0],rows=[['VOZ','7/10'],['RISA','10/10']],stamp='SE LE SALIÓ LA RISA',st=4),
  dict(t=[27.8,30.15],rows=[['PÚBLICO ENTREGADO','10/10']],stamp='¡OVACIÓN!',st=5),
  dict(t=[32.2,33.65],rows=[['VOZ','0/10'],['RISA','1000/10']],stamp='¿Y LA CANCIÓN?',st=1),
  dict(t=[35.3,38.15],rows=[['ACTITUD','10/10']],stamp='¡ESTRELLA!',st=5),
 ],
 tagline='¿TÚ CUÁNTO SACARÍAS?',
 vo=[('v2a',0.1),('v2b',30.5),('v2c',T[-1]['t0']+0.25)],
 sfx=[('pop',0.1),('pop',0.4),('boing',1.5),('whoosh',2.6),('pop',5.42),('drum',4.85),('ding',7.35),('whoosh',10.85),('drum',14.0),('ding',16.5),('whoosh',20.08),('drum',25.3),('ding',27.8),('buzz',32.2),('ding',32.75),('whoosh',33.7),('ding',35.3),('whoosh',T[-1]['t0']-0.05),('horn',T[-1]['t0']+0.1)],
 music=dict(start=T[-1]['t0']-0.3,vol=0.22,full=False),
)
# ---------- V3 ----------
T=tl('v3');cut=[x['t0'] for x in T];D=T[-1]['t1']
C['v3']=dict(dur=D,cuts=cut,cta=T[-1]['t0'],beat=0.508,
 punch=[8.68,9.31,14.3,20.23],shake=[8.68,14.3],
 badge=[3.0,T[-1]['t0']],
 txt=[
  dict(t=[0.15,2.95],y=300,s=110,k='sticker',r=-3,x='POV:'),
  dict(t=[0.5,2.95],y=440,s=90,k='w',x='ES SÁBADO EN AURELIUS 🎤'),
  dict(t=[3.15,5.95],y=320,s=84,k='w',x='EL QUE NO CANTA…'),
  dict(t=[4.3,5.95],y=430,s=100,k='g',x='…BAILA 💃'),
  dict(t=[6.15,9.0],y=320,s=80,k='w',x='DANDO TODO 🎙️'),
  dict(t=[8.68,9.0],y=560,s=150,k='g',r=-5,x='¡ESO!'),
  dict(t=[9.2,12.0],y=330,s=150,k='g',r=4,x='¡BRAVO!'),
  dict(t=[12.1,14.1],y=320,s=78,k='w',x='LA ENERGÍA:'),
  dict(t=[12.5,14.1],y=430,s=96,k='sticker',r=-3,x='AL 1000% 🔥'),
  dict(t=[14.3,16.1],y=330,s=84,k='w',x='Y LA RISA…'),
  dict(t=[15.0,16.1],y=440,s=96,k='g',x='NUNCA FALTA 😂'),
  dict(t=[16.3,20.1],y=320,s=80,k='w',x='*MODO ESTRELLA*'),
  dict(t=[16.8,20.1],y=430,s=96,k='g',x='ACTIVADO ⭐'),
  dict(t=[20.25,22.75],y=360,s=88,k='sticker',r=3,x='*SE VA COMO ESTRELLA* ✨'),
 ],
 cap=[],
 cards=[],tags=[],
 tagline='CONQUISTANDO EL CANTA TODO',
 vo=[('v3a',0.2),('v3b',T[-1]['t0']+0.25)],
 sfx=[('pop',0.15),('whoosh',2.95),('whoosh',5.95),('whoosh',8.98),('horn',9.2),('whoosh',11.98),('boing',14.3),('whoosh',16.12),('pop',16.8),('scratch',20.15),('whoosh',T[-1]['t0']-0.05),('ding',T[-1]['t0']+0.75)],
 music=dict(start=0,vol=0.55,full=True),
)
for v,c in C.items():
  json.dump(c,open(f'cfg_{v}.json','w'),ensure_ascii=False)
  print(v,c['dur'],[ (x['w'][0][0],' '.join(y[2] for y in x['w'])) for x in c['cap'] if x['w']])
