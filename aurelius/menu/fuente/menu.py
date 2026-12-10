# Genera carta.html y cometodo.html (tamaño carta, 4 páginas cada uno). Uso: python3 menu.py
def it(n, p, d='', s=''):
    sm = f' <small>{s}</small>' if s else ''
    pr = f'<span class="pts"></span><span class="pre">${p}</span>' if p else ''
    de = f'<div class="des">{d}</div>' if d else ''
    return f'<div class="it"><div class="fila"><span class="nom">{n}{sm}</span>{pr}</div>{de}</div>'
def sec(num, tit, sub, lema, items, style, cls='', regla=''):
    l = f'<div class="lema">{lema}</div>' if lema else ''
    return (f'<div class="sec {cls}" style="{style}"><div class="num">{num}</div><div class="tit">{tit}</div><div class="sub">{sub}</div>{l}'
            f'<div class="regla {regla}"><b></b><i></i></div>{"".join(items)}</div>')
def foto(n, style, halo=True):
    return f'<img class="foto" src="../fotos/{n}.png" style="{style}">'
def halo(x, y, r): return f'<div class="halo" style="left:{x-r}px;top:{y-r}px;width:{2*r}px;height:{2*r}px"></div>'
def esquinas(): return ''.join(f'<div class="esq" style="{s}"></div>' for s in ('left:19px;top:19px', 'right:19px;top:19px', 'left:19px;bottom:19px', 'right:19px;bottom:19px'))
def pag(body, cab='', pie='', cls=''):
    c = f'<div class="cab abs" style="left:0;right:0;top:50px">{cab}</div>' if cab else ''
    f = f'<div class="pie">{pie}</div>' if pie else ''
    return f'<div class="p {cls}">{esquinas()}{c}{body}{f}<div class="grano"></div></div>'
def fuego(n): return ''.join('<span class="fl"></span>' for _ in range(n)) + ''.join('<span class="fl o"></span>' for _ in range(5-n))
def logo(style): return f'<div class="mask oro" style="{style};-webkit-mask-image:url(../marca/lines-2x.png);mask-image:url(../marca/lines-2x.png)"></div>'
HEAD = '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="estilo.css">'

# ------------------------------------------------------------------ TEXTOS
SNACKS = [it('Papas a la francesa', 99, 'Se llaman francesas, pero juraron lealtad a Roma… y nunca han salido de Coacalco.'),
          it('Chips Sabritas Style', 59, 'Truenan más fuerte que un escudo en batalla. A ver si puedes con una sola.'),
          it('Nachos del Chef', 149, 'Tan cargados que se agarran con las dos manos. Aquí nadie te juzga por chuparte los dedos.')]
BURGERS = [it('Classic Burger', 129, 'Más fiel que un legionario y más clásica que decir «el lunes empiezo la dieta».'),
           it('Hawaiian Burger', 149, 'La piña no va en la pizza; por eso la mandamos a conquistar esta burger. Dulce por fuera, guerrera por dentro.'),
           it('Bacon Burger', 149, 'Tocino hasta donde alcanza la vista. Dicen que el tamaño no importa… los que no la han probado.')]
CHICKEN = [it('Wings', 139, 'Nosotros te damos las alas; tú sigue creyendo en sus promesas, como Roma en sus senadores.'),
           it('Boneless', 129, 'Les quitamos el hueso porque viniste a comer, no a pelear. Suavecitos y sin poner resistencia.'),
           it('Popcorn Chicken', 99, 'Chiquitos pero rendidores: entran de uno en uno y nadie se queja.')]
