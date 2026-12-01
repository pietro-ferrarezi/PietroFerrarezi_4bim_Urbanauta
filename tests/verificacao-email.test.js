import test from "node:test";
import assert from "node:assert/strict";
import { gerarCodigo, hashCodigo, codigoConfere, avaliarEnvio } from "../Backend/services/codigos_email.js";

const segredo = "chave-de-teste-com-mais-de-trinta-e-dois-bytes";
test("gera seis dígitos, inclusive preservando zeros à esquerda", () => {
  for (let i = 0; i < 100; i++) assert.match(gerarCodigo(), /^\d{6}$/);
  assert.ok(codigoConfere(1, "000001", hashCodigo(1, "000001", segredo), segredo));
});
test("o hash vincula código ao usuário e rejeita entradas inválidas", () => {
  const hash = hashCodigo(1, "123456", segredo);
  assert.ok(codigoConfere(1, "123456", hash, segredo));
  assert.equal(codigoConfere(2, "123456", hash, segredo), false);
  assert.equal(codigoConfere(1, "123457", hash, segredo), false);
  assert.equal(codigoConfere(1, "abc", hash, segredo), false);
  assert.throws(() => hashCodigo(1, "123456", "curto"));
});
test("limite de 60 segundos e cinco envios por hora", () => {
  const agora = Date.now();
  assert.deepEqual(avaliarEnvio(null, agora), { permitido: true, reiniciarJanela: true });
  const r = { criado_em: new Date(agora - 20_000), janela_envio_em: new Date(agora - 20_000), envios_na_janela: 1 };
  assert.deepEqual(avaliarEnvio(r, agora), { permitido: false, retryAfter: 40 });
  r.criado_em = new Date(agora - 61_000); r.janela_envio_em = new Date(agora - 120_000);
  assert.equal(avaliarEnvio(r, agora).permitido, true);
  r.envios_na_janela = 5;
  assert.equal(avaliarEnvio(r, agora).permitido, false);
  r.janela_envio_em = new Date(agora - 3_600_001);
  assert.deepEqual(avaliarEnvio(r, agora), { permitido: true, reiniciarJanela: true });
});
