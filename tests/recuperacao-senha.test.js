import test from "node:test";
import assert from "node:assert/strict";
import { hashCodigo, avaliarEnvio } from "../Backend/services/codigos_email.js";
import { hashRecuperacao, avaliarCodigoRecuperacao, emailRecuperacao, senhaValida } from "../Backend/services/regras_recuperacao.js";
const segredo = "segredo-exclusivamente-para-testes-32-bytes";
const agora = 1000000;
const registro = { codigo_hash: hashRecuperacao(1,"001234",segredo), expira_em: new Date(agora+600000), tentativas:0, utilizado_em:null };
test("códigos de cadastro e recuperação têm hashes diferentes e não são intercambiáveis", () => {
  assert.notEqual(registro.codigo_hash, hashCodigo(1,"001234",segredo));
  assert.equal(avaliarCodigoRecuperacao(1,"001234",registro,agora,segredo),"valido");
  assert.equal(avaliarCodigoRecuperacao(2,"001234",registro,agora,segredo),"incorreto");
  assert.equal(avaliarCodigoRecuperacao(1,"001234",{...registro,codigo_hash:hashCodigo(1,"001234",segredo)},agora,segredo),"incorreto");
});
test("código expirado, consumido ou bloqueado não pode ser usado", () => {
  for (const r of [{...registro,expira_em:new Date(agora)},{...registro,utilizado_em:new Date(agora-1)},{...registro,tentativas:5},null])
    assert.equal(avaliarCodigoRecuperacao(1,"001234",r,agora,segredo),"indisponivel");
});
test("reenvio respeita cooldown e limite persistente", () => {
  assert.equal(avaliarEnvio({criado_em:new Date(agora-20000),janela_envio_em:new Date(agora-20000),envios_na_janela:1},agora).permitido,false);
  assert.equal(avaliarEnvio({criado_em:new Date(agora-70000),janela_envio_em:new Date(agora-70000),envios_na_janela:5},agora).permitido,false);
});
test("validação de e-mail e limite de bcrypt em bytes", () => {
  assert.equal(emailRecuperacao("  A@EXAMPLE.COM "),"a@example.com");
  assert.equal(emailRecuperacao("a@"),null);
  assert.equal(senhaValida("abcdefgh"),true);
  assert.equal(senhaValida("1234567"),false);
  assert.equal(senhaValida("á".repeat(37)),false);
});
