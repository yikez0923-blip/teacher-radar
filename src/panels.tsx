import {jobTimes} from './history'
import {MatchDetails} from './profile'
import {cycleLabel} from './catalog'
'use client'
import {useEffect,useRef,useState,type ReactNode,type FormEvent} from 'react'
import {X,MapPin,ExternalLink,Paperclip,Bookmark,ChevronLeft,ChevronRight,TriangleAlert,Trash2,FileText} from 'lucide-react'
import {Badge,CityArt} from './board'
import {cities,stages,eligibilities,kinds,day,cnDate,fit,fitReason,watch,majorOK,fmtCount,type Job} from './catalog'
export function Dialog({title,children,close}:{title:string,children:ReactNode,close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const d=ref.current!;d.showModal();const scroll=document.body.style.overflow;document.body.style.overflow='hidden';return ()=>{document.body.style.overflow=scroll;d.close()}},[])
 return <dialog ref={ref} aria-label={title} onClick={e=>{if(e.target===e.currentTarget)close()}} onCancel={e=>{e.preventDefault();close()}}>
   <div className="inner"><div className="modalHd"><strong>{title}</strong><button aria-label="关闭" className="iconBtn" onClick={close}><X size={22}/></button></div>{children}</div>
 </dialog>
}
const Link=({href,children}:{href:string,children:ReactNode})=><a href={href} target="_blank" rel="noopener noreferrer">{children}<ExternalLink size={15}/></a>
function Field({name,value}:{name:string,value?:ReactNode}){return <div className="field"><dt>{name}</dt><dd>{value||'待核实'}</dd></div>}
export function Details({x,now,saved,busy,mark,close,edit,remove}:{x:Job,now:number,saved:boolean,busy:boolean,mark:()=>void,close:()=>void,edit:()=>void,remove:()=>void}){
 const [deleting,confirm]=useState(false)
 const stamp=!x.personal?jobTimes.get(x.id):undefined
 return <Dialog title="岗位详情" close={close}><div className="scroll">
 <div className="detailTit"><CityArt city={x.city}/><div><h2>{x.school}</h2><div className="address"><MapPin size={15}/>{x.city} · {x.area||'区域待核实'}<span className="sep"/>{cycleLabel(x.cycle)} · {watch(x)?(x.review?.year||2028)+' 届可关注':'历史参考'}</div></div></div>
 <div className="lineTags"><span className="tag">{x.stage}语文</span><b>{x.cancelled?'计划取消':'招聘 '+fmtCount(x)}</b><span>{x.kind}</span><Badge job={x} now={now}/></div>
 {x.review?<MatchDetails result={x.review}/>:<div className="callout"><strong>2028 届资格初判 · {fit(x)}</strong><p>{fitReason(x)}</p>
 {x.personal&&<p>个人录入，未经站点核实。</p>}{!majorOK(x)&&!x.note.includes('专业')&&<p>学科教学（语文）专业是否符合要求待核实。</p>}</div>}
 {x.note&&<div className="warning"><TriangleAlert size={17}/>{x.note}</div>}
 <h3>公告与附件</h3><div className="links">{x.source?<Link href={x.source}><FileText size={17}/>{x.title||(x.personal?'录入的公告链接':'原始公告')}</Link>:<span>原文链接待补充</span>}{x.files.map(([name,url],i)=><Link href={url} key={i}><Paperclip size={16}/>{name}</Link>)}
  {/^tj27-[12]-/.test(x.id)&&!x.personal&&<details className="mirror"><summary>下载本站整理的天津语文岗位摘录</summary><a href={'./tj27-'+x.id.charAt(5)+'.csv'} download>第{x.id.charAt(5)}批语文岗位（CSV）</a><small>仅收录语文岗位。完整岗位表及应聘指南见上方官方链接。</small></details>}
 {!x.files.length&&<small>未收录独立附件，请查看原文。</small>}</div>
 <h3>报名安排</h3><dl><Field name="发布日期" value={cnDate(x.published)}/>
 {stamp&&<Field name={stamp.initial?'首次导入':'本站收录'} value={stamp.added}/>}
 {stamp?.revised&&<Field name="最近修订" value={stamp.revised+' · '+stamp.fields?.join('、')}/>}
 <Field name="开始报名" value={cnDate(x.start)}/><Field name="报名截止" value={cnDate(x.end)}/><Field name="报名说明" value={x.signup}/></dl>
 <h3>资格与考试</h3><dl><Field name="专业要求" value={x.major}/><Field name="学历学位" value={x.degree}/><Field name="教师资格" value={x.cert}/><Field name="其他条件" value={x.other}/><Field name="笔试面试" value={x.exam}/></dl>
 <p className="footnote">时间均为北京时间。{x.personal?'个人录入时间':'资料整理时间'} {cnDate(x.checked||(x.personal?null:'2026-12-28'))}。岗位人数为计划数，以最新官方公告为准。</p></div>
 <div className="modalFt">{deleting?<><span>删除这条个人岗位？</span><button className="secondary" onClick={()=>confirm(false)}>取消</button><button className="primary danger" onClick={remove} disabled={busy}>确认删除</button></>:<>
 {x.personal&&<><button className="iconBtn" title="删除" aria-label="删除" onClick={()=>confirm(true)}><Trash2 size={19}/></button><button className="secondary" onClick={edit}>编辑</button></>}
 <button className="secondary" disabled={busy} onClick={mark}><Bookmark size={17} fill={saved?'currentColor':'none'}/>{saved?'已收藏':'收藏'}</button>
 {x.source&&<a href={x.source} target="_blank" rel="noopener noreferrer" className="primary">{x.relay?'校招简章':x.personal?'公告链接':'官方原文'}<ExternalLink size={16}/></a>}</>}</div>
 </Dialog>
}
export function Editor({original:o,close,save,busy,problem}:{problem:string,original:Job|null,close:()=>void,save:(j:Job)=>void,busy:boolean}){
 const [err,invalid]=useState('')
 function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();invalid('');const data=new FormData(e.currentTarget),v=(k:string)=>String(data.get(k)||'').trim()
  const files:string[][]=v('files')?v('files').split('\n').map((line,i)=>{const p=line.trim().split(/\s+/),url=p.pop()||'';return [p.join(' ')||'附件 '+(i+1),url]}):[]
  if(!v('school'))return invalid('请填写招聘单位。')
  if([v('source'),...files.map(x=>x[1])].some(s=>s&&!/^https?:\/\//i.test(s)))return invalid('公告或附件请填写完整的 http 或 https 链接。')
  if(v('start')&&v('end')&&v('start')>v('end'))return invalid('报名截止时间应晚于开始时间。')
  save({id:o?.id||'u_'+crypto.randomUUID(),school:v('school'),city:v('city') as Job['city'],area:v('area'),cycle:+v('cycle'),stage:v('stage') as Job['stage'],count:v('count')?+v('count'):null,kind:v('kind'),fit:v('fit') as Job['fit'],published:v('published')||null,start:v('start')||null,end:v('end')||null,signup:v('signup'),degree:v('degree'),cert:v('cert'),major:v('major'),other:v('other'),exam:v('exam'),title:v('title'),source:v('source'),files,note:v('note'),personal:true,cancelled:data.has('cancelled')})
 }
 function choose(n:keyof Job,title:string,opts:readonly string[],fallback?:string){return <label>{title}<select name={n} defaultValue={String(o?.[n]??fallback??opts[0])}>{opts.map(x=><option key={x} value={x}>{x==='0'?'不限届别':x}</option>)}</select></label>}
 function field(n:keyof Job,title:string,placeholder='',type='text',wide=false){return <label className={wide?'wide':''}>{title}<input name={n} type={type} defaultValue={String(o?.[n]??'')} required={n==='school'} placeholder={placeholder} maxLength={n==='school'?100:n==='area'?55:2400} min={type==='number'?1:undefined} max={type==='number'?99999:undefined}/></label>}
 return <Dialog title={o?'编辑岗位':'录入岗位'} close={close}><form className="editor" onSubmit={submit}>
 <div className="scroll"><p className="hint">每次录入一个语文岗位。暂时不清楚的条件可留空，个人录入会标注为未核实。</p>
 <div className="formgrid">
 {field('school','招聘单位 *','填写学校或招聘单位','text',true)}
 {choose('city','城市',cities)}{field('area','所属区县','如昆山市')}
 {choose('stage','学段',stages)}{choose('cycle','招聘周期',['2028','2027','2026','2029','2030','0'])}
 {field('count','语文招聘人数','待核实','number')}{choose('kind','编制性质',kinds,'编制待核实')}
 {choose('fit','2028 届资格初判',eligibilities,'资格待核实')}{field('published','发布日期','','date')}
 {field('start','报名开始','','datetime-local')}{field('end','报名截止','','datetime-local')}
 {field('source','公告链接','https://','url',true)}
 {field('title','公告标题','','text',true)}
 {field('major','专业要求')}{field('degree','学历学位')}{field('cert','教师资格证')}{field('exam','笔试、面试形式')}
 {field('other','其他限制','毕业届别、本科专业、年龄等','text',true)}{field('signup','报名说明','岗位代码、报名渠道等','text',true)}
 <label className="wide">附件链接<textarea name="files" defaultValue={o?.files.map(a=>a.join(' ')).join('\n')} placeholder="每行一个，格式为 岗位表 https://…"/></label>
 {field('note','待核实事项','','text',true)}<label className="check wide"><input type="checkbox" name="cancelled" defaultChecked={o?.cancelled}/>招聘已取消</label>
 </div></div>
 <div className="modalFt">{(err||problem)&&<span className="caution">{err||problem}</span>}<button className="secondary" type="button" onClick={close}>取消</button><button className="primary" disabled={busy}>{busy?'正在保存':'保存岗位'}</button></div>
 </form></Dialog>
}
export function Calendar({jobs,marks,now,open,year}:{year:number,jobs:Job[],marks:string[],now:number,open:(x:Job)=>void}){
 const today=day(now),[month,setMonth]=useState(today.slice(0,7)),[active,select]=useState(''),[only,filter]=useState('全部岗位')
 const first=Date.parse(month+'-01T00:00:00Z')
 const positions=jobs.filter(j=>!j.cancelled&&(only==='全部岗位'||(only==='我的收藏'?marks.includes(j.id):only===year+' 届可关注'?watch(j):!watch(j))))
 const events=positions.flatMap(x=>[{type:'开始',date:x.start||'',x},{type:'截止',date:x.end||'',x}]).filter(a=>a.date.startsWith(month)).sort((a,b)=>a.date.localeCompare(b.date))
 const monthDays=new Date(first); monthDays.setUTCMonth(monthDays.getUTCMonth()+1,0)
 const pad=(new Date(first).getUTCDay()+6)%7
 function shift(n:number){const d=new Date(first);d.setUTCMonth(d.getUTCMonth()+n);setMonth(d.toISOString().slice(0,7));select('')}
 const shown=events.filter(a=>!active||a.date.startsWith(active))
 return <section className="subpage"><h1>报名日历</h1><p>按北京时间显示报名开始与截止日期。点击日期查看当天涉及的岗位。</p>
 <div className="calendar panel"><div className="calHd"><button aria-label="上个月" className="iconBtn" onClick={()=>shift(-1)}><ChevronLeft/></button>
 <label className="month">{month.slice(0,4)} 年 {Number(month.slice(5))} 月<input aria-label="跳转月份" type="month" value={month} onChange={e=>{if(e.target.value){setMonth(e.target.value);select('')}}}/></label><button aria-label="下个月" className="iconBtn" onClick={()=>shift(1)}><ChevronRight/></button><button className="secondary" onClick={()=>{setMonth(today.slice(0,7));select('')}}>本月</button>
 <select aria-label="日历范围" value={only} onChange={e=>{filter(e.target.value);select('')}}>{['全部岗位',year+' 届可关注','历史参考','我的收藏'].map(x=><option key={x} value={x}>{x==='0'?'不限届别':x}</option>)}</select></div>
 <div className="calGrid">{[...'一二三四五六日'].map(x=><b key={x}>{x}</b>)}{Array.from({length:pad},(_,i)=><i key={i}/>)}
 {Array.from({length:monthDays.getUTCDate()},(_,i)=>{const d=day(first+i*86400000),n=events.filter(a=>a.date.startsWith(d)),m=n.filter(a=>a.type==='开始').length;return <button key={d} aria-label={d+'，'+m+' 个开始，'+(n.length-m)+' 个截止'} aria-pressed={active===d} className={today===d?'today':''} onClick={()=>select(active===d?'':d)}><b>{i+1}</b>{m>0&&<small>开始 {m}</small>}{n.length>m&&<small className="ending">截止 {n.length-m}</small>}</button>})}
 </div></div>
 <div className="panel schedules"><h3>{active?cnDate(active):'本月'} · {shown.length} 项报名安排 {active&&<button onClick={()=>select('')}>查看整月</button>}</h3>
 {!shown.length?<p>所选时间内没有已收录的报名节点。</p>:shown.map(a=><button key={a.type+a.x.id} onClick={()=>open(a.x)}><span className={a.type==='截止'?'ending':''}>{cnDate(a.date).slice(5)} {a.type}</span><strong>{a.x.school}</strong><small>{a.x.stage}语文 · {a.x.city} · {watch(a.x)?year+' 届可关注':'历史参考'}</small><Badge job={a.x} now={now}/></button>)}</div>
 </section>
}
const departments:Record<string,[string,string][]>={
 郑州:[['市教育局 · 教师招录','https://zzjy.zhengzhou.gov.cn/jszl/index.jhtml'],['市人社局','https://zzrs.zhengzhou.gov.cn/']],
 南京:[['市教育局 · 教师招聘','https://edu.nanjing.gov.cn/bsfw/zpzk/'],['市人社局','https://rsj.nanjing.gov.cn/']],
 无锡:[['市教育局','https://jy.wuxi.gov.cn/'],['江阴市政府','https://www.jiangyin.gov.cn/'],['宜兴市政府','https://www.yixing.gov.cn/']],
 天津:[['市人社局 · 事业单位招聘','https://hrss.tj.gov.cn/ztzl/ztzl1/sydwgkzp/'],['市教育委员会','https://jy.tj.gov.cn/']],
 苏州:[['市人社局 · 通知公告','https://hrss.suzhou.gov.cn/jsszhrss/gsgg/list.shtml'],['昆山市政府','https://www.ks.gov.cn/'],['太仓市政府','https://www.taicang.gov.cn/'],['常熟市政府','https://www.changshu.gov.cn/'],['张家港市政府','https://www.zjg.gov.cn/']]
}
export function Channels({jobs,latest}:{jobs:Job[],latest:string}){
 const [city,setCity]=useState('')
 const rows=Array.from(new Map(jobs.filter(x=>!city||x.city===city).map(x=>[x.source,x])).values()).sort((a,b)=>(b.published||'').localeCompare(a.published||''))
 return <section className="subpage channels"><h1>公告来源</h1><p>最近整理于 {cnDate(latest)}，仅覆盖部分批次。可前往教育局、人社局和区县官网查找新公告，再用「录入岗位」补充。</p>
 <div className="channelsGrid">{cities.map(c=><section className="panel" key={c}><CityArt city={c}/><h3>{c}</h3>{departments[c].map(([label,url])=><Link key={url} href={url}>{label}</Link>)}</section>)}</div>
 <div className="panel schedules sources"><h3>已收录公告 · {rows.length}<select aria-label="选择来源城市" value={city} onChange={e=>setCity(e.target.value)}><option value="">全部城市</option>{cities.map(c=><option key={c}>{c}</option>)}</select></h3>
 {rows.map(x=><div key={x.source}><span>{x.city} · {cnDate(x.published)}</span><Link href={x.source}>{x.title}</Link><small>{x.relay?'校招线索待核实':'官方公告'}</small></div>)}</div></section>
}
