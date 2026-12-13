s=open('come-todo.html').read()
css=s[s.index('<style>'):s.index('</style>')]+'''.aviso{position:absolute;right:70px;bottom:40px;font-family:Cinzel;font-size:26px;letter-spacing:5px;color:#EFE4C8;opacity:.85;text-shadow:0 2px 6px #000}
.prec{display:inline-block;margin-top:34px;font-size:84px;font-weight:700;color:#EFE4C8;padding:6px 40px 0;border-radius:14px}
.fila{position:absolute;left:0;right:0;bottom:190px;display:flex;justify-content:center;align-items:flex-end;gap:22px;filter:drop-shadow(0 28px 22px rgba(0,0,0,.7))}
.fila img{height:330px;flex:none}
</style>'''
js=s[s.index('<script>'):s.index('// 1')]
js=js.replace('const T=33.8','const T=37')
body='''<div id="shot">
<div class="lam"></div><div class="veta"></div><div class="osc"></div><div id="brasas"></div>
<div class="esc" id="e1"><div class="halo"></div>
 <div class="cen" style="top:330px"><div id="h1" class="oro" style="font-size:250px;font-weight:700;letter-spacing:6px;line-height:1">¿Con sed?</div>
 <div id="h2" class="it" style="font-size:86px;margin-top:40px">Esto te va a gustar…</div></div></div>
<div class="esc" id="e2"><div class="halo"></div>
 <div class="cen" style="top:100px"><div id="c0" style="font-size:54px;letter-spacing:22px;color:#8fd45c;text-shadow:0 3px 8px #000">Aurelius presenta</div></div>
 <div class="cen" style="top:215px;font-size:124px;font-weight:700;letter-spacing:5px;line-height:1;white-space:nowrap"><span id="c1" class="oro" style="display:inline-block">Cerveza</span> <span id="c2" class="oro" style="display:inline-block">sin límite</span></div>
 <div class="cen" style="top:400px"><div id="pr" style="display:inline-block;font-size:400px;font-weight:700;line-height:1;color:#EFE4C8;text-shadow:0 12px 0 #6b4410,0 0 90px rgba(206,152,65,.55)">$<span id="num">0</span></div></div>
 <div class="cen" style="top:850px"><div id="pp" class="verde" style="display:inline-block;font-size:56px;letter-spacing:10px;color:#EFE4C8;padding:12px 60px 2px;border-radius:14px">Por persona · En tarro</div></div></div>
<div class="esc" id="e3"><div class="luzf" style="top:40px;height:1000px"></div><div class="foto" style="top:110px;height:840px;right:20px"><img id="tr" src="../recortes/tarro.png"></div>
 <div style="position:absolute;left:110px;top:230px;width:900px">
  <div id="t1" style="font-size:44px;letter-spacing:10px;color:#8fd45c;text-shadow:0 3px 8px #000">All you can beer</div>
  <div id="t2" class="oro" style="font-size:150px;font-weight:700;line-height:1.02;margin-top:14px">Bien fría<br>y en tarro</div>
  <div id="t3" class="raya" style="width:420px"></div>
  <div id="t4" class="it" style="font-size:74px;margin-top:30px;line-height:1.1;text-shadow:0 3px 10px #000">Bebe sin límites,<br>vive sin excusas.</div></div></div>
<div id="platos"></div>
<div class="esc" id="e3x"><div class="sello" style="text-shadow:0 3px 8px #000">Cervezas preparadas <span style="color:#8fd45c">de la casa</span></div></div>
<div class="esc" id="e4"><div class="cen" style="top:110px"><div id="q1" class="oro" style="font-size:170px;font-weight:700;letter-spacing:4px;line-height:1">¿Cuál es la tuya?</div></div>
 <div class="fila" id="fila"><img src="../recortes/cantarito.png"><img src="../recortes/mango-habanero.png"><img src="../recortes/tamarindo.png"><img src="../recortes/tarro.png" style="height:410px"><img src="../recortes/gladiadora.png"><img src="../recortes/chelada.png"><img src="../recortes/michelada.png"></div></div>
<div class="esc" id="e5"><div class="halo"></div>
 <div class="cen" style="top:36px"><img id="lg" src="../../redes/fuente/logo-real.png" style="height:180px"></div>
 <div class="cen" style="top:232px"><div id="f1" class="oro" style="font-size:112px;font-weight:700;letter-spacing:5px;line-height:1">Cerveza sin límite</div></div>
 <div class="cen" style="top:345px"><div id="f2" style="display:inline-block;font-size:250px;font-weight:700;line-height:1;text-shadow:0 10px 0 #6b4410,0 0 80px rgba(206,152,65,.5)">$349</div></div>
 <div class="cen" style="top:610px"><div id="f3" style="display:inline-block;font-size:64px;letter-spacing:10px;color:#EFE4C8;padding:14px 60px 4px;border-radius:16px;font-weight:700" class="verde">Pídela a tu mesero</div></div>
 <div class="cen" style="top:750px"><div id="f5" class="oro" style="display:inline-block;font-size:84px;font-weight:700;letter-spacing:4px">Conquistando el come todo</div></div>
 <div class="cen it" id="f4" style="top:905px;font-size:31px;padding:0 180px;color:#EFE4C8;line-height:1.2;text-shadow:0 2px 8px #000">Promoción por persona. Para seguir consumiendo alcohol debe haber alimento en la mesa. Venta solo a mayores de 18 años. Evita el exceso. Aplican términos y condiciones.</div></div>
<div class="esc" id="av"><div class="aviso">Evita el exceso · Solo mayores de 18 años</div></div>
<div class="barra" id="barra"></div><div class="flash" id="flash"></div>
</div>
'''
rest='''// 1
vis($('e1'),.2,3.3,.3,.25);A($('h1'),pop,.3,.8);A($('h1'),[{transform:'scale(1)'},{transform:'scale(1.07)'}],1.1,2.3,'linear');A($('h2'),sube,1.5,.7);
vis($('e2'),3.3,8.8,.2,.3);A($('c0'),sube,3.4,.6);A($('c1'),pop,3.7,.55);A($('c2'),pop,4.05,.55);A($('pr'),[{opacity:0,transform:'scale(.3)'},{opacity:1,transform:'scale(1.12)',offset:.7},{opacity:1,transform:'scale(1)'}],4.6,.9);A($('pr'),[{transform:'scale(1)'},{transform:'scale(1.06)'},{transform:'scale(1)'}],5.9,2.6,'ease-in-out');A($('pp'),sube,5.5,.6);
// tarro
vis($('e3'),8.8,13.6,.25,.25);A($('tr'),[{transform:'translateY(120px) scale(.85)',opacity:0,offset:0,easing:E},{transform:'none',opacity:1,offset:.2,easing:'linear'},{transform:'scale(1.06)',opacity:1,offset:1}],8.8,5,'linear');A($('t1'),izq,9,.5);A($('t2'),izq,9.15,.6);A($('t3'),[{transform:'scaleX(0)'},{transform:'scaleX(1)'}],9.6,.5);A($('t4'),sube,11,.6);
// preparadas
const P=[['cantarito','Cantarito Cervecero','Naranja, toronja y limón.',149],['mango-habanero','Mango Habanero','Mango, chamoy y chile habanero.',149],['tamarindo','Tamarindo de Guerra','Tamarindo, chamoy y chile.',149],['gladiadora','Gladiadora de Mango','Mango, chamoy y Tajín.',149],['chelada','Chelada Imperial','Cerveza, limón y sal.',119],['michelada','Michelada Aurelius','Limón, salsas, chile y escarchado.',139]];
const S3=13.6,D=1.9;let h='';P.forEach((p,i)=>{const w=p[1].split(' ');h+=`<div class="esc" id="p${i}"><div class="luzf" style="top:40px;height:1000px"></div><div class="foto" style="top:150px;height:790px;right:20px"><img id="i${i}" src="../recortes/${p[0]}.png"></div><div class="nom" style="top:270px;width:900px"><div class="t oro" id="t_${i}" style="font-size:118px;line-height:1.02">${w[0]}<br>${w.slice(1).join(' ')}</div><div class="raya" id="r${i}"></div><div class="l it" id="l${i}" style="max-width:820px">${p[2]}</div><div id="s${i}"><span class="prec verde">$${p[3]}</span></div></div></div>`});$('platos').innerHTML=h;
P.forEach((p,i)=>{const s=S3+i*D;vis($('p'+i),s,s+D+.12,.14,.14);A($('i'+i),[{transform:'translateX(140px) scale(.9)',offset:0,easing:E},{transform:'none',offset:.3,easing:'linear'},{transform:'scale(1.06)',offset:1}],s,D+.2,'linear');A($('t_'+i),izq,s+.08,.55);A($('r'+i),[{transform:'scaleX(0)'},{transform:'scaleX(1)'}],s+.3,.5);A($('l'+i),sube,s+.35,.5);A($('s'+i),[{opacity:0,transform:'scale(.4)'},{opacity:1,transform:'scale(1)'}],s+.55,.5)});
const F3=S3+P.length*D;vis($('e3x'),S3+.2,F3,.3,.2);
// fila
vis($('e4'),F3,F3+3,.3,.3);A($('q1'),pop,F3+.2,.7);[...$('fila').children].forEach((im,k)=>A(im,[{opacity:0,transform:'translateY(160px)'},{opacity:1,transform:'none'}],F3+.25+k*.1,.7));
// final
const S5=F3+3;vis($('e5'),S5,T-.1,.3,.6);A($('lg'),[{opacity:0,transform:'scale(.6)'},{opacity:1,transform:'scale(1)'}],S5+.1,.7);A($('f1'),sube,S5+.3,.6);A($('f2'),[{opacity:0,transform:'scale(.3)'},{opacity:1,transform:'scale(1.1)',offset:.7},{opacity:1,transform:'scale(1)'}],S5+.6,.7);A($('f3'),sube,S5+1.1,.6);A($('f4'),[{opacity:0},{opacity:1}],S5+1.4,.6);A($('f5'),pop,S5+6.1,.7);A($('f5'),[{transform:'scale(1)'},{transform:'scale(1.05)'}],S5+6.8,3,'linear');
vis($('av'),3.5,S5,.4,.3);
pulsos($('flash'),[3.3,5.2,8.8,F3,S5,S5+6.1],.5,.45);
const kb=[{left:'-400px',offset:0}];P.forEach((p,i)=>{const s=S3+i*D;kb.push({left:'-400px',offset:(s-.12)/T},{left:'2100px',offset:(s+.3)/T},{left:'-400px',offset:(s+.31)/T})});kb.push({left:'-400px',offset:1});$('barra').animate(kb,{duration:T*1000,fill:'both'});
window.seek=t=>{document.getAnimations().forEach(a=>{a.pause();a.currentTime=t*1000});const u=Math.min(1,Math.max(0,(t-4.6)/1.0));$('num').textContent=Math.round(349*(1-Math.pow(1-u,3)))};
window.DUR=T;seek(0);
</script>
'''
open('cerveza.html','w').write('<!doctype html><meta charset="utf-8">\n'+css+'\n'+body+js+rest)
