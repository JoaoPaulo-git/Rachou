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
  const n = parseFloat(s);
  return isFinite(n) ? Math.round(n * 100) : 0;
}
function today(){ const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
const dt = iso => new Date(iso + 'T12:00:00');
const fmtDay = iso => iso ? dt(iso).toLocaleDateString('pt-BR', {weekday:'short', day:'2-digit', month:'short'}) : 'Sem data';
const fmtShort = iso => iso ? dt(iso).toLocaleDateString('pt-BR', {day:'2-digit', month:'short'}) : '';
const daysBetween = (a, b) => Math.round((dt(b) - dt(a)) / 86400000);
const nice = s => String(s || '').replace(/(^|\s)(\p{Ll})/gu, (m, a, b) => a + b.toUpperCase());
const initials = name => { const w = String(name || '?').trim().split(/\s+/); return ((w[0]?.[0] || '?') + (w[1]?.[0] || '')).toUpperCase(); };
const safeUrl = u => /^https:\/\/[^\s"'<>]+$/i.test(String(u || '').trim()) ? String(u).trim() : null;
const LS = {get(k){ try { return localStorage.getItem(k); } catch { return null; } }, set(k, v){ try { localStorage.setItem(k, v); } catch {} }};

/* ---------- estado ---------- */
const QS = new URLSearchParams(location.search);
const TRIP_ID = QS.get('v');
const S = {
  ready:false, slow:false, sb:null, ai:false, tripId:/^[A-Za-z0-9]{16,40}$/.test(TRIP_ID || '') ? TRIP_ID : null,
  trip:null, expenses:[], payments:[], list:[], stay:null, perfis:{},
  demo:null, tab:'inicio', settleBy:'pessoa', settleView:'detalhe', me:null,
};
S.me = S.tripId ? LS.get('rachou-me-' + S.tripId) : null;
S.joinCode = (QS.get('codigo') || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 20) || null;
const adminKey = () => LS.get('rachou-admin') || '';
const isAdmin = () => !!adminKey() && !S.demo;
const IMG_TYPES = 'image/jpeg,image/png,image/webp';
const photoUrl = path => path && S.sb ? S.sb.storage.from('fotos').getPublicUrl(path).data.publicUrl : null;
const recentTrips = () => { try { return JSON.parse(LS.get('rachou-viagens') || '[]'); } catch { return []; } };
function rememberTrip(id, name){
  const list = recentTrips().filter(t => t.id !== id);
  list.unshift({id, name:name || 'Viagem', at:Date.now()});
  LS.set('rachou-viagens', JSON.stringify(list.slice(0, 20)));
}
let ED = null;           // folha aberta: {kind:'exp'|'pay'|'stay', ...}
const data = () => S.demo || S;

/* ---------- pessoas, casais, grupos ---------- */
const people = () => data().trip?.people || [];
const couples = () => data().trip?.groups || [];      // casais/núcleos (dividem "por casal")
const circles = () => data().trip?.circles || [];     // grupos de amigos (atalho de seleção)
const person = id => people().find(p => p.id === id);
const prof = id => data().perfis?.[id] || {};                  // perfil que a própria pessoa personaliza
const pname = id => nice(prof(id).apelido || person(id)?.name) || 'Alguém';
const pixOf = id => prof(id).pix || person(id)?.pix || '';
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
// A viagem (nome, pessoas, casais, grupos) e a hospedagem só o dono grava, com a chave de dono.
const ADMIN_COLS = ['viagem', 'hospedagem'];
async function write(rpc, args, localFn){
  localFn(); render();
  if (S.demo || !S.sb || !S.tripId) return true;
  const {data:res, error} = await S.sb.rpc(rpc, {p_trip:S.tripId, ...args});
  if (error || res === false){
    toast(res === false ? 'Só o dono da viagem pode mudar isso.' : 'Não foi possível salvar. Confira a conexão e tente de novo.');
    await loadAll(); return false;
  }
  ping();
  return true;
}
function put(col, id, body){
  const admin = ADMIN_COLS.includes(col);
  return write(admin ? 'rachou_put_admin' : 'rachou_put', {...(admin ? {p_key:adminKey()} : {}), p_col:col, p_id:id, p_data:body}, () => {
    const d = data();
    if (SINGLE[col]) d[SINGLE[col]] = body;
    else if (col === 'perfis') d.perfis = {...d.perfis, [id]:body};
    else { const arr = d[KEY[col]], i = arr.findIndex(x => x.id === id), v = {id, ...body}; if (i >= 0) arr[i] = v; else arr.push(v); }
  });
}
function del(col, id){
  const admin = ADMIN_COLS.includes(col);
  return write(admin ? 'rachou_del_admin' : 'rachou_del', {...(admin ? {p_key:adminKey()} : {}), p_col:col, p_id:id}, () => {
    const d = data();
    if (SINGLE[col]) d[SINGLE[col]] = null; else d[KEY[col]] = d[KEY[col]].filter(x => x.id !== id);
  });
}
async function loadAll(){
  if (!S.sb || !S.tripId) return;
  const {data:rows, error} = await S.sb.rpc('rachou_list', {p_trip:S.tripId});
  if (error){ S.err = error.message; S.ready = true; render(); return; }
  const by = c => rows.filter(r => r.col === c).map(r => ({id:r.id, ...r.data}));
  S.trip = rows.find(r => r.col === 'viagem')?.data || null;
  S.stay = rows.find(r => r.col === 'hospedagem')?.data || null;
  S.expenses = by('despesas'); S.payments = by('pagamentos'); S.list = by('mercado');
  S.perfis = Object.fromEntries(by('perfis').map(({id, ...p}) => [id, p]));
  S.ready = true; S.slow = false;
  if (S.trip) rememberTrip(S.tripId, S.trip.name);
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
async function lerIA(kind, {image, text, signal}){
  const body = {trip:S.tripId || 'demo', kind, text:text || undefined};
  if (image) body.image = {media_type:image.type || 'image/jpeg', data:await blobToB64(image)};
  const r = await fetch('/api/ler', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(body), signal});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw {code:j.error || 'falhou'};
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
  ok:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
};

/* ---------- render ---------- */
function render(){
  sharesCache.clear();
  const app = document.getElementById('app');
  const ae = document.activeElement, keep = ae && app.contains(ae) && ae.id ? {id:ae.id, v:ae.value, s:ae.selectionStart, e:ae.selectionEnd} : null;
  app.innerHTML = view();
  renderNav();
  if (keep){ const el = document.getElementById(keep.id); if (el){ el.value = keep.v; el.focus(); try { el.setSelectionRange(keep.s, keep.e); } catch {} } }
  hideTip();
}
function renderNav(){
  const nav = document.getElementById('nav');
  if (!data().trip){ nav.innerHTML = ''; return; }
  const pend = data().list.filter(x => !x.done).length;
  const tabs = [['inicio','Início'],['contas','Contas'],['acertos','Acertos'],['mercado','Mercado'],['turma','Turma']];
  nav.innerHTML = `<nav class="bnav" aria-label="Seções"><div class="in">${tabs.map(([k, l]) =>
    `<button data-a="tab" data-v="${k}" ${S.tab === k ? 'aria-current="page"' : ''}>${I[k]}${l}${k === 'mercado' && pend ? `<span class="badge">${pend}</span>` : ''}</button>`).join('')}</div></nav>
    ${S.tab === 'inicio' || S.tab === 'contas' ? `<button class="fab" data-a="new-exp"><b>+</b> Nova despesa</button>` : ''}`;
}

function view(){
  if (!S.ready && !S.demo)
    return `<div class="top"><h1 class="brand big">Rachou</h1></div><div class="empty">${S.slow ? 'Não consegui carregar os dados ainda. Verifique sua conexão; a página continua tentando.' : 'Carregando a conta da viagem…'}</div>`;
  const d = data();
  if (!d.trip) return welcome();
  return `
  <div class="top"><div><a class="brand" href="/" style="text-decoration:none">Rachou</a><h1>${esc(nice(d.trip.name) || 'Viagem')}</h1></div>
    <div class="topacts">${isAdmin() ? `<button class="btn sm soft" data-a="invite">Compartilhar código</button>` : ''}
    ${me() ? `<button class="mebtn" data-a="profile" aria-label="Meu perfil">${av(me())}<span>${esc(pname(me()))}</span></button>`
      : `<label class="me">Quem é você?<select id="me-sel"><option value="">escolher</option>${people().map(p => `<option value="${esc(p.id)}">${esc(pname(p.id))}</option>`).join('')}</select></label>`}</div></div>
  ${S.demo ? `<div class="banner"><span>Isto é um exemplo. Mexa à vontade: nada aqui é salvo.</span><button data-a="exit-demo">Sair do exemplo</button></div>` : ''}
  ${!S.demo && !S.sb ? `<div class="banner"><span>O Supabase não está configurado: os dados somem ao fechar a página. Veja o README.</span></div>` : ''}
  ${({inicio, contas, acertos, mercado, turma})[S.tab]()}`;
}

// Página inicial: só entra quem tem o código da viagem (o dono cria a viagem e manda o código).
function welcome(){
  const recent = recentTrips().filter(t => t.id !== S.tripId);
  return `
  <div class="welcome">
    <div class="brand">Rachou</div>
    ${S.tripId && S.ready ? `<div class="banner"><span>Esse link de viagem não vale mais. Peça o código para quem organizou a viagem.</span></div>` : ''}
    <div class="card stack joincard">
      <h2>Entrar na viagem</h2>
      <p class="muted" style="margin:0">Digite o código que o organizador te mandou.</p>
      <input class="in mono codein" id="j-code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="11"
        placeholder="XXXXX-XXXXX" aria-label="Código da viagem" value="${esc(S.joinCode || '')}">
      ${S.joinErr ? `<span class="err">${esc(S.joinErr)}</span>` : ''}
      <button class="btn primary" data-a="join" ${S.joining ? 'disabled' : ''}>${S.joining ? 'Procurando…' : 'Entrar'}</button>
    </div>
    ${recent.length ? `<div class="stack"><div class="eyebrow">Suas viagens neste aparelho</div><div class="trips">${recent.map(t =>
      `<a href="?v=${encodeURIComponent(t.id)}"><span>${esc(nice(t.name))}</span><span class="muted small">abrir →</span></a>`).join('')}</div></div>` : ''}
    <div class="row">
      <button class="link fit" data-a="demo" style="font-size:13px">Ver um exemplo do app</button>
      ${S.sb ? `<button class="link fit" data-a="owner-open" style="font-size:13px;color:var(--muted)">Sou o organizador</button>` : ''}
    </div>
    ${S.sb && S.ownerOpen ? ownerPanel() : ''}
  </div>`;
}
function ownerPanel(){
  if (!adminKey()) return `<div class="card stack">
    <h3 style="font-size:18px">Área do organizador</h3>
    <label class="f">Chave de dono<input class="in mono" id="a-key" type="password" autocomplete="off" spellcheck="false" placeholder="XXXXXXXX-XXXXXXXX-XXXXXXXX"></label>
    <div class="row"><button class="btn primary fit" data-a="owner-login">Entrar</button><button class="btn ghost fit" data-a="owner-close">Fechar</button></div>
    <span class="note">A chave fica guardada só neste aparelho.</span></div>`;
  return `<div class="card stack">
    <h3 style="font-size:18px">Nova viagem</h3>
    <label class="f">Nome da viagem<input class="in" id="w-name" placeholder="Ex.: Praia fim de ano"></label>
    <label class="f">Quem vai (um nome por linha ou separados por vírgula)<textarea class="in" id="w-people" rows="4" placeholder="João&#10;Brenda&#10;Lucas"></textarea></label>
    <div class="row"><button class="btn primary fit" data-a="create-trip">Criar viagem</button></div>
  </div>
  <div class="card stack">
    <h3 style="font-size:18px">Suas viagens</h3>
    ${(S.adminTrips || []).length ? `<div>${S.adminTrips.map(t => `<div class="xfer">
      <div class="names" style="flex-direction:column;align-items:flex-start;gap:2px"><span class="t">${esc(nice(t.name) || 'Viagem')}</span><code class="mono small">${esc(fmtCode(t.join_code))}</code></div>
      <a class="btn sm" href="?v=${encodeURIComponent(t.trip_id)}">Abrir</a>
      <button class="btn sm soft" data-a="share-code" data-trip="${esc(t.trip_id)}">Enviar código</button>
      <button class="btn sm ghost" data-a="new-code" data-trip="${esc(t.trip_id)}">Trocar código</button></div>`).join('')}</div>`
      : `<span class="muted">Nenhuma viagem ainda.</span>`}
    <span class="note">"Trocar código" faz o código antigo parar de funcionar. Quem já entrou continua dentro.</span>
    <div class="row"><button class="btn ghost fit" data-a="owner-close">Fechar</button><button class="btn ghost fit" data-a="owner-logout" style="color:var(--neg)">Sair deste aparelho</button></div>
  </div>`;
}
const fmtCode = c => c && c.length === 10 ? c.slice(0, 5) + '-' + c.slice(5) : (c || '');
async function loadAdminTrips(){
  if (!S.sb || !adminKey()) return;
  const {data:rows} = await S.sb.rpc('rachou_admin_trips', {p_key:adminKey()});
  S.adminTrips = rows || []; render();
}
function shareCode(tripId){
  const t = (S.adminTrips || []).find(x => x.trip_id === tripId);
  if (!t){ toast('Abra a área do organizador e tente de novo.'); return; }
  const code = fmtCode(t.join_code), url = location.origin + '/?codigo=' + code;
  const text = `Entra na viagem "${nice(t.name)}" no Rachou. Código: ${code}`;
  if (navigator.share) navigator.share({title:'Rachou · ' + nice(t.name), text, url}).catch(() => {});
  else copy(text + '\n' + url, 'Código da viagem');
}
async function joinTrip(raw){
  const code = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  S.joinCode = fmtCode(code) || code;   // mantém o que a pessoa digitou se der erro
  if (code.length !== 10){ S.joinErr = 'O código tem 10 letras e números, no formato XXXXX-XXXXX.'; render(); return; }
  if (!S.sb){ S.joinErr = 'O app não está conectado ao banco de dados.'; render(); return; }
  S.joining = true; S.joinErr = null; render();
  const {data:trip, error} = await S.sb.rpc('rachou_join', {p_code:code});
  S.joining = false;
  if (error || !trip){ S.joinErr = 'Código não encontrado. Confira com quem te mandou.'; render(); return; }
  if (trip === 'bloqueado'){ S.joinErr = 'Muitas tentativas erradas. Espere 15 minutos e tente de novo.'; render(); return; }
  S.tripId = trip; S.joinCode = null; S.ready = false; S.tab = 'inicio';
  S.me = LS.get('rachou-me-' + trip);
  history.replaceState(null, '', '?v=' + trip);
  render(); await loadAll(); listen();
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
  const s = data().stay, adm = isAdmin() || S.demo;
  if (!s) return adm ? `<div class="staynew"><div class="eyebrow">Hospedagem</div><b style="font-size:17px">Onde vocês vão ficar?</b>
    <span class="muted small">Coloque o link do Airbnb, datas, endereço, check-in e valor. Todo mundo da viagem vê aqui.</span>
    <div><button class="btn primary" data-a="stay-edit">Adicionar hospedagem</button></div></div>`
    : `<div class="staynew"><div class="eyebrow">Hospedagem</div><span class="muted">O organizador ainda não colocou a hospedagem.</span></div>`;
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
        ${adm ? `<button class="btn ghost fit" data-a="stay-edit">Editar</button>` : ""}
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
let lastPairs = [];

/* ----- Mercado ----- */
function mercado(){
  const L = data().list.slice().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  const pend = L.filter(x => !x.done), done = L.filter(x => x.done && !x.expenseId), launched = L.filter(x => x.expenseId);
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
// Perfil: cada um edita o seu. Pessoas, casais, grupos e nome da viagem: só o organizador.
function turma(){
  const t = data().trip, used = usedIds(), adm = isAdmin() || S.demo, m = me();
  const free = t.people.filter(p => !groupOf(p.id));
  return `
  <div class="section"><header><h2>Seu perfil</h2></header>
    ${m ? `<div class="card profhead">${av(m, 'l')}
        <div style="flex:1;min-width:0"><b>${esc(pname(m))}</b>${prof(m).obs ? `<div class="obs">${esc(prof(m).obs)}</div>` : ''}
          <div class="muted small">${pixOf(m) ? 'Chave Pix cadastrada' : 'Sem chave Pix ainda'}</div></div>
        <button class="btn soft fit" data-a="profile">Personalizar</button></div>`
      : `<div class="card stack"><b>Quem é você nesta viagem?</b>
        <div class="chips">${t.people.map(p => `<button class="chip" data-a="set-me" data-id="${esc(p.id)}">${av(p.id, 's')}${esc(pname(p.id))}</button>`).join('')}</div></div>`}
  </div>

  ${adm ? `<div class="section"><header><h2>Viagem</h2></header>
    <div class="card stack"><label class="f">Nome<input class="in" id="t-name" value="${esc(t.name)}"></label>
      <button class="btn soft" data-a="stay-edit" style="align-self:flex-start">${data().stay ? 'Editar hospedagem' : 'Adicionar hospedagem'}</button></div></div>` : ''}

  <div class="section"><header><h2>Pessoas</h2><span class="muted small">${t.people.length}</span></header>
    <div class="card">
      ${t.people.map(p => `<div class="prow">${av(p.id)}
        <span class="nm">${esc(pname(p.id))}${groupOf(p.id) ? ` <small>· ${esc(groupName(groupOf(p.id)))}</small>` : ''}${prof(p.id).obs ? `<div class="obs">${esc(prof(p.id).obs)}</div>` : ''}</span>
        <span class="row" style="gap:4px;flex:0 0 auto">${pixOf(p.id) ? `<button class="btn sm ghost fit" data-a="copy" data-t="${esc(pixOf(p.id))}" data-w="Chave Pix de ${esc(pname(p.id))}">Copiar Pix</button>` : ''}
          ${adm ? `<button class="btn sm ghost fit" data-a="rm-person" data-id="${esc(p.id)}" ${used.has(p.id) ? 'disabled data-tip="Está em alguma despesa"' : ''}>Remover</button>` : ''}</span>
      </div>`).join('')}
      ${adm ? `<div class="row" style="margin-top:10px"><input class="in" id="t-newp" placeholder="Nome"><button class="btn fit" data-a="add-person">Adicionar pessoa</button></div>` : ''}
    </div>
    <p class="muted small" style="margin:0">Cada um cadastra a própria chave Pix em "Personalizar". Ela fica visível para quem está na viagem.</p></div>

  <div class="section"><header><h2>Casais</h2></header>
    <p class="muted small" style="margin:0">O casal conta como uma cota quando a despesa é dividida "por casal" (ex.: um quarto), e pode acertar as contas junto.</p>
    <div class="card">
      ${couples().map(g => `<div class="grow"><span class="avs">${g.members.map(m => av(m)).join('')}</span><span class="nm">${esc(groupName(g))}</span>
        ${adm ? `<button class="btn sm ghost" data-a="rm-couple" data-id="${esc(g.id)}">Desfazer</button>` : ''}</div>`).join('') || `<p class="muted" style="margin:0 0 6px">Nenhum casal ainda.</p>`}
      ${adm && free.length >= 2 ? `<div class="fl" style="margin-top:12px;padding-top:12px;border-top:1px solid var(--line)">
        <span class="eyebrow">Novo casal</span>
        <div class="chips">${free.map(p => `<button class="chip" aria-pressed="${(S.newCouple || []).includes(p.id)}" data-a="nc-toggle" data-id="${esc(p.id)}">${av(p.id, 's')}${esc(pname(p.id))}</button>`).join('')}</div>
        <button class="btn fit" data-a="add-couple" style="align-self:flex-start">Criar casal</button></div>` : ''}
    </div></div>

  <div class="section"><header><h2>Grupos</h2></header>
    <p class="muted small" style="margin:0">Turmas dentro da turma (ex.: os amigos da faculdade). Na hora de lançar uma despesa, um toque no grupo marca todo mundo dele.</p>
    <div class="card">
      ${circles().map(g => `<div class="grow"><span class="avs">${g.members.filter(person).map(m => av(m)).join('')}</span><span class="nm">${esc(nice(g.name))}</span>
        ${adm ? `<button class="btn sm ghost" data-a="rm-circle" data-id="${esc(g.id)}">Apagar</button>` : ''}</div>`).join('') || `<p class="muted" style="margin:0 0 6px">Nenhum grupo ainda.</p>`}
      ${adm ? `<div class="fl" style="margin-top:12px;padding-top:12px;border-top:1px solid var(--line)">
        <span class="eyebrow">Novo grupo</span>
        <div class="chips">${t.people.map(p => `<button class="chip" aria-pressed="${(S.newCircle || []).includes(p.id)}" data-a="ncr-toggle" data-id="${esc(p.id)}">${av(p.id, 's')}${esc(pname(p.id))}</button>`).join('')}</div>
        <div class="row"><input class="in" id="t-cname" placeholder="Nome do grupo, ex.: Amigos"><button class="btn fit" data-a="add-circle">Criar grupo</button></div>
      </div>` : ''}
    </div></div>
  ${adm ? '' : `<p class="readonly">Pessoas, casais, grupos e hospedagem quem organiza é o dono da viagem.</p>`}`;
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
  if (ED?.coverUrl) URL.revokeObjectURL(ED.coverUrl);
  ED = null; document.getElementById('sheet').innerHTML = ''; hideTip();
}
function renderSheet(first){
  if (!ED) return;
  const host = document.getElementById('sheet');
  const body = host.querySelector('.body'), top = body ? body.scrollTop : 0;
  const ae = document.activeElement, keep = ae && host.contains(ae) && ae.id ? ae.id : null;
  const inner = ED.kind === 'pay' ? paySheet() : ED.kind === 'stay' ? staySheet() : ED.kind === 'perfil' ? profileSheet() : expSheet();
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
  ED.totalTxt = moneyIn(ED.total);
  renderSheet(true);
}
const edTotal = () => ED.mode === 'itens' && !ED.total ? itemsSum(ED) : ED.total;
function expSheet(){
  const ps = people(), inExp = ED.people.filter(person);
  const sets = [['Todos', ps.map(p => p.id)], ...couples().map(g => [groupName(g), g.members]), ...circles().map(g => [nice(g.name), g.members.filter(person)])];
  return `${sheetHead(ED.isNew ? 'Nova despesa' : 'Editar despesa')}
    <div class="body">
      <div class="seg" role="group" aria-label="Tipo de despesa" style="align-self:flex-start">
        <button aria-pressed="${ED.mode === 'simples'}" data-a="ed-mode" data-v="simples">Valor único</button>
        <button aria-pressed="${ED.mode === 'itens'}" data-a="ed-mode" data-v="itens">Itens do cupom</button>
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
      <div class="preview"><div class="eyebrow" style="margin-bottom:4px">Quanto fica pra cada um</div><div id="ed-preview">${previewHtml()}</div></div>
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
  const img = ED.fileUrl || photoUrl(ED.receiptPath);
  const canRead = S.ai;
  const head = img ? `<div class="rh"><img src="${esc(img)}" alt="Foto do cupom fiscal">
      <div class="t">${ED.reading ? `<div class="reading"><span class="dots"><i></i><i></i><i></i></span>Claude está lendo o cupom…</div>`
        : `<div><b>${esc(ED.store || 'Cupom anexado')}</b></div><div class="note">${ED.items.length} itens</div>`}
        ${ED.readErr ? `<div class="err">${esc(ED.readErr)}</div>` : ''}
        <div class="row" style="margin-top:6px;gap:6px">
          ${ED.file && canRead && !ED.reading ? `<button class="btn sm fit" data-a="ed-read">${ED.items.length ? 'Ler de novo' : 'Ler itens'}</button>` : ''}
          ${ED.reading ? `<button class="btn sm fit" data-a="ed-stop">Parar</button>` : ''}
          <button class="btn sm ghost fit" data-a="ed-pick">Trocar foto</button>
        </div></div></div>`
    : `<button class="drop" data-a="ed-pick"><strong>Anexar foto do cupom fiscal</strong>
        <span class="note">${canRead ? 'Claude lê os itens e valores pra você. Depois é só marcar quem consumiu o quê.' : 'A leitura automática não está disponível aqui; a foto fica anexada e você lança os itens abaixo.'}</span></button>`;
  return `<div class="fl">
    <span class="eyebrow">Cupom e itens</span>
    <input type="file" id="ed-file" accept="${IMG_TYPES}" hidden>
    <div class="receipt">
      ${head}
      ${ED.items.map((it, i) => `<div class="it">
        <div class="l1"><input id="it-n-${i}" data-i="${i}" data-f="name" value="${esc(it.name)}" placeholder="Item" aria-label="Nome do item">
          <input id="it-p-${i}" class="pr num" data-i="${i}" data-f="price" inputmode="decimal" value="${esc(it.priceTxt ?? moneyIn(it.price))}" placeholder="0,00" aria-label="Valor do item">
          <button class="rmx" data-a="it-rm" data-i="${i}" aria-label="Remover item">×</button></div>
        <div class="l2">${inExp.map(pid => { const p = person(pid); return `<button class="mini" style="--c:var(--p${colorOf(pid)})" aria-pressed="${it.people.includes(pid)}" data-a="it-person" data-i="${i}" data-id="${esc(pid)}" data-tip="${esc(pname(pid) + (prof(pid).obs ? " · " + prof(pid).obs : ""))}">${esc(initials(pname(pid)))}</button>`; }).join('')}
          ${it.people.length < inExp.length ? `<span class="note">· ${it.people.length} de ${inExp.length}</span>` : ''}</div>
      </div>`).join('')}
      <div class="row" style="margin-top:10px"><button class="btn sm fit" data-a="it-add">+ Item</button></div>
      <div id="ed-sum">${sumHtml()}</div>
    </div>
    ${ED.items.length ? `<p class="note" style="margin:0">Toque nas iniciais para tirar quem não consumiu o item. Cada item é dividido igual entre quem ficou marcado.</p>` : ''}
  </div>`;
}
function sumHtml(){
  if (!ED.items.length) return '';
  const sum = itemsSum(ED), tot = edTotal(), diff = tot - sum;
  return `<div class="sumline num"><span>Soma dos itens</span><span>${fmt(sum)}</span></div>
    ${diff && tot ? `<div class="note">${diff < 0 ? 'Desconto' : 'Diferença'} de ${fmt(Math.abs(diff))} em relação ao total; é dividida na proporção do que cada um consumiu.</div>` : ''}`;
}
function previewHtml(){
  const sh = computeShares({...ED, total:edTotal()});
  if (!Object.keys(sh).length) return `<div class="note">Informe o valor e quem participa.</div>`;
  return people().filter(p => p.id in sh).map(p => `<div class="pr">${av(p.id, 's')}<span class="n">${esc(pname(p.id))}${p.id === ED.payer ? ' <span class="muted">(pagou)</span>' : ''}</span><span class="v num">${fmt(sh[p.id])}</span></div>`).join('');
}
const refreshPreview = () => {
  const el = document.getElementById('ed-preview'); if (el) el.innerHTML = previewHtml();
  const s = document.getElementById('ed-sum'); if (s) s.innerHTML = sumHtml();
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
  ED = {kind:'perfil', id, apelido:p.apelido || '', cor:p.cor ?? person(id).c ?? 0, foto:p.foto || null, pix:p.pix || person(id).pix || '', obs:p.obs || ''};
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
    <footer><span class="sp"></span><button class="btn" data-a="close">Cancelar</button><button class="btn primary" data-a="pay-save">Registrar</button></footer>`;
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
async function readReceipt(){
  if (!ED?.file || !S.ai) return;
  const ed = ED; ed.reading = true; ed.readErr = null; ed.ctl = new AbortController(); renderSheet();
  try {
    const r = await lerIA('cupom', {image:ed.file, signal:ed.ctl.signal});
    const items = (Array.isArray(r?.itens) ? r.itens : []).map(x => ({
      id:uid(), name:String(x?.nome || 'Item').slice(0, 80), price:Math.max(0, Math.round(Number(x?.valor) * 100) || 0), people:ed.people.filter(person),
    })).filter(it => it.price > 0);
    if (!items.length) throw {code:'no_items'};
    ed.items = items;
    if (Number(r.total) > 0){ ed.total = Math.round(Number(r.total) * 100); ed.totalTxt = moneyIn(ed.total); }
    if (r.loja) ed.store = String(r.loja).slice(0, 60);
    if (!ed.title) ed.title = r.loja ? 'Mercado · ' + String(r.loja).slice(0, 50) : 'Mercado';
    if (typeof r.data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.data)) ed.date = r.data;
  } catch (e){
    const c = e?.code || e?.name;
    ed.readErr = c === 'cancelled' || c === 'AbortError' ? null
      : c === 'no_items' || c === 'invalid_json' ? 'Não consegui ler os itens. Tente uma foto mais nítida e reta, ou lance à mão.'
      : iaErr(c) || 'A leitura falhou. Tente de novo.';
  } finally { ed.reading = false; ed.ctl = null; if (ED === ed) renderSheet(); }
}
async function saveExpenseSheet(){
  const e = ED, total = edTotal(), ps = e.people.filter(person);
  if (!(total > 0)){ e.saveErr = 'Informe o valor.'; return renderSheet(); }
  if (!ps.length){ e.saveErr = 'Escolha quem participa.'; return renderSheet(); }
  e.saving = true; e.saveErr = null; renderSheet();
  if (e.file){ const p = await uploadPhoto(e.file); if (p) e.receiptPath = p; }
  const out = {
    title:(e.title || '').trim() || (e.mode === 'itens' ? 'Mercado' : 'Despesa'), total, payer:e.payer, date:e.date || today(),
    mode:e.mode, by:e.by || 'pessoa', people:ps, createdAt:e.createdAt || Date.now(),
  };
  if (e.mode === 'itens') out.items = e.items.map(it => ({id:it.id, name:it.name || 'Item', price:it.price || 0, people:it.people}));
  if (e.receiptPath) out.receiptPath = e.receiptPath;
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
    case 'set-me': S.me = el.dataset.id; LS.set('rachou-me-' + S.tripId, S.me); render(); break;
    case 'invite': shareCode(S.tripId); break;
    case 'share-code': shareCode(el.dataset.trip); break;
    case 'join': joinTrip(document.getElementById('j-code')?.value); break;
    case 'new-code': {
      el.disabled = true;
      const {data:code} = await S.sb.rpc('rachou_admin_new_code', {p_key:adminKey(), p_trip:el.dataset.trip});
      el.disabled = false;
      if (!code){ toast('Não consegui trocar o código.'); return; }
      toast('Código novo: ' + fmtCode(code)); await loadAdminTrips(); break;
    }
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
    case 'pf-switch': {
      S.me = null; LS.set('rachou-me-' + S.tripId, ''); closeSheet(); render(); break;
    }
    case 'demo': S.demo = demoData(); S.tab = 'inicio'; render(); break;
    case 'exit-demo': S.demo = null; S.tab = 'inicio'; render(); break;
    case 'create-trip': {
      const name = document.getElementById('w-name').value.trim() || 'Viagem';
      const names = document.getElementById('w-people').value.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
      if (!names.length){ toast('Escreva pelo menos um nome.'); return; }
      const trip = {name, people:names.map((n, i) => ({id:uid(), name:n.slice(0, 40), c:i})), groups:[], circles:[], createdAt:Date.now()};
      el.disabled = true;
      const {data:rows, error} = await S.sb.rpc('rachou_admin_create_trip', {p_key:adminKey(), p_data:trip});
      el.disabled = false;
      const created = rows?.[0];
      if (error || !created){ toast('Não foi possível criar. Confira a chave de dono (ou espere 15 minutos se errou várias vezes).'); return; }
      rememberTrip(created.trip_id, name);
      await loadAdminTrips();
      toast('Viagem criada. Código: ' + fmtCode(created.join_code));
      break;
    }
    case 'owner-open': S.ownerOpen = true; render(); loadAdminTrips(); break;
    case 'owner-close': S.ownerOpen = false; render(); break;
    case 'owner-login': {
      const k = document.getElementById('a-key').value.trim(); if (!k) return;
      el.disabled = true;
      const {data:ok} = await S.sb.rpc('rachou_is_admin', {p_key:k});
      el.disabled = false;
      if (!ok){ toast('Chave errada (ou muitas tentativas: espere 15 minutos).'); return; }
      LS.set('rachou-admin', k); toast('Pronto, você está como organizador neste aparelho.'); loadAdminTrips();
      break;
    }
    case 'owner-logout': try { localStorage.removeItem('rachou-admin'); } catch {} S.adminTrips = []; render(); break;
    case 'new-exp': openExpense(); break;
    case 'edit-exp': openExpense(el.dataset.id); break;
    case 'pay': {
      const by = S.settleBy === 'casal' && couples().length ? 'casal' : 'pessoa';
      const list = S.settleView !== 'menos' ? pairs(by) : simplified(by);
      const t = list[+el.dataset.i]; if (!t) return;
      openPay(unitRep(t.debtor), unitPix(t.creditor)?.id || unitRep(t.creditor), t.amount); break;
    }
    case 'pay-save': {
      const amt = parseMoney(ED.amountTxt);
      if (!(amt > 0)){ ED.err = 'Informe o valor.'; return renderSheet(); }
      if (ED.from === ED.to){ ED.err = 'Escolha duas pessoas diferentes.'; return renderSheet(); }
      const p = {from:ED.from, to:ED.to, amount:amt, date:ED.date || today()};
      if (await put('pagamentos', uid(), p)){ closeSheet(); toast(`Pagamento de ${fmt(amt)} registrado`); }
      break;
    }
    case 'unpay': await del('pagamentos', el.dataset.id); break;

    /* mercado */
    case 'li-add': {
      const tx = document.getElementById('m-text'), q = document.getElementById('m-qty'), by = document.getElementById('m-by');
      const text = tx.value.trim(), qty = q.value.trim(); if (!text) { tx.focus(); return; }
      tx.value = ''; q.value = '';
      await put('mercado', uid(), {text:text.slice(0, 80), qty:qty.slice(0, 30), by:by.value, done:false, createdAt:Date.now()});
      document.getElementById('m-text')?.focus(); break;
    }
    case 'li-toggle': { const li = d.list.find(x => x.id === el.dataset.id); if (li) await put('mercado', li.id, {...strip(li), done:!li.done}); break; }
    case 'li-rm': await del('mercado', el.dataset.id); break;
    case 'li-clear': for (const li of d.list.filter(x => x.expenseId)) await del('mercado', li.id); break;
    case 'li-launch': {
      const done = d.list.filter(x => x.done && !x.expenseId);
      openExpense(null, {mode:'itens', title:'Mercado', fromList:done.map(x => x.id),
        items:done.map(x => ({id:uid(), name:x.text + (x.qty ? ' · ' + x.qty : ''), price:0, people:people().map(p => p.id)}))});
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
      const m = (S.newCircle || []).filter(person), name = document.getElementById('t-cname').value.trim();
      if (m.length < 2){ toast('Escolha pelo menos duas pessoas.'); return; }
      if (!name){ toast('Dê um nome ao grupo.'); document.getElementById('t-cname').focus(); return; }
      const t = clone(d.trip); t.circles = t.circles || []; t.circles.push({id:uid(), name:name.slice(0, 40), members:m});
      S.newCircle = []; await saveTrip(t); break;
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
    case 'ed-mode': ED.mode = el.dataset.v; renderSheet(); break;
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
    else if (t.dataset.f === 'price'){ const it = ED.items[+t.dataset.i]; it.priceTxt = t.value; it.price = parseMoney(t.value); refreshPreview(); }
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
  if (t.id === 'me-sel'){ S.me = t.value || null; LS.set('rachou-me-' + S.tripId, S.me || ''); render(); return; }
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
    else if (t.id === 'ed-file' && t.files?.[0]){
      const f = await shrink(t.files[0]);
      if (ED.fileUrl) URL.revokeObjectURL(ED.fileUrl);
      ED.file = f; ED.fileUrl = URL.createObjectURL(f); ED.readErr = null;
      renderSheet();
      if (S.ai) readReceipt();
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
    if (id === "j-code") joinTrip(ev.target.value);
    if (ev.target.dataset?.pix) ev.target.blur();
  }
});

/* ---------- inicialização ---------- */
// Escuta o canal da viagem: quando alguém da turma grava algo, todos recarregam.
function listen(){
  if (!S.sb || !S.tripId) return;
  if (channel) S.sb.removeChannel(channel);
  channel = S.sb.channel('rachou-' + S.tripId, {config:{broadcast:{self:false}}})
    .on('broadcast', {event:'mudou'}, () => loadAll())
    .subscribe();
}
async function init(){
  render();
  let cfg = null;
  try { const r = await fetch('/api/config'); if (r.ok) cfg = await r.json(); } catch {}
  S.ai = !!cfg?.ai;
  const url = cfg?.supabaseUrl || SUPABASE_URL, key = cfg?.supabaseAnonKey || SUPABASE_KEY;
  if (url && key && window.supabase){
    S.sb = window.supabase.createClient(url, key, {auth:{persistSession:false}});
  }
  if (adminKey() && S.sb) loadAdminTrips();   // o organizador precisa dos códigos para compartilhar
  if (S.sb && S.joinCode && !S.tripId){ S.ready = true; await joinTrip(S.joinCode); return; }
  if (!S.sb || !S.tripId){ S.ready = true; render(); return; }
  const timer = setTimeout(() => { if (!S.ready){ S.slow = true; render(); } }, 10000);
  await loadAll();
  clearTimeout(timer);
  listen();
  // Ao voltar para o app (ex.: depois de abrir o banco), busca o que mudou.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') loadAll(); });
}
init();
