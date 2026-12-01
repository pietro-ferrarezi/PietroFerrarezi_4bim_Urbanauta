// Proteção básica por IP, em memória, para uma instância do servidor.
// Em produção distribuída, substituir por armazenamento compartilhado.
export function limitarRequisicoes(max, janelaMs) {
  const registros = new Map();
  return (req, res, next) => {
    const agora = Date.now();
    const chave = req.ip || req.socket.remoteAddress || "desconhecido";
    if (registros.size >= 10000) {
      for (const [ip, registro] of registros) {
        if (registro.fim <= agora) registros.delete(ip);
      }
      if (registros.size >= 10000 && !registros.has(chave)) {
        return res.status(429).json({ message: "Muitas solicitações. Tente novamente mais tarde." });
      }
    }
    let r = registros.get(chave);
    if (!r || r.fim <= agora) {
      r = { quantidade: 0, fim: agora + janelaMs };
      registros.set(chave, r);
    }
    if (r.quantidade >= max) {
      res.set("Retry-After", String(Math.ceil((r.fim - agora) / 1000)));
      return res.status(429).json({ message: "Muitas solicitações. Tente novamente mais tarde." });
    }
    r.quantidade++;
    next();
  };
}
