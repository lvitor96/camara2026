// Anotações sobre as questões: tinta livre (Apple Pencil ou mouse) e grifo/sublinhado presos às palavras.
//
// Tinta presa ao texto: cada texto, comando ou item fica numa "folha" (.anota > .fpag) de largura fixa
// (LARG px), ampliada ou reduzida inteira para caber na tela. As linhas quebram sempre no mesmo lugar
// (fontes locais, sem hifenização automática), então um traço guardado em coordenadas da folha cai nas
// mesmas palavras no iPad em pé ou deitado e no PC. A folha é identificada pelo próprio texto (hash):
// o mesmo texto de apoio mostra a mesma tinta em todos os itens que o usam.
// Firestore: tinta/<chave da folha> = { s: [{ c, p: [x, y, pressão, ...] }], v }.
//
// Grifo e sublinhado de texto (dados/marcas): trechos com data-hl, por intervalo de caracteres.
//
// Uso:
// - Apple Pencil: desenha com a ferramenta ativa (caneta vermelha, preta, marca-texto, borracha,
//   ou grifo/sublinhado de texto). A página não rola sob a caneta; o dedo rola normalmente.
// - Dedo: selecionar um trecho e tocar em Grifar, Sublinhar ou Borracha (age sobre a seleção).
// - Mouse (PC): com caneta, marca-texto ou borracha ativos, arrastar desenha; com Grifar/Sublinhar,
//   a seleção feita com o mouse vira a marca ao soltar.
import { getStroke } from './vendor/perfect-freehand.mjs';

export const LARG = 760;
const ESCALA_MAX = 1.3;
const TINTAS = {
  r: { cor: '#dc2626', size: 2.6, thinning: 0.55, op: 1 },
  k: { cor: '#1c1917', size: 2.4, thinning: 0.55, op: 1 },
  y: { cor: '#facc15', size: 15, thinning: 0, op: 0.45, mt: true },
};
const FERRS = ['r', 'k', 'y', 'g', 's', 'x'];

let S, salvar, fb, aviso;
let ferramenta = 'r';
let guardada = null;   // última seleção (dedo) dentro de um trecho marcável
let traco = null;      // risco em andamento
const tinta = new Map(); // chave da folha -> lista de traços
let tintaCarregada = null;
const timersT = {};
const desfazer = [];   // [{ k, antes }] ou [{ marcas }]
let ro = null;

export const vazio = () => ({ m: {} });

export function iniciar(ctx) {
  ({ S, salvar, fb, aviso } = ctx);
  try { const f = localStorage.getItem('c26.hlFerr'); if (FERRS.includes(f)) ferramenta = f; } catch (e) { /* */ }
  montarBarra();
  document.addEventListener('selectionchange', aoSelecionar);
  document.addEventListener('touchstart', toqueIni, { passive: false });
  document.addEventListener('touchmove', toqueMove, { passive: false });
  document.addEventListener('touchend', toqueFim, { passive: false });
  document.addEventListener('touchcancel', () => { if (traco) cancelar(); });
  document.addEventListener('pointerdown', mouseIni);
  document.addEventListener('pointermove', mouseMove);
  document.addEventListener('pointerup', mouseFim);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') recarregarTinta(); });
  ro = new ResizeObserver((es) => es.forEach((e) => ajustar(e.target.closest('.anota'))));
}

// ---------- utilidades ----------
function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return 'h' + (h >>> 0).toString(36) + s.length.toString(36);
}
const normal = (t) => t.replace(/\s+/g, ' ').trim();
const chave = (el) => el.dataset.hk || (el.dataset.hk = hash(normal(el.textContent)));
const chaveFolha = (f) => f.dataset.fk || (f.dataset.fk = 'f' + LARG + '-' + hash(normal(f.querySelector('.fpag').textContent)).slice(1));
function posicao(el, no, off) { const r = document.createRange(); r.setStart(el, 0); r.setEnd(no, off); return r.toString().length; }
function pontoEm(x, y) {
  if (document.caretRangeFromPoint) { const r = document.caretRangeFromPoint(x, y); return r && { no: r.startContainer, off: r.startOffset }; }
  if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); return p && { no: p.offsetNode, off: p.offset }; }
  return null;
}
const letra = (c) => !!c && /[\p{L}\p{N}]/u.test(c);
function palavraInteira(el, a, b) {
  const t = el.textContent;
  while (a > 0 && letra(t[a - 1])) a--;
  while (b < t.length && letra(t[b])) b++;
  return [a, b];
}
const ehTinta = (f) => f === 'r' || f === 'k' || f === 'y' || f === 'x';

