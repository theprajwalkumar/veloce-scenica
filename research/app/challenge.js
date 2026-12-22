// Keep v1 links and their seven original roads stable. Append new roads at the end.
export const utcDay=()=>Math.floor(Date.now()/86400000)
export const lengths=[3,6,12,24]
export const prizes={3:50,6:100,12:200,24:0}
export function schedule(day,km){
  const week=Math.floor((day+3)/7) // Monday UTC
  const period=km===24?week*7-3:day
  const index=km===3?day%7:(km===24?week:day)%17
  const key='strada:daily:best'+period+(km===3?'':':'+km)
  return {period,index,key}
}
export function trialHash({day,km},ms){
  return '#trial='+(km===3?'1.'+day:'2.'+day+'.'+km)+'.'+ms
}
export function parseTrial(hash,day=utcDay()){
  const parts=/^#trial=(?:1\.([0-9]{5})|2\.([0-9]{5})\.(6|12|24))\.([0-9]{5,7})$/.exec(hash)
  if(!parts)return null
  const date=Number(parts[1]||parts[2]),target=Number(parts[4])
  if(date>day||date<day-6||target<10000||target>3600000)return null
  return parts[1]?{date,target}:{date,target,km:Number(parts[3])}
}
export const medalKey=(pic,km)=>'strada:medal:'+pic+':'+km
export function medalRecord(old,ms){
  const best=Number(old?.best)||0
  return {best:best?Math.min(ms,best):ms,stars:best?Math.min(3,old.stars+(ms<best?1:0)):1}
}

// A weekly course can be retried. Stage awards stay with the road, not the week.
// The earned stage never substitutes for a finish or a timed personal best.
export const stages=[3,6,12,18]
export const stageBonus=10
export const stageKey=pic=>'strada:stage24:'+pic
export function stageAt(step){
  if(!Number.isInteger(step)||step<0||step>240)return 0
  for(let i=stages.length-1;i>=0;i--)if(step>=stages[i]*10)return stages[i]
  return 0
}
