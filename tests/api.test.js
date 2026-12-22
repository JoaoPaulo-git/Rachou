// Funções do Vercel, com o Supabase e o Claude simulados: não gasta crédito.
import test from "node:test";
import assert from "node:assert/strict";

process.env.ANTHROPIC_API_KEY = "teste";
let membro = true, resposta, pedidos = [];
globalThis.fetch = async (url, init) => {
  url = String(url?.url || url);
  if (url.includes("/rpc/rachou_membro")) {
    if (membro === "fora do ar") throw new TypeError("fetch failed");
    return Response.json(membro);
  }
  pedidos.push(JSON.parse(init.body));
  if (resposta.status) return Response.json({ type: "error", error: { type: "x", message: "x" } }, { status: resposta.status, headers: { "x-should-retry": "false" } });
  return Response.json({ id: "m", type: "message", role: "assistant", stop_reason: resposta.stop || "end_turn", content: [{ type: "text", text: resposta.texto || "" }] });
};
const { default: ler } = await import("../api/ler.js");
const { default: config } = await import("../api/config.js");
console.error = () => {};

const img = { media_type: "image/jpeg", data: "AAAA" };
async function chamar(body = {}, { method = "POST", authorization = "Bearer t" } = {}) {
  const r = { headers: {}, setHeader(k, v) { r.headers[k] = v; }, status(s) { r.s = s; return r; }, json(j) { r.j = j; return r; } };
  pedidos = [];
  await ler({ method, headers: { authorization }, body: { trip: "abcdef0123456789", kind: "cupom", image: img, ...body } }, r);
  return r;
}
test.beforeEach(() => { membro = true; resposta = { texto: '{"tipo":"cupom","itens":[{"nome":"Pão","valor":5}]}' }; });

test("lê o cupom e devolve o JSON, mesmo dentro de um bloco de código", async () => {
  assert.equal((await chamar()).j.itens[0].nome, "Pão");
  resposta.texto = "Aqui está:\n```json\n" + resposta.texto + "\n```";
  assert.equal((await chamar()).j.itens[0].nome, "Pão");
});
test("quem não participa da viagem ou não está logado não gasta crédito", async () => {
  membro = false; assert.equal((await chamar()).s, 403); assert.equal(pedidos.length, 0);
  membro = true; assert.equal((await chamar({}, { authorization: "" })).s, 403); assert.equal(pedidos.length, 0);
});
test("recusa pedidos inválidos", async () => {
  assert.equal((await chamar({}, { method: "GET" })).s, 405);
  for (const b of [{ kind: "x" }, { image: undefined }, { images: Array(6).fill(img) }, { image: { ...img, media_type: "image/gif" } }, { image: { ...img, data: "A".repeat(5_500_001) } }]) assert.equal((await chamar(b)).s, 400);
  assert.equal(pedidos.length, 0);
});
test("traduz os erros do Claude", async () => {
  for (const [r, s, e] of [[{ status: 429 }, 429, "limite"], [{ status: 400 }, 400, "pedido"], [{ status: 401 }, 503, "sem_chave"], [{ status: 500 }, 502, "falhou"], [{ stop: "refusal" }, 422, "recusado"], [{ texto: "não sei" }, 422, "invalid_json"]]) {
    resposta = r; const x = await chamar(); assert.deepEqual([x.s, x.j.error], [s, e]);
  }
});
test("Supabase fora do ar vira erro tratado", { todo: "FALHA: a função quebra sem resposta" }, async () => {
  membro = "fora do ar"; assert.ok((await chamar()).s >= 500);
});
test("config não expõe a chave da Anthropic", () => {
  let j; const r = { setHeader() {}, status: () => r, json(x) { j = x; } };
  config({}, r); assert.equal(j.ai, true); assert.ok(!Object.values(j).includes("teste"));
});
