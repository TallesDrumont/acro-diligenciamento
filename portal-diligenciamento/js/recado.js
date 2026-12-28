/* =====================================================================
 * ACRO | Diligenciamento — Recado em nuvem (v1.12)
 * ---------------------------------------------------------------------
 * Mostra uma nuvem com um recado bem-humorado, uma única vez por
 * navegador, para quem o cadastro indicar. Não lê nem grava pedidos.
 *   - Ver a nuvem: entre no portal com ?recado=1 no endereço.
 *   - Retirar: apague a linha de js/recado.js em index.html.
 * ===================================================================== */
'use strict';
(() => {
const ATE = '2027-01-31', SEGUNDOS = 25, CHAVE = 'acro-recado-1';
const PARA = [3537210679, 1725038878, 3335879251, 1657928402, 404781507, 1872999260, 606112935, 1940109736, 3805652583, 1993480782]; // assinatura do primeiro nome, para não expor ninguém no código
const TEXTO = nome => `Psiu, ${nome}! Os pedidos estão com saudade. Bora trabalhar! 😄`;

const previa = new URLSearchParams(location.search).get('recado') === '1';
const visto = () => { try { return localStorage.getItem(CHAVE) === 'sim'; } catch { return false; } };
if (!previa && (visto() || new Date() > new Date(ATE + 'T23:59:59'))) return;

const assinatura = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
const primeiroNome = () => (Shared.profileName || '').trim().split(/[\s.@_-]+/)[0];

function mostrar(nome) {
  if (!previa) try { localStorage.setItem(CHAVE, 'sim'); } catch { /* sem armazenamento */ }
  const estilo = document.createElement('style');
  estilo.textContent = `
.recado { position: fixed; right: 26px; bottom: 26px; z-index: 40; width: 340px; max-width: calc(100vw - 24px); padding: 0; border: 0; background: none; color: #123f35; cursor: pointer; font: inherit; filter: drop-shadow(0 8px 18px rgba(0, 60, 45, .28)); animation: recado-entra .7s cubic-bezier(.2, 1.4, .4, 1) both, recado-flutua 4s ease-in-out .7s infinite alternate; }
.recado svg { display: block; width: 100%; }
.recado span { position: absolute; left: 17%; right: 15%; top: 24%; height: 47%; display: flex; align-items: center; justify-content: center; text-align: center; font-size: 17px; font-weight: 700; line-height: 1.3; }
.recado.sai { opacity: 0; transition: opacity .4s; }
@keyframes recado-entra { from { opacity: 0; transform: translateY(40px) scale(.6); } to { opacity: 1; transform: none; } }
@keyframes recado-flutua { from { transform: none; } to { transform: translateY(-9px); } }
@media (max-width: 620px) { .recado { right: 12px; bottom: 14px; width: 300px; } .recado span { font-size: 15px; } }
@media (prefers-reduced-motion: reduce) { .recado { animation: none; } }
@media print { .recado { display: none; } }`;
  document.head.append(estilo);
  const nuvem = document.createElement('button');
  nuvem.type = 'button'; nuvem.className = 'recado'; nuvem.title = 'Clique para fechar';
  nuvem.innerHTML = '<svg viewBox="0 0 340 220" aria-hidden="true"><g fill="#fff" stroke="#08745d" stroke-width="3"><path d="M78 176C28 180 6 140 30 110C12 74 48 44 82 56C98 18 152 8 180 36C212 8 268 22 276 60C318 58 340 98 316 128C330 160 292 184 262 172C238 194 200 192 182 178C152 196 104 196 78 176z"/><circle cx="286" cy="194" r="10"/><circle cx="308" cy="211" r="5.500"/></g></svg><span></span>';
  nuvem.querySelector('span').textContent = TEXTO(nome);
  const fechar = () => { nuvem.classList.add('sai'); setTimeout(() => { nuvem.remove(); estilo.remove(); }, 400); };
  nuvem.onclick = fechar; setTimeout(fechar, SEGUNDOS * 1000);
  document.body.append(nuvem);
}

/* Espera a pessoa entrar e a tela ficar livre (sem caixa de diálogo aberta) */
const espera = setInterval(() => {
  const nome = primeiroNome();
  if (!nome || document.hidden || document.querySelector('dialog[open]')) return;
  clearInterval(espera);
  const limpo = nome.normalize('NFD').replace(/[^A-Za-z]/g, '').toUpperCase();
  if (previa || PARA.includes(assinatura(limpo))) mostrar(nome[0].toUpperCase() + nome.slice(1).toLowerCase());
}, 1000);
})();