// ---------- folhas: escala fixa ----------
function ajustar(folha) {
  if (!folha) return;
  const pag = folha.querySelector('.fpag'); if (!pag) return;
  const s = Math.min(folha.clientWidth / LARG, ESCALA_MAX) || 1;
  pag.style.transform = `scale(${s})`;
  const h = Math.round(pag.offsetHeight * s * 10) / 10 + 'px';
  if (folha.style.height !== h) folha.style.height = h;
}
function pontoFolha(pag, x, y, pr) {
  const r = pag.getBoundingClientRect(), s = r.width / LARG;
  return [Math.round(((x - r.left) / s) * 10) / 10, Math.round(((y - r.top) / s) * 10) / 10, Math.round((pr ?? 0.5) * 100) / 100];
}

// ---------- desenho ----------
function caminho(tr) {
  const t = TINTAS[tr.c] || TINTAS.r;
  const pts = []; for (let i = 0; i < tr.p.length; i += 3) pts.push([tr.p[i], tr.p[i + 1], tr.p[i + 2]]);
  const comPressao = pts.some((p) => p[2] !== 0.5);
  const o = getStroke(pts, { size: t.size, thinning: t.thinning, smoothing: 0.5, streamline: 0.45, simulatePressure: !comPressao, last: true, start: { cap: !t.mt }, end: { cap: !t.mt } });
  if (!o.length) return '';
  let d = `M${o[0][0].toFixed(1)},${o[0][1].toFixed(1)}`;
  for (let i = 1; i < o.length; i++) d += `L${o[i][0].toFixed(1)},${o[i][1].toFixed(1)}`;
  return d + 'Z';
}
function elTraco(tr) {
  const t = TINTAS[tr.c] || TINTAS.r;
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', caminho(tr)); p.setAttribute('fill', t.cor);
  if (t.op < 1) p.setAttribute('fill-opacity', t.op);
  if (t.mt) p.setAttribute('class', 'mt');
  return p;
}
function desenharFolha(folha) {
  const pag = folha.querySelector('.fpag');
  let svg = pag.querySelector('svg.tinta');
  if (!svg) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'tinta');
    svg.setAttribute('aria-hidden', 'true'); pag.appendChild(svg);
  }
  // altura mínima e overflow visível: o SVG não interfere no tamanho da folha
  svg.setAttribute('width', LARG); svg.setAttribute('height', 1);
  svg.replaceChildren(...(tinta.get(chaveFolha(folha)) || []).map(elTraco));
}
function desenharTudo(raiz = document) { raiz.querySelectorAll('.anota').forEach(desenharFolha); }

async function recarregarTinta() {
  if (!fb || !S || !S.user) return;
  try {
    const docs = await fb.listar('tinta');
    const novos = new Map(docs.map((d) => [d.id, d.s || []]));
    for (const k of [...tinta.keys()]) if (!novos.has(k) && !timersT[k]) tinta.delete(k);
    for (const [k, v] of novos) if (!timersT[k]) tinta.set(k, v);
    if (!traco) desenharTudo();
  } catch (e) { if (aviso) aviso('Não consegui ler as anotações: ' + e.message); }
}
function gravarTinta(k) {
  clearTimeout(timersT[k]);
  timersT[k] = setTimeout(() => {
    const s = tinta.get(k) || [];
    const p = s.length ? fb.gravar('tinta/' + k, { s, v: Date.now() }) : fb.apagar('tinta/' + k);
    p.catch((e) => { if (aviso) aviso('Falha ao salvar a anotação: ' + e.message); }).finally(() => delete timersT[k]);
  }, 500);
}
function redesenhar(k) { document.querySelectorAll('.anota').forEach((f) => { if (chaveFolha(f) === k) desenharFolha(f); }); }
function mudarTinta(k, nova, guardarDesfazer = true) {
  if (guardarDesfazer) { desfazer.push({ k, antes: (tinta.get(k) || []).slice() }); if (desfazer.length > 60) desfazer.shift(); }
  if (nova.length) tinta.set(k, nova); else tinta.delete(k);
  gravarTinta(k); redesenhar(k);
}
function voltar() {
  const u = desfazer.pop(); if (!u) return;
  if (u.marcas) { S.marcas.m = u.marcas; salvar('marcas'); document.querySelectorAll('[data-hl]').forEach(pintar); return; }
  mudarTinta(u.k, u.antes, false);
}
// borracha: tira os traços que passam perto da trajetória (um passo de desfazer por risco de borracha)
function apagarPerto(k, pts, guardarDesfazer) {
  const R = 9, lista = tinta.get(k) || [];
  const fica = lista.filter((tr) => {
    const raio = R + (TINTAS[tr.c] || TINTAS.r).size / 2;
    for (let i = 0; i < tr.p.length; i += 3) for (const [x, y] of pts) if (Math.hypot(tr.p[i] - x, tr.p[i + 1] - y) < raio) return false;
    return true;
  });
  if (fica.length !== lista.length) mudarTinta(k, fica, guardarDesfazer);
}

