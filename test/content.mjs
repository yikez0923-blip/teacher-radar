import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
const load=n=>JSON.parse(readFileSync('data/'+n+'.json'))
const jobs=load('jobs'), notices=load('notices')
const compiled=await build({entryPoints:['src/catalog.ts','src/validation.ts','src/matching.ts'],outdir:'tmp',write:false,format:'esm',bundle:true})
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
const {review,profileSchema}=await moduleOf('matching')
const applicant={year:2031,bachelor:'示例本科专业',master:'示例硕士专业',code:'',normal:'待确认',certificate:'初级中学语文教师资格证'}
const fixture={city:'南京',cycle:2031,stage:'初中',major:'示例硕士专业',degree:'硕士研究生及以上',cert:'初中语文教师资格证',other:'无',start:'2030-11-01T09:00',end:'2030-11-30T16:00'}
const assess=(j={},p={})=>review({...fixture,...j},{...applicant,...p},Date.parse('2030-11-03T04:00Z'))
test('档案只接受规定字段、届别及证书选项',()=>{
 assert.ok(profileSchema.safeParse(applicant).success)
 for(const patch of [{certificate:'未知证书'},{year:1700},{bachelor:' '},{extra:'不能保存'},{code:'?'}])assert.ok(!profileSchema.safeParse({...applicant,...patch}).success)
})
test('逐项对照学历、专业、师范条件和普通话',()=>{
 assert.equal(assess().verdict,'符合条件')
 assert.equal(assess({degree:'博士研究生'}).verdict,'不符合')
 assert.equal(assess({cert:'初中语文教师资格证，普通话二甲及以上'}).verdict,'可能符合')
 assert.equal(assess({major:'示例硕士专业方向'}).verdict,'需要核实')
 assert.equal(assess({major:'其他专业123456'},{code:'123456'}).listed,true)
 assert.equal(assess({major:'本科：示例本科专业。硕士：其他专业'}).listed,false)
 assert.equal(assess({major:'示例硕士专业。要求本硕专业一致'}).verdict,'需要核实')
 assert.equal(assess({other:'仅限师范生'}).verdict,'需要核实')
 assert.equal(assess({other:'仅限师范生'},{normal:'非师范生'}).verdict,'不符合')
})
test('较高学段教资需结合具体措辞，不能直接排除',()=>{
 assert.equal(assess({stage:'小学',cert:'小学及以上学段语文教师资格证'}).verdict,'符合条件')
 assert.equal(assess({stage:'小学',cert:'小学语文教师资格证'}).verdict,'需要核实')
 assert.equal(assess({stage:'小学',cert:'小学语文教师资格证'}).watch,true)
 assert.equal(assess({cert:'待核实'}).verdict,'需要核实')
 assert.equal(assess({stage:'小学',cert:'小学语文教师资格证，普通话二甲及以上'}).verdict,'需要核实')
 assert.equal(assess({cert:'高中语文教师资格证'}).verdict,'需要核实')
})
test('不将过期、取消和往届记录加入当前关注',()=>{
 assert.equal(assess({cycle:2030}).watch,false)
 assert.equal(assess({cancelled:true}).watch,false)
 assert.equal(assess({end:'2030-11-02T15:00'}).watch,false)
 assert.equal(assess({cycle:0}).watch,true)
 assert.equal(assess({cycle:2030},{year:2030}).watch,true)
})
