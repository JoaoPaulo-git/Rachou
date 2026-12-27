/* Lista de mercado: digitar ou falar vários itens de uma vez, listas prontas, lembretes do que costuma
   ser esquecido e gravação que espera a internet voltar. Usa os utilitários e o estado de app.js. */

/* ---------- listas prontas e lembretes ---------- */
const PRONTAS = [
  {id:'churrasco', e:'🥩', nome:'Churrasco', itens:['Carvão', 'Acendedor', 'Picanha', 'Linguiça', 'Frango', 'Sal grosso', 'Pão de alho', 'Queijo coalho', 'Farofa', 'Tomate', 'Cebola', 'Gelo', 'Guardanapo']},
  {id:'cafe', e:'☕', nome:'Café da manhã', itens:['Café', 'Filtro de café', 'Leite', 'Açúcar', 'Pão', 'Manteiga', 'Queijo', 'Presunto', 'Ovos', 'Frutas', 'Iogurte', 'Suco']},
  {id:'refeicao', e:'🍝', nome:'Almoço e jantar', itens:['Arroz', 'Feijão', 'Macarrão', 'Molho de tomate', 'Carne moída', 'Frango', 'Batata', 'Alho', 'Cebola', 'Tomate', 'Alface', 'Óleo', 'Azeite', 'Sal', 'Queijo ralado']},
  {id:'bebidas', e:'🍻', nome:'Bebidas', itens:['Água', 'Cerveja', 'Refrigerante', 'Suco', 'Água com gás', 'Água tônica', 'Gelo', 'Limão', 'Copos descartáveis']},
  {id:'casa', e:'🏠', nome:'Chegada na casa', itens:['Papel higiênico', 'Papel toalha', 'Detergente', 'Esponja', 'Saco de lixo', 'Sabonete', 'Fósforo', 'Água', 'Sal', 'Óleo', 'Café', 'Filtro de café']},
  {id:'praia', e:'🏖️', nome:'Praia e piscina', itens:['Protetor solar', 'Água', 'Gelo', 'Cerveja', 'Refrigerante', 'Salgadinho', 'Biscoito', 'Frutas', 'Copos descartáveis', 'Saco de lixo']},
  {id:'lanches', e:'🍿', nome:'Lanches e estrada', itens:['Água', 'Salgadinho', 'Biscoito', 'Chocolate', 'Amendoim', 'Pipoca', 'Barra de cereal', 'Frutas', 'Refrigerante', 'Lenço umedecido']},
  {id:'farmacia', e:'🩹', nome:'Farmacinha', itens:['Protetor solar', 'Repelente', 'Curativo', 'Remédio para dor', 'Antialérgico', 'Sal de fruta', 'Soro fisiológico', 'Álcool em gel']},
];
const ESQUECIDOS = ['Papel higiênico', 'Saco de lixo', 'Detergente', 'Esponja', 'Sal', 'Óleo', 'Papel toalha', 'Fósforo', 'Água', 'Gelo', 'Filtro de café', 'Guardanapo', 'Repelente', 'Protetor solar', 'Sabonete', 'Papel alumínio'];
// Outros nomes comuns: só servem para separar o que foi falado de uma vez, sem pausa.
const OUTROS = ['Pão de queijo', 'Pão francês', 'Pão de forma', 'Pão integral', 'Leite condensado', 'Creme de leite', 'Leite de aveia', 'Leite de coco', 'Doce de leite', 'Leite em pó', 'Queijo minas', 'Queijo prato', 'Muçarela',
  'Requeijão', 'Batata palha', 'Batata frita', 'Coca-Cola', 'Coca', 'Guaraná', 'Vodka', 'Gin', 'Whisky', 'Vinho', 'Vinho tinto', 'Vinho branco', 'Espumante', 'Cachaça', 'Rum', 'Energético', 'Carne', 'Costela', 'Coxinha da asa',
  'Peito de frango', 'Peixe', 'Camarão', 'Bacon', 'Salsicha', 'Calabresa', 'Hambúrguer', 'Pão de hambúrguer', 'Ketchup', 'Maionese', 'Mostarda', 'Vinagre', 'Pimenta', 'Banana', 'Maçã', 'Laranja', 'Uva', 'Melancia', 'Abacaxi',
  'Manga', 'Mamão', 'Morango', 'Abacate', 'Cenoura', 'Pepino', 'Pimentão', 'Coentro', 'Salsinha', 'Cebolinha', 'Rúcula', 'Milho', 'Ervilha', 'Atum', 'Azeitona', 'Farinha', 'Farinha de trigo', 'Tapioca', 'Granola', 'Aveia',
  'Mel', 'Geleia', 'Bolo', 'Sorvete', 'Chá', 'Achocolatado', 'Sabão em pó', 'Amaciante', 'Desinfetante', 'Água sanitária', 'Shampoo', 'Condicionador', 'Pasta de dente', 'Escova de dente', 'Desodorante', 'Fralda', 'Vela',
  'Pilha', 'Isqueiro', 'Palito de dente', 'Pratos descartáveis', 'Talheres descartáveis', 'Copos', 'Carne de sol', 'Água de coco', 'Água mineral', 'Suco de laranja', 'Suco de uva', 'Queijo parmesão', 'Saca-rolhas'];

/* ---------- entender o que foi escrito ou falado ---------- */
const tokens = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9,.%]+/).filter(Boolean)
  .map(t => t.replace(/(oes|aes)$/, 'ao').replace(/([a-z]{2})s$/, '$1'));
