const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname)
const debug=local&&new URLSearchParams(location.search).get('graphics')
export const forceCinema=debug==='cinematic'

export function monitor(renderer){
  const started=performance.now(),failed=new Set(),fallback=new Set(),pending=new Set()
  let completed=0,frames=0,last=0,fps=0,overlay
  if(debug){
    overlay=document.createElement('pre')
    overlay.id='graphicsDiagnostics'
    overlay.style.cssText='position:fixed;top:12%;left:10px;z-index:9999;pointer-events:none;padding:12px;background:#071217e8;color:#e7fff3;font:12px/1.42 monospace;max-width:95vw;white-space:pre-wrap'
    document.body.append(overlay)
  }
  renderer.info.autoReset=false
  function loading(path){pending.add(path)}
  function loaded(path){
    pending.delete(path)
    completed=performance.now()-started
  }
  function error(path,e,replacement){
    loaded(path)
    failed.add(path)
    if(replacement)fallback.add(replacement)
    console.error(`[graphics] ${path} failed${replacement?' → '+replacement:''}`,e)
  }
  function report(){
    const gl=renderer.getContext(),{render,memory}=renderer.info
    return {api:gl.getParameter(gl.VERSION),renderer:renderer.constructor.name,
      buffer:`${gl.drawingBufferWidth}×${gl.drawingBufferHeight}`,pixelRatio:renderer.getPixelRatio(),
      fps:+fps.toFixed(1),ms:fps?+(1000/fps).toFixed(2):0,
      calls:render.calls,triangles:render.triangles,textures:memory.textures,
      assetMs:Math.round(completed),pending:[...pending],failed:[...failed],fallback:[...fallback]}
  }
  function end(snapshot){
    const now=performance.now()
    if(!last)last=now
    frames++
    if(now-last<500)return
    fps=frames*1000/(now-last);frames=0;last=now
    if(!overlay)return
    const x=snapshot()
    overlay.textContent=[
      `${x.quality} ${forceCinema?'FORCED':''} · ${x.renderer} · ${x.api}`,
      `${x.buffer} · ${x.pixelRatio}× · adaptive ${x.dynamic} · AF ${x.aniso}×`,
      `${x.fps} FPS · ${x.ms} ms · ${x.calls} draws · ${x.triangles} triangles`,
      `${x.textures} GPU textures · ${x.models} decoded meshes · ${x.assetMs} ms · ${x.pending.length} pending`,
      `Failures ${x.failed.length}: ${x.failed.join(', ')} · fallbacks ${x.fallback.length}: ${x.fallback.join(', ')}`,
      `${x.shadows} · ${x.reflections} · ${x.environment}`,
      x.passes.join(' → '),`${x.vehicle} · ${x.terrain}`,`LOD: ${x.lod}`
    ].join('\n')
  }
  return {loading,loaded,error,report,end,begin(){renderer.info.reset()},dispose(){overlay?.remove()}}
}
