import {build} from 'esbuild'
import {history} from './updates.mjs'
import {mkdirSync,writeFileSync,readFileSync,copyFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const read=name=>readFileSync(name,'utf8')
const jobs=JSON.parse(read('data/jobs.json'))
const notices=JSON.parse(read('data/notices.json'))
const status=JSON.parse(read('data/status.json'))
mkdirSync('dist/assets',{recursive:true})
for(const name of ['campus.webp','cities.webp','favicon.svg'])copyFileSync('assets/'+name,'dist/assets/'+name)
const batches=history()
const result=await build({define:{__RADAR_UPDATES__:JSON.stringify(batches)},entryPoints:['src/index.tsx'],bundle:true,write:false,minify:true,jsx:'automatic',target:'es2020',legalComments:'eof'})
const js=result.outputFiles[0].contents, css=read('src/globals.css')
const version=createHash('sha256').update(js).update(css).digest('hex').slice(0,14)
const out=(path,data)=>writeFileSync('dist/'+path,data)
out('app-'+version+'.js',js)
out('app-'+version+'.css',css)
out('index.html',`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><title>教招手记 · 语文教师招聘看板</title><meta name="description" content="郑州、南京、无锡、天津和苏州语文教师招聘，查询报名日历与官方公告。"><link rel="icon" href="./assets/favicon.svg"><link rel="stylesheet" href="./app-${version}.css"></head><body><div id="root"></div><noscript>请启用 JavaScript 以使用招聘看板。</noscript><script src="./app-${version}.js"></script></body></html>`)
out('updates.json',JSON.stringify(batches))
out('version.json',JSON.stringify({version,latestUpdate:batches[0].time,latestUpdateId:batches[0].id,jobs:jobs.length,notices:notices.length,...status},null,2))
for(const n of [1,2]){
 const rows=[['招聘单位','学段','人数','学历','专业','教资','公告','官方链接'],...jobs.filter(x=>x.id.startsWith('tj27-'+n+'-')).map(x=>[x.school,x.stage,x.count,x.degree,x.major,x.cert,x.title,x.source])]
 out('tj27-'+n+'.csv','\ufeff'+rows.map(r=>r.map(v=>'"'+String(v??'待核实').replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n'))
}
console.log('构建版本',version,'岗位',jobs.length,'公告',notices.length)
