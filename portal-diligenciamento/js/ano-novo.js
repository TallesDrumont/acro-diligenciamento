/* =====================================================================
 * ACRO | Diligenciamento — Tema de Ano Novo (v1.10)
 * ---------------------------------------------------------------------
 * Mesmos desenhos do Painel de Faturamento (balões com o ano, fogos,
 * confete, luzes, estrelas, champanhe e a turma dançando).
 * Só enfeita: não lê nem grava pedidos.
 *
 * LIGA E DESLIGA SOZINHO: de 23 de dezembro a 6 de janeiro, todo ano.
 * O ano dos balões também muda sozinho.
 *   - Mudar o período: ajuste INICIO e FIM abaixo ('MM-DD'). O Natal
 *     termina na véspera: ajuste também o FIM em js/natal.js.
 *   - Desligar já: troque ATIVO para false.
 *   - Ver fora de época: acrescente ?anonovo=1 ao endereço (?anonovo=0 esconde).
 * ===================================================================== */
'use strict';
(() => {
const ATIVO = true, INICIO = '12-23', FIM = '01-06';

const d = new Date(), hoje = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const busca = new URLSearchParams(location.search), forcar = busca.get('anonovo');
const naEpoca = INICIO <= FIM ? hoje >= INICIO && hoje <= FIM : hoje >= INICIO || hoje <= FIM;
if (busca.get('natal') === '1' || forcar === '0' || (forcar !== '1' && !(ATIVO && naEpoca))) return;

const virou = d.getMonth() < 6;                      // de janeiro em diante mostra só o ano novo
const ANO = d.getFullYear() + (virou ? 0 : 1);
const raiz = document.documentElement;
raiz.classList.add('ano-novo');

/* ---------- Desenhos (iguais aos do Painel de Faturamento) ---------- */
const TAU=Math.PI*2, lim=v=>Math.max(0,Math.min(1,v)), suave=v=>{v=lim(v);return v*v*(3-2*v)};
const DIG={2:'M8 22C8 2 48 2 48 24C48 44 16 54 8 76H50',0:'M28 7C54 7 54 76 28 76C2 76 2 7 28 7z',6:'M43 8C22 14 8 34 8 54C8 84 50 84 50 56C50 34 17 34 9 55',7:'M7 9H50C38 28 27 50 23 77',
 1:'M14 22L32 9V77',3:'M9 14C24 0 48 8 46 26C45 38 34 41 25 41C38 41 50 46 49 60C47 82 18 82 7 68',4:'M38 77V8L6 56H52',5:'M46 9H14L11 38C28 28 50 36 49 56C47 82 18 82 8 68',
 8:'M28 8C50 8 50 40 28 40C6 40 6 8 28 8zM28 40C56 40 56 77 28 77C0 77 0 40 28 40z',9:'M13 76C34 70 48 50 48 30C48 0 6 0 6 28C6 50 39 50 47 29'};
const digito=(n,cls)=>`<g class="${cls}"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${DIG[n]}" stroke="#a8770f" stroke-width="23"/><path d="${DIG[n]}" stroke="#ffc93c" stroke-width="18"/><path d="${DIG[n]}" stroke="#ffe08a" stroke-width="9" transform="translate(-1 -1.5)"/><path d="${DIG[n]}" stroke="#fffbe6" stroke-width="2.600" transform="translate(-3 -4)" stroke-dasharray="26 16"/></g></g>`;
const EST='M0-13l3.800 8 8.700 1.100-6.400 6 1.700 8.600L0 6.500l-7.800 4.200 1.700-8.600-6.400-6 8.700-1.100z';
const estrela=(x,y,e,c)=>`<g class="an-pend" style="transform-origin:${x}px 0"><path d="M${x} 0V${y-12*e}" stroke="#9bb8ad" stroke-width="2"/><path d="${EST}" transform="translate(${x} ${y}) scale(${e})" fill="${c}"/></g>`;
const balao=(x,y,r,c,bx,by)=>`<g class="an-balao" style="transform-origin:${bx}px ${by}px"><path d="M${x} ${y+r*1.250}Q${x+(bx-x)*.2} ${(y+by)/2} ${bx} ${by}" stroke="#8faea2" stroke-width="1.800" fill="none"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r*1.200}" fill="${c}"/><path d="M${x-5} ${y+r*1.200+5}L${x} ${y+r*1.150}L${x+5} ${y+r*1.200+5}z" fill="${c}"/><ellipse cx="${x-r*.35}" cy="${y-r*.45}" rx="${r*.2}" ry="${r*.32}" fill="#fff" opacity=".55"/></g>`;
const garrafa=x=>`<g transform="translate(${x} 1000)"><path d="M-9-150h18v34c0 16 15 20 15 42V-6q0 6-6 6h-36q-6 0-6-6V-74c0-22 15-26 15-42z" fill="#1f8a6c"/><path d="M-11-158h22v40q-11 7-22 0z" fill="#ffc93c"/><rect x="-24" y="-66" width="48" height="38" fill="#fdf6dc"/><path d="${EST}" transform="translate(0 -47)" fill="#d9a21b"/><path d="M-17-78V-8" stroke="#fff" stroke-width="3.500" opacity=".3" stroke-linecap="round"/></g>`;
const taca=(x,dir)=>`<g class="an-taca" style="transform-origin:${x}px 1000px;--lado:${dir}"><path d="M${x-11} 912h22l-2.500 38q-8.500 13-17 0z" fill="#fff" stroke="#9bb8ad" stroke-width="1.800"/><path d="M${x-10} 924h20l-2 25q-8 11-16 0z" fill="#ffd35a"/><path d="M${x} 958V996M${x-10} 998H${x+10}" stroke="#9bb8ad" stroke-width="3" stroke-linecap="round"/><circle cx="${x-3}" cy="942" r="1.500" fill="#fff"/><circle cx="${x+3}" cy="934" r="1.500" fill="#fff"/></g>`;
const lado=(g,t1,t2,sx)=>balao(sx-20,700,22,'#ffc93c',g,846)+balao(sx+22,680,21,'#08745d',g,846)+balao(sx+2,640,23,'#d7e638',g,846)+garrafa(g)+taca(t1,1)+taca(t2,-1);
const PELE=['#f0c39c','#8d5a3a','#c98e62','#5f3b26','#e3ad82'],G=[
 {x:140,p:1,r:'#ffc93c',b:'#fff6da',c:'cacho',k:'#2a1a12',m:0,saia:1},{x:206,p:0,r:'#ffffff',b:'#cfe3da',c:'curto',k:'#5a3820',m:1},
 {x:272,p:3,r:'#d7e638',b:'#ffffff',c:'curto',k:'#17100c',m:2,v:1},{x:338,p:2,r:'#ffffff',b:'#ffffff',c:'longo',k:'#3a2114',m:0,saia:1,v:1},{x:404,p:4,r:'#5fc7a4',b:'#fff6da',c:'curto',k:'#8b8f8d',m:1},
 {x:1516,p:2,r:'#ffc93c',b:'#ffffff',c:'curto',k:'#22150e',m:2,v:1},{x:1582,p:0,r:'#d7e638',b:'#d7e638',c:'longo',k:'#b9772f',m:0,saia:1},{x:1648,p:3,r:'#ffffff',b:'#cfe3da',c:'curto',k:'#17100c',m:1},
 {x:1714,p:1,r:'#5fc7a4',b:'#5fc7a4',c:'coque',k:'#1f130d',m:2,saia:1,v:1},{x:1780,p:4,r:'#ffffff',b:'#fff6da',c:'curto',k:'#4a2c18',m:0}];
const CAB={curto:'<path d="M-9.500-1C-11-13 11-13 9.500-1C7-6 2-7-3-6.500-6-6-8-4-9.500-1z"/>',cacho:'<g><circle cx="-8" cy="-3" r="5"/><circle cx="-5" cy="-8" r="5.500"/><circle cx="1" cy="-10" r="5.500"/><circle cx="7" cy="-7" r="5"/><circle cx="9" cy="-2" r="4.500"/></g>',longo:'<path d="M-9.500 0C-11-13 11-13 9.500 0C7-6 1-7-2-7-6-6-8-4-9.500 0z"/>',coque:'<circle cx="0" cy="-13" r="5"/><path d="M-9.500-1C-11-12 11-12 9.500-1C5-7-5-7-9.500-1z"/>'};
const pessoa=(g,x)=>`<g class="pes" transform="translate(${x} 122)"><ellipse cx="0" cy="1" rx="19" ry="3" fill="#00392e" opacity=".6"/>
 <g fill="none" stroke-linecap="round" stroke-linejoin="round"><path class="p1" stroke="${g.saia?PELE[g.p]:g.b}" stroke-width="${g.saia?5:7}"/><path class="p2" stroke="${g.saia?PELE[g.p]:g.b}" stroke-width="${g.saia?5:7}"/><path class="s1" stroke="#ffd35a" stroke-width="4.500"/><path class="s2" stroke="#ffd35a" stroke-width="4.500"/></g>
 ${g.c==='longo'?`<path class="cab2" fill="${g.k}"/>`:''}<path class="saia" fill="${g.b}"/><path class="tronco" fill="${g.r}" stroke="${g.r}" stroke-width="4" stroke-linejoin="round"/>
 <g fill="none" stroke-linecap="round" stroke-linejoin="round"><path class="b1" stroke="${PELE[g.p]}" stroke-width="5"/><path class="b2" stroke="${PELE[g.p]}" stroke-width="5"/><path class="m1" stroke="${g.r}" stroke-width="6.500"/><path class="m2" stroke="${g.r}" stroke-width="6.500"/></g>
 <g class="rosto"><path d="M0 6V14" stroke="${PELE[g.p]}" stroke-width="6"/><circle r="9" fill="${PELE[g.p]}"/><circle cx="-3.200" cy="-.5" r="1.200" fill="#24160e"/><circle cx="3.200" cy="-.5" r="1.200" fill="#24160e"/><path d="M-3.500 3Q0 6.800 3.500 3z" fill="#fff"/><g fill="${g.k}">${CAB[g.c]}</g></g>
 ${g.v?'<g class="vela"><path d="M0 0V-11" stroke="#dfe7e3" stroke-width="1.500"/><g class="faisca" stroke="#f2a71b" stroke-width="1.600" stroke-linecap="round"><path d="M0-19V-3M-8-11H8M-5.500-16.500L5.500-5.500M5.500-16.500L-5.500-5.500"/><circle cy="-11" r="2.500" fill="#fff" stroke="none"/></g></g>':''}</g>`;
const f1=v=>v.toFixed(2);
const junta=(x,y,X,Y,l,d)=>{const dx=X-x,dy=Y-y,D=Math.min(Math.hypot(dx,dy),2*l-.01),e=Math.sqrt(l*l-D*D/4),H=Math.hypot(dx,dy)||1;return[(x+X)/2-dy/H*e*d,(y+Y)/2+dx/H*e*d];};

/* ---------- Animação ligada ou pausada (mesma preferência do tema de Natal) ---------- */
const CHAVE = 'acro-natal-animacao';
let animar = !matchMedia('(prefers-reduced-motion: reduce)').matches;
try { const g = localStorage.getItem(CHAVE); if (g) animar = g === 'sim'; } catch { /* sem armazenamento */ }

function montar() {
  const L20 = 20, $q = s => document.querySelector(s);
  const criar = (tag, cls, pai, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; e.setAttribute('aria-hidden', 'true'); pai.append(e); return e; };
  const topo = $q('.top'), menu = document.getElementById('sidebar'), rodape = $q('.page-footer'), rotulo = document.getElementById('operatorLabel');

  /* Confete no fundo da página; confete e fogos no cabeçalho */
  const confete = criar('canvas', 'an-confete', document.body), ceu = criar('canvas', 'an-ceu', topo);
  /* Balões com o ano, atrás dos textos do cabeçalho */
  const novo = String(ANO), velho = String(ANO - 1), casas = [...novo].map((n, i) => ({ novo: n, velho: velho[i], muda: !virou && n !== velho[i] }));
  const ano = criar('div', 'an-ano', topo, `<svg viewBox="-14 -14 312 112">${casas.map(c => (c.muda ? digito(c.velho, 'an-sai') : '') + digito(c.novo, 'an-fica')).join('')}</svg>`);
  const fica = [...ano.querySelectorAll('.an-fica')], sai = [...ano.querySelectorAll('.an-sai')];
  casas.forEach((c, i) => { c.n = fica[i]; if (c.muda) c.v = sai.shift(); });
  /* Fio de luzes sob o cabeçalho */
  const luzes = criar('div', 'an-luzes', document.body);
  /* Menu lateral: estrelas penduradas, balões, champanhe e taças */
  criar('div', 'an-estrelas', menu, `<svg width="84" height="124" viewBox="0 0 84 124">${estrela(14, 44, 1, '#ffc93c')}${estrela(40, 96, .85, '#d7e638')}${estrela(66, 66, 1.25, '#08745d')}</svg>`);
  const brinde = `<svg viewBox="-12 606 130 398">${lado(30, 66, 90, 46)}</svg>`;
  menu.insertBefore(criar('div', 'an-brinde', menu, brinde), menu.querySelector('.side-footer'));
  /* Fim da página: brinde nos cantos e a turma dançando no rodapé */
  const cena = criar('div', 'an-cena', document.body), turma = (a, b) => `<svg class="an-turma" viewBox="0 0 330 130" width="330" height="130">${G.slice(a, b).map((g, i) => pessoa(g, 33 + i * 66)).join('')}</svg>`;
  cena.innerHTML = `<div class="an-canto">${brinde}</div>${turma(0, 5)}<span></span>${turma(5, 10)}<div class="an-canto">${brinde}</div>`;
  rodape.before(cena);
  rodape.firstElementChild.insertAdjacentHTML('afterend', `<strong class="an-votos">Feliz ${ANO}!</strong>`);

  /* Botão que pausa ou retoma os movimentos */
  const botao = document.createElement('button');
  botao.type = 'button'; botao.className = 'an-botao'; botao.id = 'anoNovoBotao';
  botao.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v5M12 17v5M2 12h5M17 12h5M5 5l3.500 3.500M15.500 15.500L19 19M19 5l-3.500 3.500M8.500 15.500L5 19"/></svg><span>Feliz ${ANO}!</span>`;
  rotulo.after(botao);

  /* ---------- Medidas ---------- */
  const cores = ['#ffc93c', '#d7e638', '#ffffff', '#35b58f'];
  let L = 0, A = 0, T = 0;
  function centralizar() { // o ano fica no vão entre o título e o nome de quem está usando
    const ini = topo.querySelector('strong').getBoundingClientRect().right, fim = (rotulo.offsetWidth ? rotulo : botao).getBoundingClientRect().left, w = ano.firstChild.getBoundingClientRect().width;
    ano.style.visibility = fim - ini > w + 8 ? 'visible' : 'hidden';
    ano.firstChild.style.left = (ini + fim - w) / 2 + 'px';
  }
  function medir() {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    L = raiz.clientWidth; A = innerHeight; T = topo.clientHeight;
    for (const [c, h] of [[confete, A], [ceu, T]]) { c.width = L * dpr; c.height = h * dpr; c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0); }
    const n = Math.max(3, Math.round(L / 120)), w = L / n; let fio = '', lamp = '', k = 0;
    for (let i = 0; i < n; i++) {
      const x = i * w; fio += `M${x} 0Q${x + w / 2} 20 ${x + w} 0`;
      for (const u of [.17, .5, .83]) {
        const bx = x + w * u, by = 40 * u * (1 - u), c = cores[k % 4];
        lamp += `<g class="an-luz" style="animation-delay:-${(k % 4) * .5}s"><circle cx="${bx}" cy="${by + 8}" r="10" fill="${c}" opacity=".3"/><rect x="${bx - 2.5}" y="${by - 2}" width="5" height="5" fill="#004639"/><circle cx="${bx}" cy="${by + 8}" r="4.500" fill="${c}" stroke="rgba(0,70,57,.4)"/></g>`; k++;
      }
    }
    luzes.innerHTML = `<svg width="${L}" height="30"><path d="${fio}" stroke="#004639" stroke-width="2" fill="none"/>${lamp}</svg>`;
    centralizar();
  }

  /* ---------- Confete e fogos ---------- */
  let sd = 11; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const claro = ['#ffd35a', '#d7e638', '#ffffff', '#7fd3b6'], escuro = ['#e3ac22', '#b9c722', '#08745d', '#5fb498'];
  const papeis = Array.from({ length: 130 }, () => ({ x: R(), y: R(), v: 26 + R() * 44, a: 6 + R() * 18, s: .4 + R() * .8, f: R() * TAU, g: 1.2 + R() * 2.4, w: 4.5 + R() * 4.5, h: 2.6 + R() * 2.6, c: Math.floor(R() * 4) }));
  const fogos = [[.6, .42], [1.9, .3], [3.6, .7], [5.6, .5], [6.2, .66], [6.9, .4], [7.6, .74], [8.7, .12], [10, .43], [11.3, .69], [12.7, .33], [13.6, .97], [14.9, .4], [15.15, .7], [16.6, .25], [17.8, .45], [18.6, .72]].map(([t, x], i) => ({ t, x, y: .32 + R() * .3, c: ['#ffd35a', '#d7e638', '#ffffff', '#8ff0cf'][i % 4], r: 28 + R() * 12, q: R() }));
  function chover(c, h, lista, cor, t) {
    const cx = c.getContext('2d'); cx.clearRect(0, 0, L, h);
    for (const p of lista) {
      const y = (p.y * (h + 30) + p.v * t) % (h + 30) - 15, x = p.x * L + Math.sin(p.f + p.s * t) * p.a, g = p.f + p.g * t;
      cx.save(); cx.translate(x, y); cx.rotate(p.f + Math.sin(g) * .8); cx.scale(1, .25 + .75 * Math.abs(Math.cos(g))); cx.globalAlpha = .7; cx.fillStyle = cor[p.c]; cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); cx.restore();
    }
    return cx;
  }
  function estourar(cx, t) {
    cx.lineCap = 'round';
    for (const f of fogos) {
      const a = (t - f.t + L20) % L20, X = f.x * L, Y = f.y * T;
      if (a < .5) { const u = a / .5, y = T + (Y - T) * (1 - (1 - u) * (1 - u)); cx.strokeStyle = f.c; cx.globalAlpha = .8; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(X, y); cx.lineTo(X, y + 9 * (1 - u) + 2); cx.stroke(); }
      else if (a < 2.3) {
        const u = (a - .5) / 1.8, ex = 1 - Math.pow(1 - u, 3), al = Math.pow(1 - u, .65); cx.strokeStyle = cx.fillStyle = f.c;
        for (const [m, n, lw] of [[1, 16, 1.7], [.55, 10, 1.3]]) for (let i = 0; i < n; i++) {
          const g = (i + f.q) * TAU / n, r = f.r * m * ex, r0 = Math.max(0, r - 11 * m * (1 - u * .6)), c = Math.cos(g), z = Math.sin(g), q = 8 * u * u;
          cx.globalAlpha = al * .85; cx.lineWidth = lw; cx.beginPath(); cx.moveTo(X + c * r0, Y + z * r0 + q * .7); cx.lineTo(X + c * r, Y + z * r + q); cx.stroke();
          cx.globalAlpha = al; cx.beginPath(); cx.arc(X + c * (r + 2.5), Y + z * (r + 2.5) + q, lw * .8, 0, TAU); cx.fill();
        }
        if (u < .2) { cx.globalAlpha = (1 - u / .2) * .6; cx.beginPath(); cx.arc(X, Y, 9, 0, TAU); cx.fill(); }
      }
    }
    cx.globalAlpha = 1;
  }

  /* ---------- Balões do ano: o velho sobe e vai embora, o novo entra ---------- */
  function baloesDoAno(t) {
    casas.forEach((c, i) => {
      const bal = Math.sin(TAU * (t / 4 + i * .17)) * 3, rot = Math.sin(TAU * (t / 5 + i * .23)) * 3;
      const poe = (e, y, r) => e.setAttribute('transform', `translate(${i * 76} ${y}) rotate(${r} 28 42)`);
      if (virou) return poe(c.n, bal, rot);
      const entra = (1 - suave(t - i * .15)) * -150, some = suave(t - 18.7 - i * .1) * -150;
      if (!c.muda) return poe(c.n, bal + entra + some, rot);
      const foi = suave((t - 4.8) / 1.2); poe(c.v, bal + entra - foi * 160, rot + foi * 22);
      const k = lim((t - 5.7) / 1.1), mola = k <= 0 ? -160 : k >= 1 ? 0 : -160 * Math.pow(1 - k, 2) * Math.cos(k * 7);
      poe(c.n, (k >= 1 ? bal : bal * k) + mola + some, rot);
    });
  }

  /* ---------- Turma dançando ---------- */
  const pes = [...cena.querySelectorAll('.pes')], partes = pes.map(e => Object.fromEntries(['.p1', '.p2', '.s1', '.s2', '.b1', '.b2', '.m1', '.m2', '.saia', '.tronco', '.rosto', '.cab2', '.vela'].map(c => [c, e.querySelector(c)])));
function danca(t){pes.forEach((e,i)=>{const g=G[i],w=TAU*(t+i*.13),h=w/2,q=c=>partes[i][c],S=Math.sin,C=Math.cos;
 const hx=S(h)*5,pulo=Math.abs(S(w))*4,hy=-41-pulo,ox=hx*.3-S(h)*3,oy=hy-29,inc=S(h)*3;
 const pe1=[-8,-Math.max(0,S(h))*8],pe2=[8,-Math.max(0,-S(h))*8];
 for(const[n,sx,P,d]of[[1,-4.500,pe1,1],[2,4.500,pe2,-1]]){const a=hx+sx,[kx,ky]=junta(a,hy,P[0],P[1]-3,22,d);q('.p'+n).setAttribute('d',`M${f1(a)} ${f1(hy)}L${f1(kx)} ${f1(ky)}L${f1(P[0])} ${f1(P[1]-3)}`);q('.s'+n).setAttribute('d',`M${f1(P[0])} ${f1(P[1]-1)}h${n===1?-4:4}`);}
 q('.tronco').setAttribute('d',`M${f1(ox-8)} ${f1(oy+1)}L${f1(ox+8)} ${f1(oy+1)}L${f1(hx+6)} ${f1(hy)}L${f1(hx-6)} ${f1(hy)}z`);
 if(g.saia){const r=S(h-.7)*6;q('.saia').setAttribute('d',`M${f1(hx-8)} ${f1(hy-5)}H${f1(hx+8)}L${f1(hx+16+r)} ${f1(hy+21)}Q${f1(hx+r)} ${f1(hy+26)} ${f1(hx-16+r)} ${f1(hy+21)}z`);}
 let a1,a2; // mãos em relação aos ombros
 if(g.m===0){a1=[-13+S(h)*7,-20+C(w)*2];a2=[13+S(h)*7,-20+C(w)*2];}
 else if(g.m===1){const u=S(h);a1=[-15,-3-u*16];a2=[15,-3+u*16];}
 else{a1=[-14+S(w)*2,13+C(w)*3];a2=[11+S(h)*8,-21];}
 const maos=[];for(const[n,sx,A,d]of[[1,-9,a1,-1],[2,9,a2,1]]){const x=ox+sx,y=oy+2,X=x+A[0],Y=y+A[1],[kx,ky]=junta(x,y,X,Y,13,(A[1]<0?1:1)*d*(A[1]<0?1:-1)*-1);
  q('.b'+n).setAttribute('d',`M${f1(x)} ${f1(y)}L${f1(kx)} ${f1(ky)}L${f1(X)} ${f1(Y)}`);q('.m'+n).setAttribute('d',`M${f1(x)} ${f1(y)}L${f1(x+(kx-x)*.6)} ${f1(y+(ky-y)*.6)}`);maos.push([X,Y]);}
 q('.rosto').setAttribute('transform',`translate(${f1(ox+inc*.5)} ${f1(oy-13)}) rotate(${f1(inc*3)})`);
 const c2=q('.cab2');if(c2)c2.setAttribute('d',`M${f1(ox-10)} ${f1(oy-15)}Q${f1(ox)} ${f1(oy-30)} ${f1(ox+10)} ${f1(oy-15)}L${f1(ox+11-S(h-.8)*4)} ${f1(oy+8)}H${f1(ox-11-S(h-.8)*4)}z`);
 const v=q('.vela');if(v){v.setAttribute('transform',`translate(${f1(maos[1][0])} ${f1(maos[1][1])}) rotate(${f1(S(h)*12)})`);v.lastChild.setAttribute('transform',`translate(0 -11) rotate(${(t*90)%360}) scale(${f1(.8+.3*S(TAU*t*3+i))}) translate(0 11)`);}
});}

  /* ---------- Quadro ---------- */
  let cenaVisivel = false;
  function desenhar(t) {
    const c = t % L20;
    chover(confete, A, L < 700 ? papeis.slice(0, 50) : papeis, escuro, t);
    estourar(chover(ceu, T, papeis.slice(0, L < 700 ? 10 : 26), claro, t * .6), c);
    baloesDoAno(c);
    if (cenaVisivel || !animar) danca(c);
  }
  let quadro = 0, ultimo = 0, relogio = 0;
  const PARADO = 8.6; // momento mostrado com a animação pausada: ano novo no topo e fogos abertos
  function passo(agora) {
    quadro = requestAnimationFrame(passo);
    const dt = agora - ultimo; if (dt < 32) return; // cerca de 30 quadros por segundo: leve para deixar aberto o dia todo
    relogio += Math.min(dt, 100) / 1000; ultimo = agora; desenhar(relogio);
  }
  function aplicar() {
    cancelAnimationFrame(quadro);
    raiz.classList.toggle('an-parado', !animar);
    botao.setAttribute('aria-pressed', String(!animar));
    botao.title = animar ? 'Pausar a animação de Ano Novo' : 'Retomar a animação de Ano Novo';
    botao.setAttribute('aria-label', `Feliz ${ANO}! ${botao.title}`);
    if (animar && !document.hidden) quadro = requestAnimationFrame(passo); else desenhar(animar ? relogio : PARADO);
  }
  botao.onclick = () => { animar = !animar; try { localStorage.setItem(CHAVE, animar ? 'sim' : 'nao'); } catch { /* sem armazenamento */ } aplicar(); };
  document.addEventListener('visibilitychange', aplicar);
  addEventListener('resize', () => { medir(); if (!animar) desenhar(PARADO); });
  new ResizeObserver(centralizar).observe(rotulo);
  new IntersectionObserver(e => { cenaVisivel = e[e.length - 1].isIntersecting; }).observe(cena);
  medir(); aplicar();
}
document.addEventListener('DOMContentLoaded', montar);
})();
