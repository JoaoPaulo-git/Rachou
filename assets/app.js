/* ---------- Supabase ---------- */
// A chave "publishable" é pública por natureza (vai para o navegador de qualquer forma).
// O acesso aos dados é protegido pelas funções do supabase/schema.sql, não por esconder a chave.
// Se as variáveis SUPABASE_URL / SUPABASE_ANON_KEY existirem no Vercel, elas têm prioridade.
const SUPABASE_URL = 'https://heuwevqyzavezyhoagtu.supabase.co';
const SUPABASE_KEY = 'sb_publishable_tP-7UuV_C9HrDdqHC3AZrA_YHapM2HC';

/* ---------- utilidades ---------- */
const PAL = 8;
const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const uid = () => Math.random().toString(36).slice(2, 10);
const clone = o => JSON.parse(JSON.stringify(o));
const fmt = c => ((c || 0) / 100).toLocaleString('pt-BR', {style:'currency', currency:'BRL'});
const moneyIn = c => c ? (c / 100).toFixed(2).replace('.', ',') : '';
function parseMoney(s){
  s = String(s || '').replace(/[R$\s]/g, '');
  if (!s) return 0;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');   // 2.400 = dois mil e quatrocentos
  const n = parseFloat(s);
  return isFinite(n) ? Math.round(n * 100) : 0;
}
function today(){ const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
const dt = iso => new Date(iso + 'T12:00:00');
const fmtDay = iso => iso ? dt(iso).toLocaleDateString('pt-BR', {weekday:'short', day:'2-digit', month:'short'}) : 'Sem data';
const fmtShort = iso => iso ? dt(iso).toLocaleDateString('pt-BR', {day:'2-digit', month:'short'}) : '';
const daysBetween = (a, b) => Math.round((dt(b) - dt(a)) / 86400000);
const nice = s => String(s || '').replace(/(^|\s)(\p{Ll})/gu, (m, a, b) => a + b.toUpperCase());
const tripTitle = s => { s = String(s || '').trim(); return s ? s[0].toUpperCase() + s.slice(1) : ''; };   // nome da viagem: só a primeira letra
const initials = name => { const w = String(name || '?').trim().split(/\s+/); return ((w[0]?.[0] || '?') + (w[1]?.[0] || '')).toUpperCase(); };
const safeUrl = u => /^https:\/\/[^\s"'<>]+$/i.test(String(u || '').trim()) ? String(u).trim() : null;
const LS = {get(k){ try { return localStorage.getItem(k); } catch { return null; } }, set(k, v){ try { localStorage.setItem(k, v); } catch {} }};

/* ---------- estado ---------- */
const QS = new URLSearchParams(location.search);
const validTrip = id => /^[A-Za-z0-9]{16,40}$/.test(id || '') ? id : null;
const S = {
  booted:false, sb:null, ai:false, google:false,
  user:null, authKey:null, auth:{mode:'entrar', nome:'', email:'', senha:''},
  trips:null, tripId:validTrip(QS.get('v')), noAccess:false, slow:false,
  trip:null, expenses:[], payments:[], list:[], stay:null, perfis:{}, members:[], role:null,
  demo:null, tab:'inicio', settleBy:'pessoa', settleView:'detalhe', me:null,
};
const IMG_TYPES = 'image/jpeg,image/png,image/webp';
const MAX_FOTOS_CUPOM = 5;   // cupom comprido: uma foto por parte
const photoUrl = path => path && S.sb ? S.sb.storage.from('fotos').getPublicUrl(path).data.publicUrl : null;
const SHEETS = {};       // folhas extras registradas em conta.js
let ED = null;           // folha aberta: {kind:'exp'|'pay'|'stay', ...}
const data = () => S.demo || S;

/* ---------- pessoas, casais, grupos ---------- */
const people = () => data().trip?.people || [];
const couples = () => data().trip?.groups || [];      // casais/núcleos (dividem "por casal")
const circles = () => data().trip?.circles || [];     // grupos de amigos (atalho de seleção)
const person = id => people().find(p => p.id === id);
const prof = id => data().perfis?.[id] || {};                  // perfil que a própria pessoa personaliza
const pname = id => nice(prof(id).apelido || person(id)?.name) || 'Alguém';
const pixOf = id => prof(id).pix || '';           // só do perfil: é o único lugar que só a própria pessoa grava
const groupOf = pid => couples().find(g => g.members.includes(pid));
const groupName = g => g.name && !/^casal( \d+)?$/i.test(g.name) ? nice(g.name) : g.members.map(pname).join(' & ');
const me = () => person(S.me) ? S.me : null;
const colorOf = id => (prof(id).cor ?? person(id)?.c ?? 0) % PAL;
function av(id, size){
  const pr = prof(id), foto = photoUrl(pr.foto), tip = pname(id) + (pr.obs ? ' · ' + pr.obs : '');
  return `<span class="av${size ? ' ' + size : ''}${foto ? ' ph' : ''}" style="--c:var(--p${colorOf(id)})${foto ? `;background-image:url('${esc(foto)}')` : ''}" data-tip="${esc(tip)}">${foto ? '' : esc(initials(pname(id)))}</span>`;
}
const unitOf = (pid, by) => by === 'casal' ? (groupOf(pid)?.id || pid) : pid;
const unitMembers = k => couples().find(g => g.id === k)?.members || [k];
const unitLabel = k => { const g = couples().find(x => x.id === k); return g ? groupName(g) : pname(k); };
const unitAv = k => { const g = couples().find(x => x.id === k); return g ? `<span class="avs">${g.members.map(m => av(m, 's')).join('')}</span>` : av(k, 's'); };
const unitRep = k => { const m = unitMembers(k); return m.includes(me()) ? me() : m[0]; };
const unitPix = k => { const m = unitMembers(k); const o = [unitRep(k), ...m]; for (const id of o){ const pix = pixOf(id); if (pix) return {id, pix}; } return null; };

/* ---------- cálculo ---------- */
function allocate(total, weights){
  const sum = weights.reduce((a, [, w]) => a + w, 0);
  const res = {};
  if (!sum || !(total > 0)) return res;
  let used = 0; const rem = [];
  for (const [p, w] of weights){
    const exact = total * w / sum, f = Math.floor(exact);
    res[p] = (res[p] || 0) + f; used += f; rem.push([p, exact - f]);
  }
  rem.sort((a, b) => b[1] - a[1]);
  for (let left = total - used, i = 0; left > 0; left--, i = (i + 1) % rem.length) res[rem[i][0]]++;
  return res;
}
function weightsFor(ps, by){
  if (by !== 'grupo') return ps.map(p => [p, 1]);
  const u = p => groupOf(p)?.id || p, n = {};
  ps.forEach(p => n[u(p)] = (n[u(p)] || 0) + 1);
  return ps.map(p => [p, 1 / n[u(p)]]);
}
function computeShares(e){
  const ps = (e.people || []).filter(p => person(p));
  if (!ps.length || !(e.total > 0)) return {};
  if (e.mode === 'itens' && e.items?.length){
    const sub = {};
    for (const it of e.items){
      let ip = (it.people || []).filter(p => ps.includes(p));
      if (!ip.length) ip = ps;
      const a = allocate(Math.max(0, it.price || 0), ip.map(p => [p, 1]));
      for (const k in a) sub[k] = (sub[k] || 0) + a[k];
    }
    const w = Object.entries(sub).filter(([, v]) => v > 0);
    if (w.length) return allocate(e.total, w);
  }
  return allocate(e.total, weightsFor(ps, e.by));
}
// Quantidade de um item (1 nos itens antigos, que só têm o valor da linha) e preço unitário.
// "price" continua sendo o valor total da linha: é ele que entra na soma e na divisão.
const itemQty = it => Math.max(1, Math.floor(Number(it?.qty)) || 1);
const itemUnit = it => it?.unit > 0 ? it.unit : Math.round((it?.price || 0) / itemQty(it));
const itemsSum = e => (e.items || []).reduce((a, it) => a + (it.price || 0), 0);
const sharesCache = new Map();
function sharesOf(e){ const k = JSON.stringify(e) + people().length + couples().length; if (!sharesCache.has(k)) sharesCache.set(k, computeShares(e)); return sharesCache.get(k); }

function ledger(){
  const d = data(), paid = {}, owed = {}, bal = {};
  people().forEach(p => { paid[p.id] = 0; owed[p.id] = 0; bal[p.id] = 0; });
  for (const e of d.expenses){
    if (e.payer in paid) paid[e.payer] += e.total || 0;
    const sh = sharesOf(e);
    for (const k in sh) if (k in owed) owed[k] += sh[k];
  }
  for (const k in bal) bal[k] = paid[k] - owed[k];
  for (const p of d.payments){ if (p.from in bal) bal[p.from] += p.amount; if (p.to in bal) bal[p.to] -= p.amount; }
  return {paid, owed, bal};
}

// "Quem deve a quem", direto: cada parte de cada compra é uma dívida com quem pagou; depois compensa par a par.
function pairs(by){
  const P = {};
  function add(debtor, creditor, amt, line){
    const u = unitOf(debtor, by), v = unitOf(creditor, by);
    if (u === v || !amt) return;
    const [a, b] = u < v ? [u, v] : [v, u], sign = u === a ? 1 : -1;
    const pr = P[a + '|' + b] ||= {a, b, net:0, lines:[]};
    pr.net += sign * amt;
    const k = line.key + '|' + sign;
    let L = pr.lines.find(l => l.k === k);
    if (!L){ L = {k, ...line, sign, amt:0, debtors:new Set(), creditor}; pr.lines.push(L); }
    L.amt += amt; L.debtors.add(debtor);
  }
  for (const e of data().expenses){
    const sh = sharesOf(e);
    for (const k in sh) if (k !== e.payer && person(e.payer)) add(k, e.payer, sh[k], {key:'e' + e.id, kind:'exp', title:e.title || 'Despesa', date:e.date, expId:e.id});
  }
  for (const p of data().payments){
    if (person(p.from) && person(p.to)) add(p.to, p.from, p.amount, {key:'p' + p.id, kind:'pix', title:'Pix registrado', date:p.date, payId:p.id, from:p.from, to:p.to});
  }
  return Object.values(P).filter(p => Math.abs(p.net) >= 1).map(p => {
    const dir = p.net > 0 ? 1 : -1;
    const debtor = dir > 0 ? p.a : p.b, creditor = dir > 0 ? p.b : p.a;
    const lines = p.lines.map(l => ({...l, signed:l.amt * l.sign * dir})).sort((x, y) => (x.date || '').localeCompare(y.date || ''));
    return {debtor, creditor, amount:Math.abs(p.net), lines};
  }).sort((x, y) => {
    const m = me() && unitOf(me(), by), im = q => q.debtor === m || q.creditor === m ? 0 : 1;
    return im(x) - im(y) || y.amount - x.amount;
  });
}
// "Menos Pix": compensa todos os saldos juntos para minimizar transferências
function simplified(by){
  const {bal} = ledger(), ub = {};
  for (const [pid, v] of Object.entries(bal)){ const k = unitOf(pid, by); ub[k] = (ub[k] || 0) + v; }
  const cred = [], debt = [];
  for (const [k, v] of Object.entries(ub)){ if (v > 0) cred.push([k, v]); else if (v < 0) debt.push([k, -v]); }
  cred.sort((a, b) => b[1] - a[1]); debt.sort((a, b) => b[1] - a[1]);
  const out = []; let i = 0, j = 0;
  while (i < debt.length && j < cred.length){
    const amt = Math.min(debt[i][1], cred[j][1]);
    if (amt > 0) out.push({debtor:debt[i][0], creditor:cred[j][0], amount:amt});
    debt[i][1] -= amt; cred[j][1] -= amt;
    if (!debt[i][1]) i++; if (!cred[j][1]) j++;
  }
  return out;
}

/* ---------- gravação ---------- */
const KEY = {despesas:'expenses', pagamentos:'payments', mercado:'list'};
const SINGLE = {viagem:'trip', hospedagem:'stay'};
// Aplica a mudança na tela na hora e grava no Supabase em seguida; se falhar, recarrega do servidor.
async function write(rpc, args, localFn){
  localFn(); render();
  if (S.demo || !S.sb || !S.tripId) return true;
  const {data:res, error} = await S.sb.rpc(rpc, {p_trip:S.tripId, ...args});
  if (error || res === false){
    toast(res === false ? 'Você não participa mais desta viagem.' : 'Não foi possível salvar. Confira a conexão e tente de novo.');
    await loadAll(); return false;
  }
  ping();
  return true;
}
function put(col, id, body){
  return write('rachou_put', {p_col:col, p_id:id, p_data:body}, () => {
    const d = data();
    if (SINGLE[col]) d[SINGLE[col]] = body;
    else if (col === 'perfis') d.perfis = {...d.perfis, [id]:body};
    else { const arr = d[KEY[col]], i = arr.findIndex(x => x.id === id), v = {id, ...body}; if (i >= 0) arr[i] = v; else arr.push(v); }
  });
}
function del(col, id){
  return write('rachou_del', {p_col:col, p_id:id}, () => {
    const d = data();
    if (SINGLE[col]) d[SINGLE[col]] = null; else d[KEY[col]] = d[KEY[col]].filter(x => x.id !== id);
  });
}
async function loadAll(){
  if (!S.sb || !S.tripId || !S.user) return;
  const id = S.tripId;
  const [L, M] = await Promise.all([S.sb.rpc('rachou_list', {p_trip:id}), S.sb.rpc('rachou_membros', {p_trip:id})]);
  if (S.tripId !== id) return;                       // trocou de viagem enquanto carregava
  if (L.error || M.error){
    if ([L.error, M.error].some(e => e?.code === '42501')) S.noAccess = true;
    else S.loadErr = true;
    render(); return;
  }
  const rows = L.data || [];
  const by = c => rows.filter(r => r.col === c).map(r => ({id:r.id, ...r.data}));
  S.trip = rows.find(r => r.col === 'viagem')?.data || null;
  S.stay = rows.find(r => r.col === 'hospedagem')?.data || null;
  S.expenses = by('despesas'); S.payments = by('pagamentos'); S.list = by('mercado');
  S.perfis = Object.fromEntries(by('perfis').map(({id, ...p}) => [id, p]));
  S.members = M.data || [];
  const mine = S.members.find(m => m.eu);
  S.me = mine?.pessoa_id || null; S.role = mine?.papel || null;
  S.slow = false; S.loadErr = false;
  render();
}
// Avisa quem está com a viagem aberta que algo mudou (Supabase Realtime, canal da viagem).
let channel = null;
function ping(){ channel?.send({type:'broadcast', event:'mudou', payload:{}}); }
async function uploadPhoto(blob){
  if (!S.sb || !S.tripId || S.demo) return null;
  const path = `${S.tripId}/${uid()}${uid()}.jpg`;
  const {error} = await S.sb.storage.from('fotos').upload(path, blob, {contentType:'image/jpeg'});
  if (error){ toast('A foto não foi guardada.'); return null; }
  return path;
}
async function blobToB64(blob){
  return new Promise((ok, fail) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = fail; r.readAsDataURL(blob); });
}
// Leitura de cupom ou reserva: a função /api/ler chama o Claude no servidor.
async function lerIA(kind, {image, images, text, signal}){
  const body = {trip:S.tripId, kind, text:text || undefined};
  const b64 = async b => ({media_type:b.type || 'image/jpeg', data:await blobToB64(b)});
  if (images) body.images = await Promise.all(images.map(b64));
  else if (image) body.image = await b64(image);
  const {data:{session}} = await S.sb.auth.getSession();
  const r = await fetch('/api/ler', {method:'POST', signal, body:JSON.stringify(body),
    headers:{'content-type':'application/json', authorization:'Bearer ' + (session?.access_token || '')}});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw {code:j.error || (r.status === 504 ? 'tempo' : r.status === 413 ? 'grande' : 'falhou')};
  return j;
}
const strip = o => { const {id, ...b} = o; return b; };
const saveTrip = t => put('viagem', 'atual', t);

let toastT;
function toast(msg){ const t = document.getElementById('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 3200); }
function copy(text, what){
  const done = () => toast(what + ' copiada');
  try {
    navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text, what));
  } catch { fallbackCopy(text, what); }
}
function fallbackCopy(text, what){
  const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch {}
  ta.remove();
  toast(ok ? what + ' copiada' : 'Não deu para copiar. Selecione o texto e copie: ' + text);
}

/* ---------- exemplo ---------- */
function demoData(){
  const P = ['Ana','Bruno','Carla','Diego','Elisa'].map((n, i) => ({id:'d' + i, name:n, c:i, pix:i === 0 ? 'ana@email.com' : ''}));
  const [a, b, c, d, e] = P.map(p => p.id), all = [a, b, c, d, e];
  return {
    trip:{name:'Ilhabela · Carnaval', people:P, groups:[{id:'g1', name:'', members:[a, b]}, {id:'g2', name:'', members:[c, d]}], circles:[{id:'c1', name:'Faculdade', members:[a, c, e]}]},
    stay:{name:'Casa pé na areia com piscina', address:'Praia do Julião, Ilhabela - SP', checkin:'2026-02-13', checkinTime:'15:00', checkout:'2026-02-17', checkoutTime:'11:00', guests:5, total:240000, host:'Marina', code:'HMX4K2PZ', wifi:'casa-julia / sol2026', url:'https://www.airbnb.com.br/'},
    expenses:[
      {id:'x1', title:'Airbnb (4 noites)', total:240000, payer:a, date:'2026-02-13', mode:'simples', by:'grupo', people:all, createdAt:1},
      {id:'x2', title:'Mercado dia 1', total:41287, payer:d, date:'2026-02-14', mode:'itens', by:'pessoa', people:all, createdAt:2, items:[
        {id:'i1', name:'Cerveja lata 350ml x24', price:8990, people:[a, b, d, e]},
        {id:'i2', name:'Picanha 1,2kg', price:10780, people:[a, b, d, e]},
        {id:'i3', name:'Queijo coalho', price:2490, people:all},
        {id:'i5', name:'Hambúrguer de grão-de-bico', price:2350, people:[c]},
        {id:'i6', name:'Água mineral 1,5L x6', price:1794, people:all},
        {id:'i8', name:'Gin 750ml', price:8990, people:[b, c]},
        {id:'i9', name:'Frutas', price:5893, people:all},
      ]},
      {id:'x3', title:'Sorvete', total:15000, payer:e, date:'2026-02-14', mode:'simples', by:'pessoa', people:all, createdAt:3},
      {id:'x4', title:'Gasolina ida', total:32000, payer:b, date:'2026-02-13', mode:'simples', by:'pessoa', people:[a, b, e], createdAt:4},
    ],
    payments:[{id:'y1', from:c, to:a, amount:20000, date:'2026-02-15'}],
    list:[
      {id:'l1', text:'Carvão', qty:'2 sacos', by:b, done:false, createdAt:1},
      {id:'l2', text:'Leite de aveia', qty:'', by:c, done:false, createdAt:2},
      {id:'l3', text:'Gelo', qty:'4 sacos', by:e, done:true, createdAt:3},
    ],
    perfis:{[a]:{apelido:'Aninha', pix:'ana@email.com', obs:'Não bebe álcool'}, [c]:{obs:'Vegetariana', cor:6}},
  };
}

/* ---------- ícones ---------- */
const I = {
  inicio:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>',
  contas:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg>',
  acertos:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h14l-3-3"/><path d="M20 16H6l3 3"/></svg>',
  mercado:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h2l2.4 11h10.2L20 7H6.2"/><circle cx="9" cy="19.5" r="1.4"/><circle cx="17" cy="19.5" r="1.4"/></svg>',
  turma:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14.2c2.8.3 5 2.7 5 5.8"/></svg>',
  house:'<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>',
  back:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  invite:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5"/><path d="M19 8v6M16 11h6"/></svg>',
  ok:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
};

/* ---------- render ---------- */
// Campos em que a pessoa digita antes de tocar em Adicionar/Criar: o texto não pode sumir se a tela for redesenhada.
const RASCUNHOS = ['m-text', 'm-qty', 'm-by', 't-newp', 't-cname'];
const valorInicial = el => el.options ? ([...el.options].find(o => o.defaultSelected) || el.options[0])?.value ?? '' : el.defaultValue;
function render(){
  sharesCache.clear();
  const app = document.getElementById('app');
  const ae = document.activeElement, keep = ae && app.contains(ae) && ae.id ? {id:ae.id, v:ae.value, s:ae.selectionStart, e:ae.selectionEnd} : null;
  const drafts = RASCUNHOS.map(id => document.getElementById(id)).filter(el => el && el.value !== valorInicial(el)).map(el => [el.id, el.value]);
  const screen = screenName();
  document.body.dataset.screen = screen;
  app.className = screen === 'trip' ? 'wrap' : '';
  app.innerHTML = view();
  renderNav();
  for (const [id, v] of drafts){ const el = document.getElementById(id); if (el && (!el.options || [...el.options].some(o => o.value === v))) el.value = v; }
  if (keep){ const el = document.getElementById(keep.id); if (el){ el.value = keep.v; el.focus(); try { el.setSelectionRange(keep.s, keep.e); } catch {} } }
  hideTip();
}
function renderNav(){
  const nav = document.getElementById('nav');
  if (screenName() !== 'trip'){ nav.innerHTML = ''; return; }
  const pend = data().list.filter(x => !x.done).length;
  const tabs = [['inicio','Início'],['contas','Contas'],['acertos','Acertos'],['mercado','Mercado'],['turma','Turma']];
  nav.innerHTML = `<nav class="bnav" aria-label="Seções"><div class="in">${tabs.map(([k, l]) =>
    `<button data-a="tab" data-v="${k}" ${S.tab === k ? 'aria-current="page"' : ''}>${I[k]}${l}${k === 'mercado' && pend ? `<span class="badge">${pend}</span>` : ''}</button>`).join('')}</div></nav>
    ${S.tab === 'inicio' || S.tab === 'contas' ? `<button class="fab" data-a="new-exp"><b>+</b> Nova despesa</button>` : ''}`;
}

// Telas: login (auth), "Minhas viagens" (home) e a viagem aberta (trip). Login e home ficam em conta.js.
function screenName(){
  if (S.demo) return 'trip';
  if (!S.booted) return 'splash';
  if (S.recovery || !S.user) return 'auth';
  if (!S.tripId) return 'home';
  return S.trip && !S.noAccess ? 'trip' : 'loading';
}
function view(){
  const sc = screenName();
  if (sc === 'splash') return splashView();
  if (sc === 'auth') return authView();
  if (sc === 'home') return homeView();
  if (sc === 'loading') return tripLoadingView();
  const d = data();
  return `
  <div class="top"><div><button class="back" data-a="${S.demo ? 'exit-demo' : 'home'}">${I.back}${S.demo ? 'Sair do exemplo' : 'Minhas viagens'}</button>
      <h1>${esc(tripTitle(d.trip.name) || 'Viagem')}</h1></div>
    <div class="topacts">${S.demo ? '' : `<button class="btn sm soft" data-a="invite">${I.invite}Convidar</button>`}
    ${me() ? `<button class="mebtn" data-a="profile" aria-label="Meu perfil">${av(me())}<span>${esc(pname(me()))}</span></button>`
      : `<button class="btn sm" data-a="who">Quem é você?</button>`}</div></div>
  ${S.demo ? `<div class="banner"><span>Isto é um exemplo. Mexa à vontade: nada aqui é salvo.</span><button data-a="exit-demo">Sair do exemplo</button></div>` : ''}
  ${({inicio, contas, acertos, mercado, turma})[S.tab]()}`;
}

/* ----- Início ----- */
function inicio(){
  const d = data(), m = me();
  const total = d.expenses.reduce((a, e) => a + (e.total || 0), 0);
  const recent = d.expenses.slice().sort(byDate).slice(0, 3);
  const pend = d.list.filter(x => !x.done);
  return `
  <div class="section">${stayCard()}</div>
  ${m ? meCard(m) : `<div class="section"><div class="card stack"><b>Quem é você?</b><span class="muted small">Escolha seu nome para ver o seu saldo e o que você deve a cada um.</span>
     <div class="chips">${people().map(p => `<button class="chip" data-a="set-me" data-id="${esc(p.id)}">${av(p.id, 's')}${esc(pname(p.id))}</button>`).join('')}</div></div></div>`}
  <div class="section"><div class="stats">
    <div class="stat"><span>Gasto total</span><b class="num">${fmt(total)}</b></div>
    <div class="stat"><span>Por pessoa</span><b class="num">${fmt(people().length ? Math.round(total / people().length) : 0)}</b></div>
    <div class="stat"><span>Despesas</span><b class="num">${d.expenses.length}</b></div>
  </div></div>
  <div class="section"><header><h2>Últimas despesas</h2>${d.expenses.length > 3 ? `<button class="link" data-a="tab" data-v="contas">Ver todas</button>` : ''}</header>
    ${recent.length ? `<div class="stack">${recent.map(expCard).join('')}</div>` : `<div class="card empty">Nenhuma despesa ainda. Toque em <b>Nova despesa</b>.</div>`}</div>
  <div class="section"><header><h2>Lista de mercado</h2><button class="link" data-a="tab" data-v="mercado">Abrir lista</button></header>
    <div class="card">${pend.length ? `<div class="chips">${pend.slice(0, 8).map(x => `<span class="chip txt" style="cursor:default">${esc(x.text)}</span>`).join('')}${pend.length > 8 ? `<span class="muted small" style="align-self:center">+${pend.length - 8}</span>` : ''}</div>`
      : `<span class="muted">Nada pendente. Qualquer um pode adicionar itens na aba Mercado.</span>`}</div></div>`;
}
function meCard(m){
  const {bal} = ledger(), v = bal[m] || 0;
  const mine = pairs('pessoa').filter(p => p.debtor === m || p.creditor === m);
  return `<div class="section"><div class="card stack">
    <div class="hero"><div><div class="eyebrow">Seu saldo, ${esc(pname(m))}</div>
      <div class="big num ${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${v === 0 ? 'Quite' : fmt(Math.abs(v))}</div>
      <div class="muted small">${v > 0 ? 'no total, você tem a receber' : v < 0 ? 'no total, você deve' : 'ninguém te deve e você não deve nada'}</div></div></div>
    ${mine.length ? `<div>${mine.map(p => { const owe = p.debtor === m, o = owe ? p.creditor : p.debtor; return `
      <div class="xfer"><div class="names">${av(o, 's')}<span>${owe ? `Você deve a ${esc(pname(o))}` : `${esc(pname(o))} te deve`}</span></div>
      <span class="pill ${owe ? 'neg' : 'pos'} num">${fmt(p.amount)}</span></div>`; }).join('')}</div>
      <button class="btn soft" data-a="tab" data-v="acertos" style="align-self:flex-start">Ver detalhes por compra</button>` : ''}
  </div></div>`;
}
function stayCard(){
  const s = data().stay;
  if (!s) return `<div class="staynew"><div class="eyebrow">Hospedagem</div><b style="font-size:17px">Onde vocês vão ficar?</b>
    <span class="muted small">Coloque o link do Airbnb, datas, endereço, check-in e valor. Todo mundo da viagem vê aqui.</span>
    <div><button class="btn primary" data-a="stay-edit">Adicionar hospedagem</button></div></div>`;
  const t = today(), url = safeUrl(s.url);
  let when = '';
  if (s.checkin){
    const dIn = daysBetween(t, s.checkin), dOut = s.checkout ? daysBetween(t, s.checkout) : null;
    when = dIn > 1 ? `Faltam ${dIn} dias` : dIn === 1 ? 'É amanhã!' : dIn === 0 ? 'Check-in hoje' : dOut !== null && dOut >= 0 ? 'Vocês estão lá' : 'Já foi';
  }
  const nights = s.checkin && s.checkout ? daysBetween(s.checkin, s.checkout) : 0;
  const units = new Set(people().map(p => groupOf(p.id)?.id || p.id)).size;
  const img = photoUrl(s.photoPath);
  const maps = s.address ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(s.address) : null;
  const launched = data().expenses.some(e => e.stay);
  return `<div class="card stay">
    <div class="cover">${img ? `<img src="${esc(img)}" alt="Foto da hospedagem">` : `<span class="house">${I.house}</span>`}${when ? `<span class="when">${esc(when)}</span>` : ''}</div>
    <div class="info">
      <div class="eyebrow">Hospedagem</div>
      <h3>${esc(s.name || 'Hospedagem')}</h3>
      ${s.address ? `<div class="muted">${esc(s.address)}${maps ? ` · <a href="${esc(maps)}" target="_blank" rel="noopener">ver no mapa</a>` : ''}</div>` : ''}
      <div class="facts">
        ${s.checkin ? `<div class="fact"><span>Check-in</span><b>${esc(fmtShort(s.checkin))}${s.checkinTime ? ' · ' + esc(s.checkinTime) : ''}</b></div>` : ''}
        ${s.checkout ? `<div class="fact"><span>Check-out</span><b>${esc(fmtShort(s.checkout))}${s.checkoutTime ? ' · ' + esc(s.checkoutTime) : ''}</b></div>` : ''}
        ${nights > 0 ? `<div class="fact"><span>Noites</span><b>${nights}</b></div>` : ''}
        ${s.total ? `<div class="fact"><span>Total</span><b class="num">${fmt(s.total)}</b></div>` : ''}
        ${s.total && couples().length ? `<div class="fact"><span>Por casal/solteiro</span><b class="num">${fmt(Math.round(s.total / units))}</b></div>` : s.total ? `<div class="fact"><span>Por pessoa</span><b class="num">${fmt(Math.round(s.total / Math.max(1, people().length)))}</b></div>` : ''}
      </div>
      ${s.code ? `<div class="kv"><span class="muted small">Reserva</span><code>${esc(s.code)}</code><button class="btn sm ghost" data-a="copy" data-t="${esc(s.code)}" data-w="Reserva">Copiar</button></div>` : ''}
      ${s.wifi ? `<div class="kv"><span class="muted small">Wi-Fi / acesso</span><code>${esc(s.wifi)}</code><button class="btn sm ghost" data-a="copy" data-t="${esc(s.wifi)}" data-w="Informação">Copiar</button></div>` : ''}
      ${s.host ? `<div class="muted small">Anfitrião: ${esc(s.host)}</div>` : ''}
      <div class="row" style="margin-top:4px">
        ${url ? `<a class="btn primary fit" href="${esc(url)}" target="_blank" rel="noopener">Abrir no Airbnb</a>` : ''}
        ${s.total && !launched ? `<button class="btn soft fit" data-a="stay-expense">Lançar como despesa</button>` : ''}
        <button class="btn ghost fit" data-a="stay-edit">Editar</button>
      </div>
    </div></div>`;
}

/* ----- Contas ----- */
const byDate = (a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0);
function expCard(e){
  const tag = e.mode === 'itens' ? `<span class="tag">cupom · ${(e.items || []).length} itens</span>` : e.by === 'grupo' ? `<span class="tag">por casal</span>` : '';
  const mine = me() ? sharesOf(e)[me()] : 0;
  return `<button class="exp" data-a="edit-exp" data-id="${esc(e.id)}">
    <div style="min-width:0"><h3>${esc(e.title || 'Despesa')}</h3></div>
    <div class="tot num">${fmt(e.total)}</div>
    <div class="meta">${av(e.payer, 's')} pagou ${esc(pname(e.payer))} ${tag} ${e.receiptPath ? '<span class="tag sun">foto</span>' : ''}</div>
    <div class="mine num">${mine ? 'sua parte ' + fmt(mine) : ''}</div>
    <div class="avs" style="grid-column:1 / 3">${(e.people || []).filter(person).map(p => av(p, 's')).join('')}</div>
  </button>`;
}
function contas(){
  const d = data();
  if (!d.expenses.length) return `<div class="empty">Nenhuma despesa ainda.<br>Toque em <b>Nova despesa</b> para lançar a primeira ou anexar um cupom.</div>`;
  let last = null, out = '';
  for (const e of d.expenses.slice().sort(byDate)){
    if (e.date !== last){ out += `<div class="eyebrow day">${esc(fmtDay(e.date))}</div>`; last = e.date; }
    out += expCard(e);
  }
  return `<div class="stack">${out}</div>`;
}

/* ----- Acertos ----- */
function acertos(){
  const d = data();
  if (!people().length) return `<div class="empty">Adicione pessoas na aba Turma.</div>`;
  const by = S.settleBy === 'casal' && couples().length ? 'casal' : 'pessoa';
  const detail = S.settleView !== 'menos';
  const list = detail ? pairs(by) : simplified(by);
  const {paid, owed, bal} = ledger();
  const maxAbs = Math.max(1, ...Object.values(bal).map(Math.abs));
  const pays = d.payments.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const label = k => by === 'casal' ? unitLabel(k) : pname(k);
  const avk = k => by === 'casal' ? unitAv(k) : av(k, 's');
  return `
  <div class="section">
    <header><h2>Quem deve a quem</h2></header>
    <div class="row">
      <div class="seg fit" role="group" aria-label="Acertar por">
        <button aria-pressed="${by === 'pessoa'}" data-a="settle-by" data-v="pessoa">Por pessoa</button>
        <button aria-pressed="${by === 'casal'}" data-a="settle-by" data-v="casal" ${couples().length ? '' : 'disabled'}>Por casal</button></div>
      <div class="seg fit" role="group" aria-label="Forma">
        <button aria-pressed="${detail}" data-a="settle-view" data-v="detalhe">Por compra</button>
        <button aria-pressed="${!detail}" data-a="settle-view" data-v="menos">Menos Pix</button></div>
    </div>
    <p class="muted small" style="margin:0">${detail
      ? 'Cada um paga diretamente a quem comprou o que consumiu. Se os dois compraram coisas um pro outro, os valores se compensam. Toque em "Ver compras" para ver a conta.'
      : 'Junta todos os saldos e calcula o menor número de Pix. Às vezes alguém paga a uma pessoa que não comprou nada pra ele, mas no fim todo mundo fica quite.'}</p>
    ${list.length ? list.map((p, i) => pairCard(p, i, detail, label, avk)).join('') : `<div class="card empty">Tudo certo: ninguém deve nada.</div>`}
  </div>

  <div class="section"><header><h2>Saldo de cada um</h2><span class="muted small">verde recebe · vermelho deve</span></header>
    <div class="card">${people().map(p => {
      const v = bal[p.id], w = Math.abs(v) / maxAbs * 50, cls = v > 0 ? 'pos' : v < 0 ? 'neg' : 'zero';
      return `<div class="bal">${av(p.id)}
        <div style="min-width:0"><div class="who">${esc(pname(p.id))}</div><div class="sub num">pagou ${fmt(paid[p.id])} · consumiu ${fmt(owed[p.id])}</div></div>
        <span class="pill ${cls} num">${v === 0 ? 'quite' : (v > 0 ? '+' : '−') + fmt(Math.abs(v))}</span>
        <div class="bar">${v ? `<span style="background:var(--${cls});${v > 0 ? `left:50%;width:${w}%` : `right:50%;width:${w}%`}"></span>` : ''}</div></div>`; }).join('')}</div></div>

  ${pays.length ? `<div class="section"><header><h2>Pix registrados</h2></header><div class="card">${pays.map(p => `
    <div class="xfer"><div class="names">${av(p.from, 's')} ${esc(pname(p.from))} <span class="arrow">→</span> ${av(p.to, 's')} ${esc(pname(p.to))}</div>
    <span class="amt num">${fmt(p.amount)}</span><span class="muted small">${esc(fmtShort(p.date))}</span>
    <button class="btn sm ghost" data-a="unpay" data-id="${esc(p.id)}">Desfazer</button></div>`).join('')}</div></div>` : ''}`;
}
function pairCard(p, i, detail, label, avk){
  const pix = unitPix(p.creditor);
  const sumPos = p.lines?.filter(l => l.signed > 0).reduce((a, l) => a + l.signed, 0) || 0;
  return `<div class="card pair">
    <div class="ph"><div class="names">${avk(p.debtor)}<span class="t">${esc(label(p.debtor))}</span><span class="arrow">deve a</span>${avk(p.creditor)}<span class="t">${esc(label(p.creditor))}</span></div>
      <span class="amt num">${fmt(p.amount)}</span></div>
    <div class="acts">
      ${pix ? `<button class="btn sm soft" data-a="copy" data-t="${esc(pix.pix)}" data-w="Chave Pix de ${esc(pname(pix.id))}">Copiar Pix de ${esc(pname(pix.id))}</button>` : `<span class="muted small" style="align-self:center">${esc(label(p.creditor))} ainda não cadastrou chave Pix</span>`}
      <button class="btn sm" data-a="pay" data-i="${i}">Registrar pagamento</button>
    </div>
    ${detail && p.lines?.length ? `<details><summary>Ver compras (${p.lines.length})</summary><div class="lines">
      ${p.lines.map(l => {
        const debtors = [...l.debtors].map(pname).join(' e ');
        const sub = l.kind === 'pix' ? `${pname(l.from)} pagou ${pname(l.to)} · ${fmtShort(l.date)}` : `parte de ${debtors}, pago por ${pname(l.creditor)} · ${fmtShort(l.date)}`;
        return `<div class="ln"><span class="d">${esc(l.title)}</span><span class="s">${esc(sub)}</span>
          <span class="v num ${l.signed > 0 ? 'pos' : 'neg'}">${l.signed > 0 ? '+' : '−'}${fmt(Math.abs(l.signed))}</span></div>`; }).join('')}
      <div class="ln tot"><span class="d">${esc(label(p.debtor))} deve a ${esc(label(p.creditor))}</span><span class="v num">${fmt(p.amount)}</span></div>
      ${sumPos !== p.amount ? `<span class="note">Os valores em verde são compras de ${esc(label(p.creditor))} que ${esc(label(p.debtor))} pagou, e já foram descontados.</span>` : ''}
    </div></details>` : ''}
  </div>`;
}

/* ----- Mercado ----- */
function mercado(){
  const L = data().list.slice().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  const pend = L.filter(x => !x.done), done = L.filter(x => x.done && !x.expenseId), launched = L.filter(x => x.done && x.expenseId);
  const row = x => `<div class="li ${x.done ? 'done' : ''}">
    <button class="check" aria-pressed="${!!x.done}" aria-label="${x.done ? 'Desmarcar' : 'Marcar como comprado'}" data-a="li-toggle" data-id="${esc(x.id)}">${x.done ? I.ok : ''}</button>
    <span class="tx">${esc(x.text)}${x.qty ? ` <small>· ${esc(x.qty)}</small>` : ''}</span>
    ${person(x.by) ? av(x.by, 's') : ''}
    <button class="rmx" data-a="li-rm" data-id="${esc(x.id)}" aria-label="Remover item">×</button></div>`;
  return `
  <div class="section"><header><h2>Lista de mercado</h2><span class="muted small">qualquer um da turma pode adicionar</span></header>
    <div class="card stack">
      <div class="row">
        <input class="in" id="m-text" placeholder="O que precisa comprar?" style="flex:2 1 200px">
        <input class="in" id="m-qty" placeholder="Qtd. (opcional)" style="flex:1 1 110px">
        <select class="in" id="m-by" style="flex:1 1 130px" aria-label="Quem pediu">${people().map(p => `<option value="${esc(p.id)}" ${p.id === me() ? 'selected' : ''}>${esc(pname(p.id))}</option>`).join('')}</select>
        <button class="btn primary fit" data-a="li-add">Adicionar</button>
      </div>
      ${pend.length ? `<div>${pend.map(row).join('')}</div>` : `<span class="muted">Lista vazia por enquanto.</span>`}
    </div></div>
  ${done.length ? `<div class="section"><header><h2>Já comprados</h2><button class="btn sm primary" data-a="li-launch">Lançar como despesa</button></header>
    <div class="card">${done.map(row).join('')}</div>
    <p class="muted small" style="margin:0">"Lançar como despesa" abre uma conta com esses itens. Anexe o cupom ou digite os valores.</p></div>` : ''}
  ${launched.length ? `<div class="section"><header><h2>Já lançados</h2><button class="btn sm ghost" data-a="li-clear">Limpar da lista</button></header>
    <div class="card">${launched.map(row).join('')}</div></div>` : ''}`;
}

/* ----- Turma ----- */
// Todo mundo da viagem organiza pessoas, casais, grupos e hospedagem; o perfil cada um edita o seu.
function turma(){
  const t = data().trip, used = usedIds(), m = me(), owner = S.role === 'dono';
  const free = t.people.filter(p => !groupOf(p.id));
  return `
  <div class="section"><header><h2>Seu perfil</h2></header>
    ${m ? `<div class="card profhead">${av(m, 'l')}
        <div style="flex:1;min-width:0"><b>${esc(pname(m))}</b>${prof(m).obs ? `<div class="obs">${esc(prof(m).obs)}</div>` : ''}
          <div class="muted small">${pixOf(m) ? 'Chave Pix cadastrada' : 'Sem chave Pix ainda'}</div></div>
        <button class="btn soft fit" data-a="profile">Personalizar</button></div>`
      : `<div class="card stack"><b>Quem é você nesta viagem?</b>
        <span class="muted small">Ligue sua conta a um nome da lista para ver seu saldo.</span>
        <div><button class="btn primary" data-a="who">Escolher meu nome</button></div></div>`}
  </div>

  <div class="section"><header><h2>Viagem</h2></header>
    <div class="card stack"><label class="f">Nome<input class="in" id="t-name" value="${esc(t.name)}"></label>
      <div class="row"><button class="btn soft fit" data-a="stay-edit">${data().stay ? 'Editar hospedagem' : 'Adicionar hospedagem'}</button>
        ${S.demo ? '' : `<button class="btn soft fit" data-a="invite">${I.invite}Convidar pessoas</button>`}</div>
      ${S.demo ? '' : `<span class="note">${S.members.length === 1 ? 'Só você tem acesso por enquanto.' : `${S.members.length} contas têm acesso.`} Quem entra com o código vê e lança despesas.</span>`}</div></div>

  <div class="section"><header><h2>Pessoas</h2><span class="muted small">${t.people.length}</span></header>
    <div class="card">
      ${t.people.map(p => `<div class="prow">${av(p.id)}
        <span class="nm">${esc(pname(p.id))}${groupOf(p.id) ? ` <small>· ${esc(groupName(groupOf(p.id)))}</small>` : ''}${prof(p.id).obs ? `<div class="obs">${esc(prof(p.id).obs)}</div>` : ''}</span>
        <span class="row" style="gap:4px;flex:0 0 auto">${pixOf(p.id) ? `<button class="btn sm ghost fit" data-a="copy" data-t="${esc(pixOf(p.id))}" data-w="Chave Pix de ${esc(pname(p.id))}">Copiar Pix</button>` : ''}
          <button class="btn sm ghost fit" data-a="rm-person" data-id="${esc(p.id)}" ${used.has(p.id) ? 'disabled data-tip="Está em alguma despesa"' : ''}>Remover</button></span>
      </div>`).join('')}
      <div class="row" style="margin-top:10px"><input class="in" id="t-newp" placeholder="Nome"><button class="btn fit" data-a="add-person">Adicionar pessoa</button></div>
    </div>
    <p class="muted small" style="margin:0">Cada um cadastra a própria chave Pix em "Personalizar". Ela fica visível para quem está na viagem.</p></div>

  <div class="section"><header><h2>Casais</h2></header>
    <p class="muted small" style="margin:0">O casal conta como uma cota quando a despesa é dividida "por casal" (ex.: um quarto), e pode acertar as contas junto.</p>
    <div class="card">
      ${couples().map(g => `<div class="grow"><span class="avs">${g.members.map(m => av(m)).join('')}</span><span class="nm">${esc(groupName(g))}</span>
        <button class="btn sm ghost" data-a="rm-couple" data-id="${esc(g.id)}">Desfazer</button></div>`).join('') || `<p class="muted" style="margin:0 0 6px">Nenhum casal ainda.</p>`}
      ${free.length >= 2 ? `<div class="fl" style="margin-top:12px;padding-top:12px;border-top:1px solid var(--line)">
        <span class="eyebrow">Novo casal</span>
        <div class="chips">${free.map(p => `<button class="chip" aria-pressed="${(S.newCouple || []).includes(p.id)}" data-a="nc-toggle" data-id="${esc(p.id)}">${av(p.id, 's')}${esc(pname(p.id))}</button>`).join('')}</div>
        <button class="btn fit" data-a="add-couple" style="align-self:flex-start">Criar casal</button></div>` : ''}
    </div></div>

  <div class="section"><header><h2>Grupos</h2></header>
    <p class="muted small" style="margin:0">Turmas dentro da turma (ex.: os amigos da faculdade). Na hora de lançar uma despesa, um toque no grupo marca todo mundo dele.</p>
    <div class="card">
      ${circles().map(g => `<div class="grow"><span class="avs">${g.members.filter(person).map(m => av(m)).join('')}</span><span class="nm">${esc(nice(g.name))}</span>
        <button class="btn sm ghost" data-a="rm-circle" data-id="${esc(g.id)}">Apagar</button></div>`).join('') || `<p class="muted" style="margin:0 0 6px">Nenhum grupo ainda.</p>`}
      <div class="fl" style="margin-top:12px;padding-top:12px;border-top:1px solid var(--line)">
        <span class="eyebrow">Novo grupo</span>
        <div class="chips">${t.people.map(p => `<button class="chip" aria-pressed="${(S.newCircle || []).includes(p.id)}" data-a="ncr-toggle" data-id="${esc(p.id)}">${av(p.id, 's')}${esc(pname(p.id))}</button>`).join('')}</div>
        <div class="row"><input class="in" id="t-cname" placeholder="Nome do grupo, ex.: Amigos"><button class="btn fit" data-a="add-circle">Criar grupo</button></div>
      </div>
    </div></div>
  ${S.demo ? '' : `<div class="section"><header><h2>Zona de cuidado</h2></header>
    <div class="card stack">
      ${S.confirmLeave ? `<b>${owner ? 'Excluir a viagem para todo mundo?' : 'Sair desta viagem?'}</b>
        <span class="muted small">${owner ? 'Despesas, pagamentos e lista de mercado somem para todas as pessoas. Não dá para desfazer.' : 'Ela some da sua lista. Para voltar, alguém precisa te mandar o código de novo.'}</span>
        <div class="row"><button class="btn danger fit" data-a="${owner ? 'trip-delete' : 'trip-leave'}">${owner ? 'Excluir viagem' : 'Sair da viagem'}</button><button class="btn fit" data-a="leave-no">Cancelar</button></div>`
      : `<div class="row">${owner ? `<button class="btn fit" data-a="new-code">Gerar novo código</button>` : ''}
          <button class="btn ghost fit" data-a="leave-ask" style="color:var(--neg)">${owner ? 'Excluir viagem' : 'Sair da viagem'}</button></div>
        ${owner ? `<span class="note">Gerar novo código faz o antigo parar de funcionar. Quem já entrou continua.</span>` : ''}`}
    </div></div>`}`;
}
function usedIds(){
  const s = new Set();
  for (const e of data().expenses){ s.add(e.payer); (e.people || []).forEach(p => s.add(p)); (e.items || []).forEach(it => (it.people || []).forEach(p => s.add(p))); }
  for (const p of data().payments){ s.add(p.from); s.add(p.to); }
  return s;
}

/* ---------- folhas ---------- */
function closeSheet(){
  if (ED?.ctl) ED.ctl.abort();
  if (ED?.fileUrl) URL.revokeObjectURL(ED.fileUrl);
  (ED?.files || []).forEach(f => URL.revokeObjectURL(f.url));
  if (ED?.coverUrl) URL.revokeObjectURL(ED.coverUrl);
  ED = null; document.getElementById('sheet').innerHTML = ''; hideTip();
}
function renderSheet(first){
  if (!ED) return;
  const host = document.getElementById('sheet');
  const body = host.querySelector('.body'), top = body ? body.scrollTop : 0;
  const ae = document.activeElement, keep = ae && host.contains(ae) && ae.id ? ae.id : null;
  const inner = SHEETS[ED.kind] ? SHEETS[ED.kind]() : ED.kind === 'pay' ? paySheet() : ED.kind === 'stay' ? staySheet() : ED.kind === 'perfil' ? profileSheet() : expSheet();
  host.innerHTML = `<div class="backdrop" data-a="backdrop"><section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-h">${inner}</section></div>`;
  const nb = host.querySelector('.body'); if (nb) nb.scrollTop = top;
  if (keep) document.getElementById(keep)?.focus();
  else if (first) host.querySelector('[data-autofocus]')?.focus({preventScroll:true});
  hideTip();
}
const sheetHead = t => `<header><h2 id="sh-h">${t}</h2><button class="x" data-a="close" aria-label="Fechar">×</button></header>`;

/* ----- despesa ----- */
function openExpense(id, preset){
  const ex = id && data().expenses.find(e => e.id === id);
  ED = ex ? {...clone(ex), kind:'exp', isNew:false} : {
    kind:'exp', id:uid(), isNew:true, title:'', total:0, payer:me() || people()[0]?.id, date:today(),
    mode:'simples', by:'pessoa', people:people().map(p => p.id), items:[], createdAt:Date.now(), ...(preset || {}),
  };
  ED.items = ED.items || [];
  // fotos do cupom: as já guardadas (receiptPaths; as despesas antigas só têm receiptPath) e as novas, ainda no aparelho
  ED.receiptPaths = ED.receiptPaths || (ED.receiptPath ? [ED.receiptPath] : []);
  ED.files = [];
  ED.totalTxt = moneyIn(ED.total);
  if (ED.mode === 'itens') totalAuto();
  renderSheet(true);
}
// Total igual à soma dos itens não foi ajustado à mão: fica em branco e acompanha a soma quando os itens mudam.
function totalAuto(){ if (ED.items.length && ED.total === itemsSum(ED)){ ED.total = 0; ED.totalTxt = ''; } }
const edTotal = () => ED.mode === 'itens' && !ED.total ? itemsSum(ED) : ED.total;
function expSheet(){
  const ps = people(), inExp = ED.people.filter(person);
  const sets = [['Todos', ps.map(p => p.id)], ...couples().map(g => [groupName(g), g.members]), ...circles().map(g => [nice(g.name), g.members.filter(person)])];
  return `${sheetHead(ED.isNew ? 'Nova despesa' : 'Editar despesa')}
    <div class="body">
      <div class="seg" role="group" aria-label="Tipo de despesa" style="align-self:flex-start">
        <button aria-pressed="${ED.mode === 'simples'}" data-a="ed-mode" data-v="simples">Valor único</button>
        <button aria-pressed="${ED.mode === 'itens'}" data-a="ed-mode" data-v="itens">Itens / cupom</button>
      </div>
      <label class="f">Descrição<input class="in" id="ed-title" data-autofocus value="${esc(ED.title)}" placeholder="${ED.mode === 'itens' ? 'Ex.: Mercado dia 1' : 'Ex.: Sorvete, gasolina, jantar'}"></label>
      <div class="row">
        <label class="f">Valor total (R$)<input class="in mono num" id="ed-total" inputmode="decimal" value="${esc(ED.totalTxt)}" placeholder="${ED.mode === 'itens' ? moneyIn(itemsSum(ED)) || '0,00' : '0,00'}"></label>
        <label class="f">Quem pagou<select class="in" id="ed-payer">${ps.map(p => `<option value="${esc(p.id)}" ${p.id === ED.payer ? 'selected' : ''}>${esc(pname(p.id))}</option>`).join('')}</select></label>
        <label class="f">Data<input class="in" type="date" id="ed-date" value="${esc(ED.date)}"></label>
      </div>
      <div class="fl">
        <div class="lbl"><span class="eyebrow">Quem participa (divide igual)</span><button class="btn sm ghost" data-a="ed-none">Limpar</button></div>
        ${sets.length > 1 ? `<div class="chips">${sets.map(([n, m], i) => `<button class="chip txt" data-a="ed-set" data-i="${i}">${esc(n)}</button>`).join('')}</div>` : ''}
        <div class="chips">${ps.map(p => `<button class="chip" aria-pressed="${ED.people.includes(p.id)}" data-a="ed-person" data-id="${esc(p.id)}">${av(p.id, 's')}${esc(pname(p.id))}</button>`).join('')}</div>
      </div>
      ${ED.mode === 'simples' ? `<div class="fl"><span class="eyebrow">Como dividir</span>
        <div class="seg" role="group" style="align-self:flex-start">
          <button aria-pressed="${ED.by !== 'grupo'}" data-a="ed-by" data-v="pessoa">Igual por pessoa</button>
          <button aria-pressed="${ED.by === 'grupo'}" data-a="ed-by" data-v="grupo" ${couples().length ? '' : 'disabled data-tip="Crie casais na aba Turma"'}>Igual por casal</button>
        </div>
        ${ED.by === 'grupo' ? `<p class="note" style="margin:0">Cada casal paga uma cota; quem está sozinho paga uma cota.</p>` : ''}
      </div>` : receiptBlock(inExp)}
      <div class="preview"><div class="eyebrow" style="margin-bottom:4px">${ED.mode === 'simples' && ED.by === 'grupo' ? 'Quanto fica pra cada casal' : 'Quanto fica pra cada um'}</div><div id="ed-preview">${previewHtml()}</div></div>
    </div>
    <footer>
      ${!ED.isNew ? (ED.confirmDel ? `<span class="err">Apagar de vez?</span><button class="btn sm danger" data-a="ed-del-yes">Apagar</button><button class="btn sm" data-a="ed-del-no">Não</button>` : `<button class="btn sm ghost" data-a="ed-del" style="color:var(--neg)">Apagar despesa</button>`) : ''}
      <span class="sp"></span>
      ${ED.saveErr ? `<span class="err">${esc(ED.saveErr)}</span>` : ''}
      <button class="btn" data-a="close">Cancelar</button>
      <button class="btn primary" data-a="ed-save" ${ED.saving ? 'disabled' : ''}>${ED.saving ? 'Salvando…' : 'Salvar'}</button>
    </footer>`;
}
function expSets(){ const ps = people(); return [ps.map(p => p.id), ...couples().map(g => g.members), ...circles().map(g => g.members.filter(person))]; }
function receiptBlock(inExp){
  const canRead = S.ai, nf = ED.files.length;
  const fotos = [...ED.receiptPaths.map((p, i) => ({url:photoUrl(p), k:'p' + i})), ...ED.files.map((f, i) => ({url:f.url, k:'f' + i}))].filter(x => x.url);
  const n = fotos.length;
  const head = n ? `<div class="rh">
      <div class="thumbs">${fotos.map((f, i) => `<span class="th"><img src="${esc(f.url)}" alt="Foto ${i + 1} da compra">${n > 1 ? `<span class="nb">${i + 1}</span>` : ''}
          ${ED.reading ? '' : `<button class="rmx" data-a="ed-photo-rm" data-k="${f.k}" aria-label="Tirar a foto ${i + 1}">×</button>`}</span>`).join('')}
        ${n < MAX_FOTOS_CUPOM && !ED.reading ? `<button class="th add" data-a="ed-pick" aria-label="Adicionar outra foto do mesmo cupom"><b>+</b><small>Foto</small></button>` : ''}</div>
      <div class="t">${ED.reading ? `<div class="reading"><span class="dots"><i></i><i></i><i></i></span>Claude está lendo ${nf > 1 ? `as ${nf} fotos` : 'a foto'}…</div>`
        : `<div><b>${esc(ED.store || (ED.produtos ? 'Fotos dos produtos' : 'Cupom anexado'))}</b></div><div class="note">${ED.items.length} itens${n > 1 ? ` · ${n} fotos` : ''}</div>
          ${ED.produtos && ED.items.some(it => !(it.price > 0)) ? `<div class="note">Claude reconheceu os produtos. Preencha o valor de cada um.</div>` : ''}`}
        ${ED.readErr ? `<div class="err">${esc(ED.readErr)}</div>` : ''}
        <div class="row" style="margin-top:6px;gap:6px">
          ${nf && canRead && !ED.reading ? `<button class="btn sm fit" data-a="ed-read">${ED.items.length ? 'Ler de novo' : 'Ler itens'}${nf > 1 ? ` (${nf} fotos)` : ''}</button>` : ''}
          ${ED.reading ? `<button class="btn sm fit" data-a="ed-stop">Parar</button>` : ''}
        </div></div>
      ${n === 1 && !ED.reading && !ED.produtos ? `<p class="note" style="margin:0;flex-basis:100%">Cupom comprido? Tire uma foto de cada parte, de cima para baixo, deixando um pedacinho repetido entre elas, e toque em <b>+ Foto</b>. ${canRead ? 'Depois, <b>Ler de novo</b> lê todas juntas.' : ''}</p>` : ''}
    </div>`
    : `<button class="drop" data-a="ed-pick"><strong>Anexar foto do cupom ou dos produtos</strong>
        <span class="note">${canRead ? 'Claude lê os itens e valores do cupom pra você. Sem cupom? Fotografe os produtos: ele lista o que foi comprado e você só põe os valores.' : 'A leitura automática não está disponível aqui; a foto fica anexada e você lança os itens abaixo.'}</span></button>`;
  return `<div class="fl">
    <span class="eyebrow">Cupom e itens</span>
    <input type="file" id="ed-file" accept="${IMG_TYPES}" multiple hidden>
    <div class="receipt">
      ${head}
      ${ED.items.map((it, i) => `<div class="it">
        <div class="l1"><input id="it-n-${i}" data-i="${i}" data-f="name" value="${esc(it.name)}" placeholder="Item" aria-label="Nome do item">
          <input id="it-q-${i}" class="qt num" data-i="${i}" data-f="qty" inputmode="numeric" value="${esc(it.qtyTxt ?? String(itemQty(it)))}" placeholder="1" aria-label="Quantidade" data-tip="Quantidade">
          <span class="x" aria-hidden="true">×</span>
          <input id="it-p-${i}" class="pr num" data-i="${i}" data-f="price" inputmode="decimal" value="${esc(it.priceTxt ?? moneyIn(itemUnit(it)))}" placeholder="0,00" aria-label="Valor de cada unidade">
          <button class="rmx" data-a="it-rm" data-i="${i}" aria-label="Remover item">×</button></div>
        <div class="l2">${inExp.map(pid => { const p = person(pid); return `<button class="mini" style="--c:var(--p${colorOf(pid)})" aria-pressed="${it.people.includes(pid)}" data-a="it-person" data-i="${i}" data-id="${esc(pid)}" data-tip="${esc(pname(pid) + (prof(pid).obs ? " · " + prof(pid).obs : ""))}">${esc(initials(pname(pid)))}</button>`; }).join('')}
          ${it.people.length < inExp.length ? `<span class="note">· ${it.people.length} de ${inExp.length}</span>` : ''}
          <span class="note num lt" id="it-t-${i}">${lineTotalHtml(it)}</span></div>
      </div>`).join('')}
      <div class="row" style="margin-top:10px"><button class="btn sm fit" data-a="it-add">+ Item</button></div>
      <div id="ed-sum">${sumHtml()}</div>
    </div>
    ${ED.items.length ? `<p class="note" style="margin:0">Comprou mais de um? Ponha a quantidade e o valor de cada unidade; o total da linha é calculado. Toque nas iniciais para tirar quem não consumiu o item. Cada item é dividido igual entre quem ficou marcado.</p>` : ''}
  </div>`;
}
function lineTotalHtml(it){ return itemQty(it) > 1 ? `${itemQty(it)} × ${fmt(itemUnit(it))} = <b>${fmt(it.price)}</b>` : ''; }
function sumHtml(){
  if (!ED.items.length) return '';
  const sum = itemsSum(ED), tot = edTotal(), diff = tot - sum;
  return `<div class="sumline num"><span>Soma dos itens</span><span>${fmt(sum)}</span></div>
    ${diff && tot ? `<div class="note">${diff < 0 ? 'Desconto' : 'Diferença'} de ${fmt(Math.abs(diff))} em relação ao total; é dividida na proporção do que cada um consumiu.</div>` : ''}`;
}
function previewHtml(){
  const sh = computeShares({...ED, total:edTotal()});
  if (!Object.keys(sh).length) return `<div class="note">Informe o valor e quem participa.</div>`;
  const paid = id => id === ED.payer ? ' <span class="muted">(pagou)</span>' : '';
  if (ED.mode === 'simples' && ED.by === 'grupo'){
    // por casal: uma linha por casal com o valor somado; quem está sozinho aparece sozinho
    const rows = [], seen = new Set();
    for (const p of people()){
      if (!(p.id in sh) || seen.has(p.id)) continue;
      const g = groupOf(p.id), ms = g ? g.members.filter(m => m in sh) : [p.id];
      ms.forEach(m => seen.add(m));
      const tot = ms.reduce((a, m) => a + sh[m], 0);
      rows.push(ms.length > 1
        ? `<div class="pr"><span class="avs">${ms.map(m => av(m, 's')).join('')}</span><span class="n">${esc(groupName(g))}${ms.includes(ED.payer) ? ` <span class="muted">(${esc(pname(ED.payer))} pagou)</span>` : ''}</span><span class="v num">${fmt(tot)}</span></div>`
        : `<div class="pr">${av(p.id, 's')}<span class="n">${esc(pname(p.id))}${paid(p.id)}</span><span class="v num">${fmt(tot)}</span></div>`);
    }
    return rows.join('');
  }
  return people().filter(p => p.id in sh).map(p => `<div class="pr">${av(p.id, 's')}<span class="n">${esc(pname(p.id))}${paid(p.id)}</span><span class="v num">${fmt(sh[p.id])}</span></div>`).join('');
}
const refreshItem = i => { const el = document.getElementById('it-t-' + i); if (el) el.innerHTML = lineTotalHtml(ED.items[i]); refreshPreview(); };
const refreshPreview = () => {
  const el = document.getElementById('ed-preview'); if (el) el.innerHTML = previewHtml();
  const s = document.getElementById('ed-sum'); if (s) s.innerHTML = sumHtml();
  const t = document.getElementById('ed-total'); if (t && ED.mode === 'itens') t.placeholder = moneyIn(itemsSum(ED)) || '0,00';
};

/* ----- pagamento ----- */
function openPay(from, to, amount){
  ED = {kind:'pay', from, to, amount, amountTxt:moneyIn(amount), date:today()};
  renderSheet(true);
}
/* ----- perfil ----- */
const OBS_SUGEST = ['Vegetariano(a)', 'Vegano(a)', 'Não bebe álcool', 'Sem lactose', 'Sem glúten', 'Não come carne vermelha'];
function openProfile(id){
  if (!person(id)) return;
  const p = prof(id);
  ED = {kind:'perfil', id, apelido:p.apelido || '', cor:p.cor ?? person(id).c ?? 0, foto:p.foto || null, pix:p.pix || '', obs:p.obs || ''};
  renderSheet(true);
}
function profileSheet(){
  const base = person(ED.id), foto = ED.fileUrl || photoUrl(ED.foto), name = ED.apelido.trim() || base.name;
  const preview = `<span class="av xl${foto ? ' ph' : ''}" style="--c:var(--p${ED.cor % PAL})${foto ? `;background-image:url('${esc(foto)}')` : ''}">${foto ? '' : esc(initials(name))}</span>`;
  const canPhoto = S.sb && !S.demo;
  return `${sheetHead(ED.id === me() ? 'Seu perfil' : 'Perfil de ' + esc(nice(base.name)))}
    <div class="body">
      <div class="profhead">${preview}
        <div class="stack" style="gap:6px">
          ${canPhoto ? `<input type="file" id="pf-file" accept="${IMG_TYPES}" hidden>
            <button class="btn sm fit" data-a="pf-photo">${foto ? 'Trocar foto' : 'Escolher foto'}</button>
            ${foto ? `<button class="btn sm ghost fit" data-a="pf-nophoto">Tirar foto</button>` : ''}` : `<span class="note">Fotos ficam disponíveis com o app conectado ao banco.</span>`}
        </div></div>
      <label class="f">Como quer ser chamado(a)<input class="in" id="pf-apelido" data-autofocus maxlength="30" value="${esc(ED.apelido)}" placeholder="${esc(nice(base.name))}"></label>
      <div class="fl"><span class="eyebrow">Sua cor</span>
        <div class="swatches">${Array.from({length:PAL}, (_, i) => `<button style="--c:var(--p${i})" aria-label="Cor ${i + 1}" aria-pressed="${ED.cor % PAL === i}" data-a="pf-color" data-v="${i}"></button>`).join('')}</div></div>
      <label class="f">Chave Pix<input class="in mono" id="pf-pix" maxlength="120" autocomplete="off" value="${esc(ED.pix)}" placeholder="Celular, e-mail, CPF ou chave aleatória"></label>
      <div class="fl"><label class="f" for="pf-obs">Observações (o que não consome, alergias)</label>
        <input class="in" id="pf-obs" maxlength="60" value="${esc(ED.obs)}" placeholder="Ex.: Vegetariana, não bebe álcool">
        <div class="chips">${OBS_SUGEST.map(o => `<button class="chip txt" data-a="pf-obs-add" data-v="${esc(o)}">+ ${esc(o)}</button>`).join('')}</div>
        <span class="note">Aparece ao passar o dedo ou o mouse no seu avatar, inclusive na hora de marcar os itens do cupom.</span></div>
      ${ED.err ? `<span class="err">${esc(ED.err)}</span>` : ''}
    </div>
    <footer>${ED.id === me() ? `<button class="btn sm ghost" data-a="pf-switch">Não sou ${esc(pname(ED.id))}</button>` : ''}<span class="sp"></span>
      <button class="btn" data-a="close">Cancelar</button><button class="btn primary" data-a="pf-save" ${ED.saving ? 'disabled' : ''}>${ED.saving ? 'Salvando…' : 'Salvar'}</button></footer>`;
}
async function saveProfile(){
  const e = ED; e.saving = true; e.err = null; renderSheet();
  if (e.file){ const p = await uploadPhoto(e.file); if (p) e.foto = p; }
  const out = {cor:e.cor % PAL};
  if (e.apelido.trim()) out.apelido = e.apelido.trim().slice(0, 30);
  if (e.pix.trim()) out.pix = e.pix.trim().slice(0, 120);
  if (e.obs.trim()) out.obs = e.obs.trim().slice(0, 60);
  if (e.foto) out.foto = e.foto;
  const ok = await put('perfis', e.id, out);
  if (ED !== e) return;
  if (ok){ closeSheet(); toast('Perfil salvo'); } else { e.saving = false; renderSheet(); }
}

function paySheet(){
  const ps = people(), to = person(ED.to);
  return `${sheetHead('Registrar pagamento')}
    <div class="body">
      <div class="row">
        <label class="f">Quem pagou<select class="in" id="pay-from">${ps.map(p => `<option value="${esc(p.id)}" ${p.id === ED.from ? 'selected' : ''}>${esc(pname(p.id))}</option>`).join('')}</select></label>
        <label class="f">Para quem<select class="in" id="pay-to">${ps.map(p => `<option value="${esc(p.id)}" ${p.id === ED.to ? 'selected' : ''}>${esc(pname(p.id))}</option>`).join('')}</select></label>
      </div>
      <div class="row">
        <label class="f">Valor (R$)<input class="in mono num" id="pay-amount" data-autofocus inputmode="decimal" value="${esc(ED.amountTxt)}"></label>
        <label class="f">Data<input class="in" type="date" id="pay-date" value="${esc(ED.date)}"></label>
      </div>
      ${pixOf(ED.to) ? `<div class="fl"><span class="eyebrow">Chave Pix de ${esc(pname(ED.to))}</span>
        <div class="pixbox"><code>${esc(pixOf(ED.to))}</code><button class="btn sm primary" data-a="copy" data-t="${esc(pixOf(ED.to))}" data-w="Chave Pix">Copiar</button></div>
        <span class="note">Copie, faça o Pix no app do banco e depois registre aqui.</span></div>`
        : `<p class="note" style="margin:0">${esc(pname(ED.to))} ainda não cadastrou chave Pix. Dá para adicionar na aba Turma.</p>`}
      ${ED.err ? `<span class="err">${esc(ED.err)}</span>` : ''}
    </div>
    <footer><span class="sp"></span><button class="btn" data-a="close">Cancelar</button><button class="btn primary" data-a="pay-save" ${ED.saving ? 'disabled' : ''}>${ED.saving ? 'Registrando…' : 'Registrar'}</button></footer>`;
}

/* ----- hospedagem ----- */
const STAY_F = [['name','Nome do lugar','text'],['url','Link do anúncio (Airbnb)','url'],['address','Endereço','text'],
  ['checkin','Check-in','date'],['checkinTime','Hora do check-in','time'],['checkout','Check-out','date'],['checkoutTime','Hora do check-out','time'],
  ['guests','Hóspedes','number'],['totalTxt','Valor total (R$)','text'],['host','Anfitrião','text'],['code','Código da reserva','text'],['wifi','Wi-Fi, senha do portão, instruções','text']];
function openStay(){
  const s = data().stay;
  ED = {kind:'stay', ...(s ? clone(s) : {}), totalTxt:moneyIn(s?.total), paste:''};
  renderSheet(true);
}
function staySheet(){
  const canRead = S.ai;
  const cover = ED.coverUrl || photoUrl(ED.photoPath);
  return `${sheetHead('Hospedagem')}
    <div class="body">
      <div class="fl">
        <span class="eyebrow">Preencher com o Claude</span>
        ${canRead ? `<textarea class="in" id="st-paste" rows="3" placeholder="Cole aqui o e-mail de confirmação do Airbnb ou o texto do anúncio">${esc(ED.paste)}</textarea>
          <input type="file" id="st-file" accept="image/jpeg,image/png,image/webp" hidden>
          <div class="row">
            <button class="btn soft fit" data-a="st-read" ${ED.reading ? 'disabled' : ''}>Ler texto colado</button>
            <button class="btn ghost fit" data-a="st-pick" ${ED.reading ? 'disabled' : ''}>Ler de um print</button>
          </div>
          ${ED.reading ? `<div class="reading"><span class="dots"><i></i><i></i><i></i></span>Claude está lendo a reserva…</div>` : ''}
          ${ED.readErr ? `<span class="err">${esc(ED.readErr)}</span>` : ''}
          <span class="note">O Airbnb não deixa outros apps buscarem o anúncio sozinhos, então o caminho é colar o e-mail ou mandar um print. O link fica salvo para abrir no app.</span>`
        : `<span class="note">A leitura automática não está disponível aqui. Preencha os campos abaixo.</span>`}
      </div>
      <div class="row">${STAY_F.map(([k, l, t]) => `<label class="f" style="${['name','url','address','wifi'].includes(k) ? 'flex-basis:100%' : ''}">${l}
        <input class="in" id="st-${k}" data-st="${k}" type="${t === 'url' ? 'url' : t}" ${k === 'totalTxt' ? 'inputmode="decimal"' : ''} value="${esc(ED[k] ?? '')}"></label>`).join('')}</div>
      <div class="fl"><span class="eyebrow">Foto de capa</span>
        ${cover ? `<img src="${esc(cover)}" alt="" style="border-radius:12px;max-height:180px;object-fit:cover;width:100%">` : ''}
        ${S.sb && !S.demo ? `<input type="file" id="st-cover" accept="image/jpeg,image/png,image/webp" hidden><button class="btn fit" data-a="st-cover" style="align-self:flex-start">${cover ? 'Trocar foto' : 'Escolher foto'}</button>`
          : `<span class="note">Fotos ficam disponíveis quando o app está conectado ao Supabase.</span>`}
      </div>
    </div>
    <footer>${data().stay ? (ED.confirmDel ? `<span class="err">Remover?</span><button class="btn sm danger" data-a="st-del-yes">Remover</button><button class="btn sm" data-a="st-del-no">Não</button>` : `<button class="btn sm ghost" data-a="st-del" style="color:var(--neg)">Remover hospedagem</button>`) : ''}
      <span class="sp"></span><button class="btn" data-a="close">Cancelar</button><button class="btn primary" data-a="st-save" ${ED.saving ? 'disabled' : ''}>${ED.saving ? 'Salvando…' : 'Salvar'}</button></footer>`;
}
const iaErr = c => c === 'cancelled' || c === 'AbortError' ? null
  : c === 'sem_chave' ? 'A leitura com Claude não está configurada neste servidor (falta a chave da API).'
  : c === 'viagem' ? 'Salve a viagem antes de usar a leitura automática.'
  : c === 'limite' ? 'Muitas leituras seguidas. Espere um pouco e tente de novo.'
  : c === 'imagem' ? 'Essa imagem não pôde ser lida. Tente outra foto (JPG ou PNG).'
  : c === 'pedido' ? 'O Claude não aceitou a leitura (erro 400). Tente outra foto; se continuar, veja os logs da função no Vercel.'
  : c === 'tempo' ? 'A leitura demorou demais e foi cortada. Tente de novo.'
  : c === 'grande' ? 'As fotos ficaram grandes demais para mandar juntas. Tente com menos fotos.'
  : c === 'recusado' ? 'O Claude se recusou a ler essa imagem. Tente outra foto.'
  : null;
async function readStay(file){
  if (!S.ai) return;
  const txt = (ED.paste || '').trim();
  if (!file && !txt){ ED.readErr = 'Cole o texto da reserva ou escolha um print.'; return renderSheet(); }
  const ed = ED; ed.reading = true; ed.readErr = null; ed.ctl = new AbortController(); renderSheet();
  try {
    const r = await lerIA('reserva', {image:file, text:txt.slice(0, 12000), signal:ed.ctl.signal});
    const set = (k, v) => { if (v !== null && v !== undefined && v !== '') ed[k] = String(v); };
    set('name', r.nome); set('address', r.endereco); set('host', r.anfitriao); set('code', r.codigo); set('wifi', r.acesso);
    if (/^\d{4}-\d{2}-\d{2}$/.test(r.checkin || '')) ed.checkin = r.checkin;
    if (/^\d{4}-\d{2}-\d{2}$/.test(r.checkout || '')) ed.checkout = r.checkout;
    if (/^\d{1,2}:\d{2}$/.test(r.checkin_hora || '')) ed.checkinTime = r.checkin_hora.padStart(5, '0');
    if (/^\d{1,2}:\d{2}$/.test(r.checkout_hora || '')) ed.checkoutTime = r.checkout_hora.padStart(5, '0');
    if (Number(r.hospedes) > 0) ed.guests = String(Math.round(r.hospedes));
    if (Number(r.total) > 0) ed.totalTxt = moneyIn(Math.round(Number(r.total) * 100));
    if (safeUrl(r.link) && !ed.url) ed.url = r.link;
  } catch (e){
    const c = e?.code || e?.name;
    ed.readErr = c === 'cancelled' || c === 'AbortError' ? null : iaErr(c) || 'Não consegui ler a reserva. Confira o texto ou preencha à mão.';
  } finally { ed.reading = false; ed.ctl = null; if (ED === ed) renderSheet(); }
}
async function saveStay(){
  const e = ED; e.saving = true; renderSheet();
  if (e.coverFile){ const p = await uploadPhoto(e.coverFile); if (p) e.photoPath = p; }
  const out = {};
  for (const [k] of STAY_F) if (k !== 'totalTxt' && e[k]) out[k] = String(e[k]).trim().slice(0, 300);
  if (out.guests) out.guests = Number(out.guests) || 0;
  const total = parseMoney(e.totalTxt); if (total) out.total = total;
  if (e.photoPath) out.photoPath = e.photoPath;
  if (out.url && !safeUrl(out.url)) delete out.url;
  const ok = await put('hospedagem', 'atual', out);
  if (ED !== e) return;
  if (ok){ closeSheet(); toast('Hospedagem salva'); } else { e.saving = false; renderSheet(); }
}

/* ----- leitura de cupom ----- */
async function shrink(file, max = 2000){
  try {
    const bmp = await createImageBitmap(file);
    const m = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * m); c.height = Math.round(bmp.height * m);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(b => r(b || file), 'image/jpeg', 0.86));
  } catch { return file; }
}
// valor em reais vindo do Claude: número (29.94) ou texto ("29,94", "R$ 29,94") → centavos
const reais = v => typeof v === 'number' ? (isFinite(v) ? Math.round(v * 100) : 0) : parseMoney(v);
async function readReceipt(){
  if (!ED?.files?.length || !S.ai) return;
  const ed = ED; ed.reading = true; ed.readErr = null; ed.ctl = new AbortController(); renderSheet();
  try {
    // o Claude reduz as imagens para cerca de 1600 px de qualquer jeito: mandar nesse tamanho deixa várias fotos caberem numa leitura
    const images = await Promise.all(ed.files.map(f => shrink(f.file, 1600)));
    const r = await lerIA('cupom', {images, signal:ed.ctl.signal});
    if (r?.tipo === 'outro') throw {code:'nao_cupom'};
    // foto dos produtos (sem cupom): o Claude dá os nomes; o valor fica em branco para a pessoa digitar,
    // a não ser que uma etiqueta de preço apareça na foto
    const produtos = r?.tipo === 'produtos';
    const items = (Array.isArray(r?.itens) ? r.itens : []).map(x => {
      const price = Math.max(0, reais(x?.valor)), q = Math.floor(Number(x?.qtd));
      const it = {id:uid(), name:String(x?.nome || 'Item').slice(0, 80), price, people:ed.people.filter(person)};
      if (q > 1 && q < 1000){ it.qty = q; it.unit = Math.round(price / q); }
      if (!price) it.priceTxt = '';
      return it;
    }).filter(it => produtos ? it.name.trim() : it.price > 0);
    if (!items.length) throw {code:produtos ? 'nao_cupom' : 'no_items'};
    ed.items = items;
    ed.store = produtos ? '' : r.loja ? String(r.loja).slice(0, 60) : '';
    ed.produtos = produtos;
    if (!produtos && reais(r.total) > 0){ ed.total = reais(r.total); ed.totalTxt = moneyIn(ed.total); }
    if (!ed.title) ed.title = produtos ? 'Compras' : r.loja ? 'Mercado · ' + String(r.loja).slice(0, 50) : 'Mercado';
    if (!produtos && typeof r.data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.data)) ed.date = r.data;
  } catch (e){
    const c = e?.code || e?.name;
    ed.readErr = c === 'cancelled' || c === 'AbortError' ? null
      : c === 'nao_cupom' ? 'Essa foto não parece um cupom nem os produtos comprados. Tente outra foto ou lance os itens à mão.'
      : c === 'no_items' || c === 'invalid_json' ? 'Não consegui ler os itens. Tente uma foto mais nítida e reta, ou lance à mão.'
      : iaErr(c) || 'A leitura falhou. Tente de novo.';
  } finally {
    ed.reading = false; ed.ctl = null;
    if (ED === ed){
      renderSheet();
      // produtos sem preço: já deixa o cursor no primeiro valor a preencher
      const i = ed.produtos ? ed.items.findIndex(it => !(it.price > 0)) : -1;
      if (i >= 0) document.getElementById('it-p-' + i)?.focus();
    }
  }
}
async function saveExpenseSheet(){
  const e = ED;
  if (e.mode === 'itens'){
    // linha totalmente vazia (sem nome e sem valor) sai; item com nome e sem valor precisa do valor
    e.items = e.items.filter(it => (it.name || '').trim() || it.price > 0);
    const i = e.items.findIndex(it => !(it.price > 0));
    if (i >= 0){
      e.saveErr = `Preencha o valor de "${(e.items[i].name || 'Item').trim()}" ou remova o item.`;
      renderSheet(); document.getElementById('it-p-' + i)?.focus(); return;
    }
  }
  const total = edTotal(), ps = e.people.filter(person);
  if (!(total > 0)){ e.saveErr = 'Informe o valor.'; return renderSheet(); }
  if (!ps.length){ e.saveErr = 'Escolha quem participa.'; return renderSheet(); }
  e.saving = true; e.saveErr = null; renderSheet();
  for (const f of e.files || []){ if (f.path) continue; const p = await uploadPhoto(f.file); if (p){ f.path = p; e.receiptPaths.push(p); } }
  e.files = (e.files || []).filter(f => !f.path);
  e.receiptPath = e.receiptPaths[0];
  const out = {
    title:(e.title || '').trim() || (e.mode === 'itens' ? 'Mercado' : 'Despesa'), total, payer:e.payer, date:e.date || today(),
    mode:e.mode, by:e.by || 'pessoa', people:ps, createdAt:e.createdAt || Date.now(),
  };
  if (e.mode === 'itens') out.items = e.items.map(it => {
    const o = {id:it.id, name:it.name || 'Item', price:it.price || 0, people:it.people};
    if (itemQty(it) > 1){ o.qty = itemQty(it); o.unit = itemUnit(it); }
    return o;
  });
  if (e.receiptPath) out.receiptPath = e.receiptPath;
  if (e.receiptPaths.length > 1) out.receiptPaths = e.receiptPaths;
  if (e.store) out.store = e.store;
  if (e.stay) out.stay = true;
  const ok = await put('despesas', e.id, out);
  if (ED !== e) return;
  if (!ok){ e.saving = false; return renderSheet(); }
  for (const lid of e.fromList || []){
    const li = data().list.find(x => x.id === lid);
    if (li) await put('mercado', lid, {...strip(li), expenseId:e.id});
  }
  closeSheet(); toast(e.isNew ? 'Despesa lançada' : 'Despesa atualizada');
}

