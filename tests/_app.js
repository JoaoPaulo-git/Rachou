// Abre o app de verdade (index.html + assets/*.js) numa página simulada (jsdom), com um
// Supabase falso em memória. Nenhum teste acessa a internet nem o banco real.
import { readFileSync } from "node:fs";
import { JSDOM, VirtualConsole } from "jsdom";

const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
export const TRIP = "abcdef0123456789abcdef0123456789";
export const espera = (ms = 20) => new Promise((ok) => setTimeout(ok, ms));

// logado: usuário com sessão; sem ele, visitante. rpc: respostas extras/substitutas por função.
// atraso: demora (ms) de cada chamada, para testar toques repetidos numa conexão lenta.
export async function abrir({ logado = false, url = "/", viagem, dados = {}, rpc = {}, atraso = 0, sessao = {}, local = {} } = {}) {
  const chamadas = [], erros = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => { if (!/Not implemented/.test(e.message)) erros.push(e); });
  const html = ler("index.html").replace(/<script.*?<\/script>/g, "").replace(/<link.*?>/g, "");
  const dom = new JSDOM(html, { url: "https://rachou.test" + url, runScripts: "outside-only", pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window;
  w.scrollTo = () => {};
  w.fetch = async () => ({ ok: true, json: async () => ({ supabaseUrl: "https://falso", supabaseAnonKey: "x", ai: false }) });
  for (const k in sessao) w.sessionStorage.setItem(k, sessao[k]);
  for (const k in local) w.localStorage.setItem(k, local[k]);

  const banco = new Map(); // "col|id" -> documento
  if (viagem) banco.set("viagem|atual", viagem);
  for (const [k, v] of Object.entries(dados)) banco.set(k, v);
  const padrao = {
    rachou_list: () => [...banco].map(([k, data]) => ({ col: k.split("|")[0], id: k.split("|")[1], data })),
    rachou_membros: () => [{ pessoa_id: "a", papel: "dono", eu: true }],
    rachou_minhas_viagens: () => [],
    rachou_put: (p) => (banco.set(p.p_col + "|" + p.p_id, p.p_data), true),
    rachou_del: (p) => (banco.delete(p.p_col + "|" + p.p_id), true),
    rachou_sou: () => true,
    rachou_entrar: () => TRIP,
    rachou_criar_viagem: () => ({ trip_id: TRIP, codigo: "ABCDE23456" }),
  };
  let aoMudar;
  const user = { id: "u1", email: "ana@exemplo.com", user_metadata: { nome: "Ana" } };
  const canal = { on: () => canal, subscribe: () => canal, send() {} };
  w.supabase = { createClient: () => ({
    auth: {
      onAuthStateChange(cb) { aoMudar = cb; cb("INITIAL_SESSION", logado ? { user } : null); },
      getUser: async () => ({ data: { user }, error: null }),
    },
    channel: () => canal, removeChannel() {},
    storage: { from: () => ({ getPublicUrl: (p) => ({ data: { publicUrl: "https://falso/" + p } }) }) },
    async rpc(nome, args) {
      chamadas.push({ nome, args });
      if (atraso) await espera(atraso);
      const f = rpc[nome] || padrao[nome];
      return { data: structuredClone(f ? f(args) : null), error: null };
    },
  }) };

  // Um script só, para as constantes de app.js ficarem visíveis em conta.js, como no navegador.
  w.eval(ler("assets/app.js") + "\n" + ler("assets/conta.js") + "\nwindow.__js = (c) => eval(c);");
  await espera(30);
  const $ = (s) => w.document.querySelector(s);
  const exige = (s) => { const el = $(s); if (!el) throw new Error("não achei na tela: " + s); return el; };
  return {
    w, $, banco, chamadas, erros,
    js: (c) => w.__js(c),                                  // avalia código dentro do app
    json: (c) => JSON.parse(w.__js(`JSON.stringify(${c})`) ?? "null"),
    texto: (s = "#app") => (exige(s).textContent).replace(/[\s\u00a0]+/g, " ").trim(),
    clicar: (s) => exige(s).click(),
    digitar(s, v) { const el = exige(s); el.focus(); el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); },
    enter: (s) => exige(s).dispatchEvent(new w.KeyboardEvent("keydown", { key: "Enter", bubbles: true })),
    entrar: async () => { aoMudar("SIGNED_IN", { user }); await espera(40); },
    fechar: () => w.close(),
    usar(d) { w.__d = JSON.stringify(d); w.__js("S.demo = {stay:null, perfis:{}, list:[], payments:[], expenses:[], ...JSON.parse(window.__d)}; sharesCache.clear()"); },
  };
}

export const viagemBase = () => ({
  name: "Floripa", circles: [],
  people: ["Ana", "Bruno", "Carla"].map((name, c) => ({ id: "abc"[c], name, c })),
  groups: [{ id: "g1", name: "", members: ["a", "b"] }],
});
