import {jobTimes} from './history'
import type {Review} from './matching'
export const cycleLabel=(n:number)=>n?n+' 届':'不限届别'
export const cities = ['郑州','南京','无锡','天津','苏州'] as const
export const stages = ['高中','初中','小学'] as const
export const eligibilities=['可能符合','资格待核实','不符合'] as const
export const statuses=['报名中','未开始','已截止','时间待核实','已取消']
export const kinds=['事业编制','事业单位公招','编制待核实','备案制','合同制','其他']
export type Job={
  id:string; city: typeof cities[number]; area:string; stage:typeof stages[number]; school:string; cycle:number; count:number|null; kind:string
  published:string|null; start:string|null; end:string|null; signup:string; major:string; degree:string; cert:string; other:string; exam:string
  title:string; source:string; files:string[][]; note:string; relay?:boolean
  review?:Review; fit?: typeof eligibilities[number]; personal?:boolean; cancelled?:boolean; checked?:string
}
export const day=(now:number)=>new Date(now+8*3600000).toISOString().slice(0,10)
export const cnDate=(s?:string|null)=>s?s.replace('T',' ').replaceAll('-','.'):'待核实'

export function status(x:Job,now:number){
 if(x.cancelled)return '已取消'
 if(x.end&&now>=Date.parse(x.end+(x.end.length===10?'T23:59:59':':00')+'+08:00')+(x.end.length===10?1000:0))return '已截止'
 if(x.start&&now<Date.parse(x.start+(x.start.length===10?'T00:00:00':':00')+'+08:00'))return '未开始'
 if(!x.start||!x.end||x.start.length===10&&day(now)===x.start||x.end.length===10&&day(now)===x.end)return '时间待核实'
 return '报名中'
}
export const doctor=(x:Job)=>/^(?:要求|须为|仅限|限)?博士/.test(x.degree)
export function fit(x:Job){
 if(x.review)return x.review.verdict
 if(doctor(x)||x.cancelled)return '不符合'
 return x.fit|| ((x.cycle===2028||x.cycle===0)||x.relay?'资格待核实':'不符合')
}
export const watch=(x:Job)=>x.review?x.review.watch:!x.cancelled&&((x.cycle===2028||x.cycle===0)&&fit(x)!=='不符合'||x.fit==='可能符合'&&fit(x)==='可能符合')
export const majorOK=(x:Job)=>x.review?x.review.listed:/045103|学科教学[（(]?语文/.test(x.major.replace(/\s/g,''))&&!/(未明确|未单列|待核|不含|不包括)/.test(x.major)
export const degreeShort=(x:Job)=>doctor(x)?'博士研究生':x.degree.includes('师范类本科')?'师范本科或研究生':/^(本科|普通高校本科)/.test(x.degree)?'本科及以上':/研究生|硕士/.test(x.degree)?'硕士及以上':x.degree||'学历待核实'
export const fitReason=(x:Job)=>x.review?x.review.reasons.map(r=>r.label+' · '+r.text).join(' / '):x.cancelled?'此岗位已取消招聘。':doctor(x)?'该岗位要求博士学位，硕士不符合学历要求。':x.personal||(x.cycle===2028||x.cycle===0)||x.fit?
 (fit(x)==='不符合'?'此条已标为不符合，请核对具体限制。':'请核对毕业时间、本科专业、教资取得期限等条件，以招聘单位审核为准。')
 :x.relay?'仅核到校招信息，未确认是否接受 2028 届。':x.cycle+' 届招聘周期，按 2028 届在读硕士身份不符合本批毕业时间或届别要求。'
export const fmtCount=(x:Job)=>x.count==null?'待核实':x.count+' 人'

export function sortJobs(a:Job,b:Job,sort:string,now:number) {
 const publish=(b.published||'').localeCompare(a.published||'')
 const rank=(x:Job)=>stages.indexOf(x.stage)
 const date=(x:Job)=>x.end||'9999'
 const active=(x:Job)=>statuses.indexOf(status(x,now))
 if(sort==='最近收录')return (jobTimes.get(b.id)?.added||'').localeCompare(jobTimes.get(a.id)?.added||'')||rank(a)-rank(b)||publish
 if(sort==='最新发布')return publish||rank(a)-rank(b)
 if(sort==='截止时间')return active(a)-active(b)||(active(a)===2?-1:1)*date(a).localeCompare(date(b))||publish
 if(sort==='招聘人数')return (b.count||0)-(a.count||0)||publish
 return rank(a)-rank(b)||active(a)-active(b)||publish
}
export function exportCSV(items:Job[],marks:string[],now:number){
 const year=items[0]?.review?.year||2028
 const rows:(string|number|null)[][]=[['分类','城市','辖区','招聘单位','岗位','语文计划人数','编制性质','招聘周期',year+'届资格初判','初判依据','报名状态','发布日期','开始时间（北京时间）','截止时间（北京时间）','报名方式','专业','学历学位','教资','其他资格','笔面形式','公告名称','来源链接','附件及补充链接','核实提示','收藏','信息来源','数据整理日期','本站收录（北京时间）','最近修订（北京时间）']]
 for(const x of items) rows.push([watch(x)?year+' 届可关注':'历史参考',x.city,x.area,x.school,x.stage+'语文',x.count??'待核实',x.kind,cycleLabel(x.cycle),fit(x),fitReason(x),status(x,now),x.published,x.start,x.end,x.signup,x.major,x.degree,x.cert,x.other,x.exam,x.title,x.source,x.files.map(([name,url])=>name+' '+url).join('\n'),x.note,marks.includes(x.id)?'是':'否',x.personal?'个人录入，未核实':x.relay?'高校校招，待核实':'官方公告',x.checked||(x.personal?'':'2026-12-28'),jobTimes.get(x.id)?.added||'',jobTimes.get(x.id)?.revised||''])
 const data=rows.map(row=>row.map(x=>'"'+String(x??'待核实').replace(/^[\s]*[=+@\-\t\r]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\uFEFF',data],{type:'text/csv;charset=utf-8'}))
 a.download='教招手记-'+day(now)+'.csv'; document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),15000)
}
