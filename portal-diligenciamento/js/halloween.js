/* =====================================================================
 * ACRO | Diligenciamento — Tema de Halloween (v1.13)
 * ---------------------------------------------------------------------
 * Só enfeita: não lê nem grava pedidos.
 *   - Cada pessoa liga ou desliga no botão do topo (vale por navegador).
 *   - Retirar de todos: troque ATIVO para false.
 * ===================================================================== */
'use strict';
(() => {
const ATIVO = true, CHAVE = 'acro-tema-halloween';
if (!ATIVO) return;

const raiz = document.documentElement;
let ligado = true;
try { ligado = localStorage.getItem(CHAVE) !== 'nao'; } catch { /* sem armazenamento */ }
raiz.classList.toggle('hw', ligado);
const mover = !matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Desenhos ---------- */
const MORCEGO = 'M0-3C2-7 3-8 4-9L6-6C14-14 26-14 34-6C27-6 24-2 23 3C18-1 14 0 11 4C8 2 4 4 0 10C-4 4-8 2-11 4C-14 0-18-1-23 3C-24-2-27-6-34-6C-26-14-14-14-6-6L-4-9C-3-8-2-7 0-3z';
const abobora = (x, y, e, cls = '') => `<g transform="translate(${x} ${y}) scale(${e})"><path d="M-3-52C-4-62-10-66-15-68L-7-73C2-70 6-62 5-52z" fill="#4e7a2f"/><ellipse cx="-27" cy="-26" rx="21" ry="25" fill="#d9650b"/><ellipse cx="27" cy="-26" rx="21" ry="25" fill="#d9650b"/><ellipse cx="-13" cy="-27" rx="20" ry="28" fill="#f07c17"/><ellipse cx="13" cy="-27" rx="20" ry="28" fill="#f07c17"/><ellipse cy="-27" rx="15" ry="29" fill="#ff9430"/><g class="hw-brilho ${cls}" fill="#ffe27a"><path d="M-25-31L-15-44L-7-30z"/><path d="M25-31L15-44L7-30z"/><path d="M-4-25L0-31L4-25z"/><path d="M-29-20Q0-10 29-20Q22 0 9-2L7-8L1-8L-1-1Q-22-1-29-20z"/></g></g>`;
const fantasma = (x, y, e, cls = '') => `<g transform="translate(${x} ${y}) scale(${e})"><g class="hw-fantasma ${cls}"><path d="M-24 0V-38C-24-72 24-72 24-38V0L16-8L8 0L0-8L-8 0L-16-8z" fill="#fff" stroke="#cdbfe0" stroke-width="1.500"/><path d="M-24-30Q-36-28-35-16Q-29-20-24-18zM24-30Q36-28 35-16Q29-20 24-18z" fill="#fff" stroke="#cdbfe0" stroke-width="1.500"/><ellipse cx="-8" cy="-40" rx="4" ry="6" fill="#2b1745"/><ellipse cx="8" cy="-40" rx="4" ry="6" fill="#2b1745"/><ellipse cy="-26" rx="4.500" ry="6" fill="#2b1745"/><ellipse cx="-15" cy="-31" rx="4" ry="2.500" fill="#ffc2b0"/><ellipse cx="15" cy="-31" rx="4" ry="2.500" fill="#ffc2b0"/></g></g>`;
const CHAPEU = '<svg class="hw-chapeu" viewBox="0 0 60 48" aria-hidden="true"><path d="M14 38C22 26 22 12 38 2C36 9 45 26 47 38z" fill="#3a1d5e"/><path d="M15 36Q30 42 47 36L46 30Q31 36 18 30z" fill="#ff8c1a"/><rect x="27" y="30" width="9" height="9" rx="1.500" fill="none" stroke="#ffe27a" stroke-width="2.200"/><ellipse cx="30" cy="40" rx="28" ry="5.500" fill="#2b1745"/></svg>';
const BRUXA = `<svg viewBox="0 0 300 130"><path d="M22 86L4 70L8 84L-6 82L6 92L-8 100L8 100L2 112L24 98L62 97L62 86z" fill="#e8a33d"/><path d="M58 84V99" stroke="#a3561a" stroke-width="5"/><path d="M60 91L262 80" stroke="#a3561a" stroke-width="6" stroke-linecap="round"/>
<path d="M150 46C110 42 86 58 60 52C76 66 74 72 58 78C92 84 128 84 156 82z" fill="#8a3fc4"/><path d="M146 44C168 40 184 54 184 84L140 90C132 72 134 52 146 44z" fill="#5b2a8c"/>
<path d="M170 84C186 86 196 92 192 108L206 112" stroke="#ff8c1a" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M188 104L216 110Q212 118 186 114z" fill="#1c0f2e"/>
<path d="M166 56Q190 62 214 82" stroke="#5b2a8c" stroke-width="11" stroke-linecap="round" fill="none"/><circle cx="216" cy="82" r="6" fill="#b7db7a"/>
<path d="M146 30C128 34 122 48 116 60C132 62 146 58 156 48z" fill="#ff8c1a"/><circle cx="166" cy="34" r="15" fill="#b7db7a"/><path d="M179 32L191 39L178 41z" fill="#a3c966"/><circle cx="172" cy="31" r="2.200" fill="#1c0f2e"/><path d="M166 43Q173 47 178 43" stroke="#1c0f2e" stroke-width="1.800" fill="none"/>
<path d="M150 22C152 8 140-2 124-6C144-12 168-6 182 18z" fill="#3a1d5e"/><path d="M149 20Q166 24 183 17L182 12Q166 18 150 14z" fill="#ff8c1a"/><path d="M138 26Q166 14 200 18Q170 32 138 26z" fill="#2b1745"/></svg>`;
const teia = '<svg viewBox="0 0 110 130"><g fill="none" stroke="#b9a7cf" stroke-width="1.300"><path d="M110 0L20 6M110 0L36 38M110 0L66 70M110 0L102 84"/><path d="M76 2Q80 12 82 15Q90 24 91 30Q100 30 107 32M50 4Q56 20 60 26Q72 40 78 51Q92 52 104 56M30 5Q40 28 45 33Q58 50 70 63Q88 68 103 76"/></g><g class="hw-aranha"><path d="M58-60V84" stroke="#b9a7cf" stroke-width="1.300"/><g stroke="#2b1745" stroke-width="1.800" fill="none" stroke-linecap="round"><path d="M52 90Q42 84 40 92M52 93Q42 91 41 100M53 96Q45 98 46 106M64 90Q74 84 76 92M64 93Q74 91 75 100M63 96Q71 98 70 106"/></g><circle cx="58" cy="94" r="8.500" fill="#2b1745"/><circle cx="58" cy="85" r="5" fill="#3a1d5e"/><circle cx="56" cy="85" r="1.300" fill="#ffe27a"/><circle cx="60" cy="85" r="1.300" fill="#ffe27a"/></g></svg>';
const lapide = (x, y, e, t) => `<g transform="translate(${x} ${y}) scale(${e})"><path d="M-20 0V-34C-20-58 20-58 20-34V0z" fill="#8d80a3"/><path d="M-14 0V-33C-14-50 14-50 14-33V0z" fill="#a498b8"/><text y="-22" text-anchor="middle" font-size="11" font-weight="700" fill="#4b3a66">${t}</text></g>`;
const arvore = (x, y, e) => `<g transform="translate(${x} ${y}) scale(${e})" stroke="#1c0f2e" stroke-linecap="round" fill="none"><path d="M0 4C4-30-4-50 2-84" stroke-width="13"/><path d="M1-56C-14-72-32-74-42-92M-24-76L-26-98M2-70C16-88 34-88 44-108M28-90L46-88M2-82C0-104-10-112-10-128M0-104L14-122" stroke-width="5"/></g>`;
const casa = (x, y, e) => `<g transform="translate(${x} ${y}) scale(${e})"><g fill="#1c0f2e"><path d="M-62 0V-78H50V0z"/><path d="M-76-74L-36-122L4-74z"/><path d="M4-76V-130H46V-76z"/><path d="M-4-126L25-182L54-126z"/><path d="M50 0V-50H88V0zM44-48L70-76L96-48z"/><path d="M25-180V-198M25-196L38-190L25-186" stroke="#1c0f2e" stroke-width="3"/></g><g class="hw-janela" fill="#ffc845"><path d="M-48-28V-50Q-39-62-30-50V-28zM-16-28V-50Q-7-62 2-50V-28z"/><circle cx="-36" cy="-92" r="8"/><path d="M16-94V-112Q25-124 34-112V-94zM62-16V-34H77V-16z"/></g><path d="M16 0V-32Q28-46 40-32V0z" fill="#5b2a8c"/><path d="M-39-56V-28M-48-41H-30M-7-56V-28M-16-41H2M25-118V-94M16-104H34" stroke="#1c0f2e" stroke-width="2.500"/></g>`;

function montar() {
  const criar = (tag, cls, pai, html = '') => { const e = document.createElement(tag); e.className = 'hw-peca ' + cls; e.innerHTML = html; e.setAttribute('aria-hidden', 'true'); pai.append(e); return e; };
  const topo = document.querySelector('.top'), menu = document.getElementById('sidebar'), rodape = document.querySelector('.page-footer');

  /* Cabeçalho: lua, morcegos e bruxa atrás dos textos */
  const ceu = criar('div', 'hw-ceu', topo, '<i class="hw-lua"></i>'), telaTopo = criar('canvas', 'hw-tela', ceu);
  const bruxa = criar('div', 'hw-bruxa', ceu, BRUXA);
  /* Página: morcegos discretos ao fundo e varal de abóboras */
  const tela = criar('canvas', 'hw-fundo', document.body), varal = criar('div', 'hw-varal', document.body);
  /* Menu: chapéu no logotipo, teia com aranha e abóbora com fantasma */
  document.getElementById('brandLink').insertAdjacentHTML('beforeend', CHAPEU);
  criar('div', 'hw-teia', menu, teia);
  menu.insertBefore(criar('div', 'hw-turma', menu, `<svg viewBox="0 0 220 150">${fantasma(160, 128, 1.15)}${abobora(84, 144, 1.35)}${abobora(186, 145, .5, 'hw-b2')}<path d="M10 145H210" stroke="#e4dbec" stroke-width="2"/></svg>`), menu.querySelector('.side-footer'));
  /* Fim da página: noite na colina */
  const cena = criar('div', 'hw-cena', document.body, `<svg class="hw-colina" viewBox="0 0 1600 240" preserveAspectRatio="xMidYMax slice"><circle cx="800" cy="96" r="58" fill="#ffe9ad"/><circle cx="780" cy="82" r="9" fill="#f3d58b"/><circle cx="822" cy="112" r="13" fill="#f3d58b"/><path d="M0 240V186Q220 128 470 184T900 178T1310 176T1600 170V240z" fill="#3a1d5e"/>${casa(640, 186, .92)}${arvore(500, 194, 1)}${arvore(1060, 188, .95)}<path d="M0 240V214Q260 182 560 212T1120 208T1600 206V240z" fill="#1c0f2e"/>${lapide(890, 212, .95, 'RIP')}${lapide(960, 214, .75, 'BU!')}${abobora(780, 222, .62)}${abobora(560, 224, .45, 'hw-b2')}${abobora(1130, 222, .7, 'hw-b2')}${fantasma(1010, 196, .8)}${fantasma(440, 186, .7, 'hw-f2')}${abobora(330, 222, .6)}${abobora(1300, 220, .5)}${lapide(250, 214, .8, 'RIP')}${arvore(150, 214, 1.1)}${arvore(1440, 212, 1.1)}${fantasma(1230, 192, .75, 'hw-f2')}<g fill="#1c0f2e"><path d="${MORCEGO}" transform="translate(700 50) scale(.7)"/><path d="${MORCEGO}" transform="translate(872 44) scale(.9)"/><path d="${MORCEGO}" transform="translate(940 82) scale(.55)"/></g></svg>`);
  rodape.before(cena);
  rodape.firstElementChild.insertAdjacentHTML('afterend', '<strong class="hw-peca hw-votos">Gostosuras ou entregas?</strong>');

  /* Botão que liga e desliga o tema */
  const botao = document.createElement('button');
  botao.type = 'button'; botao.className = 'hw-botao'; botao.id = 'temaBotao';
  botao.innerHTML = `<svg viewBox="-50 -76 100 80" aria-hidden="true">${abobora(0, 0, 1)}</svg><span></span>`;
  document.getElementById('operatorLabel').after(botao);

  /* ---------- Medidas ---------- */
  let L = 0, A = 0, T = 0;
  function medir() {
    if (!ligado) return;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    L = raiz.clientWidth; A = innerHeight; T = topo.clientHeight;
    for (const [c, h] of [[tela, A], [telaTopo, T]]) { c.width = L * dpr; c.height = h * dpr; c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0); }
    const n = Math.max(3, Math.round(L / 150)), w = L / n; let fio = '', itens = '';
    for (let i = 0; i < n; i++) {
      const x = i * w; fio += `M${x} 0Q${x + w / 2} 18 ${x + w} 0`;
      [.22, .5, .78].forEach((u, j) => { const bx = x + w * u, by = 36 * u * (1 - u); itens += (i * 3 + j) % 3 === 1 ? `<g transform="translate(${bx} ${by + 21}) scale(.29)"><path d="M-24 0V-38C-24-72 24-72 24-38V0L12-9L0 0L-12-9z" fill="#fff" stroke="#8a70ab" stroke-width="4"/><circle cx="-8" cy="-38" r="5" fill="#2b1745"/><circle cx="8" cy="-38" r="5" fill="#2b1745"/></g>` : abobora(bx, by + 20, .25, j ? 'hw-b2' : ''); });
    }
    varal.innerHTML = `<svg width="${L}" height="34"><path d="${fio}" stroke="#2b1745" stroke-width="1.800" fill="none"/>${itens}</svg>`;
  }

  /* ---------- Morcegos e bruxa ---------- */
  let sd = 5; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647, asa = new Path2D(MORCEGO);
  const bando = Array.from({ length: 14 }, () => ({ x: R(), y: R(), v: 14 + R() * 26, e: .35 + R() * .45, f: R() * 6.3, d: R() < .5 ? 1 : -1 }));
  function voar(c, h, lista, cor, t, esc) {
    const cx = c.getContext('2d'); cx.clearRect(0, 0, L, h); cx.fillStyle = cor;
    for (const m of lista) {
      const W = L + 120, x = (((m.x * W + m.d * m.v * t) % W) + W) % W - 60, y = m.y * h * .9 + Math.sin(t * .8 + m.f) * 12 * esc;
      cx.save(); cx.translate(x, y); cx.scale(m.e * esc * (.82 + .18 * Math.sin(t * 9 + m.f)), m.e * esc); cx.fill(asa); cx.restore();
    }
  }
  function desenhar(t) {
    voar(tela, A, L < 700 ? bando.slice(0, 5) : bando, 'rgba(91,42,140,.2)', t, 1);
    voar(telaTopo, T, bando.slice(0, L < 700 ? 3 : 7), 'rgba(12,4,24,.75)', t * 1.4, .8);
    const c = t % 30, p = c / 11, w = bruxa.offsetWidth; bruxa.style.visibility = p < 1 ? 'visible' : 'hidden';
    if (p < 1) bruxa.style.transform = `translate(${-w + p * (L + w * 1.2)}px,${Math.sin(c * 1.7) * 4}px) rotate(${Math.sin(c * 1.7 + 1) * 3 - 3}deg)`;
  }
  let quadro = 0, ultimo = 0, relogio = 0;
  function passo(agora) {
    quadro = requestAnimationFrame(passo);
    const dt = agora - ultimo; if (dt < 32) return; // cerca de 30 quadros por segundo: leve para deixar aberto o dia todo
    relogio += Math.min(dt, 100) / 1000; ultimo = agora; desenhar(relogio);
  }
  function aplicar() {
    cancelAnimationFrame(quadro);
    raiz.classList.toggle('hw', ligado);
    botao.querySelector('span').textContent = ligado ? 'Halloween' : 'Tema padrão';
    botao.title = ligado ? 'Voltar ao tema padrão' : 'Ligar o tema de Halloween';
    botao.setAttribute('aria-label', 'Tema de Halloween'); botao.setAttribute('aria-pressed', String(ligado));
    if (!ligado) return;
    medir();
    if (mover && !document.hidden) quadro = requestAnimationFrame(passo); else desenhar(mover ? relogio : 5);
  }
  botao.onclick = () => { ligado = !ligado; try { localStorage.setItem(CHAVE, ligado ? 'sim' : 'nao'); } catch { /* sem armazenamento */ } aplicar(); };
  document.addEventListener('visibilitychange', aplicar);
  addEventListener('resize', () => { medir(); if (ligado && !mover) desenhar(5); });
  aplicar();
}
document.addEventListener('DOMContentLoaded', montar);
})();
