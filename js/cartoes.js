// Cartões com revisão espaçada (FSRS-6, o mesmo algoritmo do Anki atual), sincronizados no documento dados/cartoes.
// Baralhos (arquivos estáticos em dados/): glossário da Câmara, Câmara C/E e números da lei (lacunas).
import { fsrs, generatorParameters, createEmptyCard, Rating, State } from './vendor/ts-fsrs.mjs';

// Baralhos fixos; os arquivos no formato { baralhos, cartoes } acrescentam os seus (com grupo).
export const BARALHOS = {
  glo: { t: 'Glossário da Câmara', d: 'Termo → definição, atualizada pelo RICD vigente', g: 'Regimentos e Constituição' },
  ce: { t: 'Glossário · Certo ou Errado', d: 'Itens no estilo Cebraspe sobre regras da Câmara', g: 'Regimentos e Constituição' },
  num: { t: 'Números da lei', d: 'Prazos, quóruns e composições · CF 44–75, RICD, RCCN', g: 'Regimentos e Constituição' },
};
const ARQ = ['dados/glossario.json', 'dados/numeros.json', 'dados/leis-da.json', 'dados/transcricao.json'];
const NOVOS_OPC = [10, 15, 20, 25, 30, 40, 50];
const JANELA_APRENDIZ = 20 * 60e3; // cartões em aprendizagem que vencem nos próximos 20 min voltam na mesma sessão

const F = fsrs(generatorParameters({ enable_fuzz: true, request_retention: 0.9, maximum_interval: 365 }));
let C = null; // contexto do app: { S, salvar, render, aviso, esc, hojeISO }
let cat = null; // catálogo: chave -> { c: cartão, k: lacuna }
let ordem = []; // chaves na ordem dos baralhos (novos saem nesta ordem)
let carregando = null;
let ses = null; // sessão de estudo em andamento

export const vazio = () => ({ c: {}, h: {}, cfg: { novos: 25, bar: { glo: true, ce: true, num: true } }, susp: {} });

export function iniciar(ctx) { C = ctx; }

// ---------- dados ----------
export function carregar() {
  if (cat) return Promise.resolve();
  if (!carregando) carregando = Promise.all(ARQ.map((u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u + ': ' + r.status); return r.json(); })))
    .then((listas) => {
      cat = {}; ordem = [];
      for (const arq of listas) {
        const lista = Array.isArray(arq) ? arq : arq.cartoes;
        if (!Array.isArray(arq)) for (const b of arq.baralhos) BARALHOS[b.id] = { t: b.t, d: b.d || 'Prazos, valores e quantidades (lacunas) e listas de incisos', g: b.g };
        for (const c of lista) {
        if (c.t === 'cloze') for (let k = 1; k <= c.n; k++) { const ch = c.id + '_' + k; cat[ch] = { c, k }; ordem.push(ch); }
        else { cat[c.id] = { c, k: 0 }; ordem.push(c.id); }
        }
      }
    }).catch((e) => { carregando = null; throw e; });
  return carregando;
}
const bar = (ch) => cat[ch].c.b;
const est = () => C.S.cart;

// estado salvo de forma compacta: [vence, estabilidade, dificuldade, dias desde, dias agendados, reps, lapsos, passo, estado, última]
function lerCartao(ch) {
  const a = est().c[ch];
  if (!a) return createEmptyCard(new Date());
  return { due: new Date(a[0]), stability: a[1], difficulty: a[2], elapsed_days: a[3], scheduled_days: a[4], reps: a[5], lapses: a[6], learning_steps: a[7], state: a[8], last_review: a[9] ? new Date(a[9]) : undefined };
}
const r4 = (x) => Math.round(x * 1e4) / 1e4;
function gravarCartao(ch, c) {
  est().c[ch] = [c.due.getTime(), r4(c.stability), r4(c.difficulty), c.elapsed_days, c.scheduled_days, c.reps, c.lapses, c.learning_steps, c.state, c.last_review ? c.last_review.getTime() : 0];
}
const estado = (ch) => (est().c[ch] ? est().c[ch][8] : State.New);
const vence = (ch) => (est().c[ch] ? est().c[ch][0] : 0);
function fimDoDia() { const d = new Date(); d.setHours(23, 59, 59, 999); return d.getTime(); }
const hojeH = () => { const h = est().h; const k = C.hojeISO(); return (h[k] = h[k] || { nv: 0, rv: 0, er: 0, rr: 0, ra: 0 }); };