/* ---------- tooltip com o nome ---------- */
const tip = document.getElementById('tip');
function hideTip(){ tip.hidden = true; }
document.addEventListener('mouseover', ev => {
  const el = ev.target.closest?.('[data-tip]');
  if (!el){ hideTip(); return; }
  const r = el.getBoundingClientRect();
  tip.textContent = el.dataset.tip; tip.hidden = false;
  const w = tip.offsetWidth / 2;
  tip.style.left = Math.min(window.innerWidth - w - 6, Math.max(w + 6, r.left + r.width / 2)) + 'px';
  tip.style.top = Math.max(tip.offsetHeight + 4, r.top - 6) + 'px';
});
document.addEventListener('scroll', hideTip, true);

/* ---------- eventos ---------- */
document.addEventListener('click', async ev => {
  const el = ev.target.closest('[data-a]'); if (!el) return;
  const a = el.dataset.a, d = data();
  if (a === 'backdrop'){ if (ev.target === el) closeSheet(); return; }
  switch (a){
    case 'copy': copy(el.dataset.t, el.dataset.w || 'Texto'); break;
    case 'tab': S.tab = el.dataset.v; render(); window.scrollTo(0, 0); break;
    case 'settle-by': S.settleBy = el.dataset.v; render(); break;
    case 'settle-view': S.settleView = el.dataset.v; render(); break;
    case 'set-me': setMe(el.dataset.id); break;
    case 'profile': openProfile(me()); break;
    case 'edit-profile': openProfile(el.dataset.id); break;
    case 'pf-color': ED.cor = +el.dataset.v; renderSheet(); break;
    case 'pf-photo': document.getElementById('pf-file')?.click(); break;
    case 'pf-nophoto': ED.foto = null; ED.file = null; if (ED.fileUrl) URL.revokeObjectURL(ED.fileUrl); ED.fileUrl = null; renderSheet(); break;
    case 'pf-save': saveProfile(); break;
    case 'pf-obs-add': {
      const v = el.dataset.v, cur = ED.obs.trim();
      if (!cur.toLowerCase().includes(v.toLowerCase())) ED.obs = (cur ? cur + ', ' : '') + v;
      renderSheet(); break;
    }
    case 'pf-switch': closeSheet(); setMe(null); break;
    case 'demo': S.demo = demoData(); S.me = null; S.tab = 'inicio'; render(); window.scrollTo(0, 0); break;
    case 'exit-demo': S.demo = null; S.me = null; S.tab = 'inicio'; render(); break;
    case 'new-exp': openExpense(); break;
    case 'edit-exp': openExpense(el.dataset.id); break;
    case 'pay': {
      const by = S.settleBy === 'casal' && couples().length ? 'casal' : 'pessoa';
      const list = S.settleView !== 'menos' ? pairs(by) : simplified(by);
      const t = list[+el.dataset.i]; if (!t) return;
      openPay(unitRep(t.debtor), unitPix(t.creditor)?.id || unitRep(t.creditor), t.amount); break;
    }
    case 'pay-save': {
      const e = ED; if (e.saving) return;
      const amt = parseMoney(ED.amountTxt);
      if (!(amt > 0)){ ED.err = 'Informe o valor.'; return renderSheet(); }
      if (ED.from === ED.to){ ED.err = 'Escolha duas pessoas diferentes.'; return renderSheet(); }
      const p = {from:ED.from, to:ED.to, amount:amt, date:ED.date || today()};
      e.saving = true; e.err = null; renderSheet();
      const ok = await put('pagamentos', uid(), p);
      if (ok) toast(`Pagamento de ${fmt(amt)} registrado`);
      if (ED !== e) return;
      if (ok) closeSheet(); else { e.saving = false; renderSheet(); }
      break;
    }
    case 'unpay': await del('pagamentos', el.dataset.id); break;

    /* mercado */
    case 'li-add': {
      const tx = document.getElementById('m-text'), q = document.getElementById('m-qty'), by = document.getElementById('m-by');
      const text = tx.value.trim(), qty = q.value.trim(); if (!text) { tx.focus(); return; }
      const quem = by.value;
      tx.value = ''; q.value = ''; by.value = valorInicial(by);
      await put('mercado', uid(), {text:text.slice(0, 80), qty:qty.slice(0, 30), by:quem, done:false, createdAt:Date.now()});
      document.getElementById('m-text')?.focus(); break;
    }
    case 'li-toggle': {   // desmarcar um item já lançado devolve ele para a lista, sem ligação com a despesa antiga
      const li = d.list.find(x => x.id === el.dataset.id); if (!li) break;
      const {expenseId, ...o} = strip(li);
      await put('mercado', li.id, {...o, done:!li.done}); break;
    }
    case 'li-rm': await del('mercado', el.dataset.id); break;
    case 'li-clear': for (const li of d.list.filter(x => x.done && x.expenseId)) await del('mercado', li.id); break;
    case 'li-launch': {
      const done = d.list.filter(x => x.done && !x.expenseId);
      openExpense(null, {mode:'itens', title:'Mercado', fromList:done.map(x => x.id),
        items:done.map(x => { const q = /^\d{1,3}$/.test(String(x.qty || '').trim()) ? +x.qty : 0;
          return {id:uid(), name:x.text + (x.qty && !(q > 1) ? ' · ' + x.qty : ''), price:0, ...(q > 1 ? {qty:q, unit:0} : {}), people:people().map(p => p.id)}; })});
      break;
    }

    /* turma */
    case 'add-person': {
      const inp = document.getElementById('t-newp'), n = inp.value.trim(); if (!n) return;
      const t = clone(d.trip), c = Math.max(-1, ...t.people.map(p => p.c ?? 0)) + 1;
      t.people.push({id:uid(), name:n.slice(0, 40), c}); inp.value = '';
      await saveTrip(t); break;
    }
    case 'rm-person': {
      const t = clone(d.trip), id = el.dataset.id;
      t.people = t.people.filter(p => p.id !== id);
      t.groups = (t.groups || []).map(g => ({...g, members:g.members.filter(m => m !== id)})).filter(g => g.members.length >= 2);
      t.circles = (t.circles || []).map(g => ({...g, members:g.members.filter(m => m !== id)})).filter(g => g.members.length >= 1);
      await saveTrip(t); break;
    }
    case 'nc-toggle': { const id = el.dataset.id, s = S.newCouple || []; S.newCouple = s.includes(id) ? s.filter(x => x !== id) : [...s, id]; render(); break; }
    case 'add-couple': {
      const m = (S.newCouple || []).filter(id => person(id) && !groupOf(id));
      if (m.length < 2){ toast('Escolha as duas pessoas do casal.'); return; }
      const t = clone(d.trip); t.groups = t.groups || []; t.groups.push({id:uid(), name:'', members:m});
      S.newCouple = []; await saveTrip(t); break;
    }
    case 'rm-couple': { const t = clone(d.trip); t.groups = (t.groups || []).filter(g => g.id !== el.dataset.id); await saveTrip(t); break; }
    case 'ncr-toggle': { const id = el.dataset.id, s = S.newCircle || []; S.newCircle = s.includes(id) ? s.filter(x => x !== id) : [...s, id]; render(); break; }
    case 'add-circle': {
      const inp = document.getElementById('t-cname'), m = (S.newCircle || []).filter(person), name = inp.value.trim();
      if (m.length < 2){ toast('Escolha pelo menos duas pessoas.'); return; }
      if (!name){ toast('Dê um nome ao grupo.'); inp.focus(); return; }
      const t = clone(d.trip); t.circles = t.circles || []; t.circles.push({id:uid(), name:name.slice(0, 40), members:m});
      S.newCircle = []; inp.value = ''; await saveTrip(t); break;
    }
    case 'rm-circle': { const t = clone(d.trip); t.circles = (t.circles || []).filter(g => g.id !== el.dataset.id); await saveTrip(t); break; }

    /* hospedagem */
    case 'stay-edit': openStay(); break;
    case 'stay-expense': {
      const s = d.stay;
      openExpense(null, {title:'Hospedagem · ' + (s.name || 'Airbnb').slice(0, 50), total:s.total, mode:'simples', by:couples().length ? 'grupo' : 'pessoa', date:s.checkin || today(), stay:true});
      break;
    }
    case 'st-read': readStay(null); break;
    case 'st-pick': document.getElementById('st-file')?.click(); break;
    case 'st-cover': document.getElementById('st-cover')?.click(); break;
    case 'st-save': saveStay(); break;
    case 'st-del': ED.confirmDel = true; renderSheet(); break;
    case 'st-del-no': ED.confirmDel = false; renderSheet(); break;
    case 'st-del-yes': if (await del('hospedagem', 'atual')){ closeSheet(); toast('Hospedagem removida'); } break;

    /* despesa */
    case 'close': closeSheet(); break;
    case 'ed-mode': {
      const t = edTotal(); ED.mode = el.dataset.v;
      if (ED.mode === 'itens') totalAuto(); else if (t !== ED.total){ ED.total = t; ED.totalTxt = moneyIn(t); }
      renderSheet(); break;
    }
    case 'ed-by': ED.by = el.dataset.v; renderSheet(); break;
    case 'ed-set': {
      const set = expSets()[+el.dataset.i] || [];
      ED.people = [...set];
      ED.items.forEach(it => { it.people = it.people.filter(p => set.includes(p)); if (!it.people.length) it.people = [...set]; });
      renderSheet(); break;
    }
    case 'ed-none': ED.people = []; ED.items.forEach(it => it.people = []); renderSheet(); break;
    case 'ed-person': {
      const id = el.dataset.id;
      if (ED.people.includes(id)){ ED.people = ED.people.filter(x => x !== id); ED.items.forEach(it => it.people = it.people.filter(x => x !== id)); }
      else { ED.people.push(id); ED.items.forEach(it => { if (!it.people.includes(id)) it.people.push(id); }); }
      renderSheet(); break;
    }
    case 'ed-pick': document.getElementById('ed-file')?.click(); break;
    case 'ed-read': readReceipt(); break;
    case 'ed-photo-rm': {
      const k = el.dataset.k, i = +k.slice(1);
      if (k[0] === 'p') ED.receiptPaths.splice(i, 1);
      else { URL.revokeObjectURL(ED.files[i].url); ED.files.splice(i, 1); }
      renderSheet(); break;
    }
    case 'ed-stop': ED.ctl?.abort(); break;
    case 'it-add': ED.items.push({id:uid(), name:'', price:0, people:ED.people.filter(person)}); renderSheet(); document.getElementById('it-n-' + (ED.items.length - 1))?.focus(); break;
    case 'it-rm': ED.items.splice(+el.dataset.i, 1); renderSheet(); break;
    case 'it-person': {
      const it = ED.items[+el.dataset.i], id = el.dataset.id;
      if (it.people.includes(id)){ if (it.people.length === 1){ toast('Cada item precisa de pelo menos uma pessoa.'); return; } it.people = it.people.filter(x => x !== id); }
      else it.people.push(id);
      renderSheet(); break;
    }
    case 'ed-save': saveExpenseSheet(); break;
    case 'ed-del': ED.confirmDel = true; renderSheet(); break;
    case 'ed-del-no': ED.confirmDel = false; renderSheet(); break;
    case 'ed-del-yes': { const id = ED.id; if (await del('despesas', id)){ closeSheet(); toast('Despesa apagada'); } break; }
  }
});