const chave = s => tokens(s).join(' ');
const comeca = (item, sug) => (chave(item) + ' ').startsWith(chave(sug) + ' ') || (!!produto(sug) && produto(item) === produto(sug));   // "Água mineral" já cobre "Água"
const NOMES = [], CANON = new Map();   // sinônimo (em tokens) → nome do produto
for (const p of PRODUTOS){
  const [nome, outros = ''] = p.split(' = '); NOMES.push(nome);
  for (const a of [nome, ...outros.split(', ')]) if (a) CANON.set(chave(a), nome);
}
const CATALOGO = new Set([...CANON.keys(), ...[...PRONTAS.flatMap(p => p.itens), ...ESQUECIDOS, ...OUTROS].map(chave)]);
// Produto de um item escrito ou lido do cupom: "Espaguete Barilla 500g" → "Macarrão"; null se não conhece.
function produto(texto){
  const t = tokens(texto);
  for (let k = Math.min(5, t.length); k > 0; k--){ const n = CANON.get(t.slice(0, k).join(' ')); if (n) return n; }
  return null;
}

const NUMEROS = {um:1, uma:1, dois:2, duas:2, 'três':3, tres:3, quatro:4, cinco:5, seis:6, sete:7, oito:8, nove:9, dez:10, doze:12, quinze:15, vinte:20, trinta:30};
const UNID = 'kg|quilos?|litros?|sacos?|sacolas?|saquinhos?|pacotes?|pcts?|caixas?|cx|caixinhas?|latas?|latinhas?|garrafas?|fardos?|engradados?|d[uú]zias?|bandejas?|potes?|vidros?|rolos?|unidades?|und?|ma[cç]os?|cabe[cç]as?|barras?|gal[aã]o|gal[oõ]es|garraf[aã]o|garraf[oõ]es|pe[cç]as?|fatias?|cartelas?|packs?';
const RE_UNID = new RegExp(`^(?:${UNID}|gramas?|g|l|ml)$`, 'i');
const RE_INICIO = new RegExp(`^(\\d+(?:[.,]\\d+)?)\\s*(?:(${UNID}|gramas?|g|l|ml)(?=\\s))?(?:\\s+de(?=\\s))?\\s+(.+)$`, 'i');
const RE_FIM = new RegExp(`^(.+?)(\\s+|\\s*[-–:(·]\\s*)(x\\s*)?(\\d+(?:[.,]\\d+)?)\\s*(x|${UNID})?\\)?$`, 'i');

// "2 sacos de carvão", "carvão 2 sacos", "6 ovos", "gelo x4" → {text, qty}. Tamanho do produto ("1,5L") fica no nome.
function lerLinha(linha){
  let s = linha.replace(/^\s*(?:[-*•–·]+|\[\s?x?\]|\d+[.)](?=\s))\s*/i, '').replace(/\s+/g, ' ').trim();
  if (!s) return null;
  s = s.replace(/^meia d[uú]zia de /i, '6 ').replace(/^meio (?:quilo|kg) de /i, '500 g de ')
    .replace(/^(\S+) (quilos?|kg|litros?) e meio (?=de )/i, (m, n, u) => { const v = NUMEROS[n.toLowerCase()] || +n; return v ? `${v},5 ${u} ` : m; })
    .replace(/^(\S+)(?= )/, m => NUMEROS[m.toLowerCase()] ?? m);
  let text = s, qty = '', m;
  if ((m = RE_INICIO.exec(s))){ qty = m[1] + (m[2] ? ' ' + m[2].toLowerCase() : ''); text = m[3]; }
  else if ((m = RE_FIM.exec(s)) && !/\sem$/i.test(m[1])){
    const un = m[5] && !/^x$/i.test(m[5]) ? m[5] : '', claro = m[3] || m[5] || /[-–:(·]/.test(m[2]);
    if (un || (/^\d+$/.test(m[4]) && (claro ? +m[4] < 1000 : +m[4] <= 24))){ text = m[1]; qty = m[4] + (un ? ' ' + un.toLowerCase() : ''); }
  }
  if (qty === '1') qty = '';
  text = text.trim();
  return {text:(text[0].toUpperCase() + text.slice(1)).slice(0, 80), qty:qty.slice(0, 30)};
}
// Um item por linha; vírgula e ponto e vírgula também separam (menos a vírgula de "1,5").
const lerTexto = txt => String(txt || '').replace(/(\d),(?=\d)/g, '$1\u0001').split(/[\n;,]+/).map(l => lerLinha(l.replace(/\u0001/g, ','))).filter(Boolean);

