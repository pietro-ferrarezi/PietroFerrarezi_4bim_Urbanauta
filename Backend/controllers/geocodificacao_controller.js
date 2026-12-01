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
export default {buscar};
