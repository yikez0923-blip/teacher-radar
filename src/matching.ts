import {z} from 'zod'
import {doctor, status, type Job} from './catalog'

export const certificateTypes=['待确认','高级中学语文教师资格证','初级中学语文教师资格证','小学语文教师资格证','暂未取得'] as const
export const normalTypes=['待确认','师范生','非师范生'] as const
const name=z.string().trim().min(1).max(60)
export const profileSchema=z.object({
  year:z.number().int().min(2020).max(2099),
  bachelor:name,master:name,code:z.string().trim().regex(/^(?:[a-zA-Z0-9]{4,12})?$/),
  certificate:z.enum(certificateTypes),normal:z.enum(normalTypes)
}).strict()
export type Profile=z.infer<typeof profileSchema>
export const assessments=['符合条件','可能符合','需要核实','不符合'] as const
type Check={label:string,level:'ok'|'check'|'no'|'info',text:string}
export type Review={year:number,verdict:typeof assessments[number],reasons:Check[],listed:boolean,watch:boolean}
const norm=(s:string)=>s.normalize('NFKC').replace(/\s+/g,'')
const missing=/待核|不详|未列|未明|不明确|未写|待定|未公布|不含|不包括|不得|不接受|除外/
const hasName=(list:string,value:string)=>!!value&&list.split(/[、,。;:\/及或与]/).some(t=>{
 const plain=t.replace(/^(?:本科|硕士|研究生|专业目录|要求|须为|限|专业|明确列入|接受|包含|包括|为)+/,'')
 return plain===value || plain.replace(/[0-9]{4,8}[A-Z]?$/,'')===value || plain.replace(/^[0-9]{4,8}[A-Z]?/,'')===value
})
const byStage=(s:string)=>s.replace(/高级中学/g,'高中').replace(/初级中学/g,'初中')

