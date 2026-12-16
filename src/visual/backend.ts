/** Diagnostics distinguish software rendering and comparable graphics
 * backends. Never retain a hardware name, device ID or driver version. */
export function rendererClass(gl: WebGLRenderingContext|WebGL2RenderingContext){
 const info=gl.getExtension('WEBGL_debug_renderer_info')
 const label=String(gl.getParameter(info?.UNMASKED_RENDERER_WEBGL??gl.RENDERER))
 if(/swiftshader|llvmpipe|software|lavapipe|Microsoft Basic Render|WARP|softpipe/i.test(label))return 'Software'
 if(/ANGLE.*Metal/i.test(label))return 'ANGLE Metal'
 if(/ANGLE.*(Direct3D|D3D)/i.test(label))return 'ANGLE Direct3D'
 if(/ANGLE.*Vulkan/i.test(label))return 'ANGLE Vulkan'
 if(/ANGLE.*OpenGL/i.test(label))return 'ANGLE OpenGL'
 return 'WebGL Renderer'
}
