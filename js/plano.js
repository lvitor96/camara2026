// Plano de estudos — Câmara dos Deputados 2026 (cargo 11, Registro e Redação).
// Fonte: claude/plano-de-estudos-camara-2026.md (recalibrado em 23/11).

export const PROVA = '2027-01-17';
export const CORTES = { p1: 18, p2: 27, total: 54 };

export const SEMANAS = [
  { n: 1, ini: '2026-11-15', fim: '2026-11-21', curto: 'RICD I–II', bloco: 'RICD, Títulos I e II' },
  { n: 2, ini: '2026-11-22', fim: '2026-11-28', curto: 'Sessões', bloco: 'RICD: sessões e proposições' },
  { n: 3, ini: '2026-11-29', fim: '2026-12-05', curto: 'Ritos', bloco: 'RICD: apreciação, ritos e deputados' },
  { n: 4, ini: '2026-12-06', fim: '2026-12-12', curto: 'RCCN/CF', bloco: 'Regimento Comum e CF, Título IV' },
  { n: 5, ini: '2026-12-13', fim: '2026-12-19', curto: 'LC 95', bloco: 'LC 95, técnica legislativa e comunicações oficiais' },
  { n: 6, ini: '2026-12-20', fim: '2026-12-26', curto: 'Ling. 1', bloco: 'Linguística 1' },
  { n: 7, ini: '2026-12-27', fim: '2027-01-02', curto: 'Ling. 2', bloco: 'Linguística 2' },
  { n: 8, ini: '2027-01-03', fim: '2027-01-09', curto: 'Transcr.', bloco: 'Transcrição, IA e dados' },
  { n: 9, ini: '2027-01-10', fim: '2027-01-16', curto: 'Revisão', bloco: 'Revisão final' },
];

// Datas especiais
export const ESPECIAIS = {
  '2026-11-22': 'Diagnóstico (feito em 23/11)',
  '2026-12-20': 'Ensaio de dia inteiro: 180 itens + discursiva, no horário da prova',
  '2027-01-10': 'Ensaio final: 180 itens, só a objetiva',
  '2027-01-16': 'Véspera: descanso',
  '2027-01-17': 'PROVA',
};

const par = (n) => n % 2 === 0;

// Regra do plano disparada no ensaio de 29/11 (Português com 4 erros com certeza): Português ganha a quinta até 31/12.
const quintaPortugues = (iso) => iso >= '2026-12-03' && iso <= '2026-12-31';

// Ajustes do dia a dia vindos dos ensaios: substituem o detalhe da tarefa (chave = k da tarefa).
const AJUSTES = {
  '2026-11-30': { corr: 'Relatório do ensaio 29/11: os 24 erros que importam, uma linha por erro. Refazer à mão os itens 39, 41 e 42.', port: 'Compreensão (cap. 1) + itens 4, 12, 13 e 14 do ensaio' },
  '2026-12-01': { port: 'Reescrita 1 (cap. 6 até 6.2) + item 26 do ensaio (ponto e vírgula no lugar de “e”)' },
  '2026-12-02': { adm: 'Letra da lei dos erros: Lei 9.784 arts. 11–17 e 53–55; Lei 8.112 art. 117; Lei 14.133 arts. 72–75 e 140. Fecha com 15 itens do banco.' },
  '2026-12-03': { port: 'Sintaxe dos erros: “se” apassivador × indeterminação; haver × existir; predicativo do sujeito; infinitivo flexionado (Caderno 5.1 e 5.3)' },
  '2026-12-04': { ti: 'Segurança (edital 4.1 a 4.3): malware, ransomware combinado, VPN, firewall' },
  '2026-12-06': { ens: 'Prova: Câmara 2014, Agente de Polícia, P1 (62 itens). Chute vira branco. O app só corrige depois do piso (1h23).' },
  '2026-12-09': { adm: 'Parecer e responsabilidade do parecerista (2.2) e requisição (3.3), vindos de 02/12' },
  '2026-12-13': { ens: 'Prova: Câmara 2014, Consultor de Orçamento, conhecimentos básicos (78 itens). Chute vira branco. Piso: 1h44.' },
};
const ajustar = (iso, lista) => lista.map((t) => (AJUSTES[iso] && AJUSTES[iso][t.k] ? { ...t, det: AJUSTES[iso][t.k] } : t));

