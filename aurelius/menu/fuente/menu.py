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
def esquinas():
    g = ('<div class="gk h gh" style="top:26px"></div><div class="gk h gh" style="bottom:26px;transform:scaleY(-1)"></div>'
         '<div class="gk v gv" style="left:26px;transform:scaleX(-1)"></div><div class="gk v gv" style="right:26px"></div>')
    c = ''.join(f'<div class="gk c" style="{s}"></div>' for s in ('left:26px;top:26px', 'right:26px;top:26px', 'left:26px;bottom:26px', 'right:26px;bottom:26px'))
    return g + c + '<div class="marco"></div>'
def pag(body, cab='', pie='', cls=''):
    c = f'<div class="cab abs" style="left:0;right:0;top:40px"><span class="placa">{cab}</span></div>' if cab else ''
    f = f'<div class="pie">{pie}</div>' if pie else ''
    return f'<div class="p {cls}">{esquinas()}{c}{body}{f}<div class="grano"></div></div>'
def fuego(n): return ''.join('<span class="fl"></span>' for _ in range(n)) + ''.join('<span class="fl o"></span>' for _ in range(5-n))
def logo(style): return f'<div class="mask oro" style="{style};-webkit-mask-image:url(../marca/lines-2x.png);mask-image:url(../marca/lines-2x.png)"></div>'
HEAD = '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="estilo.css">'

# ------------------------------------------------------------------ TEXTOS
SNACKS = [it('Papas a la francesa', 99, 'Se llaman francesas, pero juraron lealtad a Roma… y nunca han salido de Coacalco.'),
          it('Chips Sabritas Style', 59, 'Truenan más fuerte que un escudo en batalla. A ver si puedes con una sola.'),
          it('Nachos del Chef', 149, 'Tan cargados que se agarran con las dos manos. Aquí nadie te juzga por chuparte los dedos.')]
BURGERS = [it('Classic Burger', 219, 'Más fiel que un legionario y más clásica que decir «el lunes empiezo la dieta».'),
           it('Hawaiian Burger', 249, 'La piña no va en la pizza; por eso la mandamos a conquistar esta burger. Dulce por fuera, guerrera por dentro.'),
           it('Bacon Burger', 249, 'Tocino hasta donde alcanza la vista. Dicen que el tamaño no importa… los que no la han probado.')]
CHICKEN = [it('Wings', 169, 'Nosotros te damos las alas; tú sigue creyendo en sus promesas, como Roma en sus senadores.'),
           it('Boneless', 159, 'Les quitamos el hueso porque viniste a comer, no a pelear. Suavecitos y sin poner resistencia.'),
           it('Popcorn Chicken', 99, 'Chiquitos pero rendidores: entran de uno en uno y nadie se queja.')]
SALSAS = [('BBQ', 1), ('Buffalo', 2), ('BBQ Picante', 2), ('Botanera', 3), ('Valentina', 4), ('Habanera con Mango', 5)]
TACOS = [('Suadero', 109), ('Bistec', 119), ('Longaniza', 99), ('Enchilada', 99), ('Pastor', 99), ('Campechanos', 139)]
QUESAS = [('Queso', 59), ('Suadero', 89), ('Bistec', 89), ('Longaniza', 79), ('Enchilada', 79), ('Pastor', 79)]
FLAUTAS = [('Queso', 89), ('Pollo', 89)]
POZOLE = [('Maciza', 169), ('Pollo', 169), ('Surtida', 169)]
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
        f'<div class="abs c" style="left:0;right:0;top:940px;text-align:center;font-size:9.5px;letter-spacing:4px;color:var(--tenue);line-height:2">Sabor · Poder · Gloria<br>{DIR}</div>', cls='vitrina', pie=REDES)
MX = 'linear-gradient(90deg,transparent,#000 {a}%,#000 {b}%,transparent)'
def cine(n, x, y, w, h, top=22, bot=96, a=12, b=88, z=1):
    mk = MX.format(a=a, b=b) + f',linear-gradient(180deg,transparent,#000 {top}%,#000 {bot}%,transparent)'
    return (f'<img src="../fotos-cine/{n}.jpg" style="position:absolute;left:{x}px;top:{y}px;width:{w}px;height:{h}px;object-fit:cover;z-index:{z};'
            f'-webkit-mask-image:{mk};mask-image:{mk};-webkit-mask-composite:source-in;mask-composite:intersect">')