SALSAS = [('BBQ', 1), ('Buffalo', 2), ('BBQ Picante', 2), ('Botanera', 3), ('Valentina', 4), ('Habanera con Mango', 5)]
TACOS = [('Suadero', 109), ('Bistec', 119), ('Longaniza', 99), ('Enchilada', 99), ('Pastor', 99), ('Campechanos', 139)]
QUESAS = [('Queso', 59), ('Suadero', 89), ('Bistec', 89), ('Longaniza', 79), ('Enchilada', 79), ('Pastor', 79)]
FLAUTAS = [('Queso', 89), ('Pollo', 89)]
POZOLE = [('Maciza', 119), ('Pollo', 119), ('Surtida', 129)]
L_TACOS = 'Llegan en formación y caen de uno en uno. Aquí nadie pregunta cuántos llevas.'
L_QUESAS = 'En este senado todo se derrite. Y sí, llevan queso: eso aquí no se somete a votación.'
L_FLAUTAS = 'Doradas, largas y bien rellenas. Se agarran con la mano, sin pena.'
L_POZOLE = 'El caldo que levanta legiones caídas… y a más de un crudo también.'
PREP = [('Cantarito Cervecero', 149, 'cantarito', 'Cerveza, naranja, toronja, limón, refresco de toronja y sal/chile.', 'Cítrico y coqueto: entra fácil.'),
        ('Mango Habanero', 149, 'mango-habanero', 'Cerveza, mango, limón, chamoy y chile habanero.', 'Dulce al principio, ardiente al final. Como toda buena conquista.'),
        ('Tamarindo de Guerra', 149, 'tamarindo', 'Cerveza, tamarindo, limón, chamoy y chile.', 'Agridulce, como ganar la batalla y perder el celular.'),
        ('Gladiadora de Mango', 149, 'gladiadora', 'Cerveza, mango, chamoy, Tajín y limón.', 'Pega suavecito… hasta que te quieres parar.'),
        ('Chelada Imperial', 119, 'chelada', 'Cerveza, limón y sal.', 'Fría, sencilla y directa. Así se gobierna.'),
        ('Michelada Aurelius', 139, 'michelada', 'Cerveza, limón, salsas, chile y escarchado.', 'La de la casa: bien escarchada y con todo el poder.')]
R_COME = 'Reglas del imperio · El come todo es por persona y dura 90 minutos. Pasado ese tiempo, para seguir consumiendo se paga un nuevo come todo. Aplican términos y condiciones.'
R_BEER = 'Reglas del brindis · Promoción por persona. Para seguir consumiendo alcohol debe haber alimento en la mesa. Venta solo a mayores de 18 años. Evita el exceso. Aplican términos y condiciones.'
IG = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#CE9841" stroke-width="2" style="vertical-align:-1.5px"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.3" cy="6.700" r=".9" fill="#CE9841"/></svg>'
TT = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#CE9841" stroke-width="2.2" stroke-linecap="round" style="vertical-align:-1.5px"><path d="M14 3v11.500a4 4 0 1 1-3.500-3.970"/><path d="M14 3c.4 2.900 2.300 4.600 5 4.900"/></svg>'
REDES = f'{IG}&nbsp; Instagram @aurelius.mx &nbsp;&nbsp;·&nbsp;&nbsp; {TT}&nbsp; TikTok @aureliusmx'
DIR = 'Plaza Allende · C. Ignacio Allende 20-A · Coacalco'
def lista(pares, cols=2):
    return f'<div style="columns:{cols};column-gap:26px">' + ''.join(it(n, p) for n, p in pares) + '</div>'
def tira_fuego(top):
    cel = ''.join(f'<div style="flex:1;text-align:center"><div style="height:14px">{fuego(n)}</div><div class="c" style="font-size:9.5px;letter-spacing:1.6px;margin-top:6px;color:var(--crema)">{s}</div></div>' for s, n in SALSAS)
    return (f'<div class="abs" style="left:66px;right:66px;top:{top}px;text-align:center">'
            f'<div class="regla m" style="margin:0 0 12px"><i></i><b></b><i></i></div>'
            f'<div class="tit" style="font-size:21px">Elige tu fuego</div><div class="lema" style="margin-top:4px">El fuego digno de tu temple. Si no aguantas, no le eches la culpa a la salsa.</div>'
            f'<div style="display:flex;margin-top:14px">{cel}</div></div>')

# ------------------------------------------------------------------ A LA CARTA
def portada(titulo, sub):
    return pag(halo(408, 380, 330) + logo('left:233px;top:150px;width:350px;height:457px') +
        f'<div class="abs c" style="left:0;right:0;top:650px;text-align:center;font-size:62px;letter-spacing:16px;padding-left:16px;color:var(--oro)">Aurelius</div>'
        f'<div class="abs" style="left:288px;top:742px;width:240px"><div class="regla m" style="margin:0"><i></i><b></b><i></i></div></div>'
        f'<div class="abs c" style="left:0;right:0;top:768px;text-align:center;font-size:17px;letter-spacing:11px;padding-left:11px;color:var(--crema)">{titulo}</div>'
        f'<div class="abs" style="left:0;right:0;top:806px;text-align:center;font-family:Cormorant;font-style:italic;font-size:19px;color:var(--tenue)">{sub}</div>'
        f'<div class="abs c" style="left:0;right:0;top:940px;text-align:center;font-size:9.5px;letter-spacing:4px;color:var(--tenue);line-height:2">Sabor · Poder · Gloria<br>{DIR}</div>', cls='olivo', pie=REDES)