// S9 (10 a 16/01): revisão geral aprovada em 20/12. Duas matérias por dia, em videoaula (pedido de 01/01) ou, se ela não sair, no áudio R1–R10 (reserva), Apêndice só com
// errados, acertados com Dúvida/Chute e não respondidos (teto ~80/dia). Fonte: plano-revisao-s9/ no projeto.
const IMERSIVO = 'Duas videoaulas por matéria, com MP3 para o carro. Matéria sem videoaula: ouvir o áudio de revisão já planejado (R). Se não der fora do horário de estudo, entram nas 4 h e o Apêndice do dia encolhe.';
const S9 = {
  '2027-01-11': [
    { k: 'imer', t: 'Videoaulas: Português · Lógica (reserva: áudios R1 e R2)', h: '1 h', det: IMERSIVO },
    { k: 'corr', t: 'Correção do ensaio de 10/01', h: '1h30', det: 'Erros para o caderno, com o motivo; P1 e P2 contra 18 / 27 / 54' },
    { k: 'ap', t: 'Apêndice: RICD arts. 1º a 94', h: '1 h', det: 'Só errados, Dúvida/Chute e não respondidos' },
    { k: 'port', t: 'Português: simulado do Caderno, itens 31–61', h: '1 h', det: 'Cronometrado, “?” nos chutes. Relatório de revisão no caderno de Português do NotebookLM' },
  ],
  '2027-01-12': [
    { k: 'imer', t: 'Videoaulas: Direito Administrativo · Ciência Política (reserva: áudios R3 e R4)', h: '1h10', det: IMERSIVO },
    { k: 'ap', t: 'Apêndice: 8.112, 9.784, 8.429, 14.133 e Decreto 9.203', h: '1h30', det: 'Só errados, Dúvida/Chute e não respondidos; teto ~80' },
    { k: 'err', t: 'Caderno de erros: DA e CP', h: '1 h', det: 'Relatórios de revisão nos cadernos de DA e CP do NotebookLM' },
    { k: 'port', t: 'Português: só os erros', h: '30 min', det: 'Caderno de erros, LP pendentes' },
  ],
  '2027-01-13': [
    { k: 'imer', t: 'Videoaulas: Linguística · Técnica legislativa e comunicações (reserva: áudios R5 e R6)', h: '1h10', det: IMERSIVO },
    { k: 'ap', t: 'Apêndice: LC 95 + cartões da LC 95 e dos pronomes de tratamento + mapa mental', h: '1 h', det: '' },
    { k: 'disc', t: 'Discursiva: 1 questão de 20 linhas', h: '40 min', det: '10 min de plano, 25 de escrita, 5 de revisão. Correção amanhã' },
    { k: 'err', t: 'Caderno de erros: Linguística (coesão primeiro) e Lógica + 15 itens de Lógica', h: '1 h', det: 'Relatórios de revisão nos cadernos de Linguística, TL/CO e Lógica' },
  ],
  '2027-01-14': [
    { k: 'imer', t: 'Videoaulas: Transcrição e IA · TI e Dados (reserva: áudios R7 e R8)', h: '1 h', det: IMERSIVO },
    { k: 'ap', t: 'Apêndice: LAI, LGPD e 9.610; banco tr', h: '1h30', det: 'Simulado de Transcrição de 17/12, se ainda não feito' },
    { k: 'disc', t: 'Correção da discursiva de ontem', h: '20 min', det: 'Pelo padrão fixo de correção' },
    { k: 'err', t: 'Caderno de erros: TI e Transcrição', h: '40 min', det: 'Relatórios de revisão nos cadernos de TI e de Transcrição' },
    { k: 'ing', t: 'Inglês: 1 texto de prova anterior', h: '30 min', det: 'Sem áudio' },
  ],
  '2027-01-15': [
    { k: 'imer', t: 'Videoaulas: Regimento Interno · Regimento Comum + CF (reserva: áudios R9 e R10)', h: '1h10', det: IMERSIVO },
    { k: 'bloco', t: 'Leitura corrida de RICD e RCCN, artigos marcados', h: '2 h', det: 'Relatórios de revisão do RICD e do RCCN/CF no NotebookLM' },
    { k: 'ap', t: 'Apêndice: RICD arts. 95 em diante, RCCN e CF', h: '1 h', det: 'Só errados, Dúvida/Chute e não respondidos' },
  ],
};

