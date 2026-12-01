import { pool } from "../database.js";

const participar = async (req, res) => {
  const userId = req.session.userId ?? null;
  const id = Number(req.params.id);

  if (!userId) {
    return res.status(401).json({
      message: "Usuário não logado",
    });
  }

  if (
    !/^\d+$/.test(req.params.id) ||
    !Number.isInteger(id) ||
    id <= 0 ||
    id > 2147483647
  ) {
    return res.status(400).json({
      message: "ID inválido",
    });
  }

  try {
    // Buscar o voluntário vinculado ao usuário
    const voluntario = await pool.query(
      `
            SELECT id_voluntario
            FROM Voluntario
            WHERE id_usuario = $1
        `,
      [userId],
    );

    if (voluntario.rows.length === 0) {
      return res.status(403).json({
        message: "Voluntário não encontrado",
      });
    }

    // Verificar a existência da iniciativa
    const iniciativa = await pool.query(
      `
            SELECT id_estado, COALESCE(data_fim,data_inicio+INTERVAL '12 hours') >= (CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo') AS no_prazo
            FROM Iniciativa
            WHERE id_iniciativa = $1
        `,
      [id],
    );

    if (iniciativa.rows.length === 0) {
      return res.status(404).json({
        message: "Iniciativa não encontrada",
      });
    }

    // Verificar se a iniciativa aceita manifestações
    if (![1, 2].includes(iniciativa.rows[0].id_estado) || !iniciativa.rows[0].no_prazo) {
      return res.status(409).json({
        message: "Iniciativa indisponível para participação",
      });
    }

    // Registrar manifestação de interesse como pendente
    const manifestacao = await pool.query(
      `
            INSERT INTO Manifestacao_Interesse
                (data, id_voluntario, id_iniciativa, id_estado)
            SELECT NOW(), $1, I.id_iniciativa, 1
            FROM Iniciativa I
            WHERE I.id_iniciativa = $2
                AND I.id_estado IN (1, 2)
                AND COALESCE(I.data_fim,I.data_inicio+INTERVAL '12 hours') >= (CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo')
            ON CONFLICT (id_voluntario, id_iniciativa)
                DO NOTHING
            RETURNING id_manifestacao, data,
                id_voluntario, id_iniciativa, id_estado
        `,
      [voluntario.rows[0].id_voluntario, id],
    );

    if (manifestacao.rows.length === 0) {
      return res.status(409).json({
        message:
          "Já existe uma manifestação para esta iniciativa ou ela não está mais disponível",
      });
    }

    return res.status(201).json({
      message: "Manifestação de interesse registrada com sucesso!",
      manifestacao: manifestacao.rows[0],
    });
  } catch (err) {
    console.error(err.message);

    return res.status(500).json({
      message: "Erro interno do servidor",
    });
  }
};

const idValido = id => /^\d+$/.test(String(id)) && Number(id)>0 && Number(id)<=2147483647;
const dadosIniciativa = `
  SELECT i.id_iniciativa,i.titulo,i.descricao,i.localizacao,i.latitude,i.longitude,
    to_char(i.data_inicio,'YYYY-MM-DD"T"HH24:MI') AS data_inicio,
    to_char(i.data_fim,'YYYY-MM-DD"T"HH24:MI') AS data_fim,
    i.id_estado,i.vagas,i.id_projeto,p.titulo AS projeto,c.id_categoria,c.nome AS categoria,
    ea.nome AS estado,
    GREATEST(i.vagas-(SELECT COUNT(*)::int FROM Manifestacao_Interesse mi WHERE mi.id_iniciativa=i.id_iniciativa AND mi.id_estado=2),0) AS vagas_restantes
  FROM Iniciativa i JOIN Projeto p ON p.id_projeto=i.id_projeto
    JOIN Categoria c ON c.id_categoria=p.id_categoria
    JOIN Estado_Atividade ea ON ea.id_estado_ativ=i.id_estado
`;
const agoraLocal = "CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo'";
const disponivel = `i.id_estado IN (1,2) AND COALESCE(i.data_fim,i.data_inicio+INTERVAL '12 hours') >= (${agoraLocal})`;