c2 = pag(
    halo(605, 200, 180) + foto('papas', 'left:462px;top:118px;width:285px') +
    sec('I', 'Primer Ataque', 'Snacks para abrir batalla', '', SNACKS, 'left:70px;top:82px;width:372px') +
    halo(205, 455, 180) + foto('burger', 'left:60px;top:362px;width:285px') +
    sec('II', 'Burgers del Coliseo', 'Hamburguesas de arena', '', BURGERS, 'left:372px;top:330px;width:375px') +
    halo(615, 690, 170) + foto('alitas', 'left:500px;top:590px;width:238px') +
    sec('III', 'El Imperio del Pollo', 'Wings · Boneless · Popcorn', '', CHICKEN, 'left:70px;top:578px;width:405px') +
    tira_fuego(838), cab='Aurelius · A la carta')
c3 = pag(
    halo(590, 215, 200) + foto('tacos', 'left:432px;top:112px;width:322px') +
    sec('IV', 'La Legión Taquera', 'Tacos en formación', L_TACOS, [lista(TACOS, 1)], 'left:70px;top:82px;width:330px') +
    halo(225, 490, 180) + foto('quesadilla', 'left:60px;top:420px;width:318px') +
    sec('V', 'El Senado del Queso', 'Quesadillas', L_QUESAS, [lista(QUESAS, 1)], 'left:415px;top:338px;width:332px') +
    sec('VI', 'Lanzas Doradas', 'Flautas doradas', L_FLAUTAS, [lista(FLAUTAS, 1)], 'left:70px;top:690px;width:310px') +
    foto('flautas', 'left:100px;top:862px;width:235px') +
    sec('VII', 'El Caldo del César', 'Pozole', L_POZOLE, [lista(POZOLE, 1)], 'left:415px;top:690px;width:332px') +
    foto('pozole', 'left:520px;top:880px;width:118px'), cab='Aurelius · A la carta')
BEB = [it('Refresco en lata', 39, 'Coca Cola, Pepsi, Sprite, Squirt, Manzanita Sol, Seven-Up. <br>Para bajar el orgullo… y lo que te acabas de comer.'),
       it('Agua', 49, 'Hasta los gladiadores se hidratan entre un asalto y otro.', '500 ml'),
       it('Agua', 69, '', '1 litro'),
       it('Bebida Yakult', 49, 'Chiquita pero cumplidora.'),
       it('Boing congelado', 59, 'Con chamoy y Miguelito. Frío por fuera, enchilado por dentro.'),
       it('Refresco preparado', 59, 'Escarchado. Se arregló nada más para ti.'),
       it('Jugo preparado', 59, 'Escarchado. Natural… pero con sus mañas.')]
CER = [it('Cerveza en lata', 79, 'Corona, Modelo, Heineken, Victoria. <br>La primera es por sed; las demás, por gusto.'),
       it('Cerveza', 109, 'Corona, Modelo, Heineken, Victoria. <br>Las conquistas grandes no caben en lata.', '1 litro'),
       it('Michelada clásica', 119, 'Cerveza, limón y sal. Lo simple también conquista.', '1 litro'),
       it('Michelada preparada', 139, 'Con todo lo que le cabe. Y le cabe bastante.', '1 litro')]
BAT = [it('Batido chocolate', 89, 'El vicio permitido del imperio.'), it('Batido fresa', 89, 'Dulce, rosita y sin remordimientos.'),
       it('Batido de proteína', 109, 'Para que el brazo aguante el tarro.')]
def celda(n, p, f, ing, chiste, precio=True):
    pr = f'<span class="pts"></span><span class="pre">${p}</span>' if precio else ''
    return (f'<div style="display:flex;gap:10px;align-items:center;width:214px"><img src="../fotos/{f}.png" style="width:66px;filter:drop-shadow(0 8px 9px rgba(0,0,0,.7))">'
            f'<div style="flex:1"><div class="fila"><span class="nom" style="font-size:10.5px;letter-spacing:1.2px;white-space:normal;line-height:1.15">{n}</span>{pr}</div>'
            f'<div class="des" style="font-size:12.2px;line-height:1.14"><em>{ing}</em><br>{chiste}</div></div></div>')
def brindis(top, precio=True, gap=22):
    return f'<div class="abs" style="left:66px;right:66px;top:{top}px;display:flex;flex-wrap:wrap;gap:{gap}px 21px">' + ''.join(celda(n, p, f, i, c, precio) for n, p, f, i, c in PREP) + '</div>'