// A fala chega sem pontuação ("carvão dois sacos de gelo e pão de alho"): separa em "e", nos números
// e onde começa um produto conhecido. A pessoa confere no campo antes de adicionar.
function separarFala(fala){
  const s = ' ' + String(fala || '').trim() + ' ';
  return s.replace(/\s(e mei[ao])(?=\s)(?!\s+(?:d[uú]zia|quilo|kg|litro|pacote|caixa))/gi, m => m.replace(/ /g, '\u0002')).replace(/[.!?]+(?=\s)/g, ' \n ').replace(/(\d),(?=\d)/g, '$1\u0001')
    .replace(/,|\s(?:v[ií]rgula|pr[oó]ximo item|pr[oó]ximo|tamb[eé]m|mais|e)(?=\s)/gi, ' \n ')
    .split('\n').flatMap(p => segmentar(p.replace(/[\u0001]/g, ',').replace(/\u0002/g, ' ').trim()
      .replace(/^(?:(?:eu |a gente )?(?:preciso|precisa|precisamos)(?: comprar| de)?|quero|comprar?|adicionar?|colocar?|bota(?:r)?)\s+/i, '')))
    .map(l => l.trim()).filter(Boolean).map(l => l[0].toUpperCase() + l.slice(1));
}
function segmentar(frase){
  const w = frase.split(/\s+/).filter(Boolean), out = []; let cur = [], nome = false;
  const num = x => /^\d+([.,]\d+)?$/.test(x || '') || (x || '').toLowerCase() in NUMEROS;
  const prep = x => /^(de|do|da|dos|das|com|sem|para|pra|em|ao|a|tipo)$/i.test(x || '');
  const fecha = () => { if (cur.length) out.push(cur.join(' ')); cur = []; nome = false; };
  for (let i = 0; i < w.length;){
    if (num(w[i])){
      if (nome && !prep(cur.at(-1))){
        if (RE_UNID.test(w[i + 1] || '') && !/^de$/i.test(w[i + 2] || '')){ cur.push(w[i], w[i + 1]); i += 2; fecha(); continue; }   // "carvão dois sacos"
        fecha();
      }
      cur.push(w[i++]);
      if (RE_UNID.test(w[i] || '')) cur.push(w[i++]);
      continue;
    }
    let n = 0;
    for (let k = Math.min(4, w.length - i); k > 0 && !n; k--) if (CATALOGO.has(chave(w.slice(i, i + k).join(' ')))) n = k;
    if (n && nome && !prep(cur.at(-1))) fecha();
    cur.push(...w.slice(i, i + (n || 1)));
    if (n || !prep(w[i])) nome = true;
    i += n || 1;
  }
  fecha();
  return out;
}

/* ---------- gravação que espera a internet ---------- */
// As mudanças da lista entram numa fila guardada no aparelho e sobem na ordem. Sem sinal, ficam esperando.
const filaMem = {};
const filaPre = () => `rachou-fila:${S.user?.id}:`;
const filaKey = () => filaPre() + S.tripId;
let filaVer = 0, filaFalhou = false, filaRodando = null, filaT;
function filaLer(k){ if (filaMem[k]) return filaMem[k]; try { return filaMem[k] = JSON.parse(LS.get(k)) || []; } catch { return filaMem[k] = []; } }
function filaGravar(k, ops){ filaMem[k] = ops; if (ops.length) LS.set(k, JSON.stringify(ops)); else LS.rm(k); }
function filaAplicar(list, ops){
  const m = new Map(list.map(x => [x.id, x]));
  for (const o of ops) if (o.data) m.set(o.id, {id:o.id, ...o.data}); else m.delete(o.id);
  return [...m.values()];
}
const comFila = list => S.demo || !S.user || !S.tripId ? list : filaAplicar(list, filaLer(filaKey()));
function listaMudar(mudancas){   // [{id, data}] grava; [{id, data:null}] apaga
  const d = data();
  d.list = filaAplicar(d.list, mudancas);
  if (!S.demo && S.sb && S.tripId){
    const k = filaKey(), ids = new Set(mudancas.map(o => o.id));
    filaGravar(k, [...filaLer(k).filter(o => !ids.has(o.id)), ...mudancas.map(o => ({...o, n:uid()}))]);
    filaEnviar();
  }
  render();
}
const listaPut = itens => listaMudar(itens.map(({id, ...x}) => ({id, data:x})));
const listaDel = ids => listaMudar(ids.map(id => ({id, data:null})));
function filaEnviar(){ return filaRodando ||= enviarTudo().finally(() => { filaRodando = null; }); }
async function enviarTudo(){
  if (!S.sb || !S.user) return;
  clearTimeout(filaT);
  const pre = filaPre(), keys = new Set([...Object.keys(filaMem), ...LS.keys()].filter(k => k.startsWith(pre)));
  let recusado = false, enviou = false, falhou = false;
  for (const k of keys){
    const trip = k.slice(pre.length);
    while (filaLer(k).length){
      const o = filaLer(k)[0], args = {p_trip:trip, p_col:'mercado', p_id:o.id};
      let r;
      try { r = await (o.data ? S.sb.rpc('rachou_put', {...args, p_data:o.data}) : S.sb.rpc('rachou_del', args)); } catch (e){ r = {error:{message:String(e)}}; }
      if (filaPre() !== pre) return;                              // saiu da conta no meio do envio
      const c = r.error?.code;
      if (r.error && (!c || /^PGRST(0|3)/.test(c))){ falhou = true; break; }   // sem rede ou sessão renovando: tenta depois
      filaGravar(k, filaLer(k).filter(x => x.n !== o.n)); filaVer++;
      if (r.error || r.data === false) recusado = true;
      else { copiaMudar(trip, 'mercado', o.id, o.data); if (trip === S.tripId) enviou = true; }
    }
    if (falhou) break;
  }
  if (enviou) ping();
  const mudou = filaFalhou !== falhou; filaFalhou = falhou;
  if (falhou) filaT = setTimeout(filaEnviar, 15000);
  if (recusado){ toast('Uma mudança na lista não foi aceita. Atualizei com o que está salvo.'); loadAll(); }
  else if (mudou && screenName() === 'trip') render();
}
addEventListener('online', () => { filaEnviar(); if (S.user){ if (S.tripId) loadAll(); else loadTrips(); } });

/* ---------- tela ---------- */
const mk = {text:'', by:null, so:false, trip:null};   // o que está sendo digitado sobrevive a qualquer atualização da tela
function mkEstado(){
  const t = S.demo ? 'demo' : S.tripId;
  if (mk.trip !== t) Object.assign(mk, {text:'', by:null, so:false, trip:t});
  if (!person(mk.by)) mk.by = null;
  return mk;
}
const mkBy = () => mk.by || me() || people()[0]?.id;
const paraTodos = x => { const ps = (x.people || []).filter(person); return !ps.length || ps.length === people().length; };
const lancado = x => !!(x.done && x.expenseId && data().expenses.some(e => e.id === x.expenseId));   // despesa apagada devolve o item
const rotuloAdd = () => { const n = lerTexto(mk.text).length; return n > 1 ? `Adicionar ${n} itens` : 'Adicionar'; };
const linhasCampo = () => Math.min(8, Math.max(3, mk.text.split('\n').length));
const I_MIC = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';