def foto_r(n, x, y, w, h, z=1):
    mk = 'radial-gradient(ellipse 50% 50% at 50% 56%,#000 52%,transparent 100%)'
    return (f'<img src="../fotos-desayuno/{n}.jpg" style="position:absolute;left:{x}px;top:{y}px;width:{w}px;height:{h}px;object-fit:cover;z-index:{z};'
            f'-webkit-mask-image:{mk};mask-image:{mk}">')
def fuego_lista(style):
    filas = ''.join(f'<div class="fila" style="margin-bottom:9px"><span class="nom" style="font-weight:500;font-size:11.5px">{s}</span><span class="pts"></span><span>{fuego(n)}</span></div>' for s, n in SALSAS)
    return (f'<div class="sec" style="{style}"><div class="num">&nbsp;</div><div class="tit">Elige tu fuego</div><div class="sub">Para wings y boneless</div>'
            f'<div class="regla"><b></b><i></i></div>{filas}<div class="lema" style="font-size:13.6px;margin-top:4px">Si no aguantas, no le eches la culpa a la salsa.</div></div>')
c2 = pag(
    sec('IV', 'Primer Ataque', 'Snacks para abrir batalla', '', SNACKS, 'left:70px;top:84px;width:318px') +
    sec('V', 'Burgers del Coliseo', 'Hamburguesas de arena', '', BURGERS, 'left:428px;top:84px;width:318px') +
    sec('VI', 'El Imperio del Pollo', 'Wings · Boneless · Popcorn', '', CHICKEN, 'left:70px;top:352px;width:318px') +
    fuego_lista('left:428px;top:352px;width:318px') +
    cine('burger', -40, 590, 640, 478, top=14, a=8, b=86) + cine('alitas', 452, 700, 400, 299, top=20, a=22, b=94, z=2),
    cab='Aurelius · A la carta', cls='n')
c3 = pag(
    sec('VII', 'La Legión Taquera', 'Tacos en formación', L_TACOS, [lista(TACOS, 1)], 'left:70px;top:84px;width:318px') +
    sec('VIII', 'El Senado del Queso', 'Quesadillas', L_QUESAS, [lista(QUESAS, 1)], 'left:428px;top:84px;width:318px') +
    sec('IX', 'Lanzas Doradas', 'Flautas doradas', L_FLAUTAS, [lista(FLAUTAS, 1)], 'left:70px;top:396px;width:318px') +
    sec('X', 'El Caldo del César', 'Pozole · Pancita', L_POZOLE, [lista(POZOLE, 1), it('Pancita', 169, 'Bien calientita y con su picor. Lo que anoche fue fiesta, aquí se cura.')], 'left:428px;top:396px;width:318px') +
    cine('tacos', -20, 574, 856, 482, top=20, a=6, b=94), cab='Aurelius · A la carta', cls='n')
