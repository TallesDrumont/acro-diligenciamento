/* =====================================================================
 * ACRO | Diligenciamento — Tema de Natal (v1.9)
 * ---------------------------------------------------------------------
 * Mesmos desenhos do Painel de Faturamento (trenó, pisca-pisca, neve,
 * bolas, pinheiros, presentes e gorro). Só enfeita: não lê nem grava pedidos.
 *
 * LIGA E DESLIGA SOZINHO: de 1º a 22 de dezembro, todo ano.
 * No dia 23 entra o tema de Ano Novo (js/ano-novo.js).
 *   - Mudar o período: ajuste INICIO e FIM abaixo ('MM-DD').
 *   - Desligar já: troque ATIVO para false.
 *   - Ver fora de época: acrescente ?natal=1 ao endereço (?natal=0 esconde).
 * ===================================================================== */
'use strict';
(() => {
const ATIVO = true, INICIO = '12-01', FIM = '12-22';

const d = new Date(), hoje = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const busca = new URLSearchParams(location.search), forcar = busca.get('natal');
const naEpoca = INICIO <= FIM ? hoje >= INICIO && hoje <= FIM : hoje >= INICIO || hoje <= FIM;
if (busca.get('anonovo') === '1' || forcar === '0' || (forcar !== '1' && !(ATIVO && naEpoca))) return;

const raiz = document.documentElement;
raiz.classList.add('natal');

/* ---------- Desenhos (iguais aos do Painel de Faturamento) ---------- */
const GORRO=`<svg class="natal-gorro" viewBox="0 0 56 46"><path d="M8 34C10 14 22 3 35 5c9 1 14 8 15 18-5-6-9-7-12-5 5 5 8 10 9 16z" fill="#c62f35"/><path d="M30 6c7 3 10 8 8 12 4 4 7 9 9 16H34c2-10 1-20-4-28z" fill="#a3222a"/><rect x="4" y="31" width="47" height="11" rx="5.5" fill="#fff"/><circle cx="50" cy="25" r="5.5" fill="#fff"/></svg>`;
const rena=(x,nariz)=>`<g transform="translate(${x} 22)">
 <g stroke="#7a4d2b" stroke-width="6" stroke-linecap="round" fill="none">
  <path class="pA" data-o="24 62" d="M24 62L12 84L4 98"/><path class="pB" data-o="30 64" d="M30 64L26 84L18 98"/>
  <path class="pB" data-o="66 62" d="M66 62L76 80L70 96"/><path class="pA" data-o="70 60" d="M70 60L86 74L88 90"/></g>
 <path d="M12 46q-9-3-8-11 9 1 13 7z" fill="#f3e3cf"/>
 <path d="M12 52C12 38 28 37 44 39C58 40 64 34 70 20L86 24C86 44 84 66 66 68C48 66 38 70 26 68C16 66 12 60 12 52z" fill="#b57d4c"/>
 <path d="M70 26C68 10 80 6 90 11L106 20C111 24 107 31 100 30L86 31z" fill="#b57d4c"/>
 <path d="M72 14q-11-4-14 2 7 6 15 4z" fill="#9a6638"/>
 <g stroke="#ecd3a6" stroke-width="3.6" stroke-linecap="round" fill="none"><path d="M78 9C74-2 66-6 60-14M72-3L62-2M67-8L68-18"/><path d="M84 8C86-3 82-10 82-18M85-3L95-10"/></g>
 <circle cx="90" cy="18" r="2.4" fill="#2b1a10"/><circle cx="107" cy="24" r="${nariz?5.5:4}" fill="${nariz?'#ff3b3b':'#3b2416'}"/>
 <path d="M69 29L85 34" stroke="#c62f35" stroke-width="6"/><circle cx="80" cy="38" r="4" fill="#ffd35a"/>
 <path d="M44 39L46 67" stroke="#c62f35" stroke-width="5"/></g>`;
const TRENO=`
 <path d="M196 74Q260 92 344 74T474 74" stroke="#ffd35a" stroke-width="2.5" fill="none"/>
 ${rena(300,false)}${rena(430,true)}
 <path d="M34 60C22 30 52 10 74 26C88 36 84 56 78 74z" fill="#8a5a34"/><path d="M52 24l12-10 8 12z" fill="#ffd35a"/>
 <g transform="translate(84 34) rotate(-10)"><rect width="26" height="30" fill="#08745d"/><path d="M13 0V30M0 11H26" stroke="#d7e638" stroke-width="5"/></g>
 <path d="M118 84C112 50 128 40 146 40C168 40 178 56 176 86z" fill="#c62f35"/>
 <path d="M116 74H178V82H116z" fill="#2b1a10"/><rect x="140" y="72" width="14" height="12" rx="2" fill="#ffd35a"/>
 <path d="M150 54Q172 58 190 70" stroke="#c62f35" stroke-width="15" stroke-linecap="round" fill="none"/><path d="M184 62l10 6-6 12-10-6z" fill="#fff"/><circle cx="196" cy="74" r="7" fill="#14392f"/>
 <circle cx="150" cy="28" r="15" fill="#f2c3a0"/>
 <path d="M136 26C132 48 144 60 158 58C170 56 172 42 166 32C158 38 146 36 136 26z" fill="#fff"/>
 <path d="M150 33q8-4 16 1-8 5-16-1z" fill="#eee"/><circle cx="165" cy="28" r="4" fill="#e79a7c"/><circle cx="157" cy="24" r="2" fill="#2b1a10"/>
 <path d="M134 20C134 2 150-6 162 4L166 18z" fill="#c62f35"/><path class="ponta" data-o="146 2" d="M156 1C140-6 122-2 114 10L128 12C134 8 140 8 146 12z" fill="#a3222a"/><circle cx="117" cy="13" r="7" fill="#fff"/>
 <rect x="130" y="15" width="40" height="9" rx="4.5" fill="#fff"/>
 <path d="M14 50C8 40 18 32 26 42C32 58 44 64 66 66H176C190 66 196 58 206 50C214 82 200 108 168 108H62C34 108 20 86 14 50z" fill="#a3222a"/>
 <path d="M22 60C30 74 46 78 66 78H176C188 78 198 72 206 64" stroke="#ffd35a" stroke-width="4" fill="none"/>
 <path d="M112 85l3.4 7 7.6 1-5.6 5.300 1.500 7.600-6.900-3.700-6.900 3.700 1.500-7.600-5.600-5.300 7.600-1z" fill="#ffd35a"/>
 <path d="M66 108V124M160 108V124M24 124H196C216 124 224 110 214 102" stroke="#ffd35a" stroke-width="5" stroke-linecap="round" fill="none"/>`;
const bola=(x,y,r,c,o)=>`<g class="natal-bola" style="transform-origin:${x}px 0"><path d="M${x} 0V${y-r-5}" stroke="#9bb8ad" stroke-width="2"/><rect x="${x-4}" y="${y-r-6}" width="8" height="7" rx="2" fill="#e0b13a"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><path d="M${x-r*.9} ${y+r*.15}Q${x} ${y+r*.6} ${x+r*.9} ${y+r*.15}" stroke="${o}" stroke-width="3.500" fill="none"/><ellipse cx="${x-r*.35}" cy="${y-r*.4}" rx="${r*.22}" ry="${r*.3}" fill="#fff" opacity=".55"/></g>`;
const pinheiro=(x,y,e)=>`<g transform="translate(${x} ${y}) scale(${e})"><rect x="-8" y="-24" width="16" height="26" fill="#7a4d2b"/>
 <path d="M0-120L50-20Q0-6-50-20z" fill="#005b49"/><path d="M0-160L40-70Q0-56-40-70z" fill="#08745d"/><path d="M0-196L30-116Q0-104-30-116z" fill="#279174"/>
 <path d="M-34-84Q4-66 34-88M-42-36Q6-14 42-40M-20-140Q2-126 20-142" stroke="#d7e638" stroke-width="4" fill="none"/>
 <g fill="#e23b41"><circle cx="-18" cy="-92" r="6"/><circle cx="20" cy="-46" r="6.500"/><circle cx="8" cy="-120" r="5"/></g><g fill="#ffc93c"><circle cx="-24" cy="-44" r="6"/><circle cx="16" cy="-94" r="5.500"/><circle cx="-7" cy="-150" r="4.500"/></g>
 <path class="natal-estrela" d="M0-218l5.400 11 12 1.600-8.800 8.300 2.200 12L0-191l-10.800 5.900 2.200-12-8.800-8.300 12-1.600z" fill="#ffc93c"/></g>`;
const presente=(x,y,w,h,c,f)=>`<g transform="translate(${x} ${y})"><rect y="${-h}" width="${w}" height="${h}" rx="3" fill="${c}"/><path d="M${w/2} ${-h}V0M0 ${-h*.62}H${w}" stroke="${f}" stroke-width="6"/><path d="M${w/2} ${-h}c-14-14-20-2 0 0c20-2 14-14 0 0" stroke="${f}" stroke-width="4" fill="none"/></g>`;

/* ---------- Animação ligada ou pausada (preferência deste navegador) ---------- */
const CHAVE = 'acro-natal-animacao';
let animar = !matchMedia('(prefers-reduced-motion: reduce)').matches;
try { const g = localStorage.getItem(CHAVE); if (g) animar = g === 'sim'; } catch { /* sem armazenamento */ }

function montar() {
  const TAU = Math.PI * 2, CICLO = 30;
  const criar = (tag, cls, pai, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; e.setAttribute('aria-hidden', 'true'); pai.append(e); return e; };
  const topo = document.querySelector('.top'), menu = document.getElementById('sidebar'), rodape = document.querySelector('.page-footer');

  /* Neve no fundo da página e no cabeçalho */
  const neve = criar('canvas', 'natal-neve', document.body), neveTopo = criar('canvas', 'natal-topo', topo);
  /* Trenó no cabeçalho, atrás dos textos */
  const treno1 = criar('div', 'natal-treno', topo, `<svg viewBox="0 0 560 140">${TRENO}</svg>`);
  /* Pisca-pisca sob o cabeçalho */
  const luzes = criar('div', 'natal-luzes', document.body);
  /* Menu lateral: gorro no logotipo, bolas e pinheiro */
  document.getElementById('brandLink').insertAdjacentHTML('beforeend', GORRO);
  criar('div', 'natal-bolas', menu, `<svg width="80" height="120" viewBox="0 0 80 120">${bola(22, 58, 13, '#c62f35', '#ffd35a')}${bola(56, 88, 15, '#08745d', '#d7e638')}</svg>`);
  const arvore = criar('div', 'natal-arvore', menu, `<svg viewBox="0 0 220 150">${pinheiro(110, 144, .64)}${presente(50, 144, 30, 24, '#c62f35', '#ffd35a')}${presente(142, 144, 27, 32, '#d7e638', '#005b49')}<path d="M0 150V144Q55 136 110 143T220 141V150z" fill="#e6efea"/></svg>`);
  menu.insertBefore(arvore, menu.querySelector('.side-footer'));
  /* Fim da página: paisagem com neve e o segundo trenó */
  const cena = document.createElement('div');
  cena.className = 'natal-cena'; cena.setAttribute('aria-hidden', 'true');
  const canto = `<svg class="natal-canto" viewBox="0 0 130 170" width="130" height="170">${pinheiro(65, 164, .7)}${presente(8, 164, 32, 26, '#c62f35', '#ffd35a')}${presente(88, 164, 28, 35, '#d7e638', '#005b49')}</svg>`;
  cena.innerHTML = `${canto}<svg class="natal-chao" viewBox="0 0 1920 26" preserveAspectRatio="none"><path d="M0 26V12Q120 0 300 12T680 10T1040 13T1400 9T1700 12T1920 8V26z" fill="#fff"/><path d="M0 12Q120 0 300 12T680 10T1040 13T1400 9T1700 12T1920 8" stroke="#cfe0d8" stroke-width="2" fill="none"/></svg>${canto}<div class="natal-treno"><svg viewBox="0 0 560 140">${TRENO}</svg></div>`;
  rodape.before(cena);
  const treno2 = cena.querySelector('.natal-treno');
  rodape.firstElementChild.insertAdjacentHTML('afterend', '<strong class="natal-votos">Boas festas!</strong>');

  /* Botão que pausa ou retoma os movimentos */
  const botao = document.createElement('button');
  botao.type = 'button'; botao.className = 'natal-botao'; botao.id = 'natalBotao';
  botao.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M3.300 7l17.400 10M20.700 7L3.300 17M9.500 3.500L12 6l2.500-2.500M9.500 20.500L12 18l2.500 2.500M3.200 10.500l3.400-.9-.9-3.400M20.800 13.500l-3.400.9.900 3.400M3.200 13.500l3.400.9-.9 3.400M20.800 10.500l-3.400-.9.900-3.400"/></svg><span>Boas festas!</span>';
  document.getElementById('operatorLabel').after(botao);

  /* ---------- Medidas ---------- */
  const cores = ['#e23b41', '#d7e638', '#ffc93c', '#ffffff', '#35b58f'];
  let L = 0, A = 0, T = 0;
  function medir() {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    L = raiz.clientWidth; A = innerHeight; T = topo.offsetHeight;
    for (const [c, h] of [[neve, A], [neveTopo, T]]) { c.width = L * dpr; c.height = h * dpr; c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0); }
    const n = Math.max(3, Math.round(L / 120)), w = L / n; let fio = '', lamp = '', k = 0;
    for (let i = 0; i < n; i++) {
      const x = i * w; fio += `M${x} 0Q${x + w / 2} 20 ${x + w} 0`;
      for (const u of [.17, .5, .83]) {
        const bx = x + w * u, by = 40 * u * (1 - u), c = cores[k % 5];
        lamp += `<g class="natal-luz" style="animation-delay:-${(k % 5) * .4}s"><circle cx="${bx}" cy="${by + 8}" r="10" fill="${c}" opacity=".28"/><rect x="${bx - 2.5}" y="${by - 2}" width="5" height="5" fill="#004639"/><ellipse cx="${bx}" cy="${by + 8}" rx="4" ry="5.500" fill="${c}" stroke="rgba(0,70,57,.4)"/></g>`; k++;
      }
    }
    luzes.innerHTML = `<svg width="${L}" height="30"><path d="${fio}" stroke="#004639" stroke-width="2" fill="none"/>${lamp}</svg>`;
  }

  /* ---------- Neve ---------- */
  let sd = 7; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const flocos = Array.from({ length: 130 }, (_, i) => ({ x: R(), y: R(), r: 1.3 + R() * 2.6, v: 22 + R() * 38, a: 6 + R() * 16, s: .3 + R() * .6, f: R() * TAU, g: i % 5 === 0 }));
  function nevar(c, h, lista, cor, t) {
    const cx = c.getContext('2d'); cx.clearRect(0, 0, L, h); cx.fillStyle = cx.strokeStyle = cor; cx.lineCap = 'round'; cx.lineWidth = 1.5;
    for (const p of lista) {
      const y = (p.y * (h + 30) + p.v * t) % (h + 30) - 15, x = p.x * L + Math.sin(p.f + p.s * t) * p.a;
      cx.beginPath();
      if (p.g) {
        const r = p.r + 4, a = p.f + t * .3;
        for (let i = 0; i < 6; i++) {
          const q = a + i * TAU / 6, m = Math.cos(q), z = Math.sin(q); cx.moveTo(x, y); cx.lineTo(x + m * r, y + z * r);
          for (const e of [-.6, .6]) { cx.moveTo(x + m * r * .55, y + z * r * .55); cx.lineTo(x + m * r * .55 + Math.cos(q + e) * r * .4, y + z * r * .55 + Math.sin(q + e) * r * .4); }
        }
        cx.stroke();
      } else { cx.arc(x, y, p.r, 0, TAU); cx.fill(); }
    }
    return cx;
  }

  /* ---------- Quadro ---------- */
  const pernas = [treno1, treno2].map(t => [...t.querySelectorAll('.pA,.pB,.ponta')]);
  function mexer(lista, t) {
    for (const e of lista) { const [a, o] = e.dataset.o.split(' '), g = e.classList.contains('ponta') ? 5 : e.classList.contains('pA') ? 16 : -16; e.setAttribute('transform', `rotate(${Math.sin(TAU * t * 1.5) * g} ${a} ${o})`); }
  }
  let cenaVisivel = false;
  function desenhar(t) {
    nevar(neve, A, L < 700 ? flocos.slice(0, 50) : flocos, 'rgba(120,170,152,.55)', t);
    const cx = nevar(neveTopo, T, flocos.slice(0, L < 700 ? 12 : 30), 'rgba(255,255,255,.6)', t * .6);
    const c = t % CICLO, larg = treno1.offsetWidth || 280;
    /* 1ª passagem: cruza o cabeçalho com rastro dourado */
    const p1 = c / 12, on1 = p1 < 1; treno1.style.visibility = on1 ? 'visible' : 'hidden';
    if (on1) {
      const x = -larg + p1 * (L + larg * 1.5), y = Math.sin(TAU * c / 3) * 2;
      treno1.style.transform = `translate(${x}px,${y}px) rotate(${Math.sin(TAU * c / 3 + 1)}deg)`; mexer(pernas[0], c);
      for (let i = 0; i < 24; i++) { const q = (i * .618 + c * .9) % 1; cx.fillStyle = `rgba(255,211,90,${(1 - q) * .9})`; cx.beginPath(); cx.arc(x + 8 - q * 130, y + T * .6 + Math.sin(i * 2.4) * (4 + q * 14), (1 - q) * 2.4, 0, TAU); cx.fill(); }
    }
    /* 2ª passagem: volta pela neve no fim da página */
    const p2 = (c - 15) / 12, on2 = cenaVisivel && p2 >= 0 && p2 < 1; treno2.style.visibility = on2 ? 'visible' : 'hidden';
    if (on2) { const w = cena.clientWidth; treno2.style.transform = `translate(${w + 20 - p2 * (w + larg * 1.6)}px,${Math.sin(TAU * c / 2) * 2}px) scaleX(-1)`; mexer(pernas[1], c); }
  }

  let quadro = 0, ultimo = 0, relogio = 0;
  function passo(agora) {
    quadro = requestAnimationFrame(passo);
    const dt = agora - ultimo; if (dt < 32) return; // cerca de 30 quadros por segundo: leve para deixar aberto o dia todo
    relogio += Math.min(dt, 100) / 1000; ultimo = agora; desenhar(relogio);
  }
  function aplicar() {
    cancelAnimationFrame(quadro);
    raiz.classList.toggle('natal-parado', !animar);
    botao.setAttribute('aria-pressed', String(!animar));
    botao.title = animar ? 'Pausar a animação de Natal' : 'Retomar a animação de Natal';
    botao.setAttribute('aria-label', 'Boas festas! ' + botao.title);
    if (animar && !document.hidden) quadro = requestAnimationFrame(passo); else desenhar(animar ? relogio : 14);
  }
  botao.onclick = () => { animar = !animar; try { localStorage.setItem(CHAVE, animar ? 'sim' : 'nao'); } catch { /* sem armazenamento */ } aplicar(); };
  document.addEventListener('visibilitychange', aplicar);
  addEventListener('resize', () => { medir(); if (!animar) desenhar(14); });
  new IntersectionObserver(e => { cenaVisivel = e[e.length - 1].isIntersecting; }).observe(cena);
  medir(); aplicar();
}
document.addEventListener('DOMContentLoaded', montar);
})();
