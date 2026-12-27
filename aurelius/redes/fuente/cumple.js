// globos, confeti, esquinas, laureles (deterministas)
function R(i){const x=Math.sin(i*91.7+17.3)*43758.5453;return x-Math.floor(x)}
function globo(x,y,w,rot,col,id){const h=w*1.22;const g=col==='oro'?['#fff4cf','#f2c45e','#b77d1c','#6b4108']:['#c9f0a6','#5aa033','#2c5e18','#123409'];
 return `<svg class="globo" style="left:${x}px;top:${y}px;width:${w}px;height:${h*2}px;transform:rotate(${rot}deg)" viewBox="0 0 100 244">
 <defs><radialGradient id="g${id}" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="${g[0]}"/><stop offset=".35" stop-color="${g[1]}"/><stop offset=".8" stop-color="${g[2]}"/><stop offset="1" stop-color="${g[3]}"/></radialGradient></defs>
 <path d="M50 122 C 46 150, 58 170, 50 195 S 44 225, 52 244" stroke="rgba(240,215,150,.7)" stroke-width="1.2" fill="none"/>
 <path d="M50 2 C 80 2 98 28 98 56 C 98 90 72 114 52 120 L 55 126 L 45 126 L 48 120 C 28 114 2 90 2 56 C 2 28 20 2 50 2 Z" fill="url(#g${id})"/>
 <ellipse cx="32" cy="34" rx="10" ry="18" fill="rgba(255,255,255,.55)" transform="rotate(25 32 34)"/>
 <ellipse cx="72" cy="86" rx="5" ry="9" fill="rgba(255,255,255,.18)" transform="rotate(25 72 86)"/></svg>`}
function confeti(n,W,H,seed,zonas){let s='';const cols=['#f3cd74','#ffe7a3','#d9a441','#fff6e0','#5aa033','#9fd36a'];
 for(let i=0;i<n;i++){const r=k=>R(seed+i*7+k);let x=r(1)*W,y=r(2)*H;
  if(zonas&&zonas.some(z=>x>z[0]&&x<z[2]&&y>z[1]&&y<z[3]))continue;
  const big=r(3);const w=6+big*16,h=big>.5?w*.45:w;const c=cols[Math.floor(r(4)*cols.length)];const bl=r(5)>.82?`filter:blur(${2+r(6)*4}px);`:'';
  const rad=big>.5?'2px':'50%';s+=`<div class="conf" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${c};border-radius:${rad};transform:rotate(${r(7)*360}deg);opacity:${.55+r(8)*.45};${bl}"></div>`}
 return s}
function esquinas(W,H){const p='<svg viewBox="0 0 70 70"><path d="M2 68V2h66" fill="none" stroke="#d9ae52" stroke-width="3"/><path d="M12 68V12h56" fill="none" stroke="#d9ae52" stroke-width="1.5"/><rect x="20" y="20" width="10" height="10" fill="#d9ae52" transform="rotate(45 25 25)"/></svg>';
 return [[22,22,0],[W-92,22,90],[W-92,H-92,180],[22,H-92,270]].map(([x,y,r])=>`<div class="esq" style="left:${x}px;top:${y}px;transform:rotate(${r}deg)">${p}</div>`).join('')}
function laurel(w,flip){let s='';for(let i=0;i<11;i++){const t=i/10;const a=Math.PI*(1.05-t*0.85);const cx=150+130*Math.cos(a),cy=150+130*Math.sin(a)*-1+0;
  const ang=(-a*180/Math.PI)+ (i%2?40:-40)+90;s+=`<ellipse cx="${cx}" cy="${300-cy}" rx="9" ry="22" fill="url(#lg)" transform="rotate(${ang} ${cx} ${300-cy})"/>`}
 return `<svg viewBox="0 0 300 300" style="width:${w}px;height:${w}px;${flip?'transform:scaleX(-1)':''}"><defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0bf"/><stop offset=".5" stop-color="#e0a83f"/><stop offset="1" stop-color="#8a5a12"/></linearGradient></defs><path d="M${150+130*Math.cos(Math.PI*1.05)} ${300-(150-130*Math.sin(Math.PI*1.05))} A130 130 0 0 1 ${150+130*Math.cos(Math.PI*.2)} ${300-(150-130*Math.sin(Math.PI*.2))}" fill="none" stroke="#c9912f" stroke-width="3"/>${s}</svg>`}
const IG='<svg width="34" height="34" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="6" fill="none" stroke="#e9c46a" stroke-width="2"/><circle cx="12" cy="12" r="4.5" fill="none" stroke="#e9c46a" stroke-width="2"/><circle cx="17.6" cy="6.4" r="1.4" fill="#e9c46a"/></svg>';
const TT='<svg width="32" height="34" viewBox="0 0 24 24"><path fill="#e9c46a" d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/></svg>';
const FB='<svg width="34" height="34" viewBox="0 0 24 24"><path fill="#e9c46a" d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>';
const PIN='<svg width="26" height="34" viewBox="0 0 24 32"><path fill="#e9c46a" d="M12 0C5.4 0 0 5.4 0 12c0 9 12 20 12 20s12-11 12-20C24 5.4 18.6 0 12 0zm0 17a5 5 0 1 1 0-10 5 5 0 0 1 0 10z"/></svg>';
function pie(){return `<div class="dir">${PIN} PLAZA ALLENDE · C. IGNACIO ALLENDE 20-A · COACALCO</div>
 <div class="redes"><span>${IG}@aurelius.mx</span><span>${TT}@aureliusmx</span><span>${FB}Aurelius</span></div>`}
function nopaga(size){return `<div class="s">NO PAGA!</div><div class="f oro">NO PAGA!</div><div class="f brillo">NO PAGA!</div>`}
