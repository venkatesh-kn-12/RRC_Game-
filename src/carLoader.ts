import { LoadingManager, type WebGLRenderer } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import js from "three/examples/jsm/libs/basis/basis_transcoder.js?url";
import wasm from "three/examples/jsm/libs/basis/basis_transcoder.wasm?url";

export function createLoader(renderer: WebGLRenderer) {
  const manager = new LoadingManager().setURLModifier((url) => {
    if (url.endsWith("basis_transcoder.js")) return js;
    if (url.endsWith("basis_transcoder.wasm")) return wasm;
    return url;
  });
  const ktx = new KTX2Loader(manager).setWorkerLimit(1).detectSupport(renderer);
  const loader = new GLTFLoader()
    .setKTX2Loader(ktx)
    .setMeshoptDecoder(MeshoptDecoder);
  return { loader, ktx };
}
