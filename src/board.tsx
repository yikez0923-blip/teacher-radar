import {UpdateCenter,RecordTime} from './updates'
import {jobTimes} from './history'
import {ProfileEditor,useProfile} from './profile'
import {review,assessments} from './matching'
import {Backup,offlineFetch} from './storage'
import {NoticeList,UpdateLine} from './notices'
import {cycleLabel} from './catalog'
'use client'
import { useMemo,useEffect,useState,useRef, type ReactNode } from 'react'
import { Plus,LayoutGrid,CalendarDays,Bookmark,GraduationCap,Search,X,RotateCcw,Download,ChevronDown,MapPin,School,CalendarRange,ClipboardCheck,Clock3,Landmark,BookMarked,ArrowDownWideNarrow,ChevronLeft,ChevronRight,Info,ShieldCheck,FileSearch } from 'lucide-react'
import seed from '../data/jobs.json'
import {cities,stages,eligibilities,statuses,kinds,day,cnDate,fit,watch,majorOK,sortJobs,exportCSV,status,degreeShort,doctor, type Job} from './catalog'
import {Dialog,Details,Editor,Calendar,Channels} from './panels'
const pages=['岗位看板','报名日历','我的收藏','公告来源']
const menu=[LayoutGrid,CalendarDays,Bookmark,BookMarked]
const allCities=['全部城市',...cities]
const icons=[5,3,1,2,0,4]
const startFilters={city:'',stage:'',area:'',cycle:'',fit:'',state:'',kind:'',query:''}
type Filters=typeof startFilters
type Key=keyof Filters
const builtin=seed as Job[]
const timestamp=(x:string|null)=>x?.slice(0,10).replaceAll('-','.')||'待核实'
const short=(x:string|null)=>x?.slice(5).replace('T',' ').replace('-','.')||'待核实'
const size=12
export function SelectBox({label,icon,options,value,change,extra=''}:{label:string,icon?:ReactNode,options:readonly string[],value:string,change:(v:string)=>void,extra?:string}){
 return <label className={'pick '+extra+(value?' picked':'')}>{icon}<select aria-label={label} value={value} onChange={e=>change(e.target.value)}>{label&&<option value="">{label}</option>}{options.map(o=><option key={o}>{o}</option>)}</select><ChevronDown size={16}/></label>
}
export function CityArt({city}:{city:string}){const i=icons[allCities.indexOf(city)]??5;return <i className="art" aria-hidden style={{backgroundPosition:(i%3*50)+'% '+(i>2?100:0)+'%'}}/>}
export function Badge({job,now}:{job:Job,now:number}){const s=status(job,now);return <span className={'badge s'+statuses.indexOf(s)}>{s}</span>}
function BookButton({active,toggle,label}:{active:boolean,toggle:()=>void,label:string}){
 return <button className={'save iconBtn'+(active?' saved':'')} aria-label={(active?'取消收藏':'收藏')+label} aria-pressed={active} title={active?'取消收藏':'收藏岗位'} onClick={e=>{e.stopPropagation();toggle()}}><Bookmark size={21} fill={active?'currentColor':'none'}/></button>
}
function JobRow({x,now,saved,mark,open}:{x:Job,now:number,saved:boolean,mark:()=>void,open:()=>void}){
 const needsCheck=x.note||x.personal||x.relay
 return <article className="jobLine" onClick={open}>
   <div className="school">
     <button className="schoolName" onClick={e=>{e.stopPropagation();open()}}>{x.school}</button>
     <div className="address"><MapPin size={14}/>{x.city}{x.area?' · '+x.area:''}<span className="sep"/>{cycleLabel(x.cycle)}{x.personal?' · 自录':x.id.startsWith('wx26s')?<span className="articleCode"> · {x.id.slice(-4)} 岗</span>:null}</div>
   </div>
   <div className="position"><span className={'tag t'+stages.indexOf(x.stage)}>{x.stage}语文</span><span className="num">{x.count===null?'人数待核':<><b>{x.count}</b> 人</>}</span></div>
   <div className={'nature '+(x.kind==='事业编制'?'staff':'')}>{x.kind==='事业编制'&&<ShieldCheck size={16}/>}{x.kind}</div>
   <div className="degree">{degreeShort(x)}<small className={x.review?(fit(x)==='不符合'?'reviewNo':fit(x)==='需要核实'?'reviewCheck':'reviewPass'):needsCheck?'caution':''}>{x.review?fit(x)+(x.personal?' · 自录':''):x.personal?'个人录入 · 未核实':x.relay?'校招线索待核实':doctor(x)?'硕士不符合':needsCheck?'部分信息待核实':watch(x)?fit(x):majorOK(x)?'专业列入目录':'专业需核实'}</small></div>
   <div className="dates"><span>{short(x.start)} <span className="to">至</span> {x.end&&x.start&&x.end.slice(0,4)!==x.start.slice(0,4)?cnDate(x.end):short(x.end)}</span><small>{x.published?timestamp(x.published)+' 发布':'发布日期待核实'}</small>{!x.personal&&<RecordTime stamp={jobTimes.get(x.id)} now={now}/>}</div>
   <div className="stat"><Badge job={x} now={now}/></div>
   <div className="ops"><BookButton label={x.school} active={saved} toggle={mark}/><button className="view" onClick={e=>{e.stopPropagation();open()}}>详情</button></div>
 </article>
}
export default function Board({initialTime}:{initialTime:number}){
 const [now,setNow]=useState(initialTime),[page,go]=useState(0),[f,setF]=useState<Filters>(startFilters),[input,setInput]=useState('')
 const [tab,setTab]=useState<'watch'|'past'|null>(null),[sort,setSort]=useState('高中优先'),[offset,setOffset]=useState(0)
 const [updates,setUpdates]=useState<Job[]>([]),[personal,setPersonal]=useState<Job[]>([]),[stars,setStars]=useState<string[]>([])
 const [detail,open]=useState<Job|null>(null),[edit,setEdit]=useState<Job|'new'|null>(null),[tip,notice]=useState(''),[help,showHelp]=useState(false)
 const [saveError,setSaveError]=useState('');const [sync,setSync]=useState(''),[cloud,setCloud]=useState(''),[ready,setReady]=useState(false),[busy,setBusy]=useState(false)
 const msgTimer=useRef(0),top=useRef<HTMLElement>(null)
 function toast(t:string){notice(t);window.clearTimeout(msgTimer.current);msgTimer.current=window.setTimeout(()=>notice(''),3000)}
 async function fetchData(){
  try{const resp=await offlineFetch('/api/desk',{cache:'no-store'})
   if(resp.status===401){setSync('login');return}
   if(!resp.ok)throw Error()
   const d=await resp.json() as {items:Job[],marks:string[]};setPersonal(d.items);setStars(d.marks);setReady(true);setSync('')
  }catch{setSync('个人数据读取失败，请重试。')}
 }
 async function catalog(){
  try{const resp=await offlineFetch('/api/catalog',{cache:'no-store'});if(!resp.ok)throw Error()
    const data=await resp.json() as {updates:Job[]};setUpdates(data.updates);setCloud('')
  }catch{setCloud('公告更新读取失败，当前显示已载入的数据。')}
 }
 useEffect(()=>{const tick=()=>setNow(Date.now());tick();fetchData();catalog()
 const timer=window.setInterval(tick,30000)
 const onFocus=()=>{tick();fetchData();catalog()}
 window.addEventListener('focus',onFocus)
 return ()=>{window.clearInterval(timer);clearTimeout(msgTimer.current);window.removeEventListener('focus',onFocus)}},[])
 const {profile,save:saveProfile}=useProfile()
 const year=profile?.year||2028
 useEffect(()=>{setF(prev=>({...prev,fit:''}));setTab(null);setOffset(0)},[profile])
 const jobs=useMemo(()=>[...new Map([...builtin,...updates,...personal].map(j=>[j.id,j])).values()]
  .map(x=>profile?{...x,review:review(x,profile,now)}:x),[updates,personal,profile,now])
 const latest=updates.reduce((t,j)=>j.checked&&j.checked>t?j.checked:t,'2026-12-28')
 const saved=page===2,base=saved?jobs.filter(x=>stars.includes(x.id)):jobs
 const areas=Array.from(new Set(base.filter(x=>!f.city||f.city===x.city).map(x=>x.area).filter(Boolean)))
 const cycles=[...new Set([year,2028,2027,2026,0,...jobs.map(x=>x.cycle)])].sort((a,b)=>b-a).map(cycleLabel)
 const matches=(x:Job)=>{
  if(f.city&&f.city!==x.city||f.area&&f.area!==x.area||f.stage&&f.stage!==x.stage||f.cycle&&f.cycle!==cycleLabel(x.cycle)||f.state&&f.state!==status(x,now)||f.kind&&f.kind!==x.kind)return false
  if(f.fit&&!(f.fit==='专业明确列入'?majorOK(x):f.fit==='专业需核实'?!majorOK(x):f.fit==='仅看个人录入'?x.personal:f.fit===fit(x)))return false
  if(f.query){
    const text=[x.school,x.stage+'语文教师',x.area,x.city,x.major,x.cert,x.degree,x.kind,x.exam,x.title,x.signup,x.other,x.note,cycleLabel(x.cycle)].join('|').normalize('NFKC').toLowerCase().replace(/\s/g,'')
    if(!f.query.normalize('NFKC').toLowerCase().trim().split(/\s+/).every(q=>text.includes(q)))return false
  }
  return true
 }
 const filtered=base.filter(matches),future=filtered.filter(watch),past=filtered.filter(x=>!watch(x))
 const focused=tab?tab==='watch':future.length>0||(!past.length&&base.some(watch))
 const results=(focused?future:past).sort((a,b)=>sortJobs(a,b,sort,now))
 const slots=results.reduce((n,x)=>n+(x.cancelled?0:x.count||0),0)
 const totalPages=Math.ceil(results.length/size),current=Math.max(0,Math.min(totalPages-1,offset))
 const noCriteria=!Object.values(f).some(Boolean)
 function filter(k:Key,s:string){setF(prev=>({...prev,[k]:s,...(k==='city'?{area:''}:{})}));setOffset(0)
 if(k==='cycle'&&!s)setTab(null);if(k==='cycle'&&s)setTab(s===year+' 届'||s==='不限届别'?'watch':'past')
 if(k==='fit')setTab(null)
 }
 function reset(){setTab(null);setF(startFilters);setInput('');setOffset(0);setSort('高中优先')}
 function navigate(n:number){go(n);reset();setTab(null);window.scrollTo({top:0})}
 function show(w:boolean){setTab(w?'watch':'past');setOffset(0)}
 function move(n:number){setOffset(n);top.current?.scrollIntoView({block:'start',behavior:'instant'})}
 async function send(kind:string,item:string,remove:boolean,job?:Job){
   if(busy)return false
   if(!ready){toast(sync==='login'?'请先登录后保存':'正在连接个人数据，请稍后重试');return false}
   setSaveError('');setBusy(true)
   try{const r=await offlineFetch('/api/desk',{method:'POST',body:JSON.stringify({kind,item,remove,job}),headers:{'Content-Type':'application/json','X-Desk':'1'}})
   if(!r.ok)throw new Error((await r.json() as {error:string}).error)
   return true
   }catch(e){const msg=e instanceof Error&&e.message.includes('请')?e.message:'保存失败，请检查网络后重试';setSaveError(msg);toast(msg);return false}finally{setBusy(false)}
 }
 async function mark(x:Job){const remove=stars.includes(x.id)
  if(await send('mark',x.id,remove)){setStars(a=>remove?a.filter(k=>k!==x.id):[...a,x.id]);toast(remove?'已取消收藏':'已加入我的收藏')}
 }
 async function save(x:Job){
   if(await send('job',x.id,false,x)){
    const job={...x,personal:true,checked:day(Date.now())}
    setPersonal(a=>[...a.filter(t=>t.id!==x.id),job]);setEdit(null);navigate(0);const selected=profile?{...job,review:review(job,profile,Date.now())}:job;show(watch(selected));open(selected);toast('岗位已保存')
   }
 }
 async function remove(x:Job){if(await send('job',x.id,true)){setPersonal(a=>a.filter(k=>k.id!==x.id));setStars(a=>a.filter(k=>k!==x.id));open(null);toast('已删除个人岗位')}}
 const error=sync||cloud
 const board=page===0||page===2
 const nav=<nav>{pages.map((p,i)=>{const Icon=menu[i];return <button key={p} aria-current={page===i?'page':undefined} onClick={()=>navigate(i)}><Icon size={18}/>{p}{i===2&&stars.length>0&&<em>{stars.length}</em>}</button>})}</nav>
 return <>
 <header><div className="frame bar"><button className="brand" onClick={()=>navigate(0)}><img src="./assets/favicon.svg" alt=""/>教招手记</button>{nav}<button className="primary add" onClick={()=>{setSaveError('');setEdit('new')}}><Plus size={18}/>录入岗位</button></div></header>
 <main className="frame">
 {error&&<div className="banner">{error==='login'?<a href="/signin-with-chatgpt?return_to=/" target="_top">登录以使用收藏和个人录入</a>:<>{error}<button onClick={()=>{catalog();fetchData()}}>重新加载</button></>}</div>}
 {board?<><section className={'hero'+(saved?' favHero':'')}>
    <h1>{saved?'我的收藏':<>语文教师<span>招聘看板</span></>}</h1>
    <div className="profile"><GraduationCap size={19}/>{year} 届硕士<i/><span className="majorSummary">{profile?.master||'学科教学（语文）'}</span>
      <ProfileEditor profile={profile} onSave={p=>{saveProfile(p);reset();toast(p?'已保存档案，岗位初筛已更新':'已清除本机档案')}}/><Backup/></div>
    <form className="search" role="search" onSubmit={e=>{e.preventDefault();filter('query',input.trim());top.current?.scrollIntoView({block:'start'})}}>
      <Search size={20}/><input aria-label="搜索岗位" placeholder="搜索学校、区县、岗位代码或专业" value={input} onChange={e=>{setInput(e.target.value);filter('query',e.target.value.trim())}}/>
      {input&&<button type="button" className="iconBtn" aria-label="清空搜索" onClick={()=>{setInput('');filter('query','')}}><X size={16}/></button>}
      <button className="primary">搜索</button>
    </form>
 </section>
 {!saved&&<div className="newsbar"><NoticeList/><UpdateCenter jobs={jobs} openJob={open}/></div>}
 <section className="filters panel" aria-label="岗位筛选">
   <div className="cityList">{allCities.map((c,i)=>{const city=i?c:'';return <button key={c} aria-pressed={city===f.city} onClick={()=>filter('city',city)}><CityArt city={c}/><span>{c}</span></button>})}</div>
   <div className="choices">
     <SelectBox icon={<MapPin/>} label="全部区县" options={areas} value={f.area} change={s=>filter('area',s)}/>
     <SelectBox icon={<School/>} label="全部学段" options={stages} value={f.stage} change={s=>filter('stage',s)}/>
     <SelectBox icon={<CalendarRange/>} label="招聘周期" options={cycles} value={f.cycle} change={s=>filter('cycle',s)}/>
     <SelectBox icon={<ClipboardCheck/>} label="报考资格" options={[...(profile?assessments:eligibilities),'专业明确列入','专业需核实','仅看个人录入']} value={f.fit} change={s=>filter('fit',s)}/>
     <SelectBox icon={<Clock3/>} label="报名状态" options={statuses} value={f.state} change={s=>filter('state',s)}/>
     <SelectBox icon={<Landmark/>} label="编制性质" options={kinds} value={f.kind} change={s=>filter('kind',s)}/>
     <button className="reset" onClick={reset}><RotateCcw size={15}/>重置</button>
   </div>
 </section>
 <section ref={top} className="results panel">
   <div className="toolbar"><div className="tabs">
    <button aria-pressed={focused} onClick={()=>show(true)}>{year} 届可关注 <em>{future.length}</em></button>
    <button aria-pressed={!focused} onClick={()=>show(false)}>历史参考 <em>{past.length}</em></button>
    <button className="iconBtn help" title="分类和资格说明" aria-label="分类和资格说明" onClick={()=>showHelp(true)}><Info size={16}/></button>
   </div>
   <div className="tools"><span className="total">共 <b>{results.length}</b> 个岗位<i/>计划招 <b>{slots}</b> 人{results.some(x=>x.count==null)&&'（已知）'}</span>
    <label className="ordering"><ArrowDownWideNarrow size={17}/><select value={sort} aria-label="岗位排序" onChange={e=>{setSort(e.target.value);setOffset(0)}}>{['高中优先','最近收录','最新发布','截止时间','招聘人数'].map(x=><option key={x}>{x}</option>)}</select><ChevronDown size={14}/></label>
    <button className="export" disabled={!results.length} onClick={()=>{exportCSV(results,stars,now);toast('已导出 '+results.length+' 条岗位记录')}}><Download size={16}/>导出<span>结果</span></button>
    </div>
   </div>
   {results.length>0?<><div className="tableHead jobLine"><span>招聘单位</span><span>岗位 / 人数</span><span>编制性质</span><span>报考条件</span><span>报名时间</span><span>报名状态</span><span>操作</span></div>
   {results.slice(current*size,current*size+size).map(x=><JobRow key={x.id} x={x} now={now} saved={stars.includes(x.id)} open={()=>open(x)} mark={()=>mark(x)}/>)}
   {totalPages>1&&<div className="pager"><button disabled={!current} aria-label="上一页" onClick={()=>move(current-1)}><ChevronLeft size={17}/></button>{Array.from({length:totalPages},(_,i)=>i).filter(i=>i===0||i===totalPages-1||Math.abs(i-current)<3).map(i=><button key={i} aria-current={i===current?'page':undefined} onClick={()=>move(i)}>{i+1}</button>)}<button disabled={current+1>=totalPages} aria-label="下一页" onClick={()=>move(current+1)}><ChevronRight size={17}/></button></div>}
   </>:<div className="empty"><FileSearch/><h3>{saved&&!stars.length?'还没有收藏岗位':focused&&noCriteria?'暂未收录适合 '+year+' 届的岗位':'没有匹配的岗位'}</h3>
   <p>{saved&&!stars.length?'在岗位旁点一下书签，就可以在这里查看。':focused&&!saved&&noCriteria?'已收录的往届招聘可用于了解时间和条件。新公告以招聘单位发布为准。':'可以切换分类或调整筛选条件。'}</p>
   <div>{saved&&!stars.length?<button className="primary" onClick={()=>navigate(0)}>浏览岗位</button>:<>
   {!noCriteria&&<button className="secondary" onClick={reset}>清空筛选</button>}
   {!!(focused?past:future).length&&<button className="primary" onClick={()=>show(!focused)}>{focused?'查看历史参考':'查看 '+year+' 届岗位'}</button>}
   <button className="secondary" onClick={()=>navigate(3)}>查看公告来源</button></>}</div></div>}
 </section>
 </>:page===1?<Calendar year={year} jobs={jobs} marks={stars} now={now} open={open}/>:<Channels jobs={jobs.filter(x=>!x.personal)} latest={latest}/>}
 <footer><UpdateLine/><span>已收录部分公开岗位，资格及名额以官方最新公告为准。</span></footer>
 </main>
 {detail&&!edit&&<Details x={jobs.find(j=>j.id===detail.id)||detail} now={now} saved={stars.includes(detail.id)} busy={busy} close={()=>open(null)} mark={()=>mark(detail)} edit={()=>setEdit(detail)} remove={()=>remove(detail)}/>}
 {edit&&<Editor problem={saveError} original={edit==='new'?null:edit} close={()=>setEdit(null)} busy={busy} save={save}/>}
 {help&&<Dialog title="分类和资格说明" close={()=>showHelp(false)}><div className="intro"><h3>{year} 届可关注</h3><p>本届及不限届别、未发现明确排除条件的岗位。待核实条目不能视为报名资格确认。</p><h3>历史参考</h3><p>包括往届岗位、取消招聘和已明确不符的岗位。启用档案后，已截止的岗位也归入历史参考。</p><h3>报考资格</h3><p>{profile?'按本机档案逐项对照届别、学历、专业与教资。符合条件仅代表已核对的项目相符。仍有附加条件时标为可能符合，缺少关键依据时标为需要核实。':'默认按 2028 届学科教学（语文）硕士初筛。'}专业明确列入只说明目录提及专业，仍要核实本科专业、师范背景、年龄和教资。报名状态按北京时间计算，缺少关键时间时标记待核实。</p><p>人数按已收录语文岗位计划统计，不是录取人数。合并招聘的岗位按报名代码计数，选校范围见详情。</p></div></Dialog>}
 {tip&&<div className="toast" role="status">{tip}</div>}
 </>
}
