import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import {timeline,history,beijing} from '../scripts/updates.mjs'
const js=await build({entryPoints:['src/history.ts'],bundle:true,format:'esm',write:false})
const {indexHistory,isRecent,summary}=await import('data:text/javascript;base64,'+Buffer.from(js.outputFiles[0].contents).toString('base64'))
const ms=Date.parse('2027-01-01T04:15Z'),day=86400000
const old={id:'old',end:'2027-01-22T17:00',count:1}
const item={url:'a',times:['A','B'],kind:'招聘'}
const initial={ms,id:'initial',jobs:[old],notices:[item]}
test('跨日复查、入口失败与附件顺序变化不重复提醒',()=>{
 const unchanged={...item,times:['B','A'],partial:true}
 const batches=timeline([initial,{ms:ms+day,id:'rescan',jobs:[{...old,checked:'2027-01-02'}],notices:[unchanged]},{id:'unchanged',ms:ms+day*2}])
 assert.equal(batches.length,1)
 assert.equal(batches[0].time,'2027-01-01 12:15')
 assert.ok(batches[0].initial)
})
test('多次检索保留首次收录时间，区分同批新增、延期与字段修订',()=>{
 const batches=timeline([initial,
  {ms:ms+day,id:'second',jobs:[old,{id:'new',count:1}],notices:[item,{url:'b',kind:'延期'}]},
  {ms:ms+2*day,id:'third',jobs:[{...old,end:'2027-01-24T17:00'},{id:'new',count:2}],notices:[{...item,times:['C']},{url:'b',kind:'延期'}]},
  {ms:ms+3*day,id:'fourth',releases:['展示更新公告']},
  {ms:ms+4*day,id:'fifth',releases:['展示更新公告']}])
 assert.equal(batches.length,4)
 const jobs=indexHistory(batches,'jobs'),notices=indexHistory(batches,'notices')
 assert.deepEqual(jobs.get('new'),{added:'2027-01-02 12:15',initial:false,revised:'2027-01-03 12:15',fields:['招聘人数']})
 assert.deepEqual(jobs.get('old').fields,['报名截止'])
 assert.equal(jobs.get('old').added,'2027-01-01 12:15')
 assert.equal(notices.get('b').added,'2027-01-02 12:15')
 assert.deepEqual(notices.get('a').fields,['报名时间摘录'])
 assert.equal(summary(batches[2]),'新增 1 条岗位 · 新增 1 条公告')
 assert.equal(summary(batches[1]),'修订 2 条岗位 · 修订 1 条公告')
 assert.equal(summary(batches[0]),'功能更新 1 项')
})
test('北京时间跨日和七天标记边界',()=>{
 assert.equal(beijing(Date.parse('2026-12-31T16:05Z')),'2027-01-01 00:05')
 assert.ok(isRecent(beijing(ms),ms+day*7-1))
 assert.ok(!isRecent(beijing(ms),ms+day*7))
 assert.ok(!isRecent(beijing(ms),ms-1000))
})
test('当前全部公开岗位和公告均有收录记录，更新说明不含账号或联系方式',()=>{
 const batches=history()
 for(const name of ['jobs','notices']){
  const stamps=indexHistory(batches,name)
  for(const row of JSON.parse(readFileSync('data/'+name+'.json','utf8')))assert.ok(stamps.has(row.id||row.url))
 }
 for(const batch of batches){
  assert.doesNotMatch(JSON.stringify(batch.notes),/@|1[3-9]\d{9}|gh[pousr]_|github_pat_|https?:|密码|密钥/i)
 }
})
