// In-page feedback collector. Keeps the user's message out of analytics; only the
// entry point and topic code are sent as GA4 event parameters.
import {feedbackConfig} from './feedback-config.js'
import {t} from './locale.js'

const CATEGORIES=[
  ['loading','Slow or stuck'],
  ['error','Error or black screen'],
  ['controls','Controls or tutorial'],
  ['share','Sharing or postcards'],
  ['translation','Translation'],
  ['other','Idea or other']
]
const SKIP=[['long','Too long'],['known','Already knew'],['phone','Hard on phone'],['other','Other']]

function el(tag,cls,text){
  const node=document.createElement(tag)
  if(cls)node.className=cls
  if(text!=null)node.textContent=text
  return node
}

export function createFeedback({report,context,snapshot}){
  const isDevServer=(location.hostname==='127.0.0.1'||location.hostname==='localhost')&&!globalThis.Capacitor?.isNativePlatform?.()
  const endpoint=isDevServer?'':feedbackConfig.endpoint
  let entry='menu',chosen='other',sending=false,detail={},skipTip='',skipTimer
  let dialog,textarea,status,send,chips=[],skipBar,errorButton

  function buildContext(extra={}){
    const base=typeof context==='function'?context():{}
    const snap=typeof snapshot==='function'?snapshot():{}
    const platform=globalThis.Capacitor?.isNativePlatform?.()?globalThis.Capacitor.getPlatform():'web'
    return {
      platform,time:new Date().toISOString(),
      url:location.origin+location.pathname,
      timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,
      screen:screen.width+'x'+screen.height,viewport:innerWidth+'x'+innerHeight,
      dpr:devicePixelRatio,online:navigator.onLine,...base,...snap,...detail,...extra
    }
  }
  function pick(category){
    chosen=CATEGORIES.some(([code])=>code===category)?category:'other'
    for(const chip of chips)chip.setAttribute('aria-pressed',String(chip.dataset.category===chosen))
  }
  function ensureDialog(){
    if(dialog)return dialog
    dialog=el('dialog','feedbackDialog')
    dialog.id='feedback'
    dialog.setAttribute('aria-label',t('Leave feedback'))
    const form=el('form')
    form.id='feedbackForm'
    form.noValidate=true
    const close=el('button','dismiss','×')
    close.type='button'
    close.setAttribute('aria-label',t('Close'))
    close.onclick=()=>dialog.close()
    form.append(close,el('h2',null,t('Leave feedback')))
    const cats=el('div','feedbackCats')
    cats.setAttribute('role','group')
    cats.setAttribute('aria-label',t('Leave feedback'))
    for(const [code,label] of CATEGORIES){
      const chip=el('button',null,t(label))
      chip.type='button'
      chip.dataset.category=code
      chip.setAttribute('aria-pressed','false')
      chip.onclick=()=>pick(code)
      chips.push(chip)
      cats.append(chip)
    }
    form.append(cats)
    textarea=el('textarea')
    textarea.id='feedbackText'
    textarea.rows=4
    textarea.maxLength=feedbackConfig.maxLength||1200
    textarea.placeholder=t('Tell us what happened (optional)')
    textarea.setAttribute('aria-label',t('Tell us what happened (optional)'))
    form.append(textarea)
    form.append(el('p','feedbackNote',t('StradaGame receives your message and game diagnostics. Do not include personal details.')))
    send=el('button',null,t('Send feedback'))
    send.id='feedbackSend'
    send.type='submit'
    form.append(send)
    status=el('p',null,'')
    status.id='feedbackStatus'
    status.setAttribute('role','status')
    status.setAttribute('aria-live','polite')
    form.append(status)
    form.onsubmit=submit
    dialog.append(form)
    document.body.append(dialog)
    return dialog
  }
  function closeSkip(){
    clearTimeout(skipTimer)
    if(skipBar)skipBar.hidden=true
  }
  function ensureSkipBar(){
    if(skipBar)return skipBar
    skipBar=el('aside','skipFeedback')
    skipBar.id='skipFeedback'
    skipBar.hidden=true
    skipBar.setAttribute('role','status')
    skipBar.append(el('span',null,t('Why did you skip the tips?')))
    for(const [code,label] of SKIP){
      const button=el('button',null,t(label))
      button.type='button'
      button.dataset.skip=code
      button.onclick=()=>{
        closeSkip()
        report('tutorial_skip_reason',{action:skipTip||'tips',reason:code})
        if(code==='other')open('tutorial_skip',{category:'controls',reason:'skip_other'})
      }
      skipBar.append(button)
    }
    const dismiss=el('button',null,'×')
    dismiss.type='button'
    dismiss.setAttribute('aria-label',t('Close'))
    dismiss.onclick=closeSkip
    skipBar.append(dismiss)
    document.body.append(skipBar)
    return skipBar
  }
  function ensureErrorButton(){
    if(errorButton)return errorButton
    errorButton=el('button',null,t('Report a problem'))
    errorButton.id='reportProblem'
    errorButton.type='button'
    errorButton.hidden=true
    errorButton.onclick=()=>open('error',{category:'error'})
    document.body.append(errorButton)
    return errorButton
  }
  async function submit(event){
    event?.preventDefault?.()
    if(sending)return
    const message=textarea.value.trim()
    const payload={...buildContext(),entry,category:chosen,message}
    status.textContent=''
    if(endpoint){
      sending=true
      send.disabled=true
      send.textContent=t('Sending…')
      try{
        const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',body:JSON.stringify(payload)})
        let result=null
        try{result=await response.json()}catch{}
        if(!response.ok||result?.success===false)throw Error('send failed')
        report('feedback_submit',{action:entry,reason:chosen})
        status.textContent=t('Thanks! We read every message.')
        send.disabled=true
        textarea.disabled=true
      }catch{
        report('feedback_error',{action:entry,reason:chosen})
        status.textContent=t('Could not send. Please try again.')
        send.disabled=false
        send.textContent=t('Send feedback')
      }finally{
        sending=false
      }
      return
    }
    try{
      await navigator.clipboard.writeText(JSON.stringify(payload,null,2))
      report('feedback_submit',{action:entry,reason:chosen})
      status.textContent=t('Feedback copied.')
    }catch{
      report('feedback_error',{action:entry,reason:chosen})
      status.textContent=t('Could not send. Please try again.')
    }
  }
  function open(from='menu',options={}){
    ensureDialog()
    closeSkip()
    entry=from
    detail={}
    for(const key of ['reason','phase','action','load_ms','load_band','attempt','lite','road','trial']){
      if(options[key]!==undefined&&options[key]!==null)detail[key]=options[key]
    }
    pick(options.category||(from==='error'?'error':'other'))
    textarea.value=options.message||''
    textarea.disabled=false
    send.disabled=false
    send.textContent=t('Send feedback')
    status.textContent=''
    if(!dialog.open)dialog.showModal()
    report('feedback_open',{action:entry,reason:chosen})
  }
  function askSkipReason(tip='tips'){
    ensureSkipBar()
    skipTip=tip
    skipBar.hidden=false
    clearTimeout(skipTimer)
    skipTimer=setTimeout(closeSkip,9000)
  }
  function showError(info={}){
    ensureErrorButton()
    detail={}
    for(const key of ['reason','phase','action','load_ms','load_band','attempt','lite','road']){
      if(info[key]!==undefined&&info[key]!==null)detail[key]=info[key]
    }
    errorButton.hidden=false
  }
  function hideError(){
    if(errorButton)errorButton.hidden=true
  }
  return {open,askSkipReason,showError,hideError}
}