async function mapa(req,res){
  res.set("Cache-Control","private, no-store");
  try {
    const {rows}=await pool.query(`${dadosIniciativa} WHERE ${disponivel} ORDER BY i.data_inicio,i.id_iniciativa`);
    return res.json({iniciativas:rows});
  }catch(e){console.error("Mapa:",e.code||e.name);return res.status(500).json({message:"Não foi possível carregar o mapa."});}
}
async function buscarIniciativa(req,res){
  if(!idValido(req.params.id))return res.status(400).json({message:"ID inválido."});
  res.set("Cache-Control","private, no-store");
  try{
    const {rows:[i]}=await pool.query(`${dadosIniciativa} WHERE i.id_iniciativa=$1`,[Number(req.params.id)]);
    if(!i)return res.status(404).json({message:"Iniciativa não encontrada."});
    const {rows:[m]}=await pool.query(`SELECT mi.id_estado,em.nome AS estado,pa.id_estado AS estado_participacao
      FROM Manifestacao_Interesse mi JOIN Voluntario v ON v.id_voluntario=mi.id_voluntario
      JOIN Estado_Manifestacao em ON em.id_estado_manis=mi.id_estado
      LEFT JOIN Participacao pa ON pa.id_manifestacao=mi.id_manifestacao
      WHERE mi.id_iniciativa=$1 AND v.id_usuario=$2`,[i.id_iniciativa,req.session.userId]);
    const {rows:[prazo]}=await pool.query(`SELECT ${disponivel} AS aberta FROM Iniciativa i WHERE i.id_iniciativa=$1`,[i.id_iniciativa]);
    return res.json({iniciativa:i,manifestacao:m||null,inscricoes_abertas:Boolean(prazo?.aberta),rota_interna:Boolean(process.env.GEOAPIFY_API_KEY)});
  }catch(e){console.error("Iniciativa:",e.code||e.name);return res.status(500).json({message:"Não foi possível carregar a iniciativa."});}
}
async function calcularRota(req,res){
  res.set("Cache-Control","private, no-store");
  const {latitude,longitude,modo}=req.body??{};
  const modos={walking:"walk",bicycling:"bicycle",driving:"drive"};
  if(!idValido(req.params.id)||typeof latitude!=="number"||typeof longitude!=="number"||
    !Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180||
    !Object.hasOwn(modos,modo))return res.status(400).json({message:"Informe uma origem e modalidade válidas."});
  if(!process.env.GEOAPIFY_API_KEY)return res.status(503).json({message:"Rota interna indisponível. Use o Google Maps."});
  try{
    const {rows:[i]}=await pool.query("SELECT latitude,longitude FROM Iniciativa WHERE id_iniciativa=$1",[Number(req.params.id)]);
    if(!i||i.latitude===null||i.longitude===null)return res.status(404).json({message:"Ponto de encontro ainda não confirmado."});
    // A origem é utilizada apenas nesta solicitação e não é armazenada.
    const url=new URL("https://api.geoapify.com/v1/routing");
    url.search=new URLSearchParams({waypoints:latitude+","+longitude+"|"+i.latitude+","+i.longitude,mode:modos[modo],format:"geojson",apiKey:process.env.GEOAPIFY_API_KEY});
    const r=await fetch(url,{signal:AbortSignal.timeout(10000)});
    if(!r.ok)throw Error("Routing indisponível");
    const d=await r.json(),f=d.features?.[0];
    if(!f||!["LineString","MultiLineString"].includes(f.geometry?.type)||
        !Number.isFinite(f.properties?.distance)||!Number.isFinite(f.properties?.time))
      return res.status(404).json({message:"Não encontramos um trajeto. Tente outra origem ou modalidade."});
    return res.json({geometria:f.geometry,distancia:f.properties.distance,segundos:f.properties.time});
  }catch(e){console.error("Rota:",e.code||e.name);return res.status(503).json({message:"Não foi possível calcular a rota interna. Use o Google Maps."});}
}
export default { participar, buscarIniciativa, mapa, calcularRota };
