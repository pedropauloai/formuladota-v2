// Leitor mínimo do VPK v2 do Dota (pak01_dir.vpk + pak01_NNN.vpk): o índice e o conteúdo de um arquivo.
// O mesmo formato que o scripts/dota/extrair-minimapa.py lê, em TypeScript para o gerador das dicas.

import { closeSync, openSync, readFileSync, readSync } from "node:fs";

export const VPK_PADRAO = "C:/Program Files (x86)/Steam/steamapps/common/dota 2 beta/game/dota/pak01_dir.vpk";

interface Entrada {
  arquivo: number;
  posicao: number;
  tamanho: number;
  preCarga: Buffer;
}

function texto(buf: Buffer, pos: number): [string, number] {
  const fim = buf.indexOf(0, pos);
  return [buf.toString("utf8", pos, fim), fim + 1];
}

/** O índice do VPK: caminho → onde está o arquivo. */
export function lerIndice(caminhoDir: string): Map<string, Entrada> {
  const buf = readFileSync(caminhoDir);
  if (buf.readUInt32LE(0) !== 0x55aa1234 || buf.readUInt32LE(4) !== 2) throw new Error(`${caminhoDir} não é um VPK v2`);
  const entradas = new Map<string, Entrada>();
  let pos = 28;
  for (;;) {
    let ext: string;
    [ext, pos] = texto(buf, pos);
    if (!ext) return entradas;
    for (;;) {
      let pasta: string;
      [pasta, pos] = texto(buf, pos);
      if (!pasta) break;
      for (;;) {
        let nome: string;
        [nome, pos] = texto(buf, pos);
        if (!nome) break;
        const preCargaTamanho = buf.readUInt16LE(pos + 4);
        const arquivo = buf.readUInt16LE(pos + 6);
        const posicao = buf.readUInt32LE(pos + 8);
        const tamanho = buf.readUInt32LE(pos + 12);
        pos += 18;
        entradas.set(`${pasta}/${nome}.${ext}`, { arquivo, posicao, tamanho, preCarga: buf.subarray(pos, pos + preCargaTamanho) });
        pos += preCargaTamanho;
      }
    }
  }
}

/** O conteúdo de um arquivo de dentro do VPK. */
export function lerDoVpk(caminhoDir: string, indice: Map<string, Entrada>, caminho: string): Buffer {
  const entrada = indice.get(caminho);
  if (!entrada) throw new Error(`${caminho} não está no VPK`);
  if (entrada.arquivo === 0x7fff) throw new Error(`${caminho} está dentro do _dir.vpk: este leitor não cobre esse caso`);
  const pedaco = caminhoDir.replace(/_dir\.vpk$/, `_${String(entrada.arquivo).padStart(3, "0")}.vpk`);
  const corpo = Buffer.alloc(entrada.tamanho);
  const fd = openSync(pedaco, "r");
  try {
    readSync(fd, corpo, 0, entrada.tamanho, entrada.posicao);
  } finally {
    closeSync(fd);
  }
  return Buffer.concat([entrada.preCarga, corpo]);
}
