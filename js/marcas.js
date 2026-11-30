// Grifo e sublinhado nos textos das questões e das provas.
// Cada trecho marcável tem o atributo data-hl. A marca é guardada por trecho, identificada pelo próprio
// texto (hash do textContent), como intervalo de caracteres: o mesmo texto de apoio aparece grifado em
// todos os itens que o usam, no iPad, no PC e no celular. Documento no Firestore: dados/marcas.
//
// Como usar:
// - Dedo ou mouse: selecione o trecho e toque em Grifar, Sublinhar ou Apagar na barra do canto.
// - Apple Pencil: risque direto sobre o texto (a página não rola); vale a ferramenta ativa na barra.
//   Com a borracha, um toque sobre uma marca apaga a marca inteira.

let S, salvar;
let ferramenta = 'g'; // g = grifo, s = sublinhado, x = borracha
let guardada = null;  // última seleção não vazia dentro de um trecho marcável
let traco = null;     // risco da caneta em andamento

export const vazio = () => ({ m: {} });

export function iniciar(ctx) {
  ({ S, salvar } = ctx);
  try { ferramenta = localStorage.getItem('c26.hlFerr') || 'g'; } catch (e) { /* armazenamento indisponível */ }
  montarBarra();
  document.addEventListener('selectionchange', aoSelecionar);
  document.addEventListener('touchstart', caneta, { passive: false });
  document.addEventListener('touchmove', canetaMove, { passive: false });
  document.addEventListener('touchend', canetaFim);
  document.addEventListener('touchcancel', () => { traco = null; });
}

// ---------- texto e posições ----------
function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return 'h' + (h >>> 0).toString(36) + s.length.toString(36);
}
const chave = (el) => el.dataset.hk || (el.dataset.hk = hash(el.textContent.replace(/\s+/g, ' ').trim()));
function posicao(el, no, off) {
  const r = document.createRange(); r.setStart(el, 0); r.setEnd(no, off);
  return r.toString().length;
}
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

// ---------- aplicar no DOM ----------
function limparDom(el) {
  el.querySelectorAll('mark.hl-g, span.hl-s').forEach((m) => m.replaceWith(...m.childNodes));
  el.normalize();
}
function envolver(el, a, b, tipo) {
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const alvo = []; let p = 0;
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const L = n.data.length, s = Math.max(a, p), e = Math.min(b, p + L);
    // não pinta números de linha nem espaços soltos entre blocos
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
export function aplicar(raiz) {
  if (!raiz || !S || !S.marcas) return;
  const els = raiz.querySelectorAll('[data-hl]');
  els.forEach(pintar);
  const bar = document.getElementById('hlbar');
  if (bar) bar.classList.toggle('on', els.length > 0 && !!document.querySelector('#main [data-hl]'));
}

// ---------- mudar as marcas ----------
function mudar(el, a, b, f) {
  if (b < a) [a, b] = [b, a];
  const k = chave(el), lista = (S.marcas.m[k] || []).map((m) => ({ ...m }));
  let nova = [];
  if (f === 'x') {
    if (a === b) nova = lista.filter((m) => !(a >= m.a && a <= m.b)); // toque: apaga a marca tocada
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
  if (nova.length) S.marcas.m[k] = nova; else delete S.marcas.m[k];
  salvar('marcas');
  document.querySelectorAll('[data-hl]').forEach((e) => { if (chave(e) === k) pintar(e); });
}
// Aplica a ferramenta à seleção (pode atravessar texto, comando e item)
function aplicarSelecao(f) {
  const sel = window.getSelection();
  let r = sel && sel.rangeCount && !sel.isCollapsed ? sel.getRangeAt(0) : null;
  if (r && !dentro(r)) r = null;
  r = r || guardada;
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
  return feito;
}
const dentro = (r) => [...document.querySelectorAll('#main [data-hl]')].some((el) => r.intersectsNode(el));
function aoSelecionar() {
  const sel = window.getSelection();
  if (sel && sel.rangeCount && !sel.isCollapsed) {
    const r = sel.getRangeAt(0);
    if (dentro(r)) { guardada = r.cloneRange(); document.getElementById('hlbar')?.classList.add('sel'); return; }
  }
  // a seleção some quando se toca na barra: a guardada continua valendo por alguns segundos
  setTimeout(() => { const s = window.getSelection(); if (!s || s.isCollapsed) { guardada = null; document.getElementById('hlbar')?.classList.remove('sel'); } }, 4000);
}

// ---------- barra ----------
function montarBarra() {
  if (document.getElementById('hlbar')) return;
  const bar = document.createElement('div');
  bar.id = 'hlbar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Grifo e sublinhado');
  bar.innerHTML = `<button data-f="g" aria-label="Grifar"><mark class="hl-g">Grifar</mark></button><button data-f="s" aria-label="Sublinhar"><span class="hl-s">Sublinhar</span></button><button data-f="x" aria-label="Apagar marcas">Apagar</button>`;
  // pointerdown sem foco: no iPad o toque na barra não desfaz a seleção do texto
  bar.addEventListener('pointerdown', (ev) => ev.preventDefault());
  bar.addEventListener('touchstart', (ev) => { if (ev.target.closest('button')) ev.preventDefault(); }, { passive: false });
  const tocar = (ev) => {
    const bt = ev.target.closest('button[data-f]'); if (!bt) return;
    ev.preventDefault();
    const f = bt.dataset.f;
    if (!aplicarSelecao(f)) { ferramenta = f; try { localStorage.setItem('c26.hlFerr', f); } catch (e) { /* */ } }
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

// ---------- Apple Pencil ----------
const ehCaneta = (ev) => [...ev.changedTouches].some((t) => t.touchType === 'stylus');
function caneta(ev) {
  if (!ehCaneta(ev)) return;
  const el = ev.target.closest && ev.target.closest('#main [data-hl]'); if (!el) return;
  const t = ev.changedTouches[0], p = pontoEm(t.clientX, t.clientY);
  if (!p || !el.contains(p.no)) return;
  ev.preventDefault(); // sem rolar a página e sem lupa: o risco é a marca
  traco = { el, ini: p, fim: p };
}
function canetaMove(ev) {
  if (!traco) return;
  ev.preventDefault();
  const t = ev.changedTouches[0], p = pontoEm(t.clientX, t.clientY);
  if (!p || !traco.el.contains(p.no)) return;
  traco.fim = p;
  try { window.getSelection().setBaseAndExtent(traco.ini.no, traco.ini.off, p.no, p.off); } catch (e) { /* prévia é opcional */ }
}
function canetaFim(ev) {
  if (!traco) return;
  ev.preventDefault();
  const { el, ini, fim } = traco; traco = null;
  window.getSelection().removeAllRanges();
  let a = posicao(el, ini.no, ini.off), b = posicao(el, fim.no, fim.off);
  if (b < a) [a, b] = [b, a];
  if (ferramenta !== 'x') [a, b] = palavraInteira(el, a, b);
  mudar(el, a, b, ferramenta);
}

// Para o listener do Firestore: outra máquina mudou as marcas
export function adotar(d, raiz) { S.marcas = { ...vazio(), ...d }; aplicar(raiz); }