// ---------- grifo/sublinhado de texto ----------
function limparDom(el) {
  el.querySelectorAll('mark.hl-g, span.hl-s').forEach((m) => m.replaceWith(...m.childNodes));
  el.normalize();
}
function envolver(el, a, b, tipo) {
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const alvo = []; let p = 0;
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const L = n.data.length, s = Math.max(a, p), e = Math.min(b, p + L);
    if (s < e && n.data.trim() && !(n.parentElement && n.parentElement.closest('.pn'))) alvo.push([n, s - p, e - p]);
    p += L; if (p >= b) break;
  }
  for (const [n, s, e] of alvo) {
    let x = n; if (s > 0) x = x.splitText(s); if (e - s < x.data.length) x.splitText(e - s);
    const m = document.createElement(tipo === 'g' ? 'mark' : 'span'); m.className = 'hl-' + tipo;
    x.parentNode.insertBefore(m, x); m.appendChild(x);
  }
}
function pintar(el) {
  limparDom(el);
  const ms = (S.marcas.m || {})[chave(el)] || [];
  const tam = el.textContent.length;
  for (const t of ['g', 's']) for (const m of ms) if (m.t === t && m.b <= tam) envolver(el, m.a, m.b, t);
}
function mudar(el, a, b, f) {
  if (b < a) [a, b] = [b, a];
  const k = chave(el), lista = (S.marcas.m[k] || []).map((m) => ({ ...m }));
  let nova = [];
  if (f === 'x') {
    if (a === b) nova = lista.filter((m) => !(a >= m.a && a <= m.b));
    else for (const m of lista) {
      if (m.b <= a || m.a >= b) { nova.push(m); continue; }
      if (m.a < a) nova.push({ a: m.a, b: a, t: m.t });
      if (m.b > b) nova.push({ a: b, b: m.b, t: m.t });
    }
  } else {
    if (a === b) return;
    let n = { a, b, t: f };
    for (const m of lista) {
      if (m.t === f && m.a <= n.b && m.b >= n.a) n = { a: Math.min(m.a, n.a), b: Math.max(m.b, n.b), t: f };
      else nova.push(m);
    }
    nova.push(n);
  }
  nova.sort((x, y) => x.a - y.a || x.b - y.b);
  if (JSON.stringify(nova) === JSON.stringify(S.marcas.m[k] || [])) return;
  desfazer.push({ marcas: JSON.parse(JSON.stringify(S.marcas.m)) }); if (desfazer.length > 60) desfazer.shift();
  if (nova.length) S.marcas.m[k] = nova; else delete S.marcas.m[k];
  salvar('marcas');
  document.querySelectorAll('[data-hl]').forEach((e) => { if (chave(e) === k) pintar(e); });
}
const dentro = (r) => [...document.querySelectorAll('#main [data-hl]')].some((el) => r.intersectsNode(el));
function aplicarSelecao(f, r) {
  const sel = window.getSelection();
  if (!r) { r = sel && sel.rangeCount && !sel.isCollapsed ? sel.getRangeAt(0) : null; if (r && !dentro(r)) r = null; r = r || guardada; }
  if (!r) return false;
  let feito = false;
  document.querySelectorAll('#main [data-hl]').forEach((el) => {
    if (!r.intersectsNode(el)) return;
    const len = el.textContent.length;
    const a = el.contains(r.startContainer) ? posicao(el, r.startContainer, r.startOffset) : 0;
    const b = el.contains(r.endContainer) ? posicao(el, r.endContainer, r.endOffset) : len;
    if (b > a) { mudar(el, a, b, f); feito = true; }
  });
  guardada = null;
  if (sel) sel.removeAllRanges();
  barraSel(false);
  return feito;
}
function aoSelecionar() {
  if (traco) return;
  const sel = window.getSelection();
  if (sel && sel.rangeCount && !sel.isCollapsed) {
    const r = sel.getRangeAt(0);
    if (dentro(r)) { guardada = r.cloneRange(); barraSel(true); return; }
  }
  setTimeout(() => { const s = window.getSelection(); if (!s || s.isCollapsed) { guardada = null; barraSel(false); } }, 4000);
}