// Roteiro do dia (4 h). Cada tarefa tem uma chave usada no registro diário.
export function roteiro(dataISO) { return ajustar(dataISO, roteiroBase(dataISO)); }
function roteiroBase(dataISO) {
  const d = new Date(dataISO + 'T12:00:00');
  const dow = d.getDay();
  const s = semanaDe(dataISO);
  const bloco = s ? s.bloco : 'Bloco da semana';
  const ev = ESPECIAIS[dataISO];
  if (dataISO === PROVA) return [{ k: 'prova', t: 'Dia da prova', h: '8 h', det: 'Objetiva 5 h de manhã, discursiva 3 h à tarde' }];
  if (dataISO === '2027-01-16') return [{ k: 'desc', t: 'Véspera: descanso', h: '', det: 'Nada de estudo, nem áudio.' }];
  if (S9[dataISO]) return S9[dataISO];
  if (dow === 6) return [{ k: 'desc', t: 'Descanso', h: '', det: 'Se estudar à noite, só revisão leve: cartões, áudio. Nada de conteúdo novo.' }];
  if (dow === 0) {
    if (dataISO === '2027-01-10') return [
      { k: 'ens', t: 'Ensaio final: objetiva completa', h: '5 h', det: '180 itens inéditos, no horário da prova, com grau de certeza. Chute vira branco.' },
    ];
    if (dataISO === '2026-12-20') return [
      { k: 'ens', t: 'Ensaio de dia inteiro: objetiva', h: '5 h', det: '180 itens inéditos, no horário da prova, com grau de certeza' },
      { k: 'disc', t: 'Discursiva', h: '3 h', det: 'Tema inédito, à tarde' },
    ];
    return [
      { k: 'ens', t: 'Ensaio de prova: 90 itens', h: '2h30', det: 'Piso de 2 h. Marcar grau de certeza em todos.' },
      { k: 'disc', t: 'Peça discursiva', h: '1h30', det: 'Alterna: 2 questões de 20 linhas / 1 peça de 50 linhas' },
    ];
  }
  if (dow === 1) return [
    { k: 'corr', t: 'Correção do ensaio', h: '1 h', det: 'Erros para o caderno, com o motivo' },
    { k: 'bloco', t: 'Bloco: ' + bloco, h: '2 h', det: 'Leitura da lei e Vol. 1' },
    { k: 'port', t: 'Português', h: '1 h', det: 'Caderno de Português + itens reais com o protocolo' },
  ];
  const rod = {
    2: { k: 'port', t: 'Português', det: 'Segunda hora da semana' },
    3: { k: 'adm', t: 'Direito Administrativo', det: 'Vol. 2' },
    4: quintaPortugues(dataISO) ? { k: 'port', t: 'Português', det: 'Terceira hora da semana (regra do ensaio de 29/11, até 31/12)' } : s && par(s.n) ? { k: 'ing', t: 'Inglês', det: 'Rodízio de quinta' } : { k: 'cpol', t: 'Ciência Política', det: 'Rodízio de quinta' },
    5: s && par(s.n) ? { k: 'adm', t: 'Direito Administrativo', det: 'Segunda hora quinzenal' } : { k: 'ti', t: 'TI e Dados', det: 'Rodízio de sexta' },
  }[dow];
  const out = [
    { k: 'bloco', t: 'Bloco: ' + bloco, h: '2 h', det: 'Leitura da lei e Vol. 1' },
    { k: 'q', t: 'Questões do bloco', h: '1 h', det: '20 itens, com grau de certeza' },
    { k: rod.k, t: rod.t, h: '1 h', det: rod.det },
  ];
  if (ev) out.unshift({ k: 'ev', t: ev, h: '', det: '' });
  return out;
}

