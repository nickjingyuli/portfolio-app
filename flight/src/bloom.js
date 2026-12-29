import { HalfFloatType, Vector2, WebGLRenderTarget } from 'three'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

// UnrealBloomPass adds back into its input. Keep a single HDR scene
// target instead of swapping two full-resolution buffers every frame.
export function createBloom() {
  const sceneTarget = new WebGLRenderTarget(1, 1, { type: HalfFloatType })
  const bloom = new UnrealBloomPass(new Vector2(1, 1), 0.42, 0.34, 0.88)
  const output = new OutputPass()
  output.renderToScreen = true
  // Only the scene needs depth testing. All blur stages are fullscreen.
  for (const target of [
    bloom.renderTargetBright,
    ...bloom.renderTargetsHorizontal,
    ...bloom.renderTargetsVertical,
  ]) target.depthBuffer = false

  return {
    resize(width, height, economy) {
      sceneTarget.setSize(width, height)
      const scale = economy ? 0.68 : 1
      bloom.setSize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)))
    },
    render(gl, scene, camera) {
      const previous = gl.getRenderTarget()
      try {
        gl.setRenderTarget(sceneTarget)
        gl.render(scene, camera)
        bloom.render(gl, null, sceneTarget)
        output.render(gl, null, sceneTarget)
      } finally {
        gl.setRenderTarget(previous)
      }
    },
    dispose() {
      sceneTarget.dispose()
      bloom.materialHighPassFilter.dispose()
      bloom.dispose()
      output.dispose()
    },
  }
}
