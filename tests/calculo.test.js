// O coração do app: dividir despesas e calcular quem deve a quem. Valores sempre em centavos.
import test from "node:test";
import assert from "node:assert/strict";
import { abrir, viagemBase } from "./_app.js";

const app = await abrir();
test.after(() => app.fechar());
const partes = (e) => app.json(`computeShares(${JSON.stringify(e)})`);
const soma = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const dinheiro = (s) => app.js(`parseMoney(${JSON.stringify(s)})`);

test("divisão igual não perde centavo", () => {
  app.usar({ trip: viagemBase() });
  assert.deepEqual(partes({ total: 1000, people: ["a", "b", "c"] }), { a: 334, b: 333, c: 333 });
});

test("por casal: o casal paga uma cota e quem está sozinho paga outra", () => {
  app.usar({ trip: viagemBase() });
  assert.deepEqual(partes({ total: 1000, by: "grupo", people: ["a", "b", "c"] }), { a: 250, b: 250, c: 500 });
});

test("por itens: cada um paga o que consumiu, e o desconto é proporcional", () => {
  app.usar({ trip: viagemBase() });
  const e = { mode: "itens", people: ["a", "b", "c"], items: [{ price: 600, people: ["a", "b"] }, { price: 400, people: ["c"] }] };
  assert.deepEqual(partes({ ...e, total: 1000 }), { a: 300, b: 300, c: 400 });
  assert.deepEqual(partes({ ...e, total: 500 }), { a: 150, b: 150, c: 200 });
});

test("quem deve a quem compensa compras e desconta Pix registrado", () => {
  app.usar({ trip: viagemBase(),
    expenses: [{ id: "1", total: 1000, payer: "a", people: ["a", "b"] }, { id: "2", total: 400, payer: "b", people: ["a", "b"] }],
    payments: [{ id: "p", from: "b", to: "a", amount: 100 }] });
  const r = app.json("pairs('pessoa')").map(({ debtor, creditor, amount }) => ({ debtor, creditor, amount }));
  assert.deepEqual(r, [{ debtor: "b", creditor: "a", amount: 200 }]);
  assert.deepEqual(app.json("pairs('casal')"), [], "dentro do casal não há dívida");
});

test("500 viagens sorteadas: as contas sempre fecham nos dois modos de acerto", () => {
  let s = 42; const rnd = (n) => ((s = (s * 1103515245 + 12345) % 2147483648) >> 8) % n; // sorteio repetível
  for (let v = 0; v < 500; v++) {
    const ids = Array.from({ length: 2 + rnd(6) }, (_, i) => "p" + i);
    const alguns = () => { const x = ids.filter(() => rnd(2)); return x.length ? x : [ids[rnd(ids.length)]]; };
    const trip = { name: "x", people: ids.map((id) => ({ id, name: id })), groups: ids.length > 3 ? [{ id: "g", members: ids.slice(0, 2) }] : [] };
    const expenses = Array.from({ length: 1 + rnd(8) }, (_, i) => {
      const e = { id: "e" + i, total: 1 + rnd(99999), payer: ids[rnd(ids.length)], people: alguns(), by: rnd(2) ? "grupo" : "pessoa" };
      if (rnd(2)) Object.assign(e, { mode: "itens", items: Array.from({ length: 1 + rnd(5) }, () => ({ price: rnd(5000), people: alguns() })) });
      return e;
    });
    const payments = Array.from({ length: rnd(3) }, (_, i) => ({ id: "x" + i, from: ids[0], to: ids[1], amount: 1 + rnd(9999) }));
    app.usar({ trip, expenses, payments });
    for (const e of expenses) {
      const p = partes(e);
      assert.equal(soma(p), e.total, "partes somam o total: " + JSON.stringify(e));
      assert.ok(Object.values(p).every((x) => x >= 0 && Number.isInteger(x)));
    }
    const { bal } = app.json("ledger()");
    assert.equal(soma(bal), 0, "saldos somam zero");
    for (const modo of ["pairs", "simplified"]) {
      const b = { ...bal };
      for (const t of app.json(`${modo}('pessoa')`)) { b[t.debtor] += t.amount; b[t.creditor] -= t.amount; }
      assert.ok(Object.values(b).every((x) => x === 0), modo + " quita todo mundo");
    }
  }
});

test("valores digitados em reais viram centavos", () => {
  for (const [t, c] of [["10", 1000], ["10,5", 1050], ["R$ 1.234,56", 123456], ["29.94", 2994], ["0,01", 1], ["", 0], ["abc", 0]]) assert.equal(dinheiro(t), c, t);
});

test("ponto de milhar sem vírgula: 2.400 é dois mil e quatrocentos", { todo: "FALHA: vira R$ 2,40" }, () => {
  assert.equal(dinheiro("2.400"), 240000);
  assert.equal(dinheiro("1.234.567"), 123456700);
});
