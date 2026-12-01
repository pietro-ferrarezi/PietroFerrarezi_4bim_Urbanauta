import { pool } from "../database.js";
import { gerarCodigo, hashCodigo, codigoConfere, avaliarEnvio, VALIDADE_MIN, LIMITE_TENTATIVAS } from "./codigos_email.js";
import { enviarCodigo } from "./email.js";

// A linha de Usuario é bloqueada primeiro em ambos os fluxos.
// Isso serializa reenvios e confirmações concorrentes para a mesma conta.
export async function emitirCodigo(id) {
  const client = await pool.connect();
  let codigo, email;
  try {
    await client.query("BEGIN");
    const { rows: [usuario] } = await client.query(
      "SELECT email, ativo, email_verificado_em FROM Usuario WHERE id_usuario=$1 FOR UPDATE", [id]);
    if (!usuario?.ativo || usuario.email_verificado_em) {
      await client.query("ROLLBACK");
      return { estado: "indisponivel" };
    }
    const { rows: [registro] } = await client.query(
      "SELECT * FROM Verificacao_Email WHERE id_usuario=$1", [id]);
    const regra = avaliarEnvio(registro);
    if (!regra.permitido) {
      await client.query("ROLLBACK");
      return { estado: "limite", retryAfter: regra.retryAfter };
    }
    codigo = gerarCodigo();
    email = usuario.email;
    const hash = hashCodigo(id, codigo);
    await client.query(
      `INSERT INTO Verificacao_Email
       (id_usuario, codigo_hash, criado_em, expira_em, tentativas, janela_envio_em, envios_na_janela, utilizado_em)
       VALUES ($1,$2,NOW(),NOW() + $3 * INTERVAL '1 minute',0,NOW(),1,NULL)
       ON CONFLICT (id_usuario) DO UPDATE SET
       codigo_hash=EXCLUDED.codigo_hash, criado_em=EXCLUDED.criado_em, expira_em=EXCLUDED.expira_em,
       tentativas=0, utilizado_em=NULL,
       janela_envio_em=CASE WHEN $4 THEN NOW() ELSE Verificacao_Email.janela_envio_em END,
       envios_na_janela=CASE WHEN $4 THEN 1 ELSE Verificacao_Email.envios_na_janela+1 END`,
      [id, hash, VALIDADE_MIN, regra.reiniciarJanela]);
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally { client.release(); }

  // SMTP fora da transação: não bloqueia a conexão do banco.
  // Falhas não autenticam o usuário; o próximo reenvio segue o limite normal.
  try {
    await enviarCodigo(email, codigo, VALIDADE_MIN);
    return { estado: "enviado" };
  } catch (err) {
    console.error("Falha no envio de verificação:", err.code || err.name);
    return { estado: "falha_envio" };
  }
}

export async function confirmarCodigo(id, codigo) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: [usuario] } = await client.query(
      "SELECT ativo, email_verificado_em FROM Usuario WHERE id_usuario=$1 FOR UPDATE", [id]);
    const { rows: [registro] } = await client.query(
      "SELECT * FROM Verificacao_Email WHERE id_usuario=$1 FOR UPDATE", [id]);
    let estado;
    if (!usuario?.ativo || usuario.email_verificado_em || !registro || registro.utilizado_em) {
      estado = "indisponivel";
    } else if (new Date(registro.expira_em).getTime() <= Date.now()) {
      estado = "expirado";
    } else if (registro.tentativas >= LIMITE_TENTATIVAS) {
      estado = "bloqueado";
    } else if (!codigoConfere(id, codigo, registro.codigo_hash)) {
      await client.query("UPDATE Verificacao_Email SET tentativas=tentativas+1 WHERE id_usuario=$1", [id]);
      estado = registro.tentativas + 1 >= LIMITE_TENTATIVAS ? "bloqueado" : "incorreto";
    } else {
      await client.query("UPDATE Usuario SET email_verificado_em=NOW() WHERE id_usuario=$1", [id]);
      await client.query("UPDATE Verificacao_Email SET utilizado_em=NOW() WHERE id_usuario=$1", [id]);
      estado = "confirmado";
    }
    await client.query("COMMIT");
    return estado;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally { client.release(); }
}