function mercado(){
  mkEstado();
  const L = data().list.slice().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  const pend = L.filter(x => !x.done), done = L.filter(x => x.done && !lancado(x)), launched = L.filter(lancado);
  const espera = !S.demo && S.tripId && (filaFalhou || !navigator.onLine) ? filaLer(filaKey()).length : 0;
  const row = x => `<div class="li ${x.done ? 'done' : ''}">
    <button class="check" aria-pressed="${!!x.done}" aria-label="${x.done ? 'Desmarcar' : 'Marcar como comprado'}: ${esc(x.text)}" data-a="li-toggle" data-id="${esc(x.id)}">${x.done ? I.ok : ''}</button>
    <button class="tx" data-a="li-edit" data-id="${esc(x.id)}" aria-label="Editar ${esc(x.text)}"><span>${esc(x.text)}</span>${x.qty ? ` <small>· ${esc(x.qty)}</small>` : ''}${paraTodos(x) ? '' : `<small class="so">só para ${esc(x.people.filter(person).map(pname).join(', '))}</small>`}</button>
    ${person(x.by) ? av(x.by, 's') : ''}
    <button class="rmx" data-a="li-rm" data-id="${esc(x.id)}" aria-label="Remover ${esc(x.text)}">×</button></div>`;
  return `
  <div class="section"><header><h2>Lista de mercado</h2><button class="btn sm soft" data-a="lp-open">Listas prontas</button></header>
    ${espera ? `<div class="banner" style="margin:0"><span>Sem conexão. ${espera === 1 ? '1 mudança está guardada' : espera + ' mudanças estão guardadas'} no aparelho e ${espera === 1 ? 'sobe' : 'sobem'} quando a internet voltar.</span></div>` : ''}
    <div class="card stack">
      <textarea class="in" id="m-text" rows="${linhasCampo()}" enterkeyhint="enter" autocapitalize="sentences" aria-label="Itens para adicionar, um por linha" placeholder="Um item por linha&#10;2 sacos de carvão&#10;Leite">${esc(mk.text)}</textarea>
      <div class="lrow" id="m-comp" hidden></div>
      <div class="vozst" id="m-voz" role="status" ${voz ? '' : 'hidden'}>${vozTexto()}</div>
      <div class="row mkopts">
        <label class="f">Quem pediu<select class="in" id="m-by">${people().map(p => `<option value="${esc(p.id)}" ${p.id === mkBy() ? 'selected' : ''}>${esc(pname(p.id))}</option>`).join('')}</select></label>
        <label class="f">Para quem é<select class="in" id="m-para"><option value="">Todo mundo</option><option value="so" ${mk.so ? 'selected' : ''}>Só ${esc(pname(mkBy()))}</option></select></label>
      </div>
      <div class="row">
        <button class="btn fit ${voz ? 'danger' : 'soft'}" data-a="li-voz" aria-pressed="${!!voz}">${I_MIC}${voz ? 'Parar' : 'Falar'}</button>
        <button class="btn primary" id="m-add" data-a="li-add">${rotuloAdd()}</button>
      </div>
    </div></div>
  ${lembretesView()}
  <div class="section"><header><h2>Falta comprar</h2>${pend.length ? `<span class="muted small">${pend.length === 1 ? '1 item' : pend.length + ' itens'}</span>` : ''}</header>
    <div class="card">${pend.length ? pend.map(row).join('') : `<span class="muted">Nada por enquanto. Escreva, fale ou comece por uma <button class="link" data-a="lp-open">lista pronta</button>.</span>`}</div></div>
  ${done.length ? `<div class="section"><header><h2>Já comprados</h2><button class="btn sm primary" data-a="li-launch">Lançar como despesa</button></header>
    <div class="card">${done.map(row).join('')}</div>
    <p class="muted small" style="margin:0">"Lançar como despesa" abre uma conta com esses itens. Anexe o cupom ou digite os valores.</p></div>` : ''}
  ${launched.length ? `<div class="section"><header><h2>Já lançados</h2><button class="btn sm ghost" data-a="li-clear">Limpar da lista</button></header>
    <div class="card">${launched.map(row).join('')}</div></div>` : ''}`;
}

