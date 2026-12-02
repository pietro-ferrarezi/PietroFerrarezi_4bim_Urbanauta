// Geocodificação opcional do endereço completo. Chave permanece no servidor.
const cache=new Map();
async function buscar(req,res){
  res.set("Cache-Control","private, no-store");
  const q=typeof req.query.endereco==="string"?req.query.endereco.trim():"";
  if(q.length<5||q.length>500)return res.status(400).json({message:"Informe um endereço completo."});
  if(!process.env.GEOAPIFY_API_KEY)return res.status(503).json({message:"Busca por endereço não configurada. Use o CEP ou posicione o marcador manualmente."});
  const chave=q.toLowerCase(), existente=cache.get(chave);
  if(existente&&existente.expira>Date.now())return res.json({resultados:existente.resultados});
  try{
    const url=new URL("https://api.geoapify.com/v1/geocode/search");
    url.search=new URLSearchParams({text:q,format:"json",lang:"pt",limit:"5",filter:"countrycode:br",apiKey:process.env.GEOAPIFY_API_KEY});
    const r=await fetch(url,{signal:AbortSignal.timeout(8000)});
    if(!r.ok)throw Error("geocodificação indisponível");
    const d=await r.json();
    const resultados=(d.results||[]).filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lon)).slice(0,5)
      .map(x=>({latitude:x.lat,longitude:x.lon,endereco:x.formatted||q}));
    if(cache.size>=500)cache.delete(cache.keys().next().value);
    cache.set(chave,{resultados,expira:Date.now()+3600000});
    return res.json({resultados});
  }catch{return res.status(503).json({message:"Busca indisponível. Selecione o ponto diretamente no mapa."});}
}
// Consulta explícita de CEP pelo servidor, sem depender de CORS.
const cacheCep=new Map();
async function buscarCep(req,res){
  res.set("Cache-Control","private, no-store");
  const cep=String(req.params.cep||"");
  if(!/^\d{8}$/.test(cep))return res.status(400).json({message:"Informe os oito dígitos do CEP."});
  const cached=cacheCep.get(cep);
  if(cached&&cached.expira>Date.now())return res.json(cached.dados);
  async function consultar(url){
    const r=await fetch(url,{signal:AbortSignal.timeout(6500),headers:{Accept:"application/json"}});
    if(r.status===404)return null;
    if(!r.ok)throw Error("Serviço indisponível");
    return r.json();
  }
  const [via,brasil]=await Promise.allSettled([consultar("https://viacep.com.br/ws/"+cep+"/json/"),consultar("https://brasilapi.com.br/api/cep/v2/"+cep)]);
  const a=via.status==="fulfilled"&&via.value&&!via.value.erro?via.value:null;
  const b=brasil.status==="fulfilled"&&brasil.value?brasil.value:null;
  if(!a&&!b){
    if(via.status==="fulfilled"&&brasil.status==="fulfilled")return res.status(404).json({message:"CEP não encontrado. Confira o número ou preencha manualmente."});
    return res.status(503).json({message:"Consulta de CEP indisponível. Preencha o endereço manualmente."});
  }
  const cidade=a?.localidade||b?.city||"",uf=a?.uf||b?.state||"";
  const endereco=[a?.logradouro||b?.street,a?.bairro||b?.neighborhood,[cidade,uf].filter(Boolean).join(" - "),cep.slice(0,5)+"-"+cep.slice(5)].filter(Boolean).join(", ");
  const c=b?.location?.coordinates;
  const num=v=>v!=null&&String(v).trim()!==""?Number(v):NaN;
  const latitude=num(c?.latitude),longitude=num(c?.longitude);
  const ponto=Number.isFinite(latitude)&&Number.isFinite(longitude)&&Math.abs(latitude)<=90&&Math.abs(longitude)<=180?{latitude,longitude}:null;
  const dados={endereco,ponto};
  if(cacheCep.size>=500)cacheCep.delete(cacheCep.keys().next().value);
  cacheCep.set(cep,{dados,expira:Date.now()+3600000});
  return res.json(dados);
}
export default {buscar,buscarCep};