document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.id === "j-code"){   // formata como XXXXX-XXXXX enquanto digita
    const c = t.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
    t.value = c.length > 5 ? c.slice(0, 5) + "-" + c.slice(5) : c;
    return;
  }
  if (!ED) return;
  if (ED.kind === 'exp'){
    if (t.id === 'ed-title') ED.title = t.value;
    else if (t.id === 'ed-total'){ ED.totalTxt = t.value; ED.total = parseMoney(t.value); refreshPreview(); }
    else if (t.dataset.f === 'name') ED.items[+t.dataset.i].name = t.value;
    else if (t.dataset.f === 'price'){ const it = ED.items[+t.dataset.i]; it.priceTxt = t.value; it.unit = parseMoney(t.value); it.price = it.unit * itemQty(it); refreshItem(+t.dataset.i); }
    else if (t.dataset.f === 'qty'){
      const it = ED.items[+t.dataset.i], unit = itemUnit(it);
      t.value = t.value.replace(/\D/g, '').slice(0, 3); it.qtyTxt = t.value;
      it.qty = Math.max(1, +t.value || 1); it.unit = unit; it.price = unit * it.qty; refreshItem(+t.dataset.i);
    }
  } else if (ED.kind === 'pay'){
    if (t.id === 'pay-amount') ED.amountTxt = t.value;
  } else if (ED.kind === 'stay'){
    if (t.id === 'st-paste') ED.paste = t.value;
    else if (t.dataset.st) ED[t.dataset.st] = t.value;
  } else if (ED.kind === 'perfil'){
    if (t.id === 'pf-apelido') ED.apelido = t.value;
    else if (t.id === 'pf-pix') ED.pix = t.value;
    else if (t.id === 'pf-obs') ED.obs = t.value;
  }
});
document.addEventListener('change', async ev => {
  const t = ev.target;
  if (ED?.kind === 'perfil'){
    if (t.id === 'pf-file' && t.files?.[0]){
      const f = await shrink(t.files[0], 600);
      if (ED.fileUrl) URL.revokeObjectURL(ED.fileUrl);
      ED.file = f; ED.fileUrl = URL.createObjectURL(f); renderSheet();
    }
    return;
  }
  if (ED?.kind === 'exp'){
    if (t.id === 'ed-payer'){ ED.payer = t.value; refreshPreview(); }
    else if (t.id === 'ed-date') ED.date = t.value;
    else if (t.id === 'ed-file' && t.files?.length){
      const ed = ED, first = !ed.files.length && !ed.receiptPaths.length;
      const room = MAX_FOTOS_CUPOM - ed.files.length - ed.receiptPaths.length;
      const picked = [...t.files]; t.value = '';
      if (picked.length > room) toast(`Cabem até ${MAX_FOTOS_CUPOM} fotos por cupom.`);
      for (const raw of picked.slice(0, Math.max(0, room))){ const f = await shrink(raw); ed.files.push({file:f, url:URL.createObjectURL(f)}); }
      if (ED !== ed) return;
      ed.readErr = null; renderSheet();
      if (S.ai && first) readReceipt();   // na primeira foto já lê; ao juntar mais partes, "Ler de novo" lê todas
    }
    return;
  }
  if (ED?.kind === 'pay'){
    if (t.id === 'pay-from') ED.from = t.value;
    else if (t.id === 'pay-to'){ ED.to = t.value; renderSheet(); }
    else if (t.id === 'pay-date') ED.date = t.value;
    return;
  }
  if (ED?.kind === 'stay'){
    if (t.id === 'st-file' && t.files?.[0]) readStay(await shrink(t.files[0]));
    else if (t.id === 'st-cover' && t.files?.[0]){
      const f = await shrink(t.files[0]);
      if (ED.coverUrl) URL.revokeObjectURL(ED.coverUrl);
      ED.coverFile = f; ED.coverUrl = URL.createObjectURL(f); renderSheet();
    }
    return;
  }
  if (t.id === 't-name'){ const v = t.value.trim(); if (v && v !== data().trip.name){ const tr = clone(data().trip); tr.name = v.slice(0, 60); await saveTrip(tr); } }
});
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape' && ED) closeSheet();
  if (ev.key === 'Enter'){
    const id = ev.target.id;
    if (id === 't-newp') document.querySelector('[data-a="add-person"]')?.click();
    if (id === 'm-text' || id === 'm-qty') document.querySelector('[data-a="li-add"]')?.click();
    if (id === 't-cname') document.querySelector('[data-a="add-circle"]')?.click();
    if (ev.target.dataset?.pix) ev.target.blur();
  }
});
