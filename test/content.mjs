import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
const load=n=>JSON.parse(readFileSync('data/'+n+'.json'))
const jobs=load('jobs'), notices=load('notices')
const compiled=await build({entryPoints:['src/catalog.ts','src/validation.ts'],outdir:'tmp',write:false,format:'esm',bundle:true})
async function moduleOf(name){
 return import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles.find(f=>f.path.endsWith(name+'.js')).contents).toString('base64'))
}
const {schema}=await moduleOf('validation'),{watch,status}=await moduleOf('catalog')
test('历史岗位完整且不含个人数据',()=>{
 assert.ok(jobs.length>=78)
 assert.equal(new Set(jobs.map(j=>j.id)).size,jobs.length)
 for(const j of jobs){
  const parsed=schema.safeParse(j)
  assert.ok(parsed.success,j.id+': '+parsed.error?.message)
  assert.ok(!j.personal&&!j.id.startsWith('u_'))
 }
})
test('发布链接与隐私检查',()=>{
 assert.equal(new Set(notices.map(n=>n.url)).size,notices.length)
 for(const n of [...notices,...jobs]){
  for(const url of [n.url||n.source,...n.files.map(f=>f[1])]){
   const p=new URL(url)
   assert.ok(!p.username&&!p.password&&/^https?:$/.test(p.protocol)&&/(\.gov\.cn|\.edu\.cn)$/.test(p.hostname))
   assert.doesNotMatch(url,/[?&](token|secret|key|signature|passwd|password|auth|session)=/i)
  }
  const raw=JSON.stringify({...n,url:null,source:null,files:n.files.map(f=>f[0])})
  assert.doesNotMatch(raw,/[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}|(?<!\d)1[3-9]\d{9}(?!\d)|(?<!\d)0\d{2,3}[-—]\d{7,8}|(?<!\d)\d{17}[\dx](?!\d)|gh[pousr]_[\w]{24,}/i)
 }
})
test('2028、历史、取消与北京时间边界',()=>{
 const j={...jobs[0],cycle:2028,start:'2027-11-01T09:00',end:'2027-11-02T17:00'}
 assert.ok(watch(j)&&watch({...j,cycle:0})&&!watch({...j,cycle:2027})&&!watch({...j,cancelled:true}))
 assert.equal(status(j,Date.parse('2027-11-01T00:59Z')),'未开始')
 assert.equal(status(j,Date.parse('2027-11-01T01:00Z')),'报名中')
 assert.equal(status(j,Date.parse('2027-11-02T09:00Z')),'已截止')
})