export function semanaDe(dataISO) {
  return SEMANAS.find((s) => dataISO >= s.ini && dataISO <= s.fim) || null;
}

export const ROTULO_DIA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function resumoDia(dataISO) {
  const dow = new Date(dataISO + 'T12:00:00').getDay();
  if (dataISO === PROVA) return 'Prova';
  if (dow === 6) return 'Descanso';
  if (dow === 0) return dataISO === '2026-12-20' ? 'Dia inteiro' : 'Ensaio';
  const r9 = { '2027-01-11': 'LP · Lóg.', '2027-01-12': 'DA · CP', '2027-01-13': 'Ling. · TL', '2027-01-14': 'Transc. · TI', '2027-01-15': 'RICD · RCCN' }[dataISO];
  if (r9) return r9;
  if (dow === 1) return 'Correção';
  const s = semanaDe(dataISO);
  return { 2: 'Português', 3: 'Dir. Adm.', 4: quintaPortugues(dataISO) ? 'Português' : s && s.n % 2 === 0 ? 'Inglês' : 'C. Política', 5: s && s.n % 2 === 0 ? 'Dir. Adm.' : 'TI e Dados' }[dow];
}

export const MATERIAIS = [
  { g: 'Cadernos do NotebookLM (relatórios de revisão geral da S9 em cada um)', itens: [
    { t: 'Português', u: 'https://notebook.google.com/notebook/d6a5ef3c-a30e-400c-a65f-b995d49635b5' },
    { t: 'Lógica', u: 'https://notebook.google.com/notebook/2480c338-41f6-4990-af0f-0f55cc457cc9' },
    { t: 'Linguística 1 (S6)', u: 'https://notebook.google.com/notebook/253835e2-6855-4f57-bd25-273792d269c3' },
    { t: 'Técnica Legislativa (LC 95) e Comunicações Oficiais', u: 'https://notebook.google.com/notebook/d9da853a-5538-41ff-9271-2378a2a0b929' },
    { t: 'Direito Administrativo', u: 'https://notebook.google.com/notebook/aab81df9-d8b9-4cab-ab14-9e4c155de56c' },
    { t: 'Ciência Política', u: 'https://notebook.google.com/notebook/be1a2602-5302-42cd-a07e-785b5c93bba5' },
    { t: 'TI e Dados', u: 'https://notebook.google.com/notebook/760d5922-e35a-4c04-adcc-be0abca61a25' },
    { t: 'Transcrição e IA (v3, itens 1 a 4)', u: 'https://notebook.google.com/notebook/032035ba-d6bc-4515-9271-297ea4a0509c' },
    { t: 'RICD — Títulos V e VII (tem o RICD inteiro; relatório de revisão do Regimento)', u: 'https://notebook.google.com/notebook/7e7934a8-a07d-4bda-a881-833dec68436b' },
    { t: 'Regimento Comum e CF Título IV (S4)', u: 'https://notebook.google.com/notebook/3e9893f1-158c-4e7b-9d46-133efa444b04' },
  ] },
  { g: 'Cadernos do NotebookLM por semana (Regimento)', itens: [
    { t: 'RICD — Título I', u: 'https://notebook.google.com/notebook/3b1d09a8-8cf2-4c20-9bd1-098dfbe973a3' },
    { t: 'RICD — Título II (arts. 18 a 21-O)', u: 'https://notebook.google.com/notebook/538b5956-7e44-475b-81f5-3e5fa203957f' },
    { t: 'RICD — Título III', u: 'https://notebook.google.com/notebook/c2dd21bc-b2ce-4a61-9fe5-82f0ea59d112' },
    { t: 'Transcrição de Fala e IA (caderno antigo)', u: 'https://notebook.google.com/notebook/e0e92948-50c5-412f-8f52-145867f153ed' },
  ] },
  { g: 'Apostilas e cadernos', itens: [
    { t: 'Vol. 1 — CF, LC 95, RICD e Regimento Comum', u: 'https://drive.google.com/file/d/1eaCKfuiQ7IthTIOWWl-2t5Ueu5WsAKp-/view' },
    { t: 'Vol. 2 — 8.112, 9.784, 8.429, LAI, LGPD, 9.610, Dec. 9.203, 14.133 (conferido com o Planalto em 03/12; valores de 2026 da 14.133)', u: 'https://drive.google.com/file/d/1e8G8g_JtrE83dXqGlm7E2dsLwX16ziQ4/view' },
    { t: 'Apostila de Linguística — itens 1 a 10, com mapas mentais e treino (iPad)', u: 'https://drive.google.com/file/d/1GK72olPeNN18s3PyzKM-9frgkLt271tr/view' },
    { t: 'Conferência das Leis 8.112, 9.784 e 14.133 com o Planalto (03/12/2026)', u: 'https://drive.google.com/file/d/1oW1prahHut5W6Sji6-87Oswd1h0CWEM5/view' },
    { t: 'Pasta de material próprio (Apêndice, Cadernos de Português e de Lógica, plano)', u: 'https://drive.google.com/drive/folders/1Kwyz8x3eEedT0o9mD25-GDC5SdjINeQU' },
    { t: 'Peça técnica — guia de treino (discursiva)', u: 'https://claude.ai/artifact/2DtjeHWPxj5hJUwnvDRupz' },
    { t: 'Baralho Anki — números da lei (.apkg)', u: 'https://drive.google.com/file/d/1yaRrZ65UuB9zKj0-oPDf8L3exDWMQV3O/view' },
  ] },
  { g: 'Provas e fontes', itens: [
    { t: 'Provas anteriores do Cebraspe (com gabarito definitivo)', u: 'https://drive.google.com/drive/folders/1EeB6nK9o6fc4_Ktt7cCoNAyOWFrtc2aT' },
    { t: '05 Português e Linguística (Marcuschi, Koch, Benveniste, DETAQ, Dino…)', u: 'https://drive.google.com/drive/folders/1H-UNgDx9-BjyW0sfcBn9eXRUBTR2UnmB' },
    { t: 'Pasta geral do concurso', u: 'https://drive.google.com/drive/folders/1pp-XJYlNsr0efc4YO2biv-JHU71cXDv0' },
  ] },
  { g: 'Artefatos antigos (continuam no ar até a migração ser validada)', itens: [
    { t: 'Plano de estudos interativo', u: 'https://claude.ai/artifact/GUu4aVC5CRxFyHuQ1gUdha' },
    { t: 'Questões-base', u: 'https://claude.ai/artifact/KmKf5APott7pd5uapxH3Bz' },
    { t: 'TI e Dados', u: 'https://claude.ai/artifact/ER3xwVP6o8zM5mCiaya5eG' },
    { t: 'Dir. Administrativo · Poderes (quiz)', u: 'https://claude.ai/artifact/RGgydUwS2xgRrc5YenaUuQ' },
    { t: 'Caderno de erros', u: 'https://claude.ai/artifact/SzkHCzv5PsaUW2ohmpEFvD' },
  ] },
];
