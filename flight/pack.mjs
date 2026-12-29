import { gzipSync } from 'node:zlib'
// Convert the Blender export in memory. Keep the authoring asset untouched.
import { NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression } from '@gltf-transform/extensions'
import { MeshoptEncoder } from 'meshoptimizer'

export async function compressDistrict(bytes) {
  await MeshoptEncoder.ready
  const io = new NodeIO()
    .registerExtensions([EXTMeshoptCompression])
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
  const doc = await io.readBinary(bytes)
  // The runtime projects alloy and concrete in world space. Keep the
  // authored UVs only for glass, including the reflection capture pass.
  const keepUV = new Set()
  const unusedUV = new Set()
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const part of mesh.listPrimitives()) {
      const uv = part.getAttribute('TEXCOORD_0')
      if (part.getMaterial()?.getName() === 'Glass') keepUV.add(uv)
      else if (uv) {
        part.setAttribute('TEXCOORD_0', null)
        unusedUV.add(uv)
      }
      // Round metre coordinates to a binary grid (under 0.5 mm error
      // per axis). Avoid rounding the tiny cabin and vehicle details.
      if (['Cabin', 'Skimmer'].includes(mesh.getName())) continue
      const positions = part.getAttribute('POSITION').getArray()
      for (let i = 0; i < positions.length; i++)
        positions[i] = Math.round(positions[i] * 1024) / 1024
    }
  }
  for (const uv of unusedUV) if (!keepUV.has(uv)) uv.dispose()
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  return gzipSync(await io.writeBinary(doc), { level: 9 })
}
