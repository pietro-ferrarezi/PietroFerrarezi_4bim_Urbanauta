(() => {
  const $=s=>document.querySelector(s);
  const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=String(txt);return n;};
  const centro=[-24.0439,-52.3783];
  const cores=["#304bff","#237b31","#d54d16","#8a36a5","#087e8b","#9b6210"];
  const cor=i=>cores[Math.abs(Number(i)||0)%cores.length];
  const coords=(lat,lon)=>lat!==null&&lon!==null&&lat!==undefined&&lon!==undefined&&String(lat).trim()!==""&&String(lon).trim()!==""&&Number.isFinite(Number(lat))&&Number.isFinite(Number(lon))&&Math.abs(Number(lat))<=90&&Math.abs(Number(lon))<=180;
  const ponto=i=>coords(i.latitude,i.longitude)?[Number(i.latitude),Number(i.longitude)]:null;
  const data=v=>{if(!v)return "Não definido";const d=new Date(v+"-03:00");return Number.isNaN(d.getTime())?v:new Intl.DateTimeFormat("pt-BR",{dateStyle:"medium",timeStyle:"short",timeZone:"America/Sao_Paulo"}).format(d);};
  async function api(url,opts={}){
    const r=await fetch(url,{credentials:"same-origin",cache:"no-store",headers:{Accept:"application/json",...(opts.body?{"Content-Type":"application/json"}:{})},...opts});
    const d=await r.json().catch(()=>({}));
    if(r.status===401){location.assign("/login");throw Error("Sessão encerrada.");}
    if(!r.ok)throw Error(d.message||"Não foi possível concluir a operação.");
    return d;
  }
  function mapa(id,zoom=13){
    const area=document.getElementById(id);
    if(!window.L){area.textContent="Mapa indisponível. Verifique a conexão com a internet.";return null;}
    const m=L.map(area,{scrollWheelZoom:false}).setView(centro,zoom);
    const tiles=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'});
    const aviso=el("p","atlas-tile-aviso","Mapa-base indisponível. Verifique a internet; os pontos e endereços continuam disponíveis.");
    aviso.hidden=true;area.append(aviso);
    tiles.on("tileerror",()=>{aviso.hidden=false;});
    tiles.on("load",()=>{if(Object.values(tiles._tiles||{}).some(t=>t.el?.complete&&t.el.naturalWidth>0))aviso.hidden=true;});
    tiles.addTo(m);
    return m;
  }
  function marcador(m,p,c="#304bff",arrastar=false){
    // Marcador com HTML estático; a cor vem da paleta local, não do banco.
    const icon=L.divIcon({className:"atlas-pin",html:'<span style="background:'+c+'"></span>',iconSize:[28,36],iconAnchor:[14,34],popupAnchor:[0,-30]});
    return L.marker(p,{icon,draggable:arrastar}).addTo(m);
  }
  function linkIniciativa(i){const a=el("a","atlas-btn","Ver iniciativa ↗");a.href="/voluntario/iniciativas/"+encodeURIComponent(i.id_iniciativa);return a;}
  function rota(i,modo="walking"){const p=ponto(i),u=new URL("https://www.google.com/maps/dir/");u.searchParams.set("api","1");u.searchParams.set("destination",p?p.join(","):i.localizacao);u.searchParams.set("travelmode",modo);return u.href;}
  // A permissão do navegador não garante que o provedor consiga obter uma posição.
  function mensagemLocalizacao(erro){
    if(erro.code==="inseguro")return "A localização automática exige HTTPS ou localhost. Em HTTP pelo IP da rede, escolha o ponto no mapa.";
    if(erro.code==="sem_api")return "Este navegador não disponibiliza a localização automática.";
    if(erro.code===1)return "Permissão de localização negada. Confira as permissões deste site no navegador.";
    if(erro.code===2)return "O navegador não conseguiu determinar sua posição (erro 2). Confira a conexão e os serviços de localização ou tente outro navegador.";
    if(erro.code===3)return "O navegador não encontrou sua posição a tempo (erro 3). Tente novamente ou escolha um ponto manualmente.";
    return "Não foi possível determinar sua localização. Tente novamente.";
  }
  function localizar(){
    return new Promise((resolve,reject)=>{
      const falha=erro=>{
        // Não registrar coordenadas nem enviar a posição ao servidor.
        console.warn("[Urbanauta] Geolocalização:",{code:erro.code,message:erro.message,secureContext:window.isSecureContext,origin:location.origin});
        reject(Object.assign(new Error(mensagemLocalizacao(erro)),{code:erro.code}));
      };
      if(!window.isSecureContext){falha({code:"inseguro",message:"Contexto não seguro"});return;}
      if(!navigator.geolocation){falha({code:"sem_api",message:"API indisponível"});return;}
      try{
        navigator.geolocation.getCurrentPosition(pos=>{
          const {latitude,longitude,accuracy}=pos.coords;
          if(!coords(latitude,longitude)){falha({code:2,message:"Coordenadas inválidas"});return;}
          resolve({ponto:[latitude,longitude],precisao:Number.isFinite(accuracy)?accuracy:null});
        },falha,{enableHighAccuracy:false,timeout:30000,maximumAge:60000});
      }catch(erro){falha(erro);}
    });
  }
  window.Atlas={$,el,centro,cor,coords,ponto,data,api,mapa,marcador,linkIniciativa,rota,localizar};
})();