/* ----- lembretes ----- */
const dispKey = () => `rachou-dispensa:${S.tripId}`;
function dispensados(){ if (S.demo) return S.demo.disp || []; try { return JSON.parse(LS.get(dispKey())) || []; } catch { return []; } }
function lembretes(){
  const d = data(), fora = new Set(dispensados()), pend = d.list.filter(x => !lancado(x));
  const tem = [...d.list.map(x => x.text), ...d.expenses.flatMap(e => (e.items || []).map(i => i.name))];   // inclui o que já veio nos cupons
  const chaves = new Set(tem.map(chave)), prods = new Set(tem.map(produto)), usados = new Set();
  const livre = s => !usados.has(chave(s)) && !fora.has(s) && !chaves.has(chave(s)) && !(produto(s) ? prods.has(produto(s)) : tem.some(t => comeca(t, s)));
  const pega = (arr, max) => arr.filter(x => livre(x.text)).slice(0, max).map(x => (usados.add(chave(x.text)), x));
  const out = [], sug = sugIA();
  for (const g of sug?.grupos || []){ const itens = pega(g.itens, 8); if (itens.length) out.push({titulo:g.motivo, itens}); }
  // Refeição ou ocasião que a lista toda indica, não um item só; a mais provável primeiro.
  const na = new Set(pend.map(x => produto(x.text)).filter(Boolean));
  const refs = REFEICOES.map(r => ({r, p:Object.entries(r.s).reduce((a, [n, v]) => a + (na.has(n) ? v : 0), 0), c:r.i.filter(n => na.has(n)).length}))
    .filter(x => x.p >= 3).sort((a, b) => (b.p + b.c / 2) - (a.p + a.c / 2)).slice(0, sug ? 1 : 3);
  for (const {r} of refs){ const itens = pega(r.i.map(text => ({text})), 6); if (itens.length) out.push({titulo:`Para ${r.t}`, itens}); }
  const gerais = pega(ESQUECIDOS.map(text => ({text})), 8);
  if (gerais.length) out.push({titulo:'O que quase todo mundo esquece', itens:gerais});
  return out;
}
function lembretesView(){
  const g = lembretes(), ia = S.ai && !S.demo; if (!g.length && !ia) return '';
  return `<div class="section"><header><h2>O Rachou te lembra</h2></header><div class="stack">
    ${ia ? `<div class="iasug"><button class="btn soft" data-a="li-ia" ${iaSug.lendo ? 'disabled' : ''}>${iaSug.lendo ? '<span class="spin dark"></span>Pensando na viagem…' : sugIA() ? 'Sugerir de novo' : 'Sugerir para a nossa viagem'}</button>
      ${iaSug.erro ? `<span class="err">${esc(iaSug.erro)}</span>` : `<span class="note">O Claude olha a lista, os dias e quantas pessoas vão.</span>`}</div>` : ''}
    ${g.map(x => `<div class="lemb"><span class="muted small">${esc(x.titulo)}</span>
    <div class="lrow">${x.itens.map(s => `<span class="lchip"><button data-a="li-sug" data-v="${esc(s.text)}" data-q="${esc(s.qty || '')}" aria-label="Adicionar ${esc(s.text)}"><b>+</b>${esc(s.text)}${s.qty ? `<small>${esc(s.qty)}</small>` : ''}</button><button class="nao" data-a="li-sug-no" data-v="${esc(s.text)}" aria-label="Não precisa de ${esc(s.text)}">×</button></span>`).join('')}</div></div>`).join('')}</div></div>`;
}

/* ----- sugestões do Claude para esta viagem ----- */
const iaSug = {lendo:false, erro:null, trip:null};
const iaKey = () => `rachou-copia:${S.user?.id}:${S.tripId}:sug`;   // sai do aparelho junto com as cópias da conta
function sugIA(){
  if (iaSug.trip !== S.tripId) Object.assign(iaSug, {lendo:false, erro:null, trip:S.tripId});
  if (S.demo) return null;
  try { return JSON.parse(LS.get(iaKey())); } catch { return null; }
}
async function pedirSugestoes(){
  if (iaSug.lendo) return;
  const d = data(), trip = S.tripId, k = iaKey(), s = d.stay;
  sugIA(); iaSug.lendo = true; iaSug.erro = null; render();
  // Só o necessário para sugerir: sem nomes, perfis, endereço nem valores.
  const contexto = {viagem:d.trip.name, pessoas:people().length, chegada:s?.checkin || null, saida:s?.checkout || null, hoje:today(),
    lista:d.list.filter(x => !lancado(x)).map(x => x.text + (x.qty ? ` (${x.qty})` : '')).slice(0, 120),
    comprado:[...d.list.filter(lancado).map(x => x.text), ...d.expenses.flatMap(e => (e.items || []).map(i => i.name))].slice(0, 150),
    dispensado:dispensados().slice(-60)};
  let erro = null, grupos = [];
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 60000);
  try {
    const r = await lerIA('sugestoes', {contexto, signal:ctl.signal});
    grupos = (Array.isArray(r?.grupos) ? r.grupos : []).slice(0, 4).map(g => ({motivo:String(g?.motivo || 'Para a viagem').slice(0, 60),
      itens:(Array.isArray(g?.itens) ? g.itens : []).filter(i => typeof i?.nome === 'string' && i.nome.trim()).slice(0, 8)
        .map(i => ({text:i.nome.trim().slice(0, 80), qty:String(i.qtd || '').trim().slice(0, 30)}))})).filter(g => g.itens.length);
    if (!grupos.length) erro = 'Não veio nenhuma sugestão nova agora.';
  } catch (e){
    erro = e?.code === 'limite' ? 'Muitos pedidos seguidos. Espere um pouco e tente de novo.'
      : e?.code === 'sem_chave' ? 'As sugestões do Claude não estão configuradas neste servidor.'
      : !navigator.onLine ? 'Sem internet agora. As sugestões abaixo continuam funcionando.' : 'Não deu para sugerir agora. Tente de novo.';
  } finally { clearTimeout(t); }
  if (grupos.length) LS.set(k, JSON.stringify({grupos}));
  if (iaSug.trip !== trip) return;
  iaSug.lendo = false; iaSug.erro = erro;
  if (screenName() === 'trip') render();
}

