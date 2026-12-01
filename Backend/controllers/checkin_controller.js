import { pool } from "../database.js";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const consulta = `SELECT i.id_iniciativa,i.titulo,i.localizacao,i.id_estado,i.checkin_aberto,
  to_char(i.data_inicio,'YYYY-MM-DD"T"HH24:MI') AS data_inicio,
  ((CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo') BETWEEN i.data_inicio-INTERVAL '1 hour'
   AND COALESCE(i.data_fim+INTERVAL '2 hours',i.data_inicio+INTERVAL '12 hours')) AS no_horario
  FROM Iniciativa i WHERE i.codigo_checkin=$1::uuid`;
const inscricao = `SELECT mi.id_manifestacao,mi.id_estado,pa.id_estado AS estado_participacao
  FROM Manifestacao_Interesse mi JOIN Voluntario v ON v.id_voluntario=mi.id_voluntario
  LEFT JOIN Participacao pa ON pa.id_manifestacao=mi.id_manifestacao
  WHERE mi.id_iniciativa=$1 AND v.id_usuario=$2`;
function estado(i,m){
  if(m?.id_estado===2&&m.estado_participacao===2)return {permitido:false,confirmado:true,message:"Sua presença já foi confirmada."};
  if(!m||m.id_estado!==2||m.estado_participacao===3)return {permitido:false,message:"É necessário ter uma inscrição aceita e não ter desistido da iniciativa."};
  if(![1,2].includes(i.id_estado)||!i.checkin_aberto)return {permitido:false,message:"O check-in não está aberto. Procure o responsável."};
  if(!i.no_horario)return {permitido:false,message:"O check-in está fora do horário da iniciativa."};
  return {permitido:true,message:"Você pode confirmar sua presença."};
}
const erro=(res,e)=>{console.error("Check-in:",e.code||e.name);return res.status(500).json({message:"Não foi possível processar o check-in."});};
async function consultar(req,res){
  res.set("Cache-Control","private, no-store");
  if(!uuid.test(req.params.codigo))return res.status(404).json({message:"Código inválido."});
  try{
    const {rows:[i]}=await pool.query(consulta,[req.params.codigo]);
    if(!i)return res.status(404).json({message:"Código não encontrado."});
    const {rows:[m]}=await pool.query(inscricao,[i.id_iniciativa,req.session.userId]);
    return res.json({titulo:i.titulo,localizacao:i.localizacao,data_inicio:i.data_inicio,id_iniciativa:i.id_iniciativa,...estado(i,m)});
  }catch(e){return erro(res,e);}
}
async function confirmar(req,res){
  res.set("Cache-Control","private, no-store");
  if(!uuid.test(req.params.codigo))return res.status(404).json({message:"Código inválido."});
  const client=await pool.connect();
  try{
    await client.query("BEGIN");
    const {rows:[i]}=await client.query(consulta+" FOR UPDATE OF i",[req.params.codigo]);
    if(!i){await client.query("ROLLBACK");return res.status(404).json({message:"Código não encontrado."});}
    const {rows:[m]}=await client.query(inscricao+" FOR UPDATE OF mi",[i.id_iniciativa,req.session.userId]);
    const r=estado(i,m);
    if(r.confirmado){await client.query("COMMIT");return res.json(r);}
    if(!r.permitido){await client.query("ROLLBACK");return res.status(409).json(r);}
    await client.query(`INSERT INTO Participacao(data_confirmacao,id_manifestacao,id_estado)
      VALUES(CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo',$1,2)
      ON CONFLICT(id_manifestacao) DO UPDATE SET id_estado=2,data_confirmacao=EXCLUDED.data_confirmacao
      WHERE Participacao.id_estado=1`,[m.id_manifestacao]);
    await client.query("COMMIT");
    return res.json({confirmado:true,permitido:false,message:"Presença confirmada! Sua jornada foi atualizada."});
  }catch(e){await client.query("ROLLBACK");return erro(res,e);}finally{client.release();}
}
export default {consultar,confirmar};
