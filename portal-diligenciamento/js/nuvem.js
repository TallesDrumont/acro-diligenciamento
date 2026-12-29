/* =====================================================================
 * ACRO | Diligenciamento — Nuvem de mensagem de hora em hora (v1.13)
 * ---------------------------------------------------------------------
 * A cada hora cheia (9h, 10h, 11h...) mostra uma nuvem no canto da tela.
 * Quem abre o portal no meio da hora vê a mensagem daquela hora, uma vez.
 * Várias abas abertas mostram só uma nuvem. Não lê nem grava pedidos.
 *   - Trocar as mensagens: edite HALLOWEEN e PADRAO (uma por linha, em rodízio).
 *   - Desligar: troque ATIVO para false.
 *   - Ver agora: entre no portal com ?nuvem=1 no endereço.
 * ===================================================================== */
'use strict';
(() => {
const ATIVO = true, SEGUNDOS = 20, CHAVE = 'acro-nuvem-hora';
const HALLOWEEN = [ // com o tema de Halloween ligado
  'Buuu! Tem pedido em atraso assombrando a carteira? Dá uma olhada! 👻',
  'Hora da poção mágica: uma pausa para beber água! 🧪',
  'Gostosuras ou travessuras? Aqui a gente prefere entregas no prazo! 🎃',
  'Não deixe pedido virar fantasma: atualize a situação dele! 👻',
  'Estique as pernas! Até morcego sai da caverna de vez em quando. 🦇',
  'Prazo chegando? Confira o sino antes que ele vire abóbora! 🎃',
  'Atraso sem justificativa dá arrepio. Bora preencher? 🕷️',
  'Você está mandando bem! Nem bruxaria entrega tão rápido. 🧙'
];
const PADRAO = [ // para quem voltou ao tema padrão
  'Tem pedido em atraso na carteira? Vale uma olhada agora. 👀',
  'Pausa rápida: hora de beber água! 💧',
  'Entrega no prazo é cliente feliz. Bora! 🚚',
  'Mudou algo no pedido? Atualize a situação dele. 📋',
  'Estique as pernas um minutinho. Faz bem! 🚶',
  'Prazo chegando? Confira o sino no topo. 🔔',
  'Atraso sem justificativa? Bora preencher! ✍️',
  'Você está mandando bem. Siga assim! 💪'
];
if (!ATIVO) return;

const previa = new URLSearchParams(location.search).get('nuvem') === '1';
const horaAtual = () => { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 3600000); };
let ultima = null;
const lida = () => { try { return Number(localStorage.getItem(CHAVE)) || ultima; } catch { return ultima; } };
const marcar = h => { ultima = h; try { localStorage.setItem(CHAVE, h); } catch { /* sem armazenamento */ } };

const estilo = document.createElement('style');
estilo.textContent = `
.nuvem { position: fixed; right: 26px; bottom: 26px; z-index: 40; width: 340px; max-width: calc(100vw - 24px); padding: 0; border: 0; background: none; color: var(--title); cursor: pointer; font: inherit; filter: drop-shadow(0 8px 18px rgba(30, 15, 50, .28)); animation: nuvem-entra .7s cubic-bezier(.2, 1.4, .4, 1) both, nuvem-flutua 4s ease-in-out .7s infinite alternate; }
.nuvem svg { display: block; width: 100%; }
.nuvem g { fill: #fff; stroke: var(--green-700); stroke-width: 3; }
.nuvem span { position: absolute; left: 16%; right: 14%; top: 22%; height: 51%; display: flex; align-items: center; justify-content: center; text-align: center; font-size: 16px; font-weight: 700; line-height: 1.3; }
.nuvem.sai { opacity: 0; transition: opacity .4s; }
@keyframes nuvem-entra { from { opacity: 0; transform: translateY(40px) scale(.6); } to { opacity: 1; transform: none; } }
@keyframes nuvem-flutua { from { transform: none; } to { transform: translateY(-9px); } }
@media (max-width: 620px) { .nuvem { right: 12px; bottom: 14px; width: 300px; } .nuvem span { font-size: 14px; } }
@media (prefers-reduced-motion: reduce) { .nuvem { animation: none; } }
@media print { .nuvem { display: none; } }`;
document.head.append(estilo);

function mostrar(texto) {
  document.querySelector('.nuvem')?.remove();
  const n = document.createElement('button');
  n.type = 'button'; n.className = 'nuvem'; n.title = 'Clique para fechar';
  n.innerHTML = '<svg viewBox="0 0 340 220" aria-hidden="true"><g><path d="M78 176C28 180 6 140 30 110C12 74 48 44 82 56C98 18 152 8 180 36C212 8 268 22 276 60C318 58 340 98 316 128C330 160 292 184 262 172C238 194 200 192 182 178C152 196 104 196 78 176z"/><circle cx="286" cy="194" r="10"/><circle cx="308" cy="211" r="5.500"/></g></svg><span role="status"></span>';
  n.querySelector('span').textContent = texto;
  const fechar = () => { n.classList.add('sai'); setTimeout(() => n.remove(), 400); };
  n.onclick = fechar; setTimeout(fechar, SEGUNDOS * 1000);
  document.body.append(n);
}

let mostrouPrevia = false;
setInterval(() => {
  const h = horaAtual();
  /* Espera a pessoa ter entrado e não interrompe caixas abertas nem outro recado */
  if (document.hidden || !Shared.profileName || document.querySelector('dialog[open], .recado')) return;
  if (previa && !mostrouPrevia) mostrouPrevia = true; else if (lida() === h) return;
  marcar(h); 
  const lista = document.documentElement.classList.contains('hw') ? HALLOWEEN : PADRAO; mostrar(lista[h % lista.length]);
}, 2000);
})();
