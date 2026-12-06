import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { GLTFParser } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  CLASSIC_TEXTURE_LOADER_PLUGIN,
  classicTextureLoaderPlugin,
  configureReplayModelLoader,
} from "./loader";

// Parser mínimo: só o que o plugin toca (manager, crossOrigin, requestHeader
// e o textureLoader atual). O textureLoader inicial é um ImageBitmapLoader
// simulado (o que o GLTFLoader escolhe no Chrome).
function mockParser(): GLTFParser {
  return {
    options: {
      manager: new THREE.LoadingManager(),
      crossOrigin: "anonymous",
      requestHeader: { "x-teste": "1" },
    },
    textureLoader: { isImageBitmapLoader: true },
  } as unknown as GLTFParser;
}

describe("classicTextureLoaderPlugin", () => {
  it("troca o ImageBitmapLoader pelo TextureLoader clássico", () => {
    const parser = mockParser();
    expect(parser.textureLoader).not.toBeInstanceOf(THREE.TextureLoader);
    const plugin = classicTextureLoaderPlugin(THREE, parser);
    expect(plugin.name).toBe(CLASSIC_TEXTURE_LOADER_PLUGIN);
    expect(parser.textureLoader).toBeInstanceOf(THREE.TextureLoader);
  });

  it("copia crossOrigin e requestHeader para o TextureLoader novo", () => {
    const parser = mockParser();
    classicTextureLoaderPlugin(THREE, parser);
    const tex = parser.textureLoader as THREE.TextureLoader;
    expect(tex.crossOrigin).toBe("anonymous");
    expect(tex.requestHeader).toEqual({ "x-teste": "1" });
  });
});

describe("configureReplayModelLoader", () => {
  it("registra o plugin no loader", () => {
    const loader = new GLTFLoader();
    configureReplayModelLoader(loader, THREE);
    const callbacks = (loader as unknown as { pluginCallbacks: unknown[] }).pluginCallbacks;
    expect(callbacks.length).toBeGreaterThan(0);
    // O callback registrado, quando chamado com um parser, troca o textureLoader.
    const cb = callbacks[callbacks.length - 1] as (parser: GLTFParser) => { name: string };
    const parser = mockParser();
    expect(cb(parser).name).toBe(CLASSIC_TEXTURE_LOADER_PLUGIN);
    expect(parser.textureLoader).toBeInstanceOf(THREE.TextureLoader);
  });
});
