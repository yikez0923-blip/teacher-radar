import {RecordTime} from './updates'
import {noticeTimes} from './history'
import {useState} from 'react'
import {Bell,ChevronRight} from 'lucide-react'
import {cities,stages} from './catalog'
import {Dialog} from './panels'
import feed from '../data/notices.json'
import status from '../data/status.json'

type Notice={url:string;city:string;area:string;title:string;published:string|null;kind:string;possible:boolean;partial:boolean;times:string[];conditions:string[];evidence:string[];cycles:string[];stages:string[];files:string[][]}
const notices=feed as Notice[]
const run=status as typeof status & {trigger?:string;runId?:string}
const modes:Record<string,string>={'scheduled':'定时采集','scheduled-recovery':'定时补检','push-recovery':'发布时补检','manual':'手动采集'}
const history='https://github.com/yikez0923-blip/teacher-radar/actions'
const runLink=run.runId&&/^\d+$/.test(run.runId)?history+'/runs/'+run.runId:history
function overdue(){
 const due=new Date(Date.now()+8*3600000)
 due.setUTCHours(12,15,0,0)
 const target=due.getTime()-8*3600000
 const expected=Date.now()<target+3600000?target-86400000:target
 return !run.lastSuccess||Date.parse(run.lastSuccess)<expected
}
export function UpdateLine(){
 return <span>上次采集 {status.lastSuccess?.slice(0,16).replace('T',' ')||'暂无记录'} · 北京时间{overdue()&&<strong style={{color:'#a14513'}}> · 采集延迟</strong>}</span>
}
export function NoticeList(){
 const [open,show]=useState(false),[query,set]=useState(''),[city,select]=useState(''),[cycle,choose]=useState(''),[stage,level]=useState(''),[changes,toggle]=useState(false)
 const alerts=notices.filter(n=>n.possible).length
 const filtered=notices.filter(n=>(!city||city===n.city)&&(!cycle||n.cycles.includes(cycle))&&(!stage||n.stages.includes(stage))&&(!changes||n.kind!=='招聘')&&query.trim().split(/\s+/).every(k=>[n.title,n.city,n.kind,n.area,...n.times,...n.evidence,...n.conditions].join('').includes(k)))
 const rank=(n:Notice)=>n.possible?0:n.stages.includes('高中')?1:n.stages.includes('初中')?2:n.stages.includes('小学')?3:n.evidence.length?4:5
 filtered.sort((a,b)=>rank(a)-rank(b)||(b.published||'').localeCompare(a.published||''))
 return <><button className="noticeButton" onClick={()=>show(true)}>
 <b><Bell size={16}/>{alerts?'2028 届待核实线索 '+alerts+' 条':'公告追踪 · '+notices.length+' 条待核实'}<ChevronRight size={15}/></b>
 <span><UpdateLine/> · 已读 {status.read}/{status.total}</span></button>
 {open&&<Dialog close={()=>show(false)} title="官方公告追踪"><div className="feed">
 <p><UpdateLine/>。读到 {status.read}/{status.total} 个入口，{status.partial} 条详情或附件未完整读取。</p>
 <p>每天 12:15 计划采集，12:35、13:45 和 19:57 复查。GitHub 可能延迟执行，上方显示实际采集时间。</p>
 <a href={runLink} target="_blank" rel="noreferrer">{modes[run.trigger||'']||'公告采集'} · 查看 GitHub 运行记录</a>
 {status.failed.length>0&&<details><summary>查看本次未读的入口</summary>{status.failed.join('、')}</details>}
 <p>下列公告及岗位表摘录由程序初筛，均待核实。可能包括已截止的往届批次，也可能尚未确认语文学科。报名时间、专业和届别以原文为准。核实后的岗位见看板。</p>
 <div className="feedFilter"><input aria-label="检索公告" placeholder="搜索公告、地区或专业" value={query} onChange={e=>set(e.target.value)}/>
 {([['城市',cities,city,select],['学段',stages,stage,level],['届别',['2028 届','2027 届','不限届别','2026 届'],cycle,choose]] as const).map(([label,options,v,change])=><select key={label} aria-label={'公告'+label} value={v} onChange={e=>change(e.target.value)}><option value="">全部{label}</option>{options.map(x=><option key={x}>{x}</option>)}</select>)}
 <label><input type="checkbox" checked={changes} onChange={e=>toggle(e.target.checked)}/> 仅看变动</label></div>
 <p>共 {filtered.length} 条 · 高中优先</p>
 {filtered.map(n=><section key={n.url}><small>{n.city} · {n.published||'发布日期待核实'} · {n.kind} · {n.cycles.join(' / ')||'届别待核实'}{n.partial?' · 详情不完整':''}</small>
 <h3><a href={n.url} target="_blank" rel="noreferrer">{n.title} ↗</a></h3>
 <p>{n.possible?'2028 届可能相关，需核对毕业与取证期限。':''}{n.evidence.length?'发现语文相关内容':'是否含语文岗位待核实'} · {n.times[0]||'报名时间待核实'}</p>
 <RecordTime stamp={noticeTimes.get(n.url)} now={Date.now()}/>
 <details><summary>查看报考条件、岗位摘录和附件</summary>
 {[...n.times.slice(1),...n.conditions,...n.evidence].map((s,i)=><p key={i}>{s}</p>)}
 {!n.conditions.length&&<p>报考条件待核实，请查阅原公告。</p>}
 {n.files.map(([label,url])=><a key={url} href={url} rel="noreferrer" target="_blank">{label} ↗</a>)}
 </details></section>)}
 </div></Dialog>}</>
}
