// Carregador de modelos 3D do replay: força a decodificação clássica de texturas.
//
// O GLTFLoader do three.js usa, por padrão, o ImageBitmapLoader no Chrome
// (quando createImageBitmap existe). O ImageBitmapLoader busca a textura com
// fetch() na blob: URL criada a partir do bufferView e decodifica com
// createImageBitmap. Esse caminho falha no Chromium para as texturas WebP
// embutidas dos .glbz: o fetch do blob esbarra no connect-src da CSP (que
// não lista blob:) e/ou o createImageBitmap tem race com vários blobs ao
// mesmo tempo — o erro é engolido pelo .catch do loadTextureImage e o
// material fica sem mapa, ou seja, o modelo renderiza branco. O
// TextureLoader clássico usa <img>, cujo img-src da CSP já libera blob:
// e data:, e decodifica os mesmos blobs sem problema. É o caminho que o
// fórum do three.js recomenda para GLB com texturas embutidas quando o
// ImageBitmapLoader falha ("Couldn't load texture blob").
//
// Por isso, todo modelo do replay passa por aqui antes do parse: o plugin
// troca o textureLoader do parser pelo TextureLoader clássico. Se um dia
// o three.js resolver o ImageBitmapLoader (ou os modelos deixarem de usar
// WebP embutido), dá para remover este arquivo e o register no View3D.
import type { GLTFLoader, GLTFParser } from "three/examples/jsm/loaders/GLTFLoader.js";
import type * as THREE from "three";

/** Nome do plugin que força o TextureLoader clássico. */
export const CLASSIC_TEXTURE_LOADER_PLUGIN = "texture-loader-classico";

/**
 * Plugin do GLTFLoader: troca o textureLoader do parser pelo TextureLoader
 * clássico (Image). Recebe o namespace three (import dinâmico no View3D)
 * para não puxar o three para o bundle inicial.
 */
export function classicTextureLoaderPlugin(
  three: typeof THREE,
  parser: GLTFParser,
): { name: string } {
  const tex = new three.TextureLoader(parser.options.manager);
  tex.setCrossOrigin(parser.options.crossOrigin);
  tex.setRequestHeader(parser.options.requestHeader);
  parser.textureLoader = tex;
  return { name: CLASSIC_TEXTURE_LOADER_PLUGIN };
}

/** Registra o plugin no loader de modelos do replay. */
export function configureReplayModelLoader(loader: GLTFLoader, three: typeof THREE): void {
  loader.register((parser) => classicTextureLoaderPlugin(three, parser));
}
