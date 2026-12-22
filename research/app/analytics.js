const locale=document.documentElement.lang
// Only measure the canonical site. No advertising signals, user IDs, save data or link fragments.
const tagId='G-7NWWE2DJRQ'
const enabled=location.hostname==='stradagame.com' && !navigator.globalPrivacyControl &&
  navigator.doNotTrack!=='1' && !new URLSearchParams(location.search).has('qa')
function gtag(){window.dataLayer.push(arguments)}
if(enabled){
  window.dataLayer??=[]
  gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'})
  gtag('consent','default',{analytics_storage:'denied',region:[
    'AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IS','IE','IT',
    'LV','LI','LT','LU','MT','NL','NO','PL','PT','RO','SK','SI','ES','SE','GB','CH'
  ]})
  gtag('js',new Date())
  gtag('config',tagId,{allow_google_signals:false,allow_ad_personalization_signals:false,
    page_location:location.origin+location.pathname+location.search})
  const tag=document.createElement('script')
  tag.async=true
  tag.src='https://www.googletagmanager.com/gtag/js?id='+tagId
  document.head.append(tag)
}
const names={'strada-menu':'drive_menu','strada-load':'drive_load','strada-leave':'drive_leave',
  'minigames-player-ready':'drive_ready','minigames-player-error':'drive_error',
  'strada-action':'drive_action','strada-moving':'drive_moving','strada-context':'drive_graphics',
  'strada-fm':'drive_radio'}
export function measure({event,action,road,trial,trial_km,run_id,seconds,weather,edition,reason,phase,lite,continuing,retrying,attempt,load_ms,pack,controls,orientation,load_band,assist_mode,frame_band,drive_mode,graphics_mode,gpu,device_memory}){
  if(!enabled)return
  const name=event==='strada-moving'&&[60,180,300].includes(seconds)?'drive_'+seconds+'s':
    ['trial_arrive','trial_share','trial_finish','trial_whatsapp','select_route'].includes(action)?action:names[event]||event
  gtag('event',name,{send_to:tagId,site_language:locale,action,road,trial,trial_km,run_id,seconds,weather,edition,reason,phase,lite,continuing,retrying,attempt,load_ms,pack,controls,orientation,load_band,assist_mode,frame_band,drive_mode,graphics_mode,gpu,device_memory})
}

