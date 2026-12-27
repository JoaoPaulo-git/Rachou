/* Rachou · conta e viagens
   Login (Supabase Auth), a tela "Minhas viagens", criar viagem, entrar com código,
   convidar, "quem é você" e a inicialização do app. O conteúdo de cada viagem
   (despesas, acertos, mercado, turma) fica em app.js. */

/* ---------- conta ---------- */
const userName = () => {
  const m = S.user?.user_metadata || {};
  return String(m.nome || m.full_name || m.name || (S.user?.email || '').split('@')[0] || 'Você').trim().slice(0, 40);
};
const firstName = () => nice(userName().split(/\s+/)[0]);
const fmtCode = c => c && c.length === 10 ? c.slice(0, 5) + '-' + c.slice(5) : (c || '');
const cleanCode = raw => String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const LOGO = '<img src="/assets/icon.svg" alt="" width="40" height="40">';
const CONVITE_KEY = 'rachou-convite';
const pendingInvite = {
  get(){ try { return sessionStorage.getItem(CONVITE_KEY); } catch { return null; } },
  set(v){ try { v ? sessionStorage.setItem(CONVITE_KEY, v) : sessionStorage.removeItem(CONVITE_KEY); } catch {} },
};

const AI = {
  eye:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.9 8.3 2 12 2 12s3.6 7 10 7c1.9 0 3.6-.6 5-1.5"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
  google:'<svg width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2A11.9 11.9 0 0 1 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3a12 12 0 0 1-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>',
  receipt:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg>',
  swap:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h14l-3-3"/><path d="M20 16H6l3 3"/></svg>',
  map:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/></svg>',
  plus:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  ticket:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8a2 2 0 0 0 0 4v0a2 2 0 0 1 0 4v2h18v-2a2 2 0 0 1 0-4 2 2 0 0 1 0-4V6H3z" transform="translate(0 -1)"/><path d="M14 6v2M14 11v2M14 16v1"/></svg>',
  people:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14.2c2.8.3 5 2.7 5 5.8"/></svg>',
  cal:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  share:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>',
  logout:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 17l-5-5 5-5M5 12h11"/></svg>',
};

/* ---------- telas ---------- */
function splashView(){
  return `<div class="splash"><div class="splash-logo">${LOGO}</div><span class="wordmark">Rachou</span></div>`;
}

