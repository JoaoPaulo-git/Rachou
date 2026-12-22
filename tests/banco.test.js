// Roda o supabase/schema.sql de verdade num Postgres em memória (PGlite) e confere quem pode o quê.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const db = await PGlite.create({ extensions: { pgcrypto } });
test.after(() => db.close());
const schema = readFileSync(new URL("../supabase/schema.sql", import.meta.url), "utf8");
// O mínimo do Supabase que o schema usa.
await db.exec(`
  create role anon; create role authenticated;
  create schema extensions; create schema auth; create schema storage;
  grant usage on schema auth, extensions, storage to anon, authenticated;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
  create table storage.buckets (id text primary key, name text, public boolean);
  create table storage.objects (id serial primary key, bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant insert on storage.objects to authenticated; grant usage on all sequences in schema storage to authenticated;
  create function storage.foldername(n text) returns text[] language sql as $$ select (string_to_array(n, '/'))[1:array_length(string_to_array(n, '/'), 1) - 1] $$;`);
await db.exec(schema);
const U = (n) => `00000000-0000-0000-0000-00000000000${n}`;
for (let i = 1; i <= 5; i++) await db.query("insert into auth.users values ($1)", [U(i)]);

async function como(n, sql, p = []) { // roda como a conta n (0 = visitante)
  await db.exec(`select set_config('app.uid', '${n ? U(n) : ""}', false); set role ${n ? "authenticated" : "anon"}`);
  try { return (await db.query(sql, p)).rows; } finally { await db.exec("reset role"); }
}
const f = async (n, nome, ...p) => (await como(n, `select public.${nome}(${p.map((_, i) => "$" + (i + 1))}) as r`, p))[0].r;
const criar = (n) => f(n, "rachou_criar_viagem", { name: "X", people: [{ id: "a" }] }, "a");

test("o schema pode rodar de novo sem perder dados", async () => {
  const v = await criar(1); await db.exec(schema);
  assert.equal(await f(1, "rachou_membro", v.trip_id), true);
});
test("quem não é da viagem não lê, não grava e não apaga", async () => {
  const v = await criar(1);
  await assert.rejects(como(2, "select * from rachou_list($1)", [v.trip_id]), /sem acesso/);
  assert.equal(await f(2, "rachou_put", v.trip_id, "despesas", "e", { total: 1 }), false);
  assert.equal(await f(2, "rachou_del", v.trip_id, "viagem", "atual"), false);
  assert.equal(await f(2, "rachou_apagar_viagem", v.trip_id), false);
  assert.equal((await como(1, "select * from rachou_list($1)", [v.trip_id])).length, 1);
});
test("visitante sem conta não chama nada, e ninguém acessa as tabelas direto", async () => {
  await assert.rejects(f(0, "rachou_entrar", "ABCDE23456"), /permission denied/);
  await assert.rejects(como(1, "select * from rc_viagens"), /permission denied/);
});
test("código de convite: entra, o trocado para de valer e só o dono troca", async () => {
  const v = await criar(1);
  assert.equal(await f(2, "rachou_entrar", v.codigo.slice(0, 5) + "-" + v.codigo.slice(5).toLowerCase()), v.trip_id);
  assert.equal(await f(2, "rachou_trocar_codigo", v.trip_id), null);
  assert.match(await f(1, "rachou_trocar_codigo", v.trip_id), /^[A-Z2-9]{10}$/);
  assert.equal(await f(3, "rachou_entrar", v.codigo), null);
  assert.equal(await f(2, "rachou_membro", v.trip_id), true);
});
test("20 códigos errados bloqueiam a conta", async () => {
  const v = await criar(1);
  for (let i = 0; i < 20; i++) assert.equal(await f(4, "rachou_entrar", "ERRADO"), null);
  assert.equal(await f(4, "rachou_entrar", v.codigo), "bloqueado");
});
test("duas contas não podem ser a mesma pessoa", async () => {
  const v = await criar(1); await f(2, "rachou_entrar", v.codigo);
  assert.equal(await f(2, "rachou_sou", v.trip_id, "a"), false);
  assert.equal(await f(2, "rachou_sou", v.trip_id, "b"), true);
});
test("dono sai: o membro mais antigo assume; o último a sair apaga a viagem", async () => {
  const v = await criar(1); await f(2, "rachou_entrar", v.codigo);
  await f(1, "rachou_sair", v.trip_id);
  assert.equal(await f(2, "rachou_dono", v.trip_id), true);
  await f(2, "rachou_sair", v.trip_id);
  assert.equal((await db.query("select 1 from rc_viagens where id = $1", [v.trip_id])).rows.length, 0);
});
test("fotos: só membros enviam, e só na pasta da viagem", async () => {
  const v = await criar(1), ins = "insert into storage.objects (bucket_id, name) values ('fotos', $1)";
  await como(1, ins, [v.trip_id + "/x.jpg"]);
  await assert.rejects(como(2, ins, [v.trip_id + "/x.jpg"]), /row-level security/);
});
test("ninguém troca a chave Pix do perfil de outra pessoa", async () => {
  const v = await criar(1); await f(2, "rachou_entrar", v.codigo); await f(2, "rachou_sou", v.trip_id, "b");
  await f(1, "rachou_put", v.trip_id, "perfis", "a", { pix: "ana@pix" });
  await f(2, "rachou_put", v.trip_id, "perfis", "a", { pix: "golpe@pix" }).catch(() => {});
  const r = await como(1, "select data from rachou_list($1) where col = 'perfis'", [v.trip_id]);
  assert.equal(r[0].data.pix, "ana@pix");
  await assert.rejects(f(2, "rachou_del", v.trip_id, "perfis", "a"), /perfil de outra pessoa/);
  assert.equal(await f(2, "rachou_put", v.trip_id, "perfis", "b", { pix: "bia@pix" }), true, "o próprio perfil continua editável");
});