function contagem(b) {
  const agora = Date.now(), fim = fimDoDia();
  let total = 0, novos = 0, hoje = 0, apr = 0, rev = 0, susp = 0;
  for (const ch of ordem) {
    if (b && bar(ch) !== b) continue;
    total++;
    if (est().susp[ch]) { susp++; continue; }
    const s = estado(ch);
    if (s === State.New) novos++;
    else if (s === State.Review) { rev++; if (vence(ch) <= fim) hoje++; }
    else { apr++; if (vence(ch) <= agora + JANELA_APRENDIZ) hoje++; }
  }
  return { total, novos, hoje, apr, rev, susp };
}
function novosRestantesHoje() { return Math.max(0, (est().cfg.novos || 25) - (est().h[C.hojeISO()]?.nv || 0)); }

export function resumoHoje() {
  if (!cat) return null;
  const sel = Object.keys(BARALHOS).filter((b) => est().cfg.bar[b] !== false);
  const r = sel.reduce((t, b) => { const c = contagem(b); t.hoje += c.hoje; t.novos += c.novos; return t; }, { hoje: 0, novos: 0 });
  return { revisar: r.hoje, novos: Math.min(r.novos, novosRestantesHoje()) };
}

function retencao(dias = 30) {
  let rr = 0, ra = 0; const lim = new Date(); lim.setDate(lim.getDate() - dias); const li = lim.toISOString().slice(0, 10);
  for (const [d, h] of Object.entries(est().h)) if (d >= li) { rr += h.rr || 0; ra += h.ra || 0; }
  return rr ? { pct: Math.round(((rr - ra) / rr) * 100), n: rr } : null;
}