/* ----- adicionar ----- */
// Não repete o que já está pendente igual; se o pendente estava sem quantidade, completa com a nova.
function adicionar(itens, {by = mkBy(), people:para = null} = {}){
  const atuais = data().list.filter(x => !x.done).map(x => ({...x})), muda = new Map(), rep = [], agora = Date.now();
  const alvo = x => paraTodos(x) ? '' : x.people.filter(person).sort().join();
  let novos = 0;
  itens.forEach((it, i) => {
    const novo = {id:uid(), text:it.text.slice(0, 80), qty:(it.qty || '').slice(0, 30), by, done:false, createdAt:agora + i, ...(para ? {people:para} : {})};
    const igual = atuais.find(x => chave(x.text) === chave(novo.text) && alvo(x) === alvo(novo) && (!novo.qty || !x.qty || x.qty === novo.qty));
    if (igual){
      if (novo.qty && !igual.qty){ igual.qty = novo.qty; muda.set(igual.id, igual); }
      rep.push(novo.text); return;
    }
    atuais.push(novo); muda.set(novo.id, novo); novos++;
  });
  if (muda.size) listaPut([...muda.values()]); else render();
  const a = novos === 1 ? '1 item adicionado' : novos ? novos + ' itens adicionados' : '';
  toast([a, rep.length ? `${rep.slice(0, 3).join(', ')}${rep.length > 3 ? ` e mais ${rep.length - 3}` : ''} já ${rep.length === 1 ? 'estava' : 'estavam'} na lista` : ''].filter(Boolean).join(' · '));
}
function adicionarCampo(){
  if (voz) vozParar(true);
  const itens = lerTexto(mk.text);
  if (itens.length){ mk.text = ''; const tx = document.getElementById('m-text'); if (tx) tx.value = ''; adicionar(itens, {people:mk.so ? [mkBy()] : null}); }
  document.getElementById('m-text')?.focus();
}

/* ----- completar o que está sendo digitado ----- */
function linhaAtual(){
  const tx = document.getElementById('m-text'), p = tx?.selectionStart ?? 0, ini = mk.text.lastIndexOf('\n', p - 1) + 1, f = mk.text.indexOf('\n', p);
  return {ini, fim:f < 0 ? mk.text.length : f};
}
function completarPintar(){
  const el = document.getElementById('m-comp'); if (!el) return;
  const {ini, fim} = linhaAtual(), l = lerLinha(mk.text.slice(ini, fim)), q = l ? chave(l.text) : '';
  const cand = q.length < 2 ? [] : [...CANON].filter(([k]) => k.startsWith(q)).sort((a, b) => a[0].length - b[0].length).map(([, n]) => n);
  const ops = [...new Set(cand)].filter(n => chave(n) !== q).slice(0, 6);
  el.hidden = !ops.length;
  el.innerHTML = ops.map(n => `<span class="lchip"><button data-a="li-comp" data-v="${esc(n)}">${esc(n)}</button></span>`).join('');
}
function completar(nome){   // troca a linha pelo produto, mantém a quantidade e já abre a próxima
  const {ini, fim} = linhaAtual(), qty = lerLinha(mk.text.slice(ini, fim))?.qty, tx = document.getElementById('m-text');
  const linha = nome + (qty ? (/^\d+$/.test(qty) ? ` x${qty}` : ` ${qty}`) : ''), resto = mk.text.slice(fim);
  mk.text = mk.text.slice(0, ini) + linha + (resto || '\n');
  tx.value = mk.text; tx.focus(); const p = ini + linha.length + 1; tx.setSelectionRange(p, p);
  campoMudou(); completarPintar();
}

