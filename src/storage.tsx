import React,{useState} from 'react'
import {schema,id} from './validation'
import {Dialog} from './panels'
import {day,type Job} from './catalog'
import {HardDrive,Download,Upload} from 'lucide-react'
import catalog from '../data/jobs.json'
const key='jiaozhao-notes-2028.v1'
type Data={items:Job[],marks:string[]}
function read():Data{
 const raw=window.localStorage.getItem(key)
 return raw?JSON.parse(raw):{items:[],marks:[]}
}
function save(data:Data){window.localStorage.setItem(key,JSON.stringify(data))}
const res=(value:any,ok=true)=>({ok,status:ok?200:400,json:async()=>value})
export async function offlineFetch(path:string,options?:{method?:string;body?:string;headers?:any;cache?:string}){
 if(path==='/api/catalog')return res({updates:[]})
 if(path!=='/api/desk')throw Error()
 const data=read()
 if(!options?.body)return res(data)
 const change=JSON.parse(options.body)
 if(change.kind==='mark'){
 data.marks=data.marks.filter(x=>x!==change.item)
 if(!change.remove)data.marks.push(change.item)
 }else if(change.kind==='job'){
 data.items=data.items.filter(x=>x.id!==change.item)
 if(change.remove)data.marks=data.marks.filter(x=>x!==change.item)
 else{
 const result=schema.safeParse(change.job)
 if(!result.success)return res({error:'请核实必填项、时间顺序、链接和人数'},false)
 data.items.push({...result.data,personal:true,checked:day(Date.now())})
 }
 }else throw Error()
 save(data)
 return res({ok:true})
}
export function Backup(){
 const [visible,show]=useState(false),[message,set]=useState('')
 function download(){
 try{const data=read();const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,...data},null,2)],{type:'application/json'}))
 a.download='教招手记-个人备份-'+day(Date.now())+'.json'
 document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),6000)
 set('已导出 '+data.marks.length+' 个收藏和 '+data.items.length+' 条个人录入。')}catch{set('无法访问本机存储，请使用普通浏览器窗口。')}
 }
 async function restore(file:File){
 try{
 if(file.size>10000000)throw Error()
 const b=JSON.parse(await file.text())
 if(b.version!==1||!Array.isArray(b.marks)||!Array.isArray(b.items)||!b.marks.every((m:string)=>id.safeParse(m).success))throw Error()
 const data=read(),jobs=new Map(data.items.map(j=>[j.id,j]))
 let n=0
 for(const candidate of b.items){
 const j=schema.parse(candidate)
 if(!j.id.startsWith('u_'))throw Error()
 if(!jobs.has(j.id)){jobs.set(j.id,{...j,personal:true,checked:day(Date.now())});n++}
 }
 const known=new Set([...catalog.map(x=>x.id),...jobs.keys()])
 const marks=Array.from(new Set([...data.marks,...b.marks.filter((x:string)=>known.has(x))]))
 save({items:Array.from(jobs.values()),marks})
 set('已合并 '+n+' 条个人岗位，新增 '+(marks.length-data.marks.length)+' 个收藏。')
 window.dispatchEvent(new Event('focus'))
 }catch{set('未导入。请选择由本机备份导出的 JSON 备份，并确认浏览器允许本地存储。')}
 }
 return <><button type="button" aria-label="本机备份与恢复" className="localChip" onClick={()=>show(true)}><HardDrive size={15}/>本机备份</button>
 {visible&&<Dialog title="本机备份与恢复" close={()=>show(false)}><div className="intro">
 <h3>本机备份与恢复</h3><p>收藏和个人岗位只保存在当前浏览器中。更换设备、清除浏览器数据前，请先下载备份。浏览原公告及在线附件需要联网。</p>
 <p>在另一台设备打开本站，点「本机备份」导入 JSON 即可。导入只增加缺少的岗位和收藏，不覆盖已有记录。</p>
 <div className="backup"><button type="button" className="primary" onClick={download}><Download size={16}/>下载备份</button>
 <label className="secondary"><Upload size={16}/>导入备份<input hidden type="file" accept="application/json,.json" onChange={e=>{const f=e.target.files?.[0];if(f)restore(f);e.target.value=''}}/></label></div>
 <p role="status">{message}</p></div></Dialog>}</>
}
