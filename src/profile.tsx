import {useState,useEffect,useRef} from 'react'
import {UserRoundPen,ShieldCheck,Upload,Download,FileCheck2,Trash2} from 'lucide-react'
import {Dialog} from './panels'
import {profileSchema,normalTypes,certificateTypes,type Profile,type Review} from './matching'

const profileKey='teacher-radar.profile.v1'
const blank:Profile={year:2028,bachelor:'',master:'',code:'',normal:'待确认',certificate:'待确认'}
function readProfile():Profile|null{
 try{
   const raw=localStorage.getItem(profileKey)
   return raw?profileSchema.parse(JSON.parse(raw)):null
 }catch{return null}
}
export function useProfile(){
 const [profile,set]=useState(readProfile)
 useEffect(()=>{
   function update(e:StorageEvent){if(!e.key||e.key===profileKey)set(readProfile())}
   window.addEventListener('storage',update)
   return ()=>window.removeEventListener('storage',update)
 },[])
 function save(p:Profile|null){
   if(p)localStorage.setItem(profileKey,JSON.stringify(profileSchema.parse(p)))
   else localStorage.removeItem(profileKey)
   set(p)
 }
 return {profile,save}
}

export function ProfileEditor({profile,onSave}:{profile:Profile|null,onSave:(p:Profile|null)=>void}){
 const [open,show]=useState(false),[draft,change]=useState<Profile>(profile||blank)
 const [note,say]=useState(''),[deleting,confirm]=useState(false)
 const picker=useRef<HTMLInputElement>(null)
 function start(){
   change(profile||blank);say('');confirm(false);show(true)
 }
 function edit(patch:Partial<Profile>){change({...draft,...patch});say('');confirm(false)}
 function submit(p:Profile|null){
   if(p&&!profileSchema.safeParse(p).success){say('请检查毕业年份、本硕专业和专业代码。代码不确定时可留空。');return}
   try{onSave(p);show(false)}catch{say('保存失败，请检查浏览器是否允许本地存储。')}
 }
 async function restore(f:File){
   try{
     if(f.size>10000)throw Error()
     const v=JSON.parse(await f.text())
     if(v.version!==1)throw Error()
     edit(profileSchema.parse(v.profile));say('档案已读入，核对后请点“保存档案”。')
   }catch{say('无法读取该文件，请选择从个人报考档案导出的 JSON。')}
 }
 function download(){
   if(!profile)return
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,profile},null,2)],{type:'application/json'}))
   a.download='个人报考档案.json'
   document.body.appendChild(a);a.click();a.remove()
   setTimeout(()=>URL.revokeObjectURL(a.href),5000)
   say('已导出上次保存的档案，请妥善保管。')
 }
 return <><button type="button" className={'profileChip'+(profile?' active':'')} aria-label="个人报考档案" onClick={start}>
 {profile?<FileCheck2 size={16}/>:<UserRoundPen size={16}/>}个人报考档案</button>
 {open&&<Dialog title="个人报考档案" close={()=>show(false)}>
 <form className="editor profileForm" autoComplete="off" onSubmit={e=>{e.preventDefault();if(!deleting)submit(draft)}}>
  <div className="scroll">
   <div className="privateInfo"><ShieldCheck size={22}/><div><strong>仅保存在此浏览器</strong>
   <p>保存后，岗位会按你的档案重新初筛。换设备时可导出档案，在另一台设备上导入。</p></div></div>
   <h3>学历与专业</h3>
   <div className="formgrid">
    <label>硕士毕业年份<input type="number" required min={2020} max={2099} value={draft.year||''} onChange={e=>edit({year:Number(e.target.value)})}/></label>
    <label>师范生背景<select aria-label="师范生背景" value={draft.normal} onChange={e=>edit({normal:e.target.value as Profile['normal']})}>{normalTypes.map(n=><option key={n}>{n}</option>)}</select></label>
    <label>本科专业<input required maxLength={60} placeholder="按毕业证填写" value={draft.bachelor} onChange={e=>edit({bachelor:e.target.value})}/></label>
    <label>硕士专业<input required maxLength={60} placeholder="按学籍信息填写" value={draft.master} onChange={e=>edit({master:e.target.value})}/></label>
    <label>硕士专业代码（选填）<input maxLength={12} placeholder="不确定可留空" value={draft.code} onChange={e=>edit({code:e.target.value})}/></label>
    <label>教师资格证<select aria-label="教师资格证" value={draft.certificate} onChange={e=>edit({certificate:e.target.value as Profile['certificate']})}>{certificateTypes.map(c=><option key={c}>{c}</option>)}</select></label>
   </div>
   <p className="profileHint">专业名称或代码不一致时，请核对岗位表和当地专业目录。师范背景、普通话等级需单独确认。</p>
   <div className="profileActions">
     <input hidden type="file" accept=".json,application/json" ref={picker} onChange={e=>{const f=e.target.files?.[0];if(f)restore(f);e.target.value=''}}/>
     <button type="button" onClick={()=>picker.current?.click()}><Upload size={15}/>导入档案</button>
     {profile&&<><button type="button" onClick={download}><Download size={15}/>导出档案</button>
     <button type="button" className="erase" onClick={()=>{confirm(true);say('')}}><Trash2 size={15}/>清除档案</button></>}
   </div>
   {note&&<p className="profileHint" role="status">{note}</p>}
  </div>
  <div className="modalFt">{deleting?<><span>清除本机档案？收藏会保留。</span><button type="button" className="secondary" onClick={()=>confirm(false)}>取消</button><button type="button" className="primary danger" onClick={()=>submit(null)}>确认清除</button></>:<>
    <button type="button" className="secondary" onClick={()=>show(false)}>取消</button><button type="submit" className="primary">保存档案</button></>}</div>
 </form></Dialog>}</>
}

export function MatchDetails({result}:{result:Review}){
 return <div className="callout reviewBox">
  <strong>{result.year} 届档案初筛 · {result.verdict}</strong>
  <ul>{result.reasons.map(r=><li key={r.label} className={'level-'+r.level}><b>{r.label}</b><span>{r.text}</span></li>)}</ul>
  <p>仅按已录入条件初筛，实际报考资格由招聘单位审核。</p>
  <a href="https://www.moe.gov.cn/jyb_sjzl/sjzl_zcfg/zcfg_jyxzfg/202204/t20220422_620496.html" target="_blank" rel="noreferrer">教资学段依据 ·《教师资格条例》第五条 ↗</a>
 </div>
}
