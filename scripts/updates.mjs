// Rebuild the public timeline from content commits. Rebuilding or checking a
// source again must never move a record's first-seen time.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import assert from 'node:assert/strict'

const names={school:'招聘单位',city:'城市',area:'辖区',cycle:'届别',cycles:'届别',stage:'学段',stages:'学段',
 count:'招聘人数',kind:'类型',published:'发布日期',start:'报名开始',end:'报名截止',times:'报名时间摘录',signup:'报名方式',
 degree:'学历',cert:'教师资格',major:'专业',other:'其他条件',exam:'考试形式',files:'附件',conditions:'报考条件摘录',
 evidence:'岗位摘录',title:'公告标题',source:'原文链接',note:'核实说明',fit:'资格初判',relay:'信息来源',
 possible:'届别初筛',cancelled:'取消状态'}
const normalize=value=>Array.isArray(value)?value.map(v=>JSON.stringify(v)).sort():value
function changes(before,after){
 const result=[]
 for(const [id,item] of after){
  const old=before.get(id)
  if(!old){result.push({id,fields:[]});continue}
  const fields=Object.keys(names).filter(key=>!isDeepStrictEqual(normalize(old[key]),normalize(item[key])))
    .map(key=>key==='kind'&&item.id?'编制性质':names[key])
  if(fields.length)result.push({id,fields:[...new Set(fields)]})
 }
 return result
}
export const beijing=ms=>new Date(ms+8*3600000).toISOString().slice(0,16).replace('T',' ')
export function timeline(snapshots){
 let jobs=new Map(),notices=new Map(),notes=[]
 const batches=[]
 for(const s of snapshots){
  const nextJobs=s.jobs?new Map(s.jobs.map(j=>[j.id,j])):jobs
  const nextFeed=s.notices?new Map(s.notices.map(n=>[n.url,n])):notices
  const nextNotes=s.releases??notes
  assert.ok(nextNotes.every(x=>typeof x==='string'&&x.trim()&&x.length<=150),'每条功能说明限 150 字')
  const batch={id:s.id,time:beijing(s.ms),initial:!batches.length,
   jobs:changes(jobs,nextJobs),notices:changes(notices,nextFeed),notes:nextNotes.filter(n=>!notes.includes(n))}
  if(batch.jobs.length||batch.notices.length||batch.notes.length)batches.push(batch)
  jobs=nextJobs;notices=nextFeed;notes=nextNotes
 }
 // Only identifiers and release notes still present in reviewed public data
 // may be included in the client. Never redistribute old field values.
 for(const batch of batches){
  batch.jobs=batch.jobs.filter(change=>jobs.has(change.id))
  batch.notices=batch.notices.filter(change=>notices.has(change.id))
  batch.notes=batch.notes.filter(text=>notes.includes(text))
 }
 return batches.filter(b=>b.jobs.length||b.notices.length||b.notes.length).reverse()
}

const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:64*1024*1024}).trim()
function* revisions(){
 assert.equal(git('rev-parse','--is-shallow-repository'),'false','生成收录时间需要完整 Git 历史，请先补齐历史')
 const paths=['data/jobs.json','data/notices.json','data/releases.json']
 const log=git('log','--first-parent','--reverse','--format=@%H %ct','--name-only','--',...paths)
 const last={}
 for(const block of log.split(/^@/m).filter(Boolean)){
  const [id,epoch,...files]=block.trim().split(/\s+/)
  const change={id,ms:Number(epoch)*1000}
  for(const file of files){
   assert.ok(paths.includes(file))
   const key=file.slice(5,-5)
   change[key]=last[key]=JSON.parse(git('show',id+':'+file))
  }
  yield change
 }
 // Allow a local preview before committing, but never publish a guessed time.
 const preview={id:'preview',ms:Date.now()}
 for(const file of paths){
  const key=file.slice(5,-5)
  const current=JSON.parse(readFileSync(file,'utf8'))
  if(!isDeepStrictEqual(last[key],current))preview[key]=current
 }
 if(Object.keys(preview).length>2){
  assert.notEqual(process.env.GITHUB_ACTIONS,'true','发布前请先提交招聘数据与更新说明')
  yield preview
 }
}
export function history(){return timeline(revisions())}
