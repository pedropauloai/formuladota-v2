# Tira o minimapa do patch atual dos arquivos do próprio Dota 2 e grava em public/dota/minimap/minimap-<patch>-inteiro.jpg,
# como o minimapa do jogo: o mapa jogável inteiro (os dois portais e as duas bases) com uma margem no tom escuro do
# site. O enquadramento (células 56 a 200 nos dois eixos) é o mesmo que o site usa para pôr wards, mapa de calor,
# prédios e lutas em cima dela (MINIMAPS em src/lib/dota/match-vision.ts): mudou aqui, muda lá.
#
# Origem: resource/overviews/dota.txt (posição e escala da visão geral do mapa) e a arte em alta do mesmo mapa,
# materials/overviews/dota_psd_8b4a9409.vtex_c (1024x1024, RGBA), dentro do pak01_dir.vpk. O jogo desenha o
# minimapa com a dota_tga_d8178876 (512x512); a de 1024 é a mesma arte com 1,6% a mais de escala e 6 px mais
# para baixo, medido contra a de 512 (diferença média de 3,8 numa escala de 0 a 255 depois do encaixe).
# Precisa do Pillow. Uso: python scripts/dota/extrair-minimapa.py 742 ["C:/.../game/dota/pak01_dir.vpk"]

import re
import struct
import sys
from pathlib import Path

from PIL import Image, ImageFilter

DEFAULT_VPK = r"C:\Program Files (x86)\Steam\steamapps\common\dota 2 beta\game\dota\pak01_dir.vpk"
TEXTURE = "materials/overviews/dota_psd_8b4a9409.vtex_c"
OVERVIEW = "resource/overviews/dota.txt"
# A visão geral do jogo mede 1024 px de lado; a arte de 1024 encaixa nela com esta escala e este deslocamento.
OVERVIEW_PX = 1024
ART_SCALE = 1.016
ART_SHIFT_Y = 6.0
# Célula 56 na borda esquerda e de baixo, 200 na direita e de cima (128 unidades cada): a arte vai de 62 a 194.
CELL_MIN, CELL_SPAN, CELL_UNITS, CELL_CENTER = 56, 144, 128, 128
SIZE = 900
# A margem fora da arte no fundo dos painéis do site (--color-bg-base), com a borda da arte esfumada como no jogo.
MARGIN_RGB = (0x11, 0x13, 0x17)
FEATHER = 5
RGBA8888 = 4
OUT_DIR = Path(__file__).resolve().parents[2] / "public" / "dota" / "minimap"


def cstr(buf: bytes, pos: int) -> tuple[str, int]:
    end = buf.index(b"\x00", pos)
    return buf[pos:end].decode(errors="replace"), end + 1


def vpk_entries(dir_bytes: bytes) -> dict[str, tuple[int, int, int, bytes]]:
    """Índice do VPK v2: caminho -> (arquivo de dados, posição, tamanho, bytes de pré-carga)."""
    signature, version, _tree = struct.unpack_from("<III", dir_bytes, 0)
    if signature != 0x55AA1234 or version != 2:
        raise SystemExit("o arquivo não é um VPK v2")
    pos, entries = 28, {}
    while True:
        ext, pos = cstr(dir_bytes, pos)
        if not ext:
            return entries
        while True:
            folder, pos = cstr(dir_bytes, pos)
            if not folder:
                break
            while True:
                name, pos = cstr(dir_bytes, pos)
                if not name:
                    break
                _crc, preload, archive, offset, length, _end = struct.unpack_from("<IHHIIH", dir_bytes, pos)
                pos += 18
                entries[f"{folder}/{name}.{ext}"] = (archive, offset, length, dir_bytes[pos : pos + preload])
                pos += preload


def read_entry(vpk: Path, entry: tuple[int, int, int, bytes]) -> bytes:
    archive, offset, length, preload = entry
    if archive == 0x7FFF:
        raise SystemExit("arquivo guardado dentro do _dir.vpk: este script não lê esse caso")
    with open(vpk.with_name(vpk.name.replace("_dir.vpk", f"_{archive:03d}.vpk")), "rb") as fh:
        fh.seek(offset)
        return preload + fh.read(length)


def overview(text: str) -> tuple[float, float, float]:
    """pos_x, pos_y e escala (unidades do mundo por pixel da visão geral)."""
    values = {k: float(v) for k, v in re.findall(r"(pos_x|pos_y|scale)\s+(-?[\d.]+)", text)}
    return values["pos_x"], values["pos_y"], values["scale"]


def texture(data: bytes) -> Image.Image:
    """A textura RGBA8888 de um mip só: o cabeçalho do recurso aponta o bloco DATA com largura, altura e formato."""
    _size, _hv, _ver, block_offset, block_count = struct.unpack_from("<IHHII", data, 0)
    pos = 8 + block_offset
    for _ in range(block_count):
        kind = data[pos : pos + 4].decode()
        offset, _length = struct.unpack_from("<II", data, pos + 4)
        if kind == "DATA":
            start = pos + 4 + offset
            width, height, _depth = struct.unpack_from("<HHH", data, start + 20)
            fmt, mips = struct.unpack_from("<BB", data, start + 26)
        pos += 12
    if fmt != RGBA8888 or mips != 1:
        raise SystemExit(f"textura em formato {fmt} com {mips} mips: este script lê só RGBA8888 de um mip")
    return Image.frombytes("RGBA", (width, height), data[len(data) - width * height * 4 :])


def frame(art: Image.Image, pos_x: float, pos_y: float, scale: float) -> Image.Image:
    """Recorta a arte no enquadramento do site: cada pixel de saída vira uma célula, a célula vira um ponto do mundo."""
    span = CELL_SPAN * CELL_UNITS / SIZE / scale  # pixels da visão geral por pixel de saída
    left = ((CELL_MIN - CELL_CENTER) * CELL_UNITS - pos_x) / scale
    top = (pos_y - (CELL_MIN + CELL_SPAN - CELL_CENTER) * CELL_UNITS) / scale
    half = OVERVIEW_PX / 2
    k = 1 / ART_SCALE
    coeffs = (span * k, 0, half - half * k + left * k, 0, span * k, half - half * k + top * k + ART_SHIFT_Y)
    # Fora da arte o jogo guarda transparência: ela vira a margem escura, com a borda esfumada.
    placed = art.transform((SIZE, SIZE), Image.AFFINE, coeffs, resample=Image.BICUBIC)
    mask = placed.getchannel("A").filter(ImageFilter.GaussianBlur(FEATHER))
    return Image.composite(placed.convert("RGB"), Image.new("RGB", (SIZE, SIZE), MARGIN_RGB), mask)


def main() -> None:
    if len(sys.argv) < 2:
        raise SystemExit("uso: python scripts/dota/extrair-minimapa.py <patch, ex 742> [pak01_dir.vpk]")
    patch = sys.argv[1]
    vpk = Path(sys.argv[2] if len(sys.argv) > 2 else DEFAULT_VPK)
    entries = vpk_entries(vpk.read_bytes())
    pos_x, pos_y, scale = overview(read_entry(vpk, entries[OVERVIEW]).decode())
    out = OUT_DIR / f"minimap-{patch}-inteiro.jpg"
    frame(texture(read_entry(vpk, entries[TEXTURE])), pos_x, pos_y, scale).save(out, quality=88, optimize=True, progressive=True)
    print(f"gravado {out} (visão geral: pos {pos_x:.0f},{pos_y:.0f} escala {scale})")


if __name__ == "__main__":
    main()