/* ----- voz (reconhecimento de fala do próprio navegador) ----- */
let voz = null;   // {rec, parcial, vazias, fim}
const vozTexto = () => voz ? `<i></i>${voz.parcial ? esc(voz.parcial) : 'Ouvindo… diga os itens, um depois do outro.'}` : '';
function vozPintar(){ const el = document.getElementById('m-voz'); if (el){ el.hidden = !voz; el.innerHTML = vozTexto(); } }
function vozGuardar(txt){
  const linhas = separarFala(txt); if (!linhas.length) return;
  mk.text = [mk.text.trimEnd(), ...linhas].filter(Boolean).join('\n');
  const tx = document.getElementById('m-text'); if (tx) tx.value = mk.text;
  campoMudou();
}
function campoMudou(){
  const tx = document.getElementById('m-text'), b = document.getElementById('m-add');
  if (tx) tx.rows = linhasCampo();
  if (b) b.textContent = rotuloAdd();
}
const semVoz = () => { toast('Este navegador não deixa o app ouvir. Toque no microfone do teclado e fale.'); document.getElementById('m-text')?.focus(); };
function vozIniciar(){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return semVoz();
  const v = voz = {rec:null, parcial:'', vazias:0, fim:false};
  // Uma escuta por frase, reaberta no fim: no Android, a escuta contínua repete o texto já entregue.
  const ouvir = () => {
    const rec = v.rec = new SR(); let final = false;
    rec.lang = 'pt-BR'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    rec.onresult = ev => {
      if (voz !== v || final) return;
      v.parcial = [...ev.results].map(r => r[0].transcript).join(' ').trim(); v.vazias = 0;
      if ([...ev.results].every(r => r.isFinal)){ final = true; vozGuardar(v.parcial); v.parcial = ''; }
      vozPintar();
    };
    rec.onerror = ev => {
      if (voz !== v) return;
      if (ev.error === 'no-speech' || ev.error === 'aborted') return;
      v.fim = true;
      if (ev.error === 'not-allowed') toast('O microfone está bloqueado. Libere nas permissões do navegador para este site.');
      else if (ev.error === 'network') toast('A escuta precisa de internet. Digite ou tente de novo com sinal.');
      else if (ev.error === 'audio-capture') toast('Nenhum microfone encontrado.');
      else semVoz();
    };
    rec.onend = () => {
      if (voz !== v) return;
      if (v.parcial){ vozGuardar(v.parcial); v.parcial = ''; }   // alguns aparelhos encerram sem mandar o texto final
      else if (!final) v.vazias++;
      if (v.fim || v.vazias >= 2) return vozParar();
      vozPintar(); ouvir();
    };
    try { rec.start(); } catch { vozParar(); }
  };
  ouvir(); if (voz) render();
}
function vozParar(quieto){
  const v = voz; if (!v) return;
  voz = null;
  if (v.parcial) vozGuardar(v.parcial);
  try { v.rec?.abort(); } catch {}
  if (!quieto) render();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') vozParar(); });

/* ----- folha: listas prontas ----- */
function prontaAbrir(id){
  const p = PRONTAS.find(x => x.id === id), na = data().list.filter(x => !lancado(x)).map(x => x.text);
  ED = {kind:'prontas', lista:p, itens:p.itens.map(t => { const ja = na.some(n => comeca(n, t)); return {text:t, qty:'', on:!ja, ja}; })};
  renderSheet();
  const b = document.querySelector('#sheet .body'); if (b) b.scrollTop = 0;
}
const prontaSel = () => ED.itens.filter(x => x.on && x.text.trim());
const prontaRotulo = () => { const n = prontaSel().length; return n === 1 ? 'Adicionar 1 item' : n ? `Adicionar ${n} itens` : 'Adicionar'; };
SHEETS.prontas = () => !ED.lista ? `${sheetHead('Listas prontas')}
  <div class="body"><p class="muted" style="margin:0">Escolha uma para começar. Na próxima tela você tira, muda ou acrescenta itens.</p>
    <div class="lpgrid">${PRONTAS.map(p => `<button class="lpcard" data-a="lp-pick" data-id="${p.id}"><span class="em" aria-hidden="true">${p.e}</span><b>${esc(p.nome)}</b><small>${esc(p.itens.slice(0, 3).join(', '))} e mais ${p.itens.length - 3}</small></button>`).join('')}</div></div>`
  : `${sheetHead(`${ED.lista.e} ${esc(ED.lista.nome)}`)}
  <div class="body"><div class="lphead"><button class="back" data-a="lp-back">${I.back}Outras listas</button><button class="link" data-a="lp-all">${ED.itens.every(x => x.on) ? 'Desmarcar todos' : 'Marcar todos'}</button></div>
    <div>${ED.itens.map((x, i) => `<div class="li ${x.on ? '' : 'off'}">
      <button class="check" aria-pressed="${x.on}" aria-label="${x.on ? 'Tirar' : 'Incluir'} ${esc(x.text)}" data-a="lp-tog" data-i="${i}">${x.on ? I.ok : ''}</button>
      <div class="lpnome"><input class="in" id="lp-t-${i}" data-lp="text" data-i="${i}" maxlength="80" aria-label="Item" value="${esc(x.text)}">${x.ja ? '<small class="muted">já está na lista</small>' : ''}</div>
      <input class="in lpq" id="lp-q-${i}" data-lp="qty" data-i="${i}" maxlength="30" aria-label="Quantidade de ${esc(x.text)}" placeholder="Qtd." value="${esc(x.qty)}"></div>`).join('')}</div>
    <button class="btn soft" data-a="lp-new" style="align-self:flex-start">+ Outro item</button></div>
  <footer><span class="sp"></span><button class="btn" data-a="close">Cancelar</button><button class="btn primary" id="lp-add" data-a="lp-add" ${prontaSel().length ? '' : 'disabled'}>${prontaRotulo()}</button></footer>`;
function prontaBotao(){ const b = document.getElementById('lp-add'); if (b){ b.textContent = prontaRotulo(); b.disabled = !prontaSel().length; } }

/* ----- folha: editar item ----- */
function itemAbrir(id){
  const x = data().list.find(i => i.id === id); if (!x) return;
  openSheet('item', {id, text:x.text, qty:x.qty || '', by:x.by, people:paraTodos(x) ? people().map(p => p.id) : x.people.filter(person)});
}
SHEETS.item = () => `${sheetHead('Editar item')}
  <div class="body">
    <label class="f">Item<input class="in" id="li-text" maxlength="80" value="${esc(ED.text)}"></label>
    <div class="row"><label class="f">Quantidade<input class="in" id="li-qty" maxlength="30" value="${esc(ED.qty)}" placeholder="Ex.: 2 sacos"></label>
      <label class="f">Quem pediu<select class="in" id="li-by">${person(ED.by) ? '' : '<option value="">Ninguém</option>'}${people().map(p => `<option value="${esc(p.id)}" ${p.id === ED.by ? 'selected' : ''}>${esc(pname(p.id))}</option>`).join('')}</select></label></div>
    <div class="f">Para quem é
      <div class="chips"><button class="chip txt" data-a="li-para" data-v="todos" aria-pressed="${ED.people.length === people().length}">Todo mundo</button>${people().map(p => `<button class="chip" data-a="li-para" data-v="${esc(p.id)}" aria-pressed="${ED.people.includes(p.id)}">${av(p.id, 's')}${esc(pname(p.id))}</button>`).join('')}</div>
      <span class="note">Quando a compra virar despesa, este item é dividido só entre essas pessoas.</span></div>
    ${ED.err ? `<span class="err">${esc(ED.err)}</span>` : ''}
  </div>
  <footer><span class="sp"></span><button class="btn" data-a="close">Cancelar</button><button class="btn primary" data-a="li-save">Salvar</button></footer>`;

/* ----- cupom lido: devolve o "para quem é" da lista ----- */
// Casa pelo nome ("Leite de aveia" em "Leite Aveia Nude 1L"). O que não achar é avisado na folha.
function donosDaLista(antigos, novos){
  const falta = [], usados = new Set();
  for (const a of antigos){
    const t = tokens(a.name.split(' · ')[0]).filter(x => x.length > 2);
    const n = t.length && novos.find(x => !usados.has(x) && t.every(p => tokens(x.name).some(q => q === p || (q.length >= 4 && p.length > q.length && p.startsWith(q)))));
    if (n){ usados.add(n); n.people = [...a.people]; } else falta.push(a);
  }
  return falta.map(a => `${a.name} (só ${a.people.map(pname).join(', ')})`);
}

/* ---------- eventos ---------- */
document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-a]'); if (!el) return;
  const d = data(), v = el.dataset.v, li = d.list.find(x => x.id === el.dataset.id), i = +el.dataset.i;
  switch (el.dataset.a){
    case 'li-add': adicionarCampo(); break;
    case 'li-voz': voz ? vozParar() : vozIniciar(); break;
    case 'li-toggle': if (li){ const {expenseId, ...x} = li; listaPut([li.done ? {...x, done:false} : {...x, done:true}]); } break;
    case 'li-rm': if (li){ listaDel([li.id]); toast(`${li.text} saiu da lista`, {rotulo:'Desfazer', fn:() => listaPut([li])}); } break;
    case 'li-clear': listaDel(d.list.filter(lancado).map(x => x.id)); break;
    case 'li-sug': adicionar([{text:v, qty:el.dataset.q}]); break;
    case 'li-ia': pedirSugestoes(); break;
    case 'li-comp': completar(v); break;
    case 'li-sug-no': {
      const x = [...dispensados(), v];
      if (S.demo) S.demo.disp = x; else LS.set(dispKey(), JSON.stringify(x));
      render(); break;
    }
    case 'li-edit': itemAbrir(el.dataset.id); break;
    case 'li-para':
      if (v === 'todos') ED.people = people().map(p => p.id);
      else if (ED.people.length === people().length && people().length > 1) ED.people = [v];   // de "todo mundo", o primeiro toque escolhe só essa pessoa
      else ED.people = ED.people.includes(v) ? ED.people.filter(x => x !== v) : [...ED.people, v];
      renderSheet(); break;
    case 'li-save': {
      const x = d.list.find(y => y.id === ED.id), text = ED.text.trim();
      if (!text){ ED.err = 'Escreva o nome do item.'; renderSheet(); break; }
      if (!ED.people.length){ ED.err = 'Escolha para quem é.'; renderSheet(); break; }
      if (!x){ closeSheet(); toast('Alguém já tirou esse item da lista.'); break; }
      const {people:_, ...r} = x, todos = ED.people.length === people().length;
      const novo = {...r, text, qty:ED.qty.trim(), by:ED.by, ...(todos ? {} : {people:ED.people})};
      closeSheet(); listaPut([novo]); break;
    }
    case 'li-launch': {
      const done = d.list.filter(x => x.done && !lancado(x));
      openExpense(null, {mode:'itens', title:'Mercado', fromList:done.map(x => x.id),
        soDe:done.filter(x => !paraTodos(x)).map(x => ({name:x.text, people:x.people.filter(person)})),
        items:done.map(x => { const q = /^\d{1,3}$/.test(String(x.qty || '').trim()) ? +x.qty : 0;
          return {id:uid(), name:x.text + (x.qty && !(q > 1) ? ' · ' + x.qty : ''), price:0, ...(q > 1 ? {qty:q, unit:0} : {}), people:paraTodos(x) ? people().map(p => p.id) : x.people.filter(person)}; })});
      break;
    }
    case 'lp-open': openSheet('prontas'); break;
    case 'lp-pick': prontaAbrir(el.dataset.id); break;
    case 'lp-back': ED = {kind:'prontas'}; renderSheet(); break;
    case 'lp-all': { const on = !ED.itens.every(x => x.on); ED.itens.forEach(x => { x.on = on; }); renderSheet(); break; }
    case 'lp-tog': ED.itens[i].on = !ED.itens[i].on; renderSheet(); break;
    case 'lp-new': ED.itens.push({text:'', qty:'', on:true}); renderSheet(); document.getElementById('lp-t-' + (ED.itens.length - 1))?.focus(); break;
    case 'lp-add': { const it = prontaSel().map(x => ({text:x.text.trim(), qty:x.qty.trim()})); if (it.length){ closeSheet(); adicionar(it); } break; }
  }
});
document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.id === 'm-text'){ mk.text = t.value; campoMudou(); completarPintar(); }
  else if (ED?.kind === 'prontas' && t.dataset.lp){ ED.itens[+t.dataset.i][t.dataset.lp] = t.value; prontaBotao(); }
  else if (ED?.kind === 'item'){ if (t.id === 'li-text') ED.text = t.value; else if (t.id === 'li-qty') ED.qty = t.value; }
});
document.addEventListener('change', ev => {
  const t = ev.target;
  if (t.id === 'm-by'){ mk.by = t.value; render(); }
  else if (t.id === 'm-para') mk.so = t.value === 'so';
  else if (t.id === 'li-by' && ED?.kind === 'item') ED.by = t.value;
});
document.addEventListener('keydown', ev => {
  if (ev.key !== 'Enter' || ev.isComposing) return;
  if (ev.target.id === 'm-text' && (ev.ctrlKey || ev.metaKey)){ ev.preventDefault(); adicionarCampo(); }
  else if (/^li-(text|qty)$/.test(ev.target.id)) document.querySelector('[data-a="li-save"]')?.click();
});
