import test from "node:test";
import assert from "node:assert/strict";
import { calcularJornada } from "../Backend/services/jornada.js";
test("inscrição aceita não equivale a participação concluída", () => {
  const r = calcularJornada([{id_estado_manifestacao:2,id_estado_participacao:null,id_projeto:1}], []);
  assert.equal(r.indicadores.aceitas, 1);
  assert.equal(r.indicadores.atividades, 0);
  assert.equal(r.carimbos[0].conquistado, false);
});
test("conta projetos distintos, ignora desistências e libera carimbos reais", () => {
  const r = calcularJornada([
    {id_estado_manifestacao:2,id_estado_participacao:2,id_projeto:1,id_categoria:1,categoria:"Meio ambiente"},
    {id_estado_manifestacao:2,id_estado_participacao:2,id_projeto:1,id_categoria:1,categoria:"Meio ambiente"},
    {id_estado_manifestacao:2,id_estado_participacao:2,id_projeto:2,id_categoria:2,categoria:"Cultura"},
    {id_estado_manifestacao:2,id_estado_participacao:3,id_projeto:3,id_categoria:1,categoria:"Meio ambiente"}
  ], [{id_peticao:1}]);
  assert.equal(r.indicadores.atividades,3);
  assert.equal(r.indicadores.projetos,2);
  assert.equal(r.carimbos.find(c=>c.id==="voz-ativa").conquistado,true);
  assert.equal(r.carimbos.find(c=>c.id==="explorador").conquistado,true);
  assert.equal(r.carimbos.find(c=>c.id==="raizes-urbanas").conquistado,false);
});
