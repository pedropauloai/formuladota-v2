"use server";

// Denúncia depois da partida da liga (spec em docs/conduta/spec.md, "Denúncia"). Quem valida é o banco
// (conduta_denunciar: só quem jogou, na janela, uma por par); aqui só a chave e o formato.

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { condutaLigaOn } from "@/lib/conduta/flag";
import { MOTIVOS_DENUNCIA } from "@/lib/conduta/regras";
import { createClient } from "@/lib/supabase/server";

const Denuncia = z.object({
  lobbyId: z.string().uuid(),
  denunciadoId: z.string().uuid(),
  motivo: z.enum(MOTIVOS_DENUNCIA),
  texto: z.string().trim().max(500).default(""),
  dotaMatchId: z.string().regex(/^\d{1,20}$/),
});

/** Códigos que a tela traduz (condutaLiga.erro.*); "ok" quando gravou. */
export type ResultadoDenuncia = "ok" | "ja_denunciou" | "fora_do_prazo" | "nao_jogou" | "partida_invalida" | "denunciado_invalido" | "motivo_invalido" | "texto_longo" | "generico";

const CONHECIDOS = new Set<ResultadoDenuncia>(["ok", "ja_denunciou", "fora_do_prazo", "nao_jogou", "partida_invalida", "denunciado_invalido", "motivo_invalido", "texto_longo"]);

export async function denunciarJogador(entrada: z.input<typeof Denuncia>): Promise<ResultadoDenuncia> {
  const dados = Denuncia.safeParse(entrada);
  if (!dados.success) return dados.error.issues.some((i) => i.path[0] === "texto") ? "texto_longo" : "motivo_invalido";
  if (!(await condutaLigaOn())) return "partida_invalida";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("conduta_denunciar", {
    p_lobby: dados.data.lobbyId,
    p_denunciado: dados.data.denunciadoId,
    p_motivo: dados.data.motivo,
    p_texto: dados.data.texto,
  });
  if (error) {
    console.error("[denunciarJogador]", error.message);
    return "generico";
  }
  const codigo = String(data) as ResultadoDenuncia;
  if (codigo === "ok") revalidatePath(`/partida/historico/${dados.data.dotaMatchId}`);
  return CONHECIDOS.has(codigo) ? codigo : "generico";
}
