import {useEffect,useState} from 'react'
import {ArrowUpRight,ChevronDown,ChevronRight,Megaphone,Sparkles} from 'lucide-react'
import {Dialog} from './panels'
import {cycleLabel,watch,type Job} from './catalog'
import {batches,summary,isRecent,type Stamp,type Batch} from './history'
import feed from '../data/notices.json'

const notices=new Map(feed.map(n=>[n.url,n]))
const key='teacher-radar.updates.seen.v1'
let seen=''
function lastSeen(){
 try{return localStorage.getItem(key)||seen}catch{return seen}
}
export function RecordTime({stamp,now}:{stamp?:Stamp;now:number}){
 if(!stamp)return null
 const recent=!stamp.initial&&isRecent(stamp.added,now)
 const revised=stamp.revised&&isRecent(stamp.revised,now)
 return <small className="recordTime">
  <time className={recent?'fresh':''} dateTime={stamp.added.replace(' ','T')+'+08:00'}>
   <em>{stamp.initial?'首次导入':recent?'新增':'本站收录'}</em> {stamp.added}</time>
  {stamp.revised&&<time className={revised?'revision':''} dateTime={stamp.revised.replace(' ','T')+'+08:00'} title={stamp.fields?.join('、')}>
   <em>修订</em> {stamp.revised}</time>}
 </small>
}

type Props={jobs:Job[];openJob:(job:Job)=>void}
function Entries({batch,jobs,openJob}:{batch:Batch;jobs:Map<string,Job>;openJob:Props['openJob']}){
 return <div className="entries">
  {batch.notes.length>0&&<ul>{batch.notes.map(note=><li key={note}>{note}</li>)}</ul>}
  {[...batch.jobs].sort(additionsFirst).map(({id,fields})=>{
   const job=jobs.get(id)
   if(!job)return null
   return <button key={id} onClick={()=>openJob(job)}>
    <em className={fields.length?'edited':''}>{batch.initial?'导入':fields.length?'修订':'新增'}岗位</em>
    <span>{job.school}<small>{job.city} · {job.stage}语文 · {cycleLabel(job.cycle)} · {watch(job)?'可关注':'历史参考'}</small>
    {!!fields.length&&<small>修订了{fields.join('、')}</small>}</span><ChevronRight size={16}/>
   </button>
  })}
  {[...batch.notices].sort(additionsFirst).map(({id,fields})=>{
   const n=notices.get(id)
   if(!n)return null
   return <a key={id} href={n.url} target="_blank" rel="noreferrer">
    <em className={fields.length?'edited':''}>{batch.initial?'导入':fields.length?'修订':'新增'}公告</em>
    <span>{n.title}<small>{n.city} · {n.kind} · {n.possible?'2028 届可能相关，待核实':'待核实'}{fields.length?' · 调整了'+fields.join('、'):''}</small></span><ArrowUpRight size={16}/>
   </a>
  })}
 </div>
}

// A long-lived tab should offer a refresh without replacing an open form.
function useNewVersion(){
 const [available,set]=useState(false)
 useEffect(()=>{
  if(!/^https?:$/.test(location.protocol)||batches[0]?.id==='preview')return
  let last=Date.now(),stopped=false
  async function check(){
   if(document.hidden||Date.now()-last<300000)return
   last=Date.now()
   try{
    const response=await fetch('./version.json?updates='+last,{cache:'no-store'})
    if(!response.ok)return
    const {latestUpdateId}=await response.json()
    if(!stopped&&typeof latestUpdateId==='string')set(!batches.some(batch=>batch.id===latestUpdateId))
   }catch{/* Leave the current catalog available offline. */}
  }
  const timer=window.setInterval(check,600000)
  document.addEventListener('visibilitychange',check)
  return ()=>{stopped=true;window.clearInterval(timer);document.removeEventListener('visibilitychange',check)}
 },[])
 return available
}
const additionsFirst=(a:{fields:string[]},b:{fields:string[]})=>Number(!!a.fields.length)-Number(!!b.fields.length)

export function UpdateCenter({jobs,openJob}:Props){
 const available=useNewVersion()
 const [seenId,read]=useState(lastSeen)
 const latest=batches[0]
 const [open,show]=useState(()=>!!latest&&!latest.initial&&latest.id!==seenId)
 const [limit,setLimit]=useState(8)
 if(!latest)return null
 const byId=new Map(jobs.filter(j=>!j.personal).map(j=>[j.id,j]))
 const last=batches.findIndex(b=>b.id===seenId)
 const firstData=batches.findIndex(b=>b.jobs.length||b.notices.length)
 function close(){
  seen=latest.id
  try{localStorage.setItem(key,seen)}catch{}
  read(seen);show(false);setLimit(8)
 }
 return <>
  <button className="releaseButton" onClick={()=>show(true)} aria-haspopup="dialog"><Megaphone size={16}/>更新公告<ChevronRight size={14}/></button>
  {available&&<button className="refreshUpdate" onClick={()=>location.reload()}>新内容已发布，刷新查看更新 <ChevronRight size={16}/></button>}
  {open&&<Dialog title="更新公告" close={close}>
   <div className="scroll releaseLog">
    <div className="releaseIntro"><div><Sparkles size={17}/>本次更新<time>{latest.time} · 北京时间</time></div>
     <strong>{summary(latest)}</strong>
     <Entries batch={latest} jobs={byId} openJob={openJob}/>
    </div>
    <h3>往期更新</h3>
    {batches.slice(1,Math.max(limit,last)).map((batch,i)=><details key={batch.id} open={!batch.initial&&(i+1===firstData||i+1<last)}>
     <summary><span><time>{batch.time}</time>{i+1<last&&<em>未读</em>}<b>{summary(batch)}</b></span><ChevronDown size={17}/></summary>
     <Entries batch={batch} jobs={byId} openJob={openJob}/>
    </details>)}
    {batches.length>Math.max(limit,last)&&<button className="moreUpdates" onClick={()=>setLimit(Math.max(limit,last)+8)}>查看更多更新<ChevronDown size={16}/></button>}
    <p>时间按本站公开版本的提交时间记录，均为北京时间。首次导入指迁入本站的时间。公告修订表示本站记录有变化，官方要求请以原文为准。</p>
   </div>
   <div className="modalFt releaseFt"><span>仅在内容有变化时提醒</span><button className="primary" onClick={close}>我知道了</button></div>
  </Dialog>}
 </>
}