export function review(j:Job,p:Profile,now:number):Review {
 const reasons:Check[]=[]
 const add=(label:string,level:Check['level'],text:string)=>reasons.push({label,level,text})
 const major=norm(j.major),degree=norm(j.degree),cert=byStage(norm(j.cert))
 const all=[major,degree,norm(j.other)].join('。')
 const closed=status(j,now)==='已截止'
 const manualNo=j.fit==='不符合'&&p.year===2028
 if(j.cancelled) add('岗位','no','公告已取消该岗位。')
 if(closed) add('报名','info','报名已截止，仅供回顾。')
 if(doctor(j)||/仅招博士|限博士研究生/.test(degree)) add('学历','no','要求博士学历，硕士不满足。')
 else if(!degree||missing.test(degree)||!/研究生|硕士|本科及以上|本科或以上/.test(degree)||/仅限本科|限本科生/.test(degree))
   add('学历','check','核实学历层次、学位及取得期限。')
 else add('学历','ok','硕士层次可对照该学历要求，仍需按期取得学历和学位。')

 const old=j.cycle>0&&j.cycle!==p.year
 const excluded=new RegExp(p.year+'届(?:在读生|学生|毕业生|硕士)?(?:不符|不得|不能|不可)').test(all)
 if(excluded||manualNo) add('届别及限制','no',excluded?'已收录的限制条件排除了本届报考情况。':'岗位记录已标注不符合，请查看具体限制。')
 else if(old && !(j.fit==='可能符合'&&p.year===2028) && !all.includes(p.year+'届'))
   add('届别','no','本批按 '+j.cycle+' 届收录，与档案届别不一致。')
 else if(old||!j.cycle) add('届别','check','请确认是否接受在读应届生及毕业时间。')
 else add('届别','ok','招聘周期与毕业年份相符。')

 const b=norm(p.bachelor),m=norm(p.master)
 const bachelorPart=major.match(/本科(?:生|阶段)?(?:专业)?[:为]([^。;]*?)(?=研究生[:为]|硕士[:为]|[。;]|$)/)?.[1]
 const masterPart=major.match(/(?:研究生|硕士)(?:专业)?[:为]([^。;]*?)(?=本科[:为]|[。;]|$)/)?.[1]
 const dual=/本硕(?:阶段)?(?:专业)?.{0,3}(?:一致|相同|相关|相近|均须相符|对应)|本科或硕士阶段专业须|各阶段均须|本科也须|另要求本科|本科(?:阶段)?(?:专业)?须/.test(all)
 const requireB=dual||/本科.{0,8}(?:必须|需为|限定|要求为)/.test(all)
 const limited=/最高学历|仅限研究生专业|须以研究生/.test(all)
 const bHit=hasName(bachelorPart??(masterPart?'':major),b)&&!missing.test(bachelorPart??major)
 const gradList=masterPart??(bachelorPart?'':major)
 const idHit=!!p.code&&gradList.split(/[^0-9A-Za-z]+/).includes(p.code)
 const mHit=(hasName(gradList,m)||idHit)&&!missing.test(gradList)
 const alt=!limited&&!requireB&&/任一学历|任一阶段|满足其一|本科或研究生专业/.test(all)
 const unrestricted=/^(?:专业不限|不限专业|不限)[。.]?$/.test(major)
 if(unrestricted) add('专业','ok','该岗位未限制专业。')
 else {
   if(bHit) add('本科专业','ok','所填本科专业出现在专业要求中。')
   else if(requireB||bachelorPart&&!mHit) add('本科专业','check','需核实本科专业是否在指定范围内。')
   else add('本科专业','info',limited?'按最高学历专业审核。':'未发现单独要求本科专业的明确信息。')
   if(mHit) add('硕士专业','ok',idHit?'所填专业代码已列入。':'所填硕士专业名称已列入。')
   else if(alt&&bHit) add('硕士专业','info','公告允许任一学历专业匹配。')
   else add('硕士专业','check',/学科教学[（(]语文|045103/.test(gradList)?
     '公告列有学科教学（语文）或对应代码，请与学籍名称及代码逐字核对。':'未找到与所填硕士专业完全一致的明确要求，请查专业目录。')
   if(dual) add('本硕关系','check','公告涉及多阶段专业限制，请核对一致性、相近专业或方向要求。')
 }
 const listed=unrestricted||((mHit||alt&&bHit)&&(!requireB||bHit))
 const needsNormal=/(?:须|限|必须|要求|应为|仅招|只招).{0,8}师范(?:类|生|专业|院校)/.test(all)&&!/不限师范|不要求师范|不限制师范|不限是否师范|非师范(?:生)?也可|师范.{0,6}优先|师范类本科或硕士/.test(all)
 if(needsNormal){
   if(p.normal==='非师范生'&&/(?:仅限|限|必须为|只招)师范生/.test(all)&&!/或|放宽|优先/.test(all))add('师范背景','no','该岗位明确限师范生。')
   else if(p.normal==='师范生'&&!/公费师范|部属师范|师范院校|指定/.test(all))add('师范背景','ok','已填写师范生，注意证明材料。')
   else add('师范背景','check','核实是否符合公告所列师范类别及证明要求。')
 } else if(/师范/.test(all))add('师范背景','info','原文提到师范背景，留意优先条件或其他可选路径。')
 const levels=['小学','初中','高中']
 const held=levels.findIndex(s=>byStage(p.certificate).includes(s))
 const allowed=levels.map((s,i)=>cert.includes(s)?i:-1).filter(i=>i>=0)
 const target=allowed.length?Math.min(...allowed):levels.indexOf(j.stage)
 const higher=/(初中|小学|高中)(学段)?(及以上|或以上)|以上学段|高于|不低于/.test(cert)
 if(!cert||missing.test(cert)||!/教资|教师资格/.test(cert)) add('教师资格','check','公告未明确教资要求，需查阅原文或附件。')
 else if(held<0) add('教师资格','check','核对语文教资学段和最晚取证日期。')
 else if(!/语文|相应|对应|相符|一致|相同/.test(cert)||/仅限本学段|限同学段|限本学段/.test(cert)&&held!==levels.indexOf(j.stage)) add('教师资格','check','需确认要求的任教学科。')
 else if(allowed.includes(held)||!allowed.length&&held===target||higher&&held>=target)
   add('教师资格','ok','已持有对应的语文教资，学段与已列要求相符。')
 else if(held>target)
   add('教师资格','check','持有更高学段的语文教资，请确认本批是否接受跨学段报考。')
 else add('教师资格','check','现有教资学段低于所列要求，请核实能否在期限前补证。')
 if(/普通话/.test(cert+all))add('普通话','check','请单独核对普通话等级与取得时间。')
 if(j.relay||j.personal||j.note||j.fit==='资格待核实') add('信息来源','check','记录含未核实信息，请以公告和岗位表为准。')
 if(!j.other) add('其他条件','check','其他限制尚未录入，需核对原文。')
 else if(!/^(不限|无|无其他要求)[。.]*$/.test(norm(j.other)))add('其他条件','check','另有资格要求，详见下方“其他条件”。')
 if(!closed&&(!j.start||!j.end)) add('报名','check','报名时段不全，请核对最新公告。')
 const no=reasons.some(r=>r.level==='no')
 const check=reasons.some(r=>r.level==='check')
 const keyCheck=reasons.some(r=>r.level==='check'&&!['其他条件','普通话'].includes(r.label))
 const verdict=no?'不符合':keyCheck?'需要核实':check?'可能符合':'符合条件'
 return {year:p.year,verdict,reasons,listed,watch:!no&&!closed}
}
