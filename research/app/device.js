// Coarse hardware labels for analytics: chip family and the browser's memory bucket.
// Driver versions and PCI ids are stripped so the value groups devices, not people.
export function chipName(raw=''){
  let name=String(raw).trim()
  const angle=name.match(/^ANGLE \((.*)\)$/)
  if(angle)name=angle[1].split(', ')[1]||angle[1]
  return name.replace(/^ANGLE Metal Renderer: /,'').replace(/\((TM|R)\)|\(0x[0-9a-f]+\)/gi,'')
    .replace(/\s(Direct3D|OpenGL|Vulkan|vs_|ps_).*$/i,'').replace(/\s+/g,' ').trim().slice(0,60)||'unknown'
}

export function memoryTier(memory=navigator.deviceMemory){
  return memory>0?memory+'gb':'unknown'
}

export function graphicsChip(gl){
  try{
    const info=gl?.getExtension('WEBGL_debug_renderer_info')
    return chipName(gl&&gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER))
  }catch{return 'unknown'}
}