c4 = pag(
    sec('VIII', 'El Acueducto', 'Bebidas', '', BEB, 'left:70px;top:82px;width:318px') +
    sec('IX', 'Oro Líquido', 'Cervezas', '', CER, 'left:428px;top:82px;width:318px') +
    foto('batido', 'left:676px;top:432px;width:62px') +
    sec('X', 'Elixires', 'Batidos de gladiador', '', BAT, 'left:428px;top:396px;width:225px') +
    '<div class="abs" style="left:66px;right:66px;top:612px;text-align:center"><div class="regla m" style="margin:0 0 8px"><i></i><b></b><i></i></div><div class="num">XI</div><div class="tit" style="font-size:22px">El Brindis de la Victoria</div><div class="sub">Cervezas preparadas</div></div>' +
    brindis(712) +
    f'<div class="abs letras" style="left:90px;right:90px;top:962px;text-align:center">Venta de alcohol solo a mayores de 18 años · Evita el exceso · WhatsApp 55 7357 3060 · Ordena a domicilio</div>',
    cab='Aurelius · A la carta', pie=REDES)
open('carta.html', 'w').write(HEAD + portada('Menú · A la carta', 'Elige tu batalla.') + c2 + c3 + c4)

# ------------------------------------------------------------------ COME TODO
k1 = pag(
    '<img src="../marca/aurelius-come-todo.jpg" style="position:absolute;left:118px;top:70px;width:580px;-webkit-mask-image:radial-gradient(ellipse 50% 50% at 50% 45%,#000 52%,transparent 100%);mask-image:radial-gradient(ellipse 50% 50% at 50% 45%,#000 52%,transparent 100%)">'
    '<div class="abs" style="left:0;right:0;top:500px;height:556px;background:linear-gradient(180deg,rgba(10,11,5,0),rgba(10,11,5,.97) 30%,rgba(10,11,5,.97) 100%)"></div>'
    '<div class="abs c" style="left:0;right:0;top:640px;text-align:center;font-size:13px;letter-spacing:9px;padding-left:9px;color:var(--crema)">Aurelius presenta</div>'
    '<div class="abs c" style="left:0;right:0;top:668px;text-align:center;font-size:44px;letter-spacing:7px;padding-left:7px;color:var(--oro);line-height:1.12">La conquista<br>del come todo</div>'
    '<div class="abs" style="left:288px;top:782px;width:240px"><div class="regla m" style="margin:0"><i></i><b></b><i></i></div></div>'
    '<div class="abs c" style="left:0;right:0;top:800px;text-align:center;font-size:66px;font-weight:700;letter-spacing:3px;color:var(--crema)">$259</div>'
    '<div class="abs c" style="left:0;right:0;top:880px;text-align:center;font-size:11px;letter-spacing:6px;padding-left:6px;color:var(--oro)">Por persona · Come todo lo que quieras</div>'
    '<div class="abs" style="left:0;right:0;top:906px;text-align:center;font-family:Cormorant;font-style:italic;font-size:20px;color:var(--tenue)">Tú decides cuándo parar.</div>'
    f'<div class="abs letras" style="left:120px;right:120px;top:950px;text-align:center">{R_COME}</div>', pie=REDES)
def ruta(d, w=816, h=1056): return f'<svg class="abs" style="left:0;top:0" width="{w}" height="{h}"><path d="{d}" fill="none" stroke="#CE9841" stroke-width="1.6" stroke-dasharray="2 9" stroke-linecap="round" opacity=".45"/></svg>'
def hito(x, y, n): return f'<div class="abs c" style="left:{x-19}px;top:{y-19}px;width:38px;height:38px;border:1px solid var(--oro);border-radius:50%;background:#12140a;text-align:center;line-height:36px;font-size:12px;color:var(--oro);letter-spacing:1px;z-index:3">{n}</div>'
def parada(num, tit, sub, lema, nombres, style, cls=''):
    li = ''.join(f'<div class="nom" style="font-weight:500;font-size:11.5px;letter-spacing:2.5px;min-width:50%;padding-right:14px;margin-bottom:6px">{n}</div>' for n in nombres)
    return f'<div class="sec {cls}" style="{style}"><div class="tit" style="font-size:23px">{tit}</div><div class="sub">{sub}</div><div class="lema">{lema}</div><div class="regla {"d" if cls else ""}"><b></b><i></i></div><div style="display:flex;flex-wrap:wrap">{li}</div></div>'
