import { z } from 'zod'
import {cities,stages,eligibilities} from './catalog'
export const id=z.string().regex(/^[a-zA-Z0-9_-]{1,90}$/)
const string=z.string().trim().max(2400)
const address=z.string().trim().url().max(3000).regex(/^https?:\/\//i)
const stamp=z.string().regex(/^\d{4}-\d\d-\d\d(T\d\d:\d\d)?$/).refine(t=>{const date=new Date(t.slice(0,10)+'T00:00Z');return isFinite(+date)&&date.toISOString().slice(0,10)===t.slice(0,10)&&(t.length===10||(+t.slice(11,13)<24&&+t.slice(14)<60))}).nullable()
export const schema=z.object({id,city:z.enum(cities),area:string.max(55),stage:z.enum(stages),cycle:z.union([z.literal(0),z.number().int().min(2020).max(2099)]),school:string.min(1).max(100),count:z.number().int().min(0).max(99999).nullable(),kind:string.min(1).max(30),published:stamp,start:stamp,end:stamp,signup:string,major:string,degree:string,cert:string,other:string,exam:string,title:string.max(270),source:z.union([address,z.literal('')]),files:z.array(z.tuple([string.max(120),address])).max(16),note:string,relay:z.boolean().optional(),fit:z.enum(eligibilities).optional(),cancelled:z.boolean().optional()}).refine(j=>!(j.start&&j.end&&j.start>(j.end.length===10?j.end+'T23:59':j.end)))