// ---------- sessão ----------
function montarFila(bars) {
  const agora = Date.now(), fim = fimDoDia();
  const ok = (ch) => bars.includes(bar(ch)) && !est().susp[ch];
  const aprendendo = [], revisoes = [], novos = [];
  for (const ch of ordem) {
    if (!ok(ch)) continue;
    const s = estado(ch);
    if (s === State.New) novos.push(ch);
    else if (s === State.Review) { if (vence(ch) <= fim) revisoes.push(ch); }
    else aprendendo.push(ch);
  }
  embaralhar(revisoes);
  // novos: alterna os baralhos escolhidos, cada um na sua ordem
  const porB = bars.map((b) => novos.filter((ch) => bar(ch) === b));
  const nv = []; let lim = novosRestantesHoje();
  while (lim > 0 && porB.some((l) => l.length)) for (const l of porB) if (l.length && lim > 0) { nv.push(l.shift()); lim--; }
  // intercala novos entre as revisões
  const fila = []; const passo = nv.length ? Math.max(1, Math.floor(revisoes.length / nv.length)) : 0;
  let i = 0;
  for (const ch of revisoes) { fila.push(ch); if (passo && ++i % passo === 0 && nv.length) fila.push(nv.shift()); }
  fila.push(...nv);
  return { fila, apr: aprendendo.filter((ch) => vence(ch) <= agora + JANELA_APRENDIZ).sort((a, b) => vence(a) - vence(b)) };
}
function embaralhar(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function proximo() {
  const agora = Date.now();
  ses.apr.sort((a, b) => vence(a) - vence(b));
  if (ses.apr.length && vence(ses.apr[0]) <= agora) ses.atual = ses.apr.shift();
  else if (ses.fila.length) ses.atual = ses.fila.shift();
  else if (ses.apr.length) { ses.atual = null; ses.espera = vence(ses.apr[0]); }
  else { ses.atual = null; ses.fim = true; }
  ses.virado = false; ses.resp = null;
}

function iniciarSessao(bars) {
  const { fila, apr } = montarFila(bars);
  if (!fila.length && !apr.length) { C.aviso('Nada para estudar agora nesses baralhos.'); return; }
  ses = { bars, fila, apr, feitos: 0, erros: 0, t0: Date.now(), hist: [] };
  proximo();
  C.ir('cartoesEstudo');
}

function avaliar(r) {
  const ch = ses.atual; if (!ch) return;
  const antes = { ch, a: est().c[ch] ? est().c[ch].slice() : null, h: { ...hojeH() }, fila: ses.fila.slice(), apr: ses.apr.slice(), feitos: ses.feitos, erros: ses.erros };
  const c0 = lerCartao(ch);
  const { card } = F.next(c0, new Date(), r);
  gravarCartao(ch, card);
  const h = hojeH();
  if (c0.state === State.New) h.nv++; else h.rv++;
  if (r === Rating.Again) { h.er++; ses.erros++; }
  if (c0.state === State.Review) { h.rr++; if (r === Rating.Again) h.ra++; }
  ses.feitos++;
  if (card.state !== State.Review && card.due.getTime() <= Date.now() + JANELA_APRENDIZ) ses.apr.push(ch);
  ses.hist.push(antes);
  C.salvar('cart');
  proximo();
  C.render(); window.scrollTo(0, 0);
}

function desfazer() {
  const u = ses && ses.hist.pop(); if (!u) return;
  if (u.a) est().c[u.ch] = u.a; else delete est().c[u.ch];
  est().h[C.hojeISO()] = u.h;
  Object.assign(ses, { fila: u.fila, apr: u.apr, feitos: u.feitos, erros: u.erros, atual: u.ch, virado: false, resp: null, fim: false, espera: null });
  C.salvar('cart'); C.render();
}

// ---------- telas ----------
const fmtInt = (ms) => {
  const m = ms / 60e3;
  if (m < 1) return '<1 min';
  if (m < 60) return Math.round(m) + ' min';
  const h = m / 60; if (h < 24) return Math.round(h) + ' h';
  const d = h / 24; if (d < 30) return Math.round(d) + ' d';
  const me = d / 30; return me < 12 ? me.toFixed(me < 3 ? 1 : 0).replace('.', ',') + ' mês' : (d / 365).toFixed(1).replace('.', ',') + ' ano';
};

export function vCartoes() {
  const e = C.esc;
  if (!cat) {
    carregar().then(() => C.render()).catch((er) => C.aviso('Não consegui abrir os baralhos: ' + er.message));
    return '<h1>Cartões</h1><p class="carregando">Abrindo os baralhos…</p>';
  }
  const cfg = est().cfg;
  let grupoAtual = '';
  const linhas = Object.entries(BARALHOS).map(([b, info]) => {
    const cab = info.g !== grupoAtual ? `<h3 class="cgrupo">${e(info.g || '')}</h3>` : ''; grupoAtual = info.g;
    const c = contagem(b); const on = cfg.bar[b] !== false;
    return `${cab}<div class="cbar ${on ? '' : 'off'}">
      <label class="cbar-sel"><input type="checkbox" data-act="cartBar" data-b="${b}" ${on ? 'checked' : ''}><span><b>${e(info.t)}</b><br><small>${e(info.d)}</small></span></label>
      <div class="cbar-num"><span><b class="cor">${c.hoje}</b> para hoje</span><span><b>${c.novos}</b> novos</span><span>${c.rev} em revisão${c.susp ? ' · ' + c.susp + ' suspensos' : ''}</span></div>
      <button class="btn sm sec" data-act="cartEstudar" data-b="${b}" ${c.hoje || (c.novos && novosRestantesHoje()) ? '' : 'disabled'}>Estudar só este</button></div>`;
  }).join('');
  const r = resumoHoje(); const ret = retencao(); const h = est().h[C.hojeISO()] || { nv: 0, rv: 0, er: 0 };
  const susp = Object.keys(est().susp).length;
  return `<h1>Cartões</h1>
    <p class="mut">Revisão espaçada pelo FSRS, o mesmo algoritmo do Anki. O app decide quando cada cartão volta; o progresso sincroniza entre iPhone, iPad e PC.</p>
    <div class="cards4">
      <div class="card"><p class="mut">Para revisar hoje</p><p class="num cor">${r.revisar}</p></div>
      <div class="card"><p class="mut">Novos liberados hoje</p><p class="num">${r.novos}</p><p class="mut">limite ${cfg.novos}/dia</p></div>
      <div class="card"><p class="mut">Feitos hoje</p><p class="num">${h.nv + h.rv}</p><p class="mut">${h.nv} novos · ${h.er} “Errei”</p></div>
      <div class="card"><p class="mut">Retenção (30 dias)</p><p class="num">${ret ? ret.pct + '%' : '—'}</p><p class="mut">${ret ? ret.n + ' revisões' : 'ainda sem revisões'}</p></div>
    </div>
    <p><button class="btn" data-act="cartEstudar" ${r.revisar || r.novos ? '' : 'disabled'}>${r.revisar || r.novos ? 'Estudar agora' : 'Tudo em dia por hoje'}</button></p>
    <h2>Baralhos</h2>${linhas}
    <h2>Ajustes</h2>
    <label class="nota"><span>Cartões novos por dia (soma dos baralhos marcados)</span>
      <select data-act="cartNovos">${NOVOS_OPC.map((n) => `<option value="${n}" ${n === cfg.novos ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    ${susp ? `<p class="mut">${susp} cartões suspensos. <button class="btn sm sec" data-act="cartReativar">Reativar todos</button></p>` : ''}
    <p class="mut">Fontes: Glossário de Termos Legislativos (Câmara/Congresso, 2018), só a parte da Câmara, com 8 verbetes corrigidos pelo RICD vigente; textos compilados da CF, do RICD, do RCCN e das leis de Direito Administrativo do edital (valores da Lei 14.133 com a atualização do Decreto 12.807/2025 no verso).</p>`;
}

function frente(it) {
  const e = C.esc, c = it.c;
  if (c.t === 'def') return `<p class="cbadge">${e((BARALHOS[c.b] || BARALHOS.glo).t)}</p><div class="cfrente termo">${e(c.f)}</div>${c.selo ? `<p class="centro"><span class="chip">${e(c.selo)}</span></p>` : ''}`;
  if (c.t === 'ce') return `<p class="cbadge">Julgue o item</p><div class="cfrente item">${e(c.f)}</div>`;
  if (c.t === 'lista') return `<p class="cbadge">${e(c.sub)} · lembre os ${c.itens.length} incisos</p>${c.ctx ? `<p class="cctx">${e(c.ctx)}</p>` : ''}<div class="cfrente lei">${e(c.f)}</div><p class="ref">${e(c.ref)}</p>`;
  return `<p class="cbadge">${e(c.sub)} · complete a lacuna</p>${c.ctx ? `<p class="cctx">${e(c.ctx)}</p>` : ''}<div class="cfrente lei">${lacuna(c, it.k, false)}</div><p class="ref">${e(c.ref)}</p>`;
}
function lacuna(c, k, mostrar) {
  let i = 0;
  return c.p.map((p) => { if (typeof p === 'string') return C.esc(p); i++; if (i !== k) return C.esc(p.c); return mostrar ? `<b class="lac ok">${C.esc(p.c)}</b>` : '<span class="lac">[ … ]</span>'; }).join('');
}
function verso(it) {
  const e = C.esc, c = it.c;
  if (c.t === 'def') return `<div class="just">${e(c.v)}</div>${c.nota ? `<div class="cnota"><b>Atualização pelo RICD vigente:</b> ${e(c.nota)}</div>` : ''}<p class="ref">${e(c.ref)}</p>${c.vt ? `<p class="mut">${e(c.vt)}</p>` : ''}`;
  if (c.t === 'ce') return `<div class="fb ${ses.resp === c.g ? 'ok' : 'no'}"><b>${ses.resp === c.g ? 'Você acertou' : 'Você errou'} — gabarito: ${c.g === 'C' ? 'CERTO' : 'ERRADO'}</b><p class="just">${e(c.v)}</p><p class="ref">${e(c.ref)}</p></div>`;
  if (c.t === 'lista') return `<div class="cfrente lei">${e(c.f)}<ul class="clista">${c.itens.map((x) => `<li>${e(x)}</li>`).join('')}</ul></div><p class="ref">${e(c.ref)}</p>`;
  return `${c.ctx ? `<p class="cctx">${e(c.ctx)}</p>` : ''}<div class="cfrente lei">${lacuna(c, it.k, true)}</div>${c.nota ? `<div class="cnota">${e(c.nota)}</div>` : ''}<p class="ref">${e(c.ref)}</p>`;
}
function botoesNota(ch, soErrei) {
  const prev = F.repeat(lerCartao(ch), new Date()); const agora = Date.now();
  const op = [[Rating.Again, 'Errei', 'r1'], [Rating.Hard, 'Difícil', 'r2'], [Rating.Good, 'Bom', 'r3'], [Rating.Easy, 'Fácil', 'r4']];
  if (soErrei) return `<div class="cnotas"><button class="btn cn r1" data-act="cartNota" data-r="${Rating.Again}">Continuar<small>volta em ${fmtInt(prev[Rating.Again].card.due - agora)}</small></button></div>`;
  return `<div class="cnotas">${op.map(([r, t, cl]) => `<button class="btn cn ${cl}" data-act="cartNota" data-r="${r}">${t}<small>${fmtInt(prev[r].card.due - agora)}</small></button>`).join('')}</div>`;
}

export function vEstudo() {
  if (!ses || !cat) return vCartoes();
  const tot = ses.feitos + ses.fila.length + ses.apr.length + (ses.atual ? 1 : 0);
  const topo = `<div class="sbar"><span>${ses.feitos} feitos · faltam ${ses.fila.length + ses.apr.length + (ses.atual ? 1 : 0)}</span><span>${ses.hist.length ? '<button class="btn sm sec" data-act="cartDesfazer">Desfazer</button> ' : ''}<button class="btn sm sec" data-act="cartSair">Encerrar</button></span></div>
    <div class="prog"><div style="width:${tot ? (ses.feitos / tot) * 100 : 0}%"></div></div>`;
  if (ses.fim) return `${topo}<h1>Sessão concluída</h1><p>${ses.feitos} cartões em ${Math.max(1, Math.round((Date.now() - ses.t0) / 60000))} min · ${ses.erros} “Errei”.</p><p><button class="btn" data-act="cartSair">Voltar aos baralhos</button></p>`;
  if (!ses.atual) return `${topo}<h1>Aguardando cartões em aprendizagem</h1><p>O próximo volta em ${fmtInt(ses.espera - Date.now())}. Você pode esperar ou adiantar.</p><p><button class="btn" data-act="cartAdiantar">Mostrar agora</button> <button class="btn sec" data-act="cartSair">Encerrar</button></p>`;
  const ch = ses.atual, it = cat[ch];
  let corpo;
  if (it.c.t === 'ce') {
    corpo = frente(it) + (ses.resp ? verso(it) + botoesNota(ch, ses.resp !== it.c.g)
      : `<div class="resp"><button class="btn ce" data-act="cartCE" data-a="C">Certo</button><button class="btn ce" data-act="cartCE" data-a="E">Errado</button></div>`);
  } else if (!ses.virado) {
    corpo = frente(it) + `<p><button class="btn largo" data-act="cartVirar">Mostrar resposta</button></p>`;
  } else {
    corpo = (it.c.t === 'def' || it.c.t === 'lista' ? (it.c.t === 'def' ? frente(it) + '<hr class="csep">' : `<p class="cbadge">${C.esc(it.c.sub)}</p>${it.c.ctx ? `<p class="cctx">${C.esc(it.c.ctx)}</p>` : ''}`) : `<p class="cbadge">${C.esc(it.c.sub)}</p>`) + verso(it) + botoesNota(ch, false);
  }
  return `<div class="sessao cestudo">${topo}${corpo}<p class="cpe"><button class="lnk" data-act="cartSuspender">Suspender este cartão</button></p></div>`;
}

// ---------- ações (retorna true se tratou) ----------
export function acao(act, el) {
  switch (act) {
    case 'cartEstudar': {
      const bs = el.dataset.b ? [el.dataset.b] : Object.keys(BARALHOS).filter((b) => est().cfg.bar[b] !== false);
      if (!bs.length) { C.aviso('Marque pelo menos um baralho.'); return true; }
      iniciarSessao(bs); return true;
    }
    case 'cartVirar': ses.virado = true; C.render(); return true;
    case 'cartCE': ses.resp = el.dataset.a; C.render(); return true;
    case 'cartNota': avaliar(+el.dataset.r); return true;
    case 'cartDesfazer': desfazer(); return true;
    case 'cartAdiantar': if (ses.apr.length) { ses.atual = ses.apr.shift(); ses.espera = null; ses.virado = false; ses.resp = null; } C.render(); return true;
    case 'cartSuspender': {
      const ch = ses && ses.atual; if (!ch) return true;
      est().susp[ch] = 1; C.salvar('cart'); C.aviso('Cartão suspenso. Dá para reativar na tela dos baralhos.');
      proximo(); C.render(); return true;
    }
    case 'cartReativar': est().susp = {}; C.salvar('cart'); C.render(); return true;
    case 'cartSair': ses = null; C.ir('cartoes'); return true;
    default: return false;
  }
}
export function mudanca(act, el) {
  if (act === 'cartBar') { est().cfg.bar[el.dataset.b] = el.checked; C.salvar('cart'); C.render(); return true; }
  if (act === 'cartNovos') { est().cfg.novos = +el.value; C.salvar('cart'); C.render(); return true; }
  return false;
}
export const emSessao = () => !!ses;