// Login: painel da marca à esquerda (some no celular) e o formulário à direita.
function authView(){
  const A = S.auth, mode = S.recovery ? 'nova-senha' : A.mode;
  const titles = {
    entrar:['Bem-vindo de volta', 'Entre para ver suas viagens e acertar as contas.'],
    criar:['Crie sua conta', 'Em menos de um minuto você monta a primeira viagem.'],
    esqueci:['Recuperar senha', 'Mandamos um link para você criar uma senha nova.'],
    'nova-senha':['Nova senha', 'Escolha uma senha para entrar daqui pra frente.'],
    confira:['Confira seu e-mail', ''],
  };
  const [h, sub] = titles[mode];
  let body;
  if (mode === 'confira') body = `
    <div class="auth-note ok">Enviamos um link de confirmação para <b>${esc(A.email)}</b>. Abra o e-mail e toque no link para ativar sua conta.</div>
    <p class="muted small">Não chegou? Veja a caixa de spam ou promoções. O remetente é o Supabase Auth.</p>
    <button class="btn lg block" data-a="auth-mode" data-v="entrar">Voltar para o login</button>`;
  else body = `
    ${mode === 'entrar' || mode === 'criar' ? (S.google ? `<button class="btn lg block google" data-a="auth-google" ${A.busy ? 'disabled' : ''}>${AI.google}Continuar com Google</button>
      <div class="or"><span>ou com e-mail</span></div>` : '') : ''}
    <form class="auth-form" data-form="auth" novalidate>
      ${mode === 'criar' ? `<label class="f">Seu nome<input class="in lg" id="au-nome" name="name" autocomplete="name" maxlength="40" value="${esc(A.nome)}" placeholder="Como a turma te chama"></label>` : ''}
      ${mode !== 'nova-senha' ? `<label class="f">E-mail<input class="in lg" id="au-email" name="email" type="email" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" value="${esc(A.email)}" placeholder="voce@email.com"></label>` : ''}
      ${mode !== 'esqueci' ? `<div class="f"><div class="lblrow"><label for="au-senha">${mode === 'nova-senha' ? 'Nova senha' : 'Senha'}</label>
          ${mode === 'entrar' ? `<button type="button" class="link small" data-a="auth-mode" data-v="esqueci">Esqueci minha senha</button>` : ''}</div>
        <div class="pw"><input class="in lg" id="au-senha" name="password" type="${A.show ? 'text' : 'password'}" autocomplete="${mode === 'entrar' ? 'current-password' : 'new-password'}" value="${esc(A.senha)}" placeholder="${mode === 'entrar' ? 'Sua senha' : 'Mínimo de 8 caracteres'}">
          <button type="button" class="pw-eye" data-a="auth-eye" aria-label="${A.show ? 'Esconder senha' : 'Mostrar senha'}">${A.show ? AI.eyeOff : AI.eye}</button></div></div>` : ''}
      ${A.err ? `<div class="auth-note err" role="alert">${esc(A.err)}</div>` : ''}
      ${A.msg ? `<div class="auth-note ok" role="status">${esc(A.msg)}</div>` : ''}
      <button type="submit" class="btn primary lg block" ${A.busy ? 'disabled' : ''}>${A.busy ? '<span class="spin"></span>' : ''}${
        {entrar:'Entrar', criar:'Criar conta', esqueci:'Enviar link', 'nova-senha':'Salvar nova senha'}[mode]}</button>
      ${mode === 'criar' ? `<p class="auth-legal">Ao criar sua conta, você concorda com os <a href="/termos.html" target="_blank" rel="noopener">Termos de uso</a> e a <a href="/privacidade.html" target="_blank" rel="noopener">Política de privacidade</a>.</p>` : ''}
    </form>
    ${mode === 'entrar' ? `<p class="auth-switch">Ainda não tem conta? <button class="link" data-a="auth-mode" data-v="criar">Criar conta grátis</button></p>`
      : mode === 'criar' ? `<p class="auth-switch">Já tem conta? <button class="link" data-a="auth-mode" data-v="entrar">Entrar</button></p>`
      : mode === 'esqueci' ? `<p class="auth-switch"><button class="link" data-a="auth-mode" data-v="entrar">Voltar para o login</button></p>` : ''}`;
  return `<div class="auth">
    <aside class="auth-brand">
      <div class="ab-logo"><span class="ab-tile">${LOGO}</span><span class="wordmark">Rachou</span></div>
      <div class="ab-copy">
        <h1>A conta da viagem,<br><span>rachada do jeito certo.</span></h1>
        <ul class="ab-feats">
          <li><span>${AI.receipt}</span><div><b>Foto do cupom vira lista</b>Cada um marca o que consumiu.</div></li>
          <li><span>${AI.swap}</span><div><b>Quem deve a quem</b>Compra por compra, com a chave Pix pronta.</div></li>
          <li><span>${AI.map}</span><div><b>Todas as suas viagens</b>A turma junto, cada uma no seu celular.</div></li>
        </ul>
      </div>
      <div class="ab-card">
        <div class="abc-h"><span>Mercado · dia 1</span><b class="num">R$ 412,87</b></div>
        <div class="abc-r"><i style="--c:var(--p0)">A</i><i style="--c:var(--p1)">B</i><i style="--c:var(--p2)">C</i><i style="--c:var(--p3)">D</i><span>4 pessoas · por item</span></div>
        <div class="abc-pill">Você recebe <b class="num">R$ 186,40</b></div>
      </div>
      <small>© ${new Date().getFullYear()} Rachou · <a href="/termos.html">Termos</a> · <a href="/privacidade.html">Privacidade</a></small>
    </aside>
    <main class="auth-main">
      <div class="auth-card">
        <div class="auth-head"><span class="ab-tile sm">${LOGO}</span><span class="wordmark">Rachou</span></div>
        ${pendingInvite.get() && !S.recovery ? `<div class="auth-note info">Você recebeu um convite para uma viagem. Entre ou crie sua conta para participar.</div>` : ''}
        ${!S.sb ? `<div class="auth-note err">Não foi possível conectar ao servidor. Confira sua internet e recarregue a página.</div>` : ''}
        <h2>${h}</h2>${sub ? `<p class="muted auth-sub">${sub}</p>` : ''}
        ${body}
        ${mode === 'entrar' || mode === 'criar' ? `<div class="auth-demo"><button class="link muted small" data-a="demo">Só quero dar uma olhada: ver demonstração</button></div>` : ''}
        <nav class="auth-links"><a href="/termos.html">Termos de uso</a><span>·</span><a href="/privacidade.html">Privacidade</a></nav>
      </div>
    </main>
  </div>`;
}

function appBar(){
  return `<header class="appbar"><div class="appbar-in">
    <a class="appbar-logo" href="/" data-a="home">${LOGO}<span class="wordmark">Rachou</span></a>
    <button class="acct" data-a="account" aria-label="Minha conta"><span class="av" style="--c:var(--p0)">${esc(initials(userName()))}</span><span class="acct-n">${esc(firstName())}</span></button>
  </div></header>`;
}

function homeView(){
  const trips = S.trips;
  const acts = `<div class="home-acts">
    <button class="btn lg" data-a="join-open">${AI.ticket}Entrar com código</button>
    <button class="btn primary lg" data-a="trip-new">${AI.plus}Nova viagem</button></div>`;
  let list;
  if (trips === null) list = `<div class="tgrid">${'<div class="tcard sk"></div>'.repeat(2)}</div>`;
  else if (S.tripsErr && !trips.length) list = `<div class="card empty">Não deu para carregar suas viagens. <button class="link" data-a="trips-reload">Tentar de novo</button></div>`;
  else if (!trips.length) list = `<div class="home-empty">
      <div class="he-art">${LOGO}</div>
      <h2>Sua primeira viagem começa aqui</h2>
      <p class="muted">Crie uma viagem e chame a turma com um código, ou entre numa viagem que alguém já criou.</p>
      <div class="home-acts center"><button class="btn primary lg" data-a="trip-new">${AI.plus}Criar viagem</button><button class="btn lg" data-a="join-open">${AI.ticket}Tenho um código</button></div>
      <button class="link small" data-a="demo">Ver como funciona com um exemplo</button></div>`;
  else list = `<div class="tgrid">${trips.map(tripCard).join('')}</div>`;
  return `${appBar()}
  <div class="home">
    <div class="home-head"><div><div class="eyebrow">Olá, ${esc(firstName())}</div><h1>Suas viagens</h1></div>${trips?.length ? acts : ''}</div>
    ${list}
  </div>`;
}

function tripStatus(h){
  if (!h?.checkin) return null;
  const t = today(), dIn = daysBetween(t, h.checkin), dOut = h.checkout ? daysBetween(t, h.checkout) : dIn;
  if (dIn > 1) return ['Faltam ' + dIn + ' dias', 'soon'];
  if (dIn === 1) return ['É amanhã', 'soon'];
  if (dOut >= 0) return ['Acontecendo', 'now'];
  return ['Encerrada', 'past'];
}
function tripCard(t){
  const v = t.viagem || {}, h = t.hospedagem || {}, ppl = v.people || [];
  const st = tripStatus(h), img = photoUrl(h.photoPath);
  const hue = [...t.trip_id].reduce((a, c) => a + c.charCodeAt(0), 0) % 6;
  const dates = h.checkin ? fmtShort(h.checkin) + (h.checkout ? ' – ' + fmtShort(h.checkout) : '') : null;
  return `<a class="tcard" href="?v=${esc(t.trip_id)}" data-a="open-trip" data-id="${esc(t.trip_id)}">
    <div class="tc-cover c${hue}">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : `<span class="tc-mono">${esc(initials(v.name || 'V'))}</span>`}
      ${st ? `<span class="tc-st ${st[1]}">${st[0]}</span>` : ''}${t.papel === 'dono' ? '<span class="tc-own">Criada por você</span>' : ''}</div>
    <div class="tc-body">
      <h3>${esc(tripTitle(v.name) || 'Viagem')}</h3>
      <div class="tc-meta">${dates ? `<span>${AI.cal}${esc(dates)}</span>` : ''}${h.address ? `<span class="tc-place">${esc(h.address)}</span>` : ''}${!dates && !h.address ? '<span>Sem datas ainda</span>' : ''}</div>
      <div class="tc-foot">
        <span class="avs">${ppl.slice(0, 5).map(p => `<span class="av s" style="--c:var(--p${(p.c ?? 0) % PAL})">${esc(initials(p.name))}</span>`).join('')}${ppl.length > 5 ? `<span class="av s more">+${ppl.length - 5}</span>` : ''}</span>
        <span class="tc-num"><small>${t.despesas} ${t.despesas === 1 ? 'despesa' : 'despesas'}</small><b class="num">${fmt(t.gasto)}</b></span>
      </div>
    </div></a>`;
}

function tripLoadingView(){
  const back = `<button class="back" data-a="home">${I.back}Minhas viagens</button>`;
  if (S.noAccess) return `${appBar()}<div class="home"><div class="card stack center-card">
    <h2>Você não está nesta viagem</h2>
    <p class="muted">Peça o código de convite para alguém da turma e entre com ele.</p>
    <div class="home-acts center"><button class="btn primary" data-a="join-open">${AI.ticket}Entrar com código</button><button class="btn" data-a="home">Minhas viagens</button></div></div></div>`;
  return `<div class="wrap"><div class="top"><div>${back}<h1 class="sk-line"></h1></div></div>
    <div class="empty">${S.loadErr ? `Não deu para carregar a viagem. <button class="link" data-a="trip-reload">Tentar de novo</button>`
      : S.slow ? 'Está demorando mais que o normal. Confira sua conexão; a página continua tentando.' : '<span class="spin dark"></span>'}</div></div>`;
}

/* ---------- folhas (sheets) ---------- */
SHEETS.nova = () => `${sheetHead('Nova viagem')}
  <div class="body">
    <label class="f">Nome da viagem<input class="in lg" id="nv-name" data-autofocus maxlength="60" value="${esc(ED.name)}" placeholder="Ex.: Floripa no Carnaval"></label>
    <label class="f">Quem mais vai? <span class="note" style="font-weight:500">Um nome por linha ou separados por vírgula. Dá para mudar depois.</span>
      <textarea class="in" id="nv-people" rows="4" placeholder="Brenda&#10;Lucas&#10;Marina">${esc(ED.people)}</textarea></label>
    <div class="nv-me">${av0(userName(), 0)}<span>Você entra como <b>${esc(userName())}</b>.</span></div>
    ${ED.err ? `<span class="err">${esc(ED.err)}</span>` : ''}
  </div>
  <footer><span class="sp"></span><button class="btn" data-a="close">Cancelar</button>
    <button class="btn primary" data-a="nv-save" ${ED.saving ? 'disabled' : ''}>${ED.saving ? 'Criando…' : 'Criar viagem'}</button></footer>`;

SHEETS.entrar = () => `${sheetHead('Entrar com código')}
  <div class="body">
    <p class="muted" style="margin:0">Peça o código para alguém que já está na viagem. Ele aparece em <b>Convidar</b>, dentro da viagem.</p>
    <input class="in mono codein" id="j-code" data-autofocus autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="11"
      placeholder="XXXXX-XXXXX" aria-label="Código da viagem" value="${esc(ED.code)}">
    ${ED.err ? `<span class="err">${esc(ED.err)}</span>` : ''}
  </div>
  <footer><span class="sp"></span><button class="btn" data-a="close">Cancelar</button>
    <button class="btn primary" data-a="join" ${ED.busy ? 'disabled' : ''}>${ED.busy ? 'Procurando…' : 'Entrar na viagem'}</button></footer>`;

SHEETS.convite = () => {
  const code = fmtCode(ED.code);
  return `${sheetHead('Convidar a turma')}
  <div class="body">
    <p class="muted" style="margin:0">Quem entrar com este código vê a viagem e lança despesas junto com você. Cada pessoa usa a própria conta.</p>
    <div class="invite-code">${code ? `<span class="mono">${esc(code)}</span>` : '<span class="spin dark"></span>'}</div>
    <div class="row">
      <button class="btn primary" data-a="inv-share" ${code ? '' : 'disabled'}>${AI.share}Enviar convite</button>
      <button class="btn" data-a="copy" data-t="${esc(code)}" data-w="Código" ${code ? '' : 'disabled'}>Copiar código</button>
    </div>
    <span class="note">O convite leva um link que já preenche o código. Não publique em lugar aberto: quem tem o código entra.</span>
  </div>`;
};

SHEETS.quem = () => {
  const taken = new Set(S.members.filter(m => !m.eu && m.pessoa_id).map(m => m.pessoa_id));
  const mineInList = people().some(p => nice(p.name).toLowerCase() === nice(userName()).toLowerCase());
  return `${sheetHead('Quem é você nesta viagem?')}
  <div class="body">
    <p class="muted" style="margin:0">Escolha seu nome para ver o seu saldo e o que você deve a cada um. Fica salvo na sua conta.</p>
    <div class="who-list">${people().map(p => `<button class="who" data-a="who-pick" data-id="${esc(p.id)}" ${taken.has(p.id) ? 'disabled' : ''} aria-pressed="${p.id === S.me}">
      ${av(p.id)}<span>${esc(pname(p.id))}${taken.has(p.id) ? '<small>já é de outra conta</small>' : ''}</span></button>`).join('')}</div>
    ${S.demo ? '' : `<button class="btn soft" data-a="who-add" style="align-self:flex-start">${AI.plus}Não estou na lista${mineInList ? '' : ': entrar como ' + esc(userName())}</button>`}
  </div>`;
};

SHEETS.conta = () => `${sheetHead('Minha conta')}
  <div class="body">
    <div class="profhead"><span class="av xl" style="--c:var(--p0)">${esc(initials(ED.nome || userName()))}</span>
      <div style="min-width:0"><b>${esc(ED.nome || userName())}</b><div class="muted small" style="overflow-wrap:anywhere">${esc(S.user?.email || '')}</div></div></div>
    <label class="f">Nome<input class="in" id="ac-nome" maxlength="40" value="${esc(ED.nome)}"></label>
    <span class="note">Esse nome entra nas viagens que você criar. O apelido, a foto e a chave Pix de cada viagem ficam no perfil dentro dela.</span>
    <span class="note"><a href="/termos.html" target="_blank" rel="noopener">Termos de uso</a> · <a href="/privacidade.html" target="_blank" rel="noopener">Política de privacidade</a> · Para apagar sua conta, peça pelo e-mail que está na política.</span>
    ${ED.err ? `<span class="err">${esc(ED.err)}</span>` : ''}
  </div>
  <footer><button class="btn ghost" data-a="sign-out" style="color:var(--neg)">${AI.logout}Sair da conta</button><span class="sp"></span>
    <button class="btn primary" data-a="ac-save" ${ED.saving ? 'disabled' : ''}>${ED.saving ? 'Salvando…' : 'Salvar'}</button></footer>`;

const av0 = (name, c) => `<span class="av" style="--c:var(--p${c % PAL})">${esc(initials(name))}</span>`;
function openSheet(kind, st){ closeSheet(); ED = {kind, ...st}; renderSheet(true); }

/* ---------- ações de conta ---------- */
function authErr(e){
  const m = String(e?.message || e || ''), s = e?.status, c = String(e?.code || '');
  if (/invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.';
  if (/email not confirmed/i.test(m)) return 'Confirme seu e-mail antes de entrar: procure a mensagem de confirmação na sua caixa de entrada.';
  if (/already registered|already exists/i.test(m)) return 'Já existe uma conta com esse e-mail. Entre ou recupere a senha.';
  if (/password should be|at least \d+ characters|weak password/i.test(m)) return 'Senha fraca. Use pelo menos 8 caracteres, misturando letras e números.';
  if (/valid email|invalid.*email|unable to validate email/i.test(m)) return 'Esse e-mail não parece válido.';
  if (/same.*password|different from the old/i.test(m)) return 'A senha nova precisa ser diferente da atual.';
  if (/provider is not enabled/i.test(m)) return 'O login com Google ainda não foi ativado no servidor.';
  // limite de e-mails do projeto (confirmação de cadastro, "esqueci minha senha"): só zera depois de até uma hora
  if (c === 'over_email_send_rate_limit' || /email rate limit/i.test(m)) return 'Muitos e-mails enviados na última hora. Tente de novo mais tarde.';
  if (s === 429 || /rate limit|too many/i.test(m)) return 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.';
  if (c === 'email_address_not_authorized' || /not authorized/i.test(m)) return 'Não conseguimos enviar e-mail para esse endereço. Confira se está certo ou use outro.';
  if (c === 'signup_disabled' || /signups? not allowed/i.test(m)) return 'Os cadastros estão fechados no momento.';
  if (/fetch|network/i.test(m)) return 'Sem conexão com o servidor. Confira sua internet.';
  if (s >= 500) return 'O servidor está com problema agora. Tente de novo em alguns minutos.';
  return 'Não deu certo agora. Tente de novo em instantes.';
}
async function submitAuth(){
  const A = S.auth, mode = S.recovery ? 'nova-senha' : A.mode;
  const email = A.email.trim(), senha = A.senha, nome = A.nome.trim();
  A.err = null; A.msg = null;
  if (mode !== 'nova-senha' && !/^\S+@\S+\.\S+$/.test(email)) A.err = 'Digite um e-mail válido.';
  else if (mode === 'criar' && !nome) A.err = 'Diga como podemos te chamar.';
  else if (mode !== 'esqueci' && !senha) A.err = 'Digite a senha.';
  else if ((mode === 'criar' || mode === 'nova-senha') && senha.length < 8) A.err = 'A senha precisa ter pelo menos 8 caracteres.';
  if (A.err || !S.sb) return render();
  A.busy = true; render();
  let r;
  try {
    if (mode === 'entrar') r = await S.sb.auth.signInWithPassword({email, password:senha});
    else if (mode === 'criar'){
      r = await S.sb.auth.signUp({email, password:senha, options:{data:{nome}, emailRedirectTo:location.origin + '/'}});
      // E-mail já cadastrado: o Supabase devolve um usuário sem identidades, sem erro.
      if (!r.error && r.data?.user && !r.data.user.identities?.length) r = {error:{message:'already registered'}};
      else if (!r.error && !r.data?.session){ A.mode = 'confira'; A.senha = ''; }
    }
    else if (mode === 'esqueci'){
      r = await S.sb.auth.resetPasswordForEmail(email, {redirectTo:location.origin + '/'});
      if (!r.error) A.msg = 'Se existir uma conta com esse e-mail, o link para criar uma senha nova chega em instantes.';
    }
    else {
      r = await S.sb.auth.updateUser({password:senha});
      if (!r.error){ S.recovery = false; A.senha = ''; toast('Senha atualizada'); }
    }
  } catch (e){ r = {error:e}; }
  A.busy = false;
  if (r?.error) A.err = authErr(r.error);
  render();
}
async function signInGoogle(){
  S.auth.busy = true; render();
  const {error} = await S.sb.auth.signInWithOAuth({provider:'google', options:{redirectTo:location.origin + '/' + location.search}});
  if (error){ S.auth.busy = false; S.auth.err = authErr(error); render(); }
}
// Sai da conta. Se o servidor não confirmar (conta apagada, sessão vencida, sem internet ou o
// cliente travado), apaga a sessão guardada no aparelho e recarrega: sair sempre funciona.
async function signOut(){
  closeSheet();
  const timeout = new Promise(ok => setTimeout(() => ok({error:'timeout'}), 4000));
  const r = await Promise.race([S.sb.auth.signOut().catch(e => ({error:e})), timeout]);
  if (r?.error) return forceSignOut();
  history.replaceState(null, '', '/');
}
function forceSignOut(msg){
  apagarCopias();
  try { for (const k of Object.keys(localStorage)) if (/^sb-.*-auth-token/.test(k)) localStorage.removeItem(k); } catch {}
  if (msg) try { sessionStorage.setItem('rachou-aviso', msg); } catch {}
  location.replace('/');
}

// As cópias das viagens guardadas para abrir sem internet saem do aparelho junto com a conta.
function apagarCopias(){ for (const k in filaMem) delete filaMem[k]; for (const k of LS.keys()) if (k.startsWith('rachou-copia:') || k.startsWith('rachou-fila:')) LS.rm(k); }

/* ---------- viagens ---------- */
async function loadTrips(){
  if (!S.sb || !S.user) return;
  const {data:rows, error} = await S.sb.rpc('rachou_minhas_viagens');
  S.tripsErr = !!error;
  const k = `rachou-copia:${S.user.id}:viagens`;
  if (!error){ S.trips = rows || []; LS.set(k, JSON.stringify(S.trips)); }
  else if (S.trips === null){
    try { S.trips = JSON.parse(LS.get(k)) || []; } catch { S.trips = []; }
    if (S.trips.length) S.tripsErr = false;            // sem internet: mostra as viagens da última vez
  }
  if (screenName() === 'home') render();
}
function resetTrip(){
  if (channel){ S.sb?.removeChannel(channel); channel = null; }
  Object.assign(S, {trip:null, expenses:[], payments:[], list:[], stay:null, perfis:{}, members:[], role:null, me:null,
    noAccess:false, loadErr:false, slow:false, confirmLeave:false, newCouple:[], newCircle:[]});
}
async function openTrip(id, push = true){
  closeSheet(); resetTrip();
  S.demo = null; S.tripId = id; S.tab = 'inicio';
  if (push) history.pushState(null, '', '?v=' + id);
  viagemGuardada();
  render(); window.scrollTo(0, 0);
  const timer = setTimeout(() => { if (!S.trip && S.tripId === id){ S.slow = true; render(); } }, 10000);
  await loadAll();
  clearTimeout(timer);
  if (S.tripId !== id || !S.trip) return;
  listen();
  if (S.askWho && !me()){ S.askWho = false; openSheet('quem'); }
}
function goHome(push = true){
  closeSheet(); resetTrip();
  S.demo = null; S.tripId = null;
  if (push) history.pushState(null, '', '/');
  render(); window.scrollTo(0, 0);
  loadTrips();
}
// Escuta o canal da viagem: quando alguém da turma grava algo, todos recarregam.
function listen(){
  if (!S.sb || !S.tripId) return;
  if (channel) S.sb.removeChannel(channel);
  channel = S.sb.channel('rachou-' + S.tripId, {config:{broadcast:{self:false}}})
    .on('broadcast', {event:'mudou'}, () => loadAll())
    .subscribe();
}

async function createTrip(){
  const e = ED, name = (e.name || '').trim();
  if (!name){ e.err = 'Dê um nome para a viagem.'; return renderSheet(); }
  const mine = userName(), seen = new Set([mine.toLowerCase()]);
  const others = (e.people || '').split(/[\n,;]+/).map(s => s.trim().slice(0, 40)).filter(n => n && !seen.has(n.toLowerCase()) && seen.add(n.toLowerCase()));
  const meId = uid();
  const trip = {name:name.slice(0, 60), people:[{id:meId, name:mine, c:0}, ...others.map((n, i) => ({id:uid(), name:n, c:(i + 1) % PAL}))],
    groups:[], circles:[], createdAt:Date.now()};
  e.saving = true; e.err = null; renderSheet();
  const {data:r, error} = await S.sb.rpc('rachou_criar_viagem', {p_data:trip, p_pessoa:meId});
  if (ED !== e) return;
  if (error || !r?.trip_id){
    e.saving = false;
    e.err = error?.code === '54000' ? 'Você criou muitas viagens hoje. Tente de novo amanhã.' : 'Não foi possível criar a viagem. Confira a conexão e tente de novo.';
    return renderSheet();
  }
  loadTrips();
  await openTrip(r.trip_id);
  openSheet('convite', {code:r.codigo});
}
async function joinWithCode(raw){
  const code = cleanCode(raw), inSheet = ED?.kind === 'entrar', st = inSheet ? ED : {};
  const fail = msg => { if (inSheet && ED === st){ st.err = msg; st.busy = false; renderSheet(); } else toast(msg); };
  if (code.length !== 10) return fail('O código tem 10 letras e números, no formato XXXXX-XXXXX.');
  st.busy = true; st.err = null; if (inSheet) renderSheet();
  const {data:id, error} = await S.sb.rpc('rachou_entrar', {p_codigo:code});
  if (error) return fail('Não foi possível entrar agora. Confira a conexão e tente de novo.');
  if (id === 'bloqueado') return fail('Muitos códigos errados. Espere 15 minutos e tente de novo.');
  if (!id) return fail('Código não encontrado. Confira com quem te mandou: ele pode ter sido trocado.');
  S.askWho = true;
  loadTrips();
  await openTrip(id);
}
async function openInvite(){
  if (S.demo) return;
  let t = (S.trips || []).find(x => x.trip_id === S.tripId);
  openSheet('convite', {code:t?.codigo || ''});
  if (!t){
    await loadTrips();
    t = (S.trips || []).find(x => x.trip_id === S.tripId);
    if (ED?.kind === 'convite'){ ED.code = t?.codigo || ''; renderSheet(); }
  }
}
function shareInvite(){
  const code = fmtCode(ED.code), name = tripTitle(data().trip?.name || 'viagem');
  const url = location.origin + '/?codigo=' + code;
  const text = `Entra na viagem "${name}" no Rachou pra gente rachar as contas. Código: ${code}`;
  if (navigator.share) navigator.share({title:'Rachou · ' + name, text, url}).catch(() => {});
  else copy(text + '\n' + url, 'Convite');
}
async function setMe(id){
  if (S.demo){ S.me = id; return render(); }
  const prev = S.me; S.me = id; render();
  const {data:ok, error} = await S.sb.rpc('rachou_sou', {p_trip:S.tripId, p_pessoa:id || ''});
  if (error || !ok){
    S.me = prev;
    toast(ok === false ? 'Esse nome já está ligado a outra conta.' : 'Não foi possível salvar. Tente de novo.');
  } else {
    const m = S.members.find(x => x.eu); if (m) m.pessoa_id = id;
    ping();
  }
  render();
}
async function addMeToTrip(){
  const t = clone(data().trip), c = Math.max(-1, ...t.people.map(p => p.c ?? 0)) + 1, id = uid();
  t.people.push({id, name:userName(), c});
  closeSheet();
  if (await saveTrip(t)) await setMe(id);
}
async function saveAccount(){
  const e = ED, nome = (e.nome || '').trim();
  if (!nome){ e.err = 'Digite seu nome.'; return renderSheet(); }
  e.saving = true; renderSheet();
  const {data:r, error} = await S.sb.auth.updateUser({data:{nome:nome.slice(0, 40)}});
  if (ED !== e) return;
  if (error){ e.saving = false; e.err = authErr(error); return renderSheet(); }
  S.user = r.user; closeSheet(); render(); toast('Conta atualizada');
}
async function leaveTrip(del){
  const id = S.tripId;
  const {data:ok, error} = await S.sb.rpc(del ? 'rachou_apagar_viagem' : 'rachou_sair', {p_trip:id});
  if (error || !ok){ toast('Não foi possível. Tente de novo.'); return; }
  ping();
  S.trips = (S.trips || []).filter(t => t.trip_id !== id);
  goHome();
  toast(del ? 'Viagem excluída' : 'Você saiu da viagem');
}
async function newCode(btn){
  btn.disabled = true;
  const {data:code} = await S.sb.rpc('rachou_trocar_codigo', {p_trip:S.tripId});
  btn.disabled = false;
  if (!code){ toast('Não consegui trocar o código.'); return; }
  const t = (S.trips || []).find(x => x.trip_id === S.tripId); if (t) t.codigo = code;
  openSheet('convite', {code});
  toast('Código novo gerado. O anterior não vale mais.');
}

/* ---------- eventos ---------- */
document.addEventListener('click', async ev => {
  const el = ev.target.closest('[data-a]'); if (!el) return;
  const a = el.dataset.a;
  switch (a){
    case 'auth-mode': Object.assign(S.auth, {mode:el.dataset.v, err:null, msg:null}); render(); document.getElementById('au-email')?.focus(); break;
    case 'auth-eye': S.auth.show = !S.auth.show; render(); document.getElementById('au-senha')?.focus(); break;
    case 'auth-google': signInGoogle(); break;
    case 'home': ev.preventDefault(); if (S.tripId || S.demo) goHome(); break;
    case 'open-trip': if (ev.metaKey || ev.ctrlKey) return; ev.preventDefault(); openTrip(el.dataset.id); break;
    case 'trips-reload': S.trips = null; render(); loadTrips(); break;
    case 'trip-reload': openTrip(S.tripId, false); break;
    case 'trip-new': openSheet('nova', {name:'', people:''}); break;
    case 'nv-save': createTrip(); break;
    case 'join-open': openSheet('entrar', {code:''}); break;
    case 'join': joinWithCode(document.getElementById('j-code')?.value); break;
    case 'invite': openInvite(); break;
    case 'inv-share': shareInvite(); break;
    case 'who': openSheet('quem'); break;
    case 'who-pick': closeSheet(); setMe(el.dataset.id); break;
    case 'who-add': addMeToTrip(); break;
    case 'account': openSheet('conta', {nome:userName()}); break;
    case 'ac-save': saveAccount(); break;
    case 'sign-out': signOut(); break;
    case 'leave-ask': S.confirmLeave = true; render(); break;
    case 'leave-no': S.confirmLeave = false; render(); break;
    case 'trip-leave': leaveTrip(false); break;
    case 'trip-delete': leaveTrip(true); break;
    case 'new-code': newCode(el); break;
  }
});
document.addEventListener('submit', ev => {
  if (ev.target.dataset.form === 'auth'){ ev.preventDefault(); submitAuth(); }
});
document.addEventListener('input', ev => {
  const t = ev.target, A = S.auth;
  if (t.id === 'au-nome') A.nome = t.value;
  else if (t.id === 'au-email') A.email = t.value;
  else if (t.id === 'au-senha') A.senha = t.value;
  else if (t.id === 'nv-name' && ED) ED.name = t.value;
  else if (t.id === 'nv-people' && ED) ED.people = t.value;
  else if (t.id === 'ac-nome' && ED) ED.nome = t.value;
  else if (t.id === 'j-code' && ED){ ED.code = t.value; }
});
document.addEventListener('keydown', ev => {
  if (ev.key !== 'Enter') return;
  if (ev.target.id === 'j-code') joinWithCode(ev.target.value);
  if (ev.target.id === 'nv-name') createTrip();
});
addEventListener('popstate', () => {
  if (!S.user) return;
  const id = validTrip(new URLSearchParams(location.search).get('v'));
  if (id && id !== S.tripId) openTrip(id, false);
  else if (!id && (S.tripId || S.demo)) goHome(false);
});

/* ---------- inicialização ---------- */
// A sessão do Supabase fica guardada no aparelho; quem já entrou cai direto nas viagens.
async function onAuth(event, session){
  if (event === 'PASSWORD_RECOVERY') S.recovery = true;
  if (!session && event !== 'SIGNED_OUT' && S.user && S.semRede) return;   // sem internet não dá para renovar a sessão: segue com a guardada
  if (session) S.semRede = false;
  S.user = session?.user || null;
  const key = S.user?.id || 'anon';
  if (key === S.authKey){ filaEnviar(); render(); return; }        // renovação de token, nome atualizado etc.
  S.authKey = key; S.booted = true;
  if (!S.user){
    if (event === 'SIGNED_OUT') apagarCopias();
    resetTrip(); S.trips = null; S.tripId = null; S.demo = null; closeSheet();
    render(); return;
  }
  // Sessão guardada no aparelho: confere no servidor se a conta ainda existe (pode ter sido apagada).
  {
    const {error} = await S.sb.auth.getUser();
    if (error && [401, 403, 404].includes(error.status)) return forceSignOut('Sua sessão terminou. Entre de novo.');
  }
  Object.assign(S.auth, {senha:'', err:null, msg:null, busy:false, mode:'entrar'});
  const convite = pendingInvite.get();
  if (convite && !S.recovery){ pendingInvite.set(null); loadTrips(); render(); await joinWithCode(convite); return; }
  filaEnviar();
  if (S.tripId){ loadTrips(); openTrip(S.tripId, false); }
  else goHome(false);
}
// Sem internet, a sessão vencida não se renova: entra com a conta guardada para mostrar as cópias do aparelho.
function abrirSemRede(){
  if (navigator.onLine) return;
  try {
    const k = LS.keys().find(x => /^sb-.*-auth-token$/.test(x)), u = k && JSON.parse(LS.get(k))?.user;
    if (!u?.id) return;
    S.semRede = true; S.user = u; S.authKey = u.id; S.booted = true;
    if (S.tripId){ loadTrips(); openTrip(S.tripId, false); } else goHome(false);
  } catch {}
}
async function init(){
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
  // Link de convite (?codigo=...): guarda até a pessoa entrar na conta.
  const convite = cleanCode(QS.get('codigo'));
  if (convite.length === 10){ pendingInvite.set(convite); history.replaceState(null, '', '/'); }
  render();
  try { const aviso = sessionStorage.getItem('rachou-aviso'); if (aviso){ sessionStorage.removeItem('rachou-aviso'); S.auth.msg = aviso; } } catch {}
  let cfg = null;
  try { const r = await fetch('/api/config'); if (r.ok) cfg = await r.json(); } catch {}
  S.ai = !!cfg?.ai; S.google = !!cfg?.google;
  const url = cfg?.supabaseUrl || SUPABASE_URL, key = cfg?.supabaseAnonKey || SUPABASE_KEY;
  if (!url || !key || !window.supabase){ S.booted = true; render(); return; }
  S.sb = window.supabase.createClient(url, key, {auth:{persistSession:true, autoRefreshToken:true, detectSessionInUrl:true}});
  abrirSemRede();
  // O callback não pode esperar outras chamadas do Supabase (trava o cliente): roda no próximo tique.
  S.sb.auth.onAuthStateChange((event, session) => setTimeout(() => onAuth(event, session), 0));
  // Ao voltar para o app (ex.: depois de abrir o banco), busca o que mudou.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !S.user) return;
    if (S.tripId) loadAll(); else loadTrips();
  });
}
init();