// ---------- montar na tela ----------
export function aplicar(raiz) {
  if (!raiz || !S || !S.marcas) return;
  raiz.querySelectorAll('[data-hl]').forEach(pintar);
  const folhas = raiz.querySelectorAll('.anota');
  folhas.forEach((f) => { ajustar(f); ro.observe(f); ro.observe(f.querySelector('.fpag')); desenharFolha(f); });
  if (folhas.length && !tintaCarregada) tintaCarregada = recarregarTinta();
  const bar = document.getElementById('hlbar');
  if (bar) bar.classList.toggle('on', !!document.querySelector('#main [data-hl], #main .anota'));
}
export function adotar(d, raiz) { S.marcas = { ...vazio(), ...d }; raiz.querySelectorAll('[data-hl]').forEach(pintar); }

// ---------- barra ----------
const ICONES = {
  r: '<span class="bola" style="background:#dc2626"></span>', k: '<span class="bola" style="background:#1c1917"></span>',
  y: '<span class="mtx"></span>', g: '<mark class="hl-g">G</mark>', s: '<span class="hl-s">S</span>',
  x: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M16 3l5 5-10 10H6l-3-3z M3 21h18" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  u: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 7L4 12l5 5 M4 12h11a5 5 0 010 10h-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
};
const NOMES = { r: 'Caneta vermelha', k: 'Caneta preta', y: 'Marca-texto', g: 'Grifar texto', s: 'Sublinhar texto', x: 'Borracha', u: 'Desfazer' };
function montarBarra() {
  if (document.getElementById('hlbar')) return;
  const bar = document.createElement('div');
  bar.id = 'hlbar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Anotações');
  bar.innerHTML = [...FERRS, 'u'].map((f) => `<button data-f="${f}" aria-label="${NOMES[f]}" title="${NOMES[f]}">${ICONES[f]}</button>`).join('');
  bar.addEventListener('pointerdown', (ev) => ev.preventDefault());
  bar.addEventListener('touchstart', (ev) => { if (ev.target.closest('button')) ev.preventDefault(); }, { passive: false });
  const tocar = (ev) => {
    const bt = ev.target.closest('button[data-f]'); if (!bt) return;
    ev.preventDefault(); ev.stopPropagation();
    const f = bt.dataset.f;
    if (f === 'u') { voltar(); return; }
    if ((f === 'g' || f === 's' || f === 'x') && aplicarSelecao(f)) return;
    ferramenta = f; try { localStorage.setItem('c26.hlFerr', f); } catch (e) { /* */ }
    marcarFerramenta();
  };
  bar.addEventListener('touchend', tocar);
  bar.addEventListener('click', tocar);
  document.body.appendChild(bar);
  marcarFerramenta();
}
function marcarFerramenta() {
  document.querySelectorAll('#hlbar button').forEach((b) => b.classList.toggle('ativa', b.dataset.f === ferramenta));
}
function barraSel(on) { const b = document.getElementById('hlbar'); if (b) b.classList.toggle('sel', on); }