k2 = pag(
    '<div class="abs" style="left:0;right:0;top:70px;text-align:center"><div class="tit" style="font-size:29px;letter-spacing:8px">La ruta de la conquista</div><div class="lema">Cuatro territorios en esta página. Tres más a la vuelta. Todos son tuyos.</div></div>' +
    ruta('M408 142 C 408 180, 300 150, 250 190 S 520 330, 560 392 S 280 520, 250 594 S 500 720, 560 796 S 440 960, 408 1000') +
    hito(250, 190, 'I') + hito(560, 392, 'II') + hito(250, 594, 'III') + hito(560, 796, 'IV') +
    parada('I', 'La Legión Taquera', 'Tacos', L_TACOS, [n for n, _ in TACOS], 'left:70px;top:220px;width:310px') +
    halo(610, 265, 150) + foto('tacos', 'left:478px;top:180px;width:268px') +
    parada('II', 'El Senado del Queso', 'Quesadillas', L_QUESAS, [n for n, _ in QUESAS], 'left:436px;top:422px;width:310px', 'der') +
    foto('quesadilla', 'left:74px;top:440px;width:275px') +
    parada('III', 'Lanzas Doradas', 'Flautas', L_FLAUTAS, [n for n, _ in FLAUTAS], 'left:70px;top:624px;width:310px') +
    foto('flautas', 'left:472px;top:628px;width:250px') +
    parada('IV', 'El Caldo del César', 'Pozole', L_POZOLE, [n for n, _ in POZOLE], 'left:436px;top:826px;width:310px', 'der') +
    foto('pozole', 'left:170px;top:832px;width:132px'), cab='Aurelius · Come todo')
k3 = pag(
    ruta('M408 60 C 408 110, 300 100, 250 160 S 520 300, 560 370 S 290 500, 250 580 S 380 720, 408 800') +
    hito(250, 160, 'V') + hito(560, 370, 'VI') + hito(250, 580, 'VII') +
    parada('V', 'Primer Ataque', 'Snacks', 'Para abrir batalla sin gastar todas tus fuerzas.', ['Papas a la francesa', 'Nachos', 'Papas chips'], 'left:70px;top:200px;width:280px') +
    halo(600, 200, 150) + foto('papas', 'left:462px;top:112px;width:285px') +
    parada('VI', 'Burgers del Coliseo', 'Hamburguesas', 'Entran a la arena tres; tú decides cuántas salen.', ['Clásica', 'Hawaiana', 'Tocino'], 'left:400px;top:410px;width:346px', 'der') +
    foto('burger', 'left:75px;top:382px;width:250px') +
    parada('VII', 'El Imperio del Pollo', 'Wings · Boneless · Popcorn', 'Te damos las alas; lo que hagas con ellas ya es cosa tuya.', ['Alitas', 'Boneless', 'Popcorn Chicken'], 'left:70px;top:620px;width:290px') +
    foto('alitas', 'left:505px;top:590px;width:215px') +
    tira_fuego(812) + f'<div class="abs letras" style="left:110px;right:110px;top:958px;text-align:center">{R_COME}</div>')
k4 = pag(
    halo(590, 300, 230) + foto('tarro', 'left:470px;top:150px;width:245px') +
    '<div class="abs" style="left:70px;top:96px;width:400px"><div class="num">Aurelius presenta</div>'
    '<div class="c" style="font-size:56px;font-weight:500;letter-spacing:6px;color:var(--oro);line-height:1.04;margin-top:10px">Cerveza<br>sin límite</div>'
    '<div class="lema" style="font-size:19px;margin-top:12px">Bebe sin límites, vive sin excusas.</div>'
    '<div class="regla" style="width:260px"><b></b><i></i></div>'
    '<div class="c" style="font-size:60px;font-weight:700;letter-spacing:2px;color:var(--crema);line-height:1">$349</div>'
    '<div class="c" style="font-size:11px;letter-spacing:5px;color:var(--oro);margin-top:8px">Por persona · Cerveza en tarro · All you can beer</div></div>'
    '<div class="abs" style="left:66px;right:66px;top:500px;text-align:center"><div class="regla m" style="margin:0 0 12px"><i></i><b></b><i></i></div><div class="tit" style="font-size:25px">El camino del brindis</div><div class="sub">Cervezas preparadas de la casa</div></div>' +
    brindis(612, precio=False, gap=46) +
    f'<div class="abs letras" style="left:110px;right:110px;top:946px;text-align:center">{R_BEER}</div>', pie=REDES)
open('cometodo.html', 'w').write(HEAD + k1 + k2 + k3 + k4)
