import bcrypt from "bcrypt";
import { pool } from "../database.js";
import { gerarCodigo, avaliarEnvio, VALIDADE_MIN } from "./codigos_email.js";
import { hashRecuperacao, avaliarCodigoRecuperacao } from "./regras_recuperacao.js";

// Ambas as operações bloqueiam primeiro Usuario, serializando reenvios e redefinições.
export async function emitirRecuperacao(email) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: [usuario] } = await client.query(
      "SELECT id_usuario, email FROM Usuario WHERE email=$1 AND ativo AND email_verificado_em IS NOT NULL FOR UPDATE", [email]);
    if (!usuario) { await client.query("COMMIT"); return null; }
    const id = usuario.id_usuario;
    const { rows: [registro] } = await client.query("SELECT * FROM Recuperacao_Senha WHERE id_usuario=$1", [id]);
    const regra = avaliarEnvio(registro);
    if (!regra.permitido) { await client.query("COMMIT"); return null; }
    let codigo, hash;
    do {
      codigo = gerarCodigo();
      hash = hashRecuperacao(id, codigo);
    } while (hash === registro?.codigo_hash);
    await client.query(`
      INSERT INTO Recuperacao_Senha (id_usuario,codigo_hash,criado_em,expira_em,tentativas,janela_envio_em,envios_na_janela,utilizado_em)
      VALUES ($1,$2,NOW(),NOW() + $3 * INTERVAL '1 minute',0,NOW(),1,NULL)
      ON CONFLICT (id_usuario) DO UPDATE SET
        codigo_hash=EXCLUDED.codigo_hash, criado_em=EXCLUDED.criado_em, expira_em=EXCLUDED.expira_em,
        tentativas=0, utilizado_em=NULL,
        janela_envio_em=CASE WHEN $4 THEN NOW() ELSE Recuperacao_Senha.janela_envio_em END,
        envios_na_janela=CASE WHEN $4 THEN 1 ELSE Recuperacao_Senha.envios_na_janela+1 END
    `, [id, hash, VALIDADE_MIN, regra.reiniciarJanela]);
    await client.query("COMMIT");
    return { email: usuario.email, codigo };
  } catch (erro) {
    await client.query("ROLLBACK").catch(() => {});
    throw erro;
  } finally { client.release(); }
}

export async function redefinirSenha(email, codigo, novaSenha) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: [usuario] } = await client.query(
      "SELECT id_usuario FROM Usuario WHERE email=$1 AND ativo AND email_verificado_em IS NOT NULL FOR UPDATE", [email]);
    if (!usuario) { await client.query("COMMIT"); return false; }
    const id = usuario.id_usuario;
    const { rows: [registro] } = await client.query("SELECT * FROM Recuperacao_Senha WHERE id_usuario=$1 FOR UPDATE", [id]);
    const estado = avaliarCodigoRecuperacao(id, codigo, registro);
    if (estado === "incorreto") {
      await client.query("UPDATE Recuperacao_Senha SET tentativas=tentativas+1 WHERE id_usuario=$1", [id]);
    }
    if (estado !== "valido") { await client.query("COMMIT"); return false; }

    // Só calcula bcrypt após comprovar a posse do código.
    const senhaHash = await bcrypt.hash(novaSenha, 12);
    await client.query("UPDATE Usuario SET senha=$1, senha_versao=senha_versao+1 WHERE id_usuario=$2", [senhaHash, id]);
    await client.query("UPDATE Recuperacao_Senha SET utilizado_em=NOW() WHERE id_usuario=$1", [id]);
    await client.query("COMMIT");
    return true;
  } catch (erro) {
    await client.query("ROLLBACK").catch(() => {});
    throw erro;
  } finally { client.release(); }
}