BEB = [it('Refresco en lata', 45, 'Coca Cola, Pepsi, Sprite, Squirt, Manzanita Sol, Seven-Up. <br>Para bajar el orgullo… y lo que te acabas de comer.'),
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
    return (f'<div style="display:flex;gap:8px;align-items:center;width:214px"><img src="../fotos-cine/{f}.jpg" style="width:84px;height:118px;object-fit:cover;object-position:62% 40%;mix-blend-mode:screen;flex:none;-webkit-mask-image:linear-gradient(180deg,#000 66%,transparent 90%),linear-gradient(90deg,transparent,#000 16%,#000 86%,transparent);mask-image:linear-gradient(180deg,#000 66%,transparent 90%),linear-gradient(90deg,transparent,#000 16%,#000 86%,transparent);-webkit-mask-composite:source-in;mask-composite:intersect">'
            f'<div style="flex:1"><div class="fila"><span class="nom" style="font-size:10.5px;letter-spacing:1.2px;white-space:normal;line-height:1.15">{n}</span>{pr}</div>'
            f'<div class="des" style="font-size:12.2px;line-height:1.14"><em>{ing}</em><br>{chiste}</div></div></div>')
def brindis(top, precio=True, gap=22):
    return f'<div class="abs" style="left:66px;right:66px;top:{top}px;display:flex;flex-wrap:wrap;gap:{gap}px 21px">' + ''.join(celda(n, p, f, i, c, precio) for n, p, f, i, c in PREP) + '</div>'
c4 = pag(
    sec('XI', 'El Acueducto', 'Bebidas', '', BEB, 'left:70px;top:84px;width:318px') +
    sec('XII', 'Oro Líquido', 'Cervezas', '', CER, 'left:428px;top:84px;width:318px') +
    '<img src="../fotos-cine/batido.jpg" style="position:absolute;left:640px;top:372px;width:150px;height:200px;object-fit:cover;mix-blend-mode:screen;-webkit-mask-image:linear-gradient(180deg,#000 66%,transparent 90%),linear-gradient(90deg,transparent,#000 16%,#000 86%,transparent);mask-image:linear-gradient(180deg,#000 66%,transparent 90%),linear-gradient(90deg,transparent,#000 16%,#000 86%,transparent);-webkit-mask-composite:source-in;mask-composite:intersect">' +
    sec('XIII', 'Elixires', 'Batidos de gladiador', '', BAT, 'left:428px;top:398px;width:225px') +
    '<div class="abs" style="left:66px;right:66px;top:606px;text-align:center"><div class="regla m" style="margin:0 0 8px"><i></i><b></b><i></i></div><div class="num">XIV</div><div class="tit" style="font-size:22px">El Brindis de la Victoria</div><div class="sub">Cervezas preparadas</div></div>' +
    brindis(700, gap=16) +
    f'<div class="abs letras" style="left:90px;right:90px;top:968px;text-align:center">Venta de alcohol solo a mayores de 18 años · Evita el exceso · WhatsApp 55 7357 3060 · Ordena a domicilio</div>',
    cab='Aurelius · A la carta', pie=REDES, cls='n')

# ------------------------------------------------------------------ COME TODO
k1 = pag(
    '<img src="../marca/aurelius-come-todo.jpg" style="position:absolute;left:118px;top:70px;width:580px;-webkit-mask-image:radial-gradient(ellipse 50% 50% at 50% 45%,#000 52%,transparent 100%);mask-image:radial-gradient(ellipse 50% 50% at 50% 45%,#000 52%,transparent 100%)">'
    '<div class="abs" style="left:0;right:0;top:500px;height:556px;background:linear-gradient(180deg,rgba(9,7,5,0),rgba(10,11,5,.97) 30%,rgba(10,11,5,.97) 100%)"></div>'
    '<div class="abs c" style="left:0;right:0;top:640px;text-align:center;font-size:13px;letter-spacing:9px;padding-left:9px;color:var(--crema)">Aurelius presenta</div>'
    '<div class="abs c" style="left:0;right:0;top:668px;text-align:center;font-size:44px;letter-spacing:7px;padding-left:7px;color:var(--oro);line-height:1.12">La conquista<br>del come todo</div>'
    '<div class="abs" style="left:288px;top:782px;width:240px"><div class="regla m" style="margin:0"><i></i><b></b><i></i></div></div>'
    '<div class="abs c" style="left:0;right:0;top:800px;text-align:center;font-size:66px;font-weight:700;letter-spacing:3px;color:var(--crema)">$269</div>'
    '<div class="abs c" style="left:0;right:0;top:880px;text-align:center;font-size:11px;letter-spacing:6px;padding-left:6px;color:var(--oro)">Por persona · Come todo lo que quieras</div>'
    '<div class="abs" style="left:0;right:0;top:906px;text-align:center;font-family:Cormorant;font-style:italic;font-size:20px;color:var(--tenue)">Tú decides cuándo parar.</div>'
    f'<div class="abs letras" style="left:120px;right:120px;top:950px;text-align:center">{R_COME}</div>', pie=REDES)
def parada(tit, sub, lema, nombres, style):
    li = ''.join(f'<div class="nom" style="font-weight:500;font-size:11.5px;letter-spacing:2.5px;min-width:50%;padding-right:14px;margin-bottom:7px">{n}</div>' for n in nombres)
    return f'<div class="sec" style="{style}"><div class="tit">{tit}</div><div class="sub">{sub}</div><div class="lema">{lema}</div><div class="regla"><b></b><i></i></div><div style="display:flex;flex-wrap:wrap">{li}</div></div>'
def titular(t, l): return f'<div class="abs" style="left:0;right:0;top:78px;text-align:center"><div class="tit" style="font-size:30px;letter-spacing:8px;padding-left:8px">{t}</div><div class="lema" style="font-size:16.5px">{l}</div><div class="regla m" style="width:240px;margin:12px auto 0"><i></i><b></b><i></i></div></div>'
k2 = pag(
    titular('Todo esto es tuyo', 'Pide, repite y vuelve a pedir. Aquí nadie te cuenta los platos.') +
    parada('La Legión Taquera', 'Tacos', L_TACOS, [n for n, _ in TACOS], 'left:70px;top:186px;width:318px') +
    parada('El Senado del Queso', 'Quesadillas', L_QUESAS, [n for n, _ in QUESAS], 'left:428px;top:186px;width:318px') +
    parada('Lanzas Doradas', 'Flautas', L_FLAUTAS, [n for n, _ in FLAUTAS], 'left:70px;top:392px;width:318px') +
    parada('El Caldo del César', 'Pozole · Pancita', L_POZOLE, [n for n, _ in POZOLE] + ['Pancita'], 'left:428px;top:392px;width:318px') +
    foto_r('ct-tacos', 20, 540, 380, 250) + foto_r('ct-quesadilla', 416, 540, 380, 250) +
    foto_r('ct-flautas', 20, 760, 380, 250) + foto_r('ct-pozole', 416, 760, 380, 250),
    cab='Aurelius · Come todo', cls='n')
k3 = pag(
    titular('Y esto también', 'Lo que no quepa en la primera vuelta, cabe en la segunda.') +
    parada('Primer Ataque', 'Snacks', 'Para abrir batalla sin gastar todas tus fuerzas.', ['Papas a la francesa', 'Nachos', 'Papas chips'], 'left:70px;top:186px;width:318px') +
    parada('Burgers del Coliseo', 'Hamburguesas', 'Entran a la arena tres; tú decides cuántas salen.', ['Clásica', 'Hawaiana', 'Tocino'], 'left:428px;top:186px;width:318px') +
    parada('El Imperio del Pollo', 'Wings · Boneless · Popcorn', 'Te damos las alas; lo que hagas con ellas ya es cosa tuya.', ['Alitas', 'Boneless', 'Popcorn Chicken'], 'left:70px;top:372px;width:318px') +
    fuego_lista('left:428px;top:356px;width:318px') +
    foto_r('ct-papas', 0, 640, 350, 290) + foto_r('ct-burger', 233, 640, 350, 290) + foto_r('ct-alitas', 466, 640, 350, 290) +
    f'<div class="abs letras" style="left:110px;right:110px;top:964px;text-align:center;z-index:3">{R_COME}</div>', cab='Aurelius · Come todo', cls='n')
k4 = pag(
    '<img src="../fotos-cine/tarro.jpg" style="position:absolute;left:372px;top:34px;width:420px;height:562px;object-fit:cover;mix-blend-mode:screen;-webkit-mask-image:linear-gradient(180deg,#000 74%,transparent 93%),linear-gradient(90deg,transparent,#000 12%,#000 97%,transparent);mask-image:linear-gradient(180deg,#000 74%,transparent 93%),linear-gradient(90deg,transparent,#000 12%,#000 97%,transparent);-webkit-mask-composite:source-in;mask-composite:intersect">'
    '<div class="abs" style="left:70px;top:96px;width:400px;z-index:2"><div class="num">Aurelius presenta</div>'
    '<div class="c" style="font-size:56px;font-weight:500;letter-spacing:6px;color:var(--oro);line-height:1.04;margin-top:10px">Cerveza<br>sin límite</div>'
    '<div class="lema" style="font-size:19px;margin-top:12px">Bebe sin límites, vive sin excusas.</div>'
    '<div class="regla" style="width:260px"><b></b><i></i></div>'
    '<div class="c" style="font-size:60px;font-weight:700;letter-spacing:2px;color:var(--crema);line-height:1">$349</div>'
    '<div class="c" style="font-size:11px;letter-spacing:4px;color:var(--oro);margin-top:8px;width:330px;line-height:1.7;white-space:nowrap">Por persona · Cerveza en tarro<br>All you can beer</div></div>'
    '<div class="abs" style="left:66px;right:66px;top:580px;text-align:center"><div class="regla m" style="margin:0 0 12px"><i></i><b></b><i></i></div><div class="tit" style="font-size:25px">El camino del brindis</div><div class="sub">Cervezas preparadas de la casa</div></div>' +
    brindis(668, precio=False, gap=22) +
    f'<div class="abs letras" style="left:110px;right:110px;top:950px;text-align:center">{R_BEER}</div>', pie=REDES, cls='n')

# ------------------------------------------------------------------ DESAYUNOS (dic 2026)
def foto_d(n, x, y, w, h, top=18, bot=94, a=10, b=90, z=1, pos='50% 50%'):
    mk = MX.format(a=a, b=b) + f',linear-gradient(180deg,transparent,#000 {top}%,#000 {bot}%,transparent)'
    import os
    if not os.path.exists(f'../fotos-desayuno/{n}.jpg'):
        return f'<div class="pend" style="left:{x+w*.18:.0f}px;top:{y+h*.2:.0f}px;width:{w*.64:.0f}px;height:{h*.6:.0f}px">Foto pendiente<br>{n.replace("-", " ")}</div>'
    return (f'<img src="../fotos-desayuno/{n}.jpg" style="position:absolute;left:{x}px;top:{y}px;width:{w}px;height:{h}px;object-fit:cover;object-position:{pos};z-index:{z};'
            f'-webkit-mask-image:{mk};mask-image:{mk};-webkit-mask-composite:source-in;mask-composite:intersect">')
DES1 = [it('Chilaquiles rojos o verdes', 155, 'Con pollo, huevo o bistec. Llegan duritos… pero en la salsa todos se ablandan.'),
        it('Enchiladas rojas o verdes', 125, 'Bien enrolladas, bañaditas y con su crema encima. Así cualquiera amanece de buenas.'),
        it('Huevos al gusto', 185, 'Rancheros, a la mexicana, con jamón, con tocino o divorciados. Aquí los huevos se ponen como tú quieras.'),
        it('Molletes', 149, 'Frijoles, queso gratinado y pico de gallo. Con jamón, tocino o longaniza: tú decides con qué le entras al bolillo.')]
DES2 = [it('Sincronizadas', 119, 'Jamón y queso apretaditos entre dos tortillas. Así sí da gusto quedar en medio.'),
        it('Hot cakes', 120, 'Grandes, calientitos y se dejan bañar en miel sin nada de pena.'),
        it('Bagel de queso, huevo y tocino', 149, 'El pan con hoyito más famoso del mundo. Llegó de fuera y aquí le encontró el lado bueno.'),
        it('Pancita', 169, 'Para el que anoche se sintió emperador. Hoy no se platica: se cura.')]
DES3 = [it('Café de grano', 45, 'Negro, cargadito y bien caliente: así levanta a cualquiera.'),
        it('Jugo de naranja', 59, 'Exprimido al momento. Aquí a las naranjas sí les sacamos todo.'),
        it('Licuados', 69, 'Pregunta por los sabores del día. Bien batidito y espeso, como los chismes de la mañana.'),
        it('Pan dulce', 35, 'Por pieza. Hay conchas y cuernitos, pero tranquilo: aquí los únicos cuernos son de pan.')]
def celda_d(n, p, f, txt):
    import os
    img = (f'<img src="../fotos-desayuno/{f}.jpg" style="width:150px;height:150px;object-fit:cover;-webkit-mask-image:radial-gradient(circle at 50% 50%,#000 52%,transparent 71%);mask-image:radial-gradient(circle at 50% 50%,#000 52%,transparent 71%)">'
           if os.path.exists(f'../fotos-desayuno/{f}.jpg') else f'<div class="pend" style="position:relative;width:130px;height:130px;margin:10px auto">Foto pendiente<br>{n}</div>')
    return f'<div style="width:160px;text-align:center">{img}<div class="nom" style="font-size:11px;margin-top:4px;white-space:normal">{n}</div><div class="pre" style="font-size:12px;margin-top:2px">${p}</div></div>'
d1 = pag(
    titular('El Amanecer del Imperio', 'Desayunos para levantar legiones. <span class="nuevo">Nuevo</span>') +
    sec('I', 'Clásicos del Alba', 'Chilaquiles · Enchiladas · Huevos', '', DES1, 'left:70px;top:186px;width:318px') +
    sec('II', 'Comal y Plancha', 'Para empezar el día en grande', '', DES2, 'left:428px;top:186px;width:318px') +
    foto_d('chilaquiles-rojos', -30, 560, 560, 470, top=34, bot=90, a=8, b=84, pos='50% 70%') + foto_d('huevos', 400, 610, 450, 400, top=34, bot=90, a=20, b=94, z=2, pos='50% 70%'),
    cab='Aurelius · A la carta', cls='n')
BURGER_DES = '<div class="lema" style="font-size:15.5px;margin-top:2px">¿Amaneciste con hambre de arena? Nuestras burgers también se levantan temprano.</div>'
d2 = pag(
    sec('III', 'Despierta, César', 'Café · Jugos · Licuados · Pan', '', DES3, 'left:70px;top:84px;width:318px') +
    f'<div class="sec" style="left:428px;top:84px;width:318px"><div class="num">&nbsp;</div><div class="tit">El Coliseo Madruga</div><div class="sub">Burgers en el desayuno</div><div class="regla"><b></b><i></i></div>{BURGER_DES}<div style="height:10px"></div>{"".join(BURGERS[i].split("<div class=\"des\">")[0] + "</div>" for i in range(3))}</div>' +
    '<div class="abs" style="left:76px;right:76px;top:390px;display:flex;justify-content:space-between">' +
    celda_d('Café de grano', 45, 'cafe', '') + celda_d('Jugo de naranja', 59, 'jugo', '') + celda_d('Licuados', 69, 'licuado', '') + celda_d('Pan dulce', 35, 'pan-dulce', '') + '</div>' +
    foto_d('hotcakes', -20, 570, 520, 460, top=34, bot=90, a=8, b=84, pos='50% 60%') + foto_d('pancita', 420, 630, 420, 380, top=34, bot=90, a=20, b=94, z=2, pos='50% 70%'),
    cab='Aurelius · A la carta', pie=REDES, cls='n')
open('carta.html', 'w').write(HEAD + portada('Menú · A la carta', 'Elige tu batalla.') + d1 + d2 + c2 + c3 + c4)

kd = pag(
    titular('<span style="font-size:25px;letter-spacing:5px">El desayuno también se conquista</span>', 'Todo esto entra en el come todo. Pide, repite y vuelve a pedir.') +
    parada('Clásicos del Alba', 'Desayunos', 'Aquí el que repite no es por necio: es por gusto.', ['Chilaquiles rojos', 'Chilaquiles verdes', 'Enchiladas', 'Huevos al gusto', 'Molletes'], 'left:70px;top:186px;width:318px') +
    parada('Comal y Plancha', 'Desayunos', 'Y las burgers del Coliseo también se levantan temprano.', ['Sincronizadas', 'Hot cakes', 'Bagel', 'Pancita', 'Pan dulce'], 'left:428px;top:186px;width:318px') +
    foto_r('ct-chilaquiles', 0, 390, 350, 290) + foto_r('ct-hotcakes', 233, 390, 350, 290) + foto_r('ct-huevos', 466, 390, 350, 290) +
    foto_r('ct-molletes', 100, 640, 350, 290) + foto_r('ct-enchiladas', 366, 640, 350, 290) +
    f'<div class="abs letras" style="left:110px;right:110px;top:964px;text-align:center;z-index:3">{R_COME}</div>', cab='Aurelius · Come todo', cls='n')
open('cometodo.html', 'w').write(HEAD + k1 + kd + k2 + k3 + k4)
