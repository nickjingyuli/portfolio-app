import { FileLoader } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { gunzipSync } from 'three/addons/libs/fflate.module.js'

// Vite serves the authoring GLB in development. Standalone and hosted
// builds use the same gzip-wrapped Meshopt stream, even on static hosts.
export function decodeDistrict(buffer) {
  const bytes = new Uint8Array(buffer)
  const data = bytes[0] === 31 && bytes[1] === 139 ? gunzipSync(bytes) : bytes
  return new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(data.byteLength === data.buffer.byteLength ? data.buffer : data.slice().buffer, '')
}

export class DistrictLoader extends FileLoader {
  load(url, done, progress, fail) {
    this.setResponseType('arraybuffer')
    return super.load(url, (buffer) => decodeDistrict(buffer).then(done, fail), progress, fail)
  }
}
