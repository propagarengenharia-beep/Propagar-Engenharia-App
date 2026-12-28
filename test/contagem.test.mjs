// node --test test/   (precisa do Node 22.18 ou mais novo, que lê .ts direto)
import test from "node:test";
import assert from "node:assert/strict";
import { conversar, entender, procurar } from "../src/lib/contagem.ts";

const mats = [
  ["cim", "Cimento CP-II 50 kg", "saco", 120], ["cbr", "Cimento branco 1 kg", "saco", 4], ["are", "Areia média", "m³", -3],
  ["blo", "Bloco cerâmico 14x19x29", "un", 3500], ["ver", "Vergalhão CA-50 10 mm", "barra", 240], ["ac2", "Argamassa AC-II 20 kg", "saco", 60],
  ["ac3", "Argamassa AC-III 20 kg", "saco", 10], ["tub", "Tubo PVC esgoto 100 mm", "barra", 45], ["f25", "Fio flexível 2,5 mm", "rolo", 30],
  ["f4", "Fio flexível 4 mm", "rolo", 12], ["and", "Andaime tubular", "peça", 80], ["pre", "Prego 17x27", "kg", 5],
].map(([id, nome, un, saldo]) => ({ id, nome, un, saldo }));
const L = { fase: "livre" };
const lido = (f) => entender(f).map((x) => [x.q, x.un, x.nome]);
const ids = (n) => procurar(n, mats).map((m) => m.id);

test("quantidades por extenso e em algarismo", () => {
  const q = (f) => entender(f)[0].q;
  assert.equal(q("doze sacos de cimento"), 12);
  assert.equal(q("cento e vinte e cinco blocos"), 125);
  assert.equal(q("dois mil e trezentos blocos"), 2300);
  assert.equal(q("3.500 blocos"), 3500);
  assert.equal(q("2,5 metros cúbicos de areia"), 2.5);
  assert.equal(q("dois e meio metros cúbicos de areia"), 2.5);
  assert.equal(q("meia dúzia de andaimes"), 6);
  assert.equal(q("mil e duzentos blocos"), 1200);
  assert.equal(q("acabou o cimento"), 0);
  assert.equal(q("não tem areia"), 0);
});
test("vários itens sem vírgula, como o celular transcreve", () => {
  assert.deepEqual(lido("doze sacos de cimento cinco barras de vergalhão"), [[12, "saco", "cimento"], [5, "barra", "vergalhao"]]);
  assert.deepEqual(lido("12 sacos de cimento, 3 barras de tubo de 100 mm e 5 quilos de prego").map((x) => x[0]), [12, 3, 5]);
  assert.deepEqual(lido("cimento doze sacos areia três metros cúbicos"), [[12, "saco", "cimento"], [3, "m3", "areia"]]);
});
test("medida do nome não vira quantidade", () => {
  assert.deepEqual(lido("dez rolos de fio de 2,5 mm"), [[10, "rolo", "fio 2.5 mm"]]);
  assert.deepEqual(lido("tubo de 100 mm quarenta barras").map((x) => x[0]), [40]);
  assert.deepEqual(lido("três argamassa ac 3").map((x) => x[0]), [3]);
  assert.equal(entender("tubo de 100")[0].q, null);
});
test("acha o material certo", () => {
  assert.deepEqual(ids("cimento cp 2"), ["cim"]);
  assert.deepEqual(ids("argamassa ac 3"), ["ac3"]);
  assert.deepEqual(ids("fio 2.5"), ["f25"]);
  assert.deepEqual(ids("blocos"), ["blo"]);
  assert.deepEqual(ids("cimento").sort(), ["cbr", "cim"]);
  assert.deepEqual(ids("geladeira"), []);
});
test("conversa: escolher, confirmar, corrigir", () => {
  let p = conversar(L, "doze sacos de cimento", mats);
  assert.equal(p.estado.fase, "escolher");
  p = conversar(p.estado, "o branco", mats);
  assert.equal(p.estado.fase, "confirmar");
  assert.equal(p.estado.mat.id, "cbr");
  p = conversar(p.estado, "não, são quinze", mats);
  assert.equal(p.estado.q, 15);
  assert.equal(p.gravar, undefined);
  p = conversar(p.estado, "sim", mats);
  assert.deepEqual([p.gravar.mat.id, p.gravar.q], ["cbr", 15]);
});
test("nunca grava sem o sim", () => {
  const c = conversar(L, "três rolos de fio de 4 mm", mats).estado;
  assert.equal(conversar(c, "me passa aquela escada ali", mats), null);
  assert.equal(conversar(c, "não", mats).estado.fase, "quantidade");
  assert.equal(conversar(c, "cancela", mats).estado.fase, "livre");
});
test("falta a quantidade, unidade diferente e consulta", () => {
  const p = conversar(L, "andaime", mats);
  assert.equal(p.estado.fase, "quantidade");
  assert.equal(conversar(p.estado, "setenta e oito", mats).estado.q, 78);
  assert.match(conversar(L, "20 quilos de areia", mats).diz, /unidade é m³/);
  assert.match(conversar(L, "quanto tem de areia", mats).diz, /-3 m³/);
});
