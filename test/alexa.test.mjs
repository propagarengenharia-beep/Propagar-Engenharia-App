// Conversa inteira da skill com um estoque de mentira.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { atender } from "../src/lib/alexa.ts";

function cena() {
  const mats = [
    { id: "cim", nome: "Cimento CP-II 50 kg", un: "saco", saldo: 120 }, { id: "are", nome: "Areia média", un: "m³", saldo: -3 },
    { id: "ac2", nome: "Argamassa AC-II 20 kg", un: "saco", saldo: 60 }, { id: "ac3", nome: "Argamassa AC-III 20 kg", un: "saco", saldo: 10 },
  ];
  const feitos = new Map();
  const c = { mats, feitos, falhar: false, sessao: {} };
  const banco = {
    materiais: async () => mats.map((m) => ({ ...m })),
    gravar: async (cid, mat, q) => {
      if (feitos.has(cid)) return { mudou: false };
      const m = mats.find((x) => x.id === mat.id);
      if (m.saldo !== mat.saldo) return { mudou: true };
      m.saldo = q; feitos.set(cid, q);
      if (c.falhar) { c.falhar = false; throw new Error("rede caiu depois de gravar"); }
      return { mudou: false };
    },
  };
  let n = 0;
  c.pedir = async (request) => {
    // passa por JSON, como na vida real
    const r = JSON.parse(JSON.stringify(await atender({ session: { attributes: c.sessao }, request }, banco, () => "id" + ++n)));
    c.sessao = r.sessionAttributes ?? {}; c.fim = r.response.shouldEndSession;
    return r.response.outputSpeech?.text;
  };
  const slots = (o) => Object.fromEntries(Object.entries(o).map(([name, value]) => [name, { name, value }]));
  c.intent = (name, o = {}) => c.pedir({ type: "IntentRequest", intent: { name, slots: slots(o) } });
  c.diz = (t) => c.intent("ContarIntent", { frase: t });
  c.sim = () => c.intent("AMAZON.YesIntent"); c.nao = () => c.intent("AMAZON.NoIntent");
  return c;
}

test("abrir, contar, confirmar e gravar", async () => {
  const c = cena();
  assert.match(await c.pedir({ type: "LaunchRequest" }), /quantidade e o material/);
  assert.match(await c.diz("doze sacos de cimento"), /12 sacos\. No sistema tem 120\. Confirma\?/);
  assert.equal(c.mats[0].saldo, 120, "não grava antes do sim");
  assert.match(await c.sim(), /Gravado: 12 sacos .* Próximo\?/);
  assert.equal(c.mats[0].saldo, 12);
  assert.equal(c.fim, false);
});
test("saldo negativo é falado por extenso e pode ser zerado", async () => {
  const c = cena();
  assert.match(await c.intent("ItemIntent", { quantidade: "0", material: "areia" }), /tem menos 3/);
  await c.sim();
  assert.equal(c.mats[1].saldo, 0);
});
test("escolhe entre parecidos e corrige a quantidade", async () => {
  const c = cena();
  assert.match(await c.diz("vinte argamassas"), /Tenho 2 parecidos/);
  await c.diz("a segunda");
  assert.match(await c.nao(), /Quantos de Argamassa AC-III/);
  assert.match(await c.intent("ItemIntent", { quantidade: "25" }), /25 sacos/);
  await c.sim();
  assert.equal(c.mats[3].saldo, 25);
  assert.equal(c.mats[2].saldo, 60);
});
test("dois materiais na mesma frase, um de cada vez", async () => {
  const c = cena();
  await c.diz("doze sacos de cimento cinco metros cúbicos de areia");
  assert.match(await c.sim(), /Gravado.*Areia média: 5/);
  await c.sim();
  assert.deepEqual([c.mats[0].saldo, c.mats[1].saldo], [12, 5]);
});
test("caiu a rede: repetir o sim não grava duas vezes", async () => {
  const c = cena();
  await c.diz("doze sacos de cimento"); c.falhar = true;
  assert.match(await c.sim(), /Não consegui gravar/);
  assert.match(await c.sim(), /Gravado/);
  assert.equal(c.feitos.size, 1);
});
test("saldo mudou no meio: confirma de novo", async () => {
  const c = cena();
  await c.diz("doze sacos de cimento"); c.mats[0].saldo = 110;
  assert.match(await c.sim(), /saldo mudou.*tem 110/);
  assert.equal(c.mats[0].saldo, 110);
  await c.sim();
  assert.equal(c.mats[0].saldo, 12);
});
test("consulta, barulho, cancelar e sair", async () => {
  const c = cena();
  assert.match(await c.intent("ConsultarIntent", { frase: "cimento" }), /120 sacos/);
  await c.diz("doze sacos de cimento");
  assert.match(await c.diz("fecha o portão aí"), /Não entendi.*sim, não/);
  await c.intent("AMAZON.CancelIntent");
  assert.equal(c.mats[0].saldo, 120);
  await c.diz("parar");
  assert.equal(c.fim, true);
});
test("modelo de fala: uma frase livre por intenção e sempre com palavra antes", () => {
  const { languageModel: l } = JSON.parse(readFileSync(new URL("../alexa/modelo-pt-BR.json", import.meta.url))).interactionModel;
  assert.match(l.invocationName, /^[a-zà-ú]+( [a-zà-ú]+)+$/);
  for (const i of l.intents.filter((x) => x.slots?.some((s) => s.type === "AMAZON.SearchQuery"))) {
    assert.equal(i.slots.length, 1);
    for (const s of i.samples) assert.match(s, /^\S+.* \{frase\}$/);
  }
});