// ---------- entrada: caneta (toque stylus) e mouse ----------
function iniciarTraco(alvo, x, y, pr) {
  if (ehTinta(ferramenta)) {
    const folha = alvo.closest && alvo.closest('#main .anota'); if (!folha) return false;
    const pag = folha.querySelector('.fpag');
    traco = { tipo: 'tinta', folha, pag, k: chaveFolha(folha), p: pontoFolha(pag, x, y, pr) };
    if (ferramenta === 'x') { traco.apag = true; desfazer.push({ k: traco.k, antes: (tinta.get(traco.k) || []).slice() }); apagarPerto(traco.k, [[traco.p[0], traco.p[1]]], false); }
    else {
      if (!pag.querySelector('svg.tinta')) desenharFolha(folha);
      traco.el = elTraco({ c: ferramenta, p: traco.p }); pag.querySelector('svg.tinta').appendChild(traco.el);
    }
    return true;
  }
  // grifo/sublinhado de texto com a caneta
  const el = alvo.closest && alvo.closest('#main [data-hl]'); if (!el) return false;
  const p = pontoEm(x, y); if (!p || !el.contains(p.no)) return false;
  traco = { tipo: 'texto', el, ini: p, fim: p };
  return true;
}
function moverTraco(x, y, pr) {
  if (traco.tipo === 'tinta') {
    const q = pontoFolha(traco.pag, x, y, pr);
    if (traco.apag) { apagarPerto(traco.k, [[q[0], q[1]]], false); return; }
    traco.p.push(...q);
    traco.el.setAttribute('d', caminho({ c: ferramenta, p: traco.p }));
    return;
  }
  const p = pontoEm(x, y); if (!p || !traco.el.contains(p.no)) return;
  traco.fim = p;
  try { window.getSelection().setBaseAndExtent(traco.ini.no, traco.ini.off, p.no, p.off); } catch (e) { /* */ }
}
function fimTraco() {
  const t = traco; traco = null; if (!t) return;
  if (t.tipo === 'tinta') {
    if (t.apag) { const u = desfazer[desfazer.length - 1]; if (u && u.k === t.k && JSON.stringify(u.antes) === JSON.stringify(tinta.get(t.k) || [])) desfazer.pop(); return; }
    t.el.remove();
    if (t.p.length === 3) t.p.push(t.p[0] + 0.5, t.p[1], t.p[2]); // toque: vira um pingo
    mudarTinta(t.k, [...(tinta.get(t.k) || []), { c: ferramenta, p: t.p }]);
    return;
  }
  window.getSelection().removeAllRanges();
  let a = posicao(t.el, t.ini.no, t.ini.off), b = posicao(t.el, t.fim.no, t.fim.off);
  if (b < a) [a, b] = [b, a];
  if (ferramenta !== 'x') [a, b] = palavraInteira(t.el, a, b);
  mudar(t.el, a, b, ferramenta);
}
function cancelar() { if (traco && traco.el) traco.el.remove(); traco = null; }

const caneta = (ev) => [...ev.changedTouches].find((t) => t.touchType === 'stylus');
const fora = (alvo) => !alvo.closest || alvo.closest('#hlbar, button, a, input, textarea, select, summary, label');
function toqueIni(ev) {
  const t = caneta(ev); if (!t || fora(ev.target)) return;
  if (iniciarTraco(ev.target, t.clientX, t.clientY, t.force || 0.5)) ev.preventDefault();
}
function toqueMove(ev) {
  if (!traco) return;
  const t = caneta(ev); if (!t) return;
  ev.preventDefault();
  moverTraco(t.clientX, t.clientY, t.force || 0.5);
}
function toqueFim(ev) { if (!traco || !caneta(ev)) return; ev.preventDefault(); fimTraco(); }

let mouseSel = false;
function mouseIni(ev) {
  if (ev.pointerType !== 'mouse' || ev.button !== 0 || fora(ev.target)) return;
  if (ehTinta(ferramenta)) {
    if (iniciarTraco(ev.target, ev.clientX, ev.clientY, 0.5)) { ev.preventDefault(); window.getSelection().removeAllRanges(); }
  } else mouseSel = !!ev.target.closest('#main [data-hl]');
}
function mouseMove(ev) { if (traco && traco.tipo === 'tinta' && ev.pointerType === 'mouse') moverTraco(ev.clientX, ev.clientY, 0.5); }
function mouseFim(ev) {
  if (ev.pointerType !== 'mouse') return;
  if (traco && traco.tipo === 'tinta') { fimTraco(); return; }
  if (mouseSel) { mouseSel = false; const s = window.getSelection(); if (s && !s.isCollapsed) aplicarSelecao(ferramenta, s.getRangeAt(0)); }
}

// HTML de uma folha (o conteúdo não pode mudar depois de anotado: só texto fixo)
export const folha = (html, cls = '') => `<div class="anota ${cls}"><div class="fpag">${html}</div></div>`;
