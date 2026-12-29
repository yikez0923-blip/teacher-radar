export type Change={id:string;fields:string[]}
export type Batch={id:string;time:string;initial:boolean;jobs:Change[];notices:Change[];notes:string[]}
declare const __RADAR_UPDATES__:Batch[]
export const batches:Batch[]=typeof __RADAR_UPDATES__==='undefined'?[]:__RADAR_UPDATES__

export type Stamp={added:string;initial:boolean;revised?:string;fields?:string[]}
export function indexHistory(history:Batch[],type:'jobs'|'notices'){
 const map=new Map<string,Stamp>()
 for(const batch of [...history].reverse()){
  for(const change of batch[type]){
   const prev=map.get(change.id)
   if(!prev)map.set(change.id,{added:batch.time,initial:batch.initial})
   else if(change.fields.length)map.set(change.id,{...prev,revised:batch.time,fields:change.fields})
  }
 }
 return map
}
export const jobTimes=indexHistory(batches,'jobs')
export const noticeTimes=indexHistory(batches,'notices')
export function isRecent(at:string,now:number){
 const age=now-Date.parse(at.replace(' ','T')+':00+08:00')
 return age>=0&&age<7*86400000
}
export function summary(batch:Batch){
 const parts:string[]=[]
 for(const [label,items] of [['岗位',batch.jobs],['公告',batch.notices]] as const){
  const revised=items.filter(x=>x.fields.length).length
  if(items.length>revised)parts.push((batch.initial?'导入 ':'新增 ')+(items.length-revised)+' 条'+label)
  if(revised)parts.push('修订 '+revised+' 条'+label)
 }
 if(batch.notes.length)parts.push('功能更新 '+batch.notes.length+' 项')
 return parts.join(' · ')
}
