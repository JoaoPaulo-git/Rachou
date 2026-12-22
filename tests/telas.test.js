// Usa o app como uma pessoa usaria: toca, digita e confere a tela e o que foi gravado.
import test from "node:test";
import assert from "node:assert/strict";
import { abrir, espera, viagemBase, TRIP } from "./_app.js";

const naViagem = (o = {}) => abrir({ logado: true, url: "/?v=" + TRIP, viagem: viagemBase(), ...o });
const gravados = (app, col) => [...app.banco].filter(([k]) => k.startsWith(col + "|")).map(([, v]) => v);
const caso = (nome, opts, f) => test(nome, opts, async (t) => {
  let app; const usar = async (x) => { app = await x; t.after(() => app.fechar()); return app; };
  await f(usar); assert.deepEqual(app.erros, []);
});

caso("a demonstração abre todas as abas sem erro", {}, async (usar) => {
  const app = await usar(abrir());
  app.clicar('[data-a="demo"]');
  for (const [aba, txt] of [["contas", "Sorvete"], ["acertos", "Quem deve a quem"], ["mercado", "Carvão"], ["turma", "Casais"], ["inicio", "Gasto total"]]) {
    app.clicar(`nav [data-v="${aba}"]`);
    assert.match(app.texto(), new RegExp(txt));
  }
});

caso("lançar uma despesa grava e aparece na tela", {}, async (usar) => {
  const app = await usar(naViagem());
  app.clicar('[data-a="new-exp"]');
  app.digitar("#ed-title", "Jantar"); app.digitar("#ed-total", "90,00");
  app.clicar('[data-a="ed-save"]'); await espera();
  const [e] = gravados(app, "despesas");
  assert.equal(e.total, 9000); assert.equal(e.payer, "a"); assert.deepEqual(e.people, ["a", "b", "c"]);
  assert.match(app.texto(), /Jantar.*sua parte R\$ 30,00/);
});

caso("despesa sem valor não é gravada", {}, async (usar) => {
  const app = await usar(naViagem());
  app.clicar('[data-a="new-exp"]'); app.clicar('[data-a="ed-save"]'); await espera();
  assert.match(app.texto("#sheet"), /Informe o valor/);
  assert.equal(gravados(app, "despesas").length, 0);
});

caso("nomes com HTML aparecem como texto, não viram código", {}, async (usar) => {
  const v = viagemBase(); v.name = v.people[1].name = "<img src=x onerror=alert(1)>";
  const app = await usar(naViagem({ viagem: v }));
  for (const aba of ["inicio", "acertos", "turma"]) { app.clicar(`nav [data-v="${aba}"]`); assert.equal(app.$('#app img[src="x"]'), null); }
});

caso("tocar duas vezes em Registrar grava um pagamento só", {}, async (usar) => {
  const app = await usar(naViagem({ atraso: 30, dados: { "despesas|e1": { title: "X", total: 1000, payer: "a", people: ["a", "b"], date: "2026-01-01" } } }));
  await espera(60);
  app.clicar('nav [data-v="acertos"]'); app.clicar('[data-a="pay"]');
  app.clicar('[data-a="pay-save"]'); app.clicar('[data-a="pay-save"]'); await espera(150);
  assert.equal(gravados(app, "pagamentos").length, 1);
});

caso("apertar Enter duas vezes cria uma viagem só", {}, async (usar) => {
  const app = await usar(abrir({ logado: true, atraso: 30, viagem: viagemBase() }));
  await espera(60);
  app.clicar('[data-a="trip-new"]'); app.digitar("#nv-name", "Floripa");
  app.enter("#nv-name"); app.enter("#nv-name"); await espera(150);
  assert.equal(app.chamadas.filter((c) => c.nome === "rachou_criar_viagem").length, 1);
});

caso("item novo numa despesa por itens já salva aumenta o total", {}, async (usar) => {
  const app = await usar(naViagem());
  const item = (i, n, v) => { app.clicar('[data-a="it-add"]'); app.digitar("#it-n-" + i, n); app.digitar("#it-p-" + i, v); };
  app.clicar('[data-a="new-exp"]'); app.clicar('[data-a="ed-mode"][data-v="itens"]');
  item(0, "Pão", "10,00"); app.clicar('[data-a="ed-save"]'); await espera();
  assert.equal(gravados(app, "despesas")[0].total, 1000);
  app.clicar('[data-a="edit-exp"]'); item(1, "Leite", "5,00"); app.clicar('[data-a="ed-save"]'); await espera();
  assert.equal(gravados(app, "despesas")[0].total, 1500);
});

caso("convite sobrevive à confirmação de e-mail em outra aba", {}, async (usar) => {
  const aba1 = await abrir({ url: "/?codigo=ABCDE23456" });
  assert.match(aba1.texto(), /Você recebeu um convite/);
  const local = { ...aba1.w.localStorage }; aba1.fechar();       // só o localStorage passa de uma aba para outra
  const aba2 = await usar(abrir({ local, viagem: viagemBase() }));
  await aba2.entrar();
  assert.ok(aba2.chamadas.some((c) => c.nome === "rachou_entrar"));
});

caso("convite na mesma aba entra na viagem depois do login", {}, async (usar) => {
  const app = await usar(abrir({ url: "/?codigo=ABCDE23456", viagem: viagemBase() }));
  await app.entrar();
  assert.equal(app.chamadas.find((c) => c.nome === "rachou_entrar").args.p_codigo, "ABCDE23456");
  assert.match(app.texto(), /Floripa/);
});

caso("link da viagem abre a viagem depois do login", {}, async (usar) => {
  const app = await usar(abrir({ url: "/?v=" + TRIP, viagem: viagemBase() }));
  await app.entrar();
  assert.match(app.texto(), /Floripa/);
});

caso("desmarcar item já lançado não o mostra em duas listas", {}, async (usar) => {
  const app = await usar(naViagem({ dados: { "mercado|m1": { text: "Gelo", done: true, expenseId: "e1", by: "a" } } }));
  app.clicar('nav [data-v="mercado"]'); app.clicar('[data-a="li-toggle"]'); await espera();
  assert.equal(app.w.document.querySelectorAll('[data-a="li-toggle"][data-id="m1"]').length, 1);
});

caso("o que está sendo digitado na lista não some quando outra pessoa grava algo", {}, async (usar) => {
  const app = await usar(naViagem());
  app.clicar('nav [data-v="mercado"]');
  app.digitar("#m-text", "Carvão"); app.digitar("#m-qty", "2");
  await app.js("loadAll()");
  assert.equal(app.$("#m-qty").value, "2");
  assert.equal(app.$("#m-text").value, "Carvão");
});

caso("pagamento que falha pode ser tentado de novo", {}, async (usar) => {
  let falha = true;
  const app = await usar(naViagem({ rpc: { rachou_put: () => !falha }, dados: { "despesas|e1": { title: "X", total: 1000, payer: "a", people: ["a", "b"], date: "2026-01-01" } } }));
  app.clicar('nav [data-v="acertos"]'); app.clicar('[data-a="pay"]');
  app.clicar('[data-a="pay-save"]'); await espera();
  assert.equal(app.$('[data-a="pay-save"]').disabled, false);
  falha = false; app.clicar('[data-a="pay-save"]'); await espera();
  assert.equal(app.$('[data-a="pay-save"]'), null, "a folha fecha");
});

caso("total ajustado à mão é mantido, e trocar para valor único leva a soma", {}, async (usar) => {
  const itens = { mode: "itens", title: "X", payer: "a", people: ["a", "b"], date: "2026-01-01", items: [{ id: "i", name: "Pão", price: 1000, people: ["a"] }] };
  const app = await usar(naViagem({ dados: { "despesas|e1": { ...itens, total: 900 }, "despesas|e2": { ...itens, total: 1000 } } }));
  app.clicar('[data-a="edit-exp"][data-id="e1"]'); assert.equal(app.$("#ed-total").value, "9,00"); app.clicar('[data-a="close"]');
  app.clicar('[data-a="edit-exp"][data-id="e2"]'); assert.equal(app.$("#ed-total").value, "");
  app.clicar('[data-a="ed-mode"][data-v="simples"]'); assert.equal(app.$("#ed-total").value, "10,00");
});

caso("criar grupo ou item limpa os campos", {}, async (usar) => {
  const app = await usar(naViagem());
  app.clicar('nav [data-v="turma"]');
  app.clicar('[data-a="ncr-toggle"][data-id="a"]'); app.clicar('[data-a="ncr-toggle"][data-id="b"]');
  app.digitar("#t-cname", "Amigos"); app.clicar('[data-a="add-circle"]'); app.$("#t-cname").blur(); await espera();
  assert.equal(app.$("#t-cname").value, ""); assert.equal(app.banco.get("viagem|atual").circles[0].name, "Amigos");
  app.clicar('nav [data-v="mercado"]');
  app.digitar("#m-text", "Gelo"); app.$("#m-by").value = "b"; app.clicar('[data-a="li-add"]'); await espera();
  assert.equal(gravados(app, "mercado")[0].by, "b");
  assert.equal(app.$("#m-text").value, ""); assert.equal(app.$("#m-by").value, "a");
});

caso("sair da conta esquece a viagem aberta", {}, async (usar) => {
  const app = await usar(naViagem());
  await app.js("onAuth('SIGNED_OUT', null)");
  assert.equal(app.js("S.tripId"), null);
});
