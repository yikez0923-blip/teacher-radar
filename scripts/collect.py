"""Scan configured official bulletins, never write into the curated jobs or browser desk."""
import concurrent.futures as futures
import io
import json
import os
import re
import time
import urllib.request as http
import zipfile
from datetime import datetime, timezone, timedelta
from pathlib import Path
from urllib.parse import urljoin, urlsplit, quote, unquote
from lxml import html

DATA = Path(__file__).resolve().parents[1] / 'data'
BEIJING = timezone(timedelta(hours=8))
TEACH = r'教育局|教育系统|教委|教师|学校|中学|小学|语文|中小学|教育体育|高中|初中|教育部门|教育类'
RECRUIT = r'招聘|选聘|引进|招教|招录|招考|招引|招才|选招'
CONTACT = r'电话|联系人|咨询|监督|举报|传真|邮箱|邮件|邮编|考生姓名|身份证号|名单|公示对象|微信|手机|@|座机|联系地址|QQ|负责人|盖章|经办人|签名'
PHONE = r'(?<![0-9])(?:0\d{2,3}[-—\s]?)?\d{7,}(?![0-9])'
def read(name):
    return json.loads((DATA / name).read_text(encoding='utf8'))

def write(name, value):
    target = DATA / name
    tmp = target.with_suffix('.tmp')
    tmp.write_text(json.dumps(value, ensure_ascii=False, indent=2)+'\n',encoding='utf8')
    tmp.replace(target)

def valid(url):
    try:
        p = urlsplit(url)
        return (p.scheme == 'https' and (p.hostname or '').endswith('.gov.cn')
                and not p.username and not p.password and p.port in (None,443)
                and not re.search(r'(?i)(token|password|session|secret|auth|signature|key)=', p.query)
                and len(url)<1800 and '\\' not in url)
    except ValueError:
        return False

def link(base, href):
    u = urljoin(base,href.strip()).split('#')[0]
    u = re.sub('^http:', 'https:', u)
    return u if valid(u) else ''

class Redirect(http.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not valid(newurl):
            raise ValueError('redirect outside official sites')
        return super().redirect_request(req,fp,code,msg,headers,newurl)

def fetch(url, limit=3200000):
    if not valid(url):
        raise ValueError('not official')
    req = http.Request(quote(url,safe=":/?&%=-._~+(),;!$'@"), headers={
        'User-Agent':'Mozilla/5.0 (compatible; EducationJobs/1.0)', 'Accept-Language':'zh-CN'})
    with http.build_opener(Redirect()).open(req,timeout=12) as resp:
        content = resp.read(limit+1)
        if len(content)>limit:
            raise ValueError('file too large')
        return content,resp.url

def page(url):
    raw,base = fetch(url)
    try:
        s = raw.decode('utf8')
    except UnicodeDecodeError:
        s = raw.decode('gb18030','replace')
    d = html.fromstring(s)
    for child in d.xpath('//style|//script|//noscript|//header|//footer'):
        child.drop_tree()
    return d,base

def clean(s):
    return re.sub(r'\s+','',s or '')

def date(s):
    m = re.search(r'(20\d\d)[年./-](\d{1,2})[月./-](\d{1,2})',s)
    if m:
        try:
            return datetime(*map(int,m.groups())).date().isoformat()
        except ValueError:
            pass
    return None

def category(t):
    for p,n in [(r'取消|核减|暂停|核销','取消或核减'),(r'延长|延迟|延期|推迟','延期'),
                (r'更正|纠正|勘误|调整|变更','更正'),(r'补充|补招|恢复|补报名','补充')]:
        if re.search(p,t):
            return n
    return '招聘'

def relevant(t):
    return bool(10<=len(t)<=190 and re.search(RECRUIT,t)
                and re.search(TEACH+'|事业单位|事业编制',t)
                and not re.search(CONTACT+'|拟聘|拟录用|考试公告|面试资格确认|成绩公告|成绩公布|医疗|职业技术学院|面试成绩|递补|进入面试|体检|考察|合格人员|成绩公示|考试成绩|资格复审|面试通知|面试安排|笔试通知|笔试成绩|卫健|卫生健康|医院|医学|幼儿园专任|资格认定|招生简章',t))

def scan(item):
    city,area,url = item
    try:
        doc,base = page(url)
        links = {}
        found = 0
        for a in doc.xpath('//a[@href]'):
            title = clean(a.get('title') or a.text_content())
            u = link(base,a.get('href'))
            if not u or u==base or len(title)<9:
                continue
            if re.search(r'\d{4,}|/doc/|\.s?html?$|\.jhtml$',u):
                found+=1
            if not relevant(title) or re.search(r'\.(?:xlsx?|pdf|docx?)$',urlsplit(u).path,re.I):
                continue
            parent = clean(a.getparent().text_content())
            stamp = date(parent) if len(parent)<260 else None
            title = re.sub(r'^(?:20\d\d[-./年])?\d\d?[-./月]\d\d?日?|20\d\d[-./年]\d\d?[-./月]\d\d?日?$','',title)
            if stamp and stamp<'2026-06-01' and not re.search('202[78]',title):
                continue
            links[u]=(city,area,title,u,stamp)
        if not found and not links:
            raise ValueError('empty list')
        return True,list(links.values())
    except Exception as e:
        print('栏目未读',city,area,type(e).__name__,getattr(e,'code',''))
        return False,[]

def attachment(url):
    b,_ = fetch(url,8000000)
    f=io.BytesIO(b)
    if b.startswith(b'%PDF'):
        from pypdf import PdfReader
        return [line for p in PdfReader(f,strict=False).pages[:35] for line in (p.extract_text() or '').splitlines()]
    if b[:2]==b'PK':
        from openpyxl import load_workbook
        with zipfile.ZipFile(f) as z:
            if sum(i.file_size for i in z.infolist())>45000000:
                raise ValueError('oversized spreadsheet')
        w=load_workbook(f,read_only=True,data_only=True,keep_links=False)
        rows=[' | '.join(str(x) for x in r if x is not None) for s in w.worksheets[:12]
              for r in s.iter_rows(max_row=min(s.max_row or 3500,3500),max_col=min(s.max_column or 35,35),values_only=True)]
        w.close()
        return rows
    if b[:2]==b'\xd0\xcf':
        import xlrd
        w=xlrd.open_workbook(file_contents=b)
        return [' | '.join(str(x) for x in s.row_values(i,0,35) if x!='') for s in w.sheets()[:12] for i in range(min(s.nrows,3500))]
    raise ValueError('unsupported document')

def excerpt(s):
    parts = re.split(r'[|｜]',s)
    return ' · '.join(re.sub(PHONE,'…',clean(x))[:100] for x in parts
                      if re.search(r'语文|教师|中学|高中|初中|小学|学校|汉语|研究生|硕士|本科|学历|专业|资格证|届毕业|045103|中国语言文学',x)
                      and not re.search(CONTACT,x))[:380]

def inspect(item):
    city,area,title,url,stamp = item
    files,rows,body = [],[],''
    failed = False
    try:
        d,base = page(url)
        meta={i.get('name','').lower():i.get('content','') for i in d.xpath('//meta[@content]')}
        stamp = stamp or date(meta.get('pubdate','') or meta.get('publishdate',''))
        name = clean(meta.get('articletitle') or d.xpath('string(//h1)') or d.xpath('string(//title)').split('_')[0])
        if len(name)>10 and not relevant(name) and ('...' in title or '…' in title) and re.search('公示|成绩|名单|资格|面试',name):
            return None,False
        if relevant(name):
            title=name
        nodes = d.xpath('//article|//*[@id="zoom" or @id="article" or @id="UCAP-CONTENT" or contains(@class,"TRS_Editor") or contains(@class,"article-content")]')
        content=nodes[0] if nodes else d
        body = '\n'.join(clean(t) for t in content.itertext() if clean(t))
        if len(body)<40 or not re.search(RECRUIT,body+name):
            raise ValueError('no body')
        if not stamp:
            m=re.search(r'(?:发布时间|发布日期|发文日期|发布时间为|时间)[:：]?(20\d\d[年./-]\d{1,2}[月./-]\d{1,2})',clean(d.text_content())[:1150])
            stamp=date(m[1]) if m else None
        for a in d.xpath('//a[@href]'):
            u = link(base,a.get('href'))
            if not u or not re.search(r'\.(?:docx?|pdf|xlsx?|zip|rar|wps)$',urlsplit(u).path,re.I):
                continue
            label=clean(a.text_content() or a.get('title') or unquote(urlsplit(u).path.split('/')[-1]))
            if re.search(CONTACT+'|拟聘|公示表|成绩表',label) or any(pair[1]==u for pair in files):
                continue
            files.append([label[:95] or '官方附件',u])
            if len(files)>=18:
                break
        plans = [u for label,u in files if re.search(r'\.(?:xlsx?|pdf)$',urlsplit(u).path,re.I)
                 and not re.search('登记表|报名表|指南|简历|承诺|专业目录|大纲',label)]
        for u in plans[:3]:
            try:
                rows.extend(attachment(u))
            except Exception:
                failed=True
        for tr in content.xpath('.//tr'):
            rows.append(' | '.join(clean(t.text_content()) for t in tr.xpath('./td')))
    except Exception:
        failed=True
    evidence = list(dict.fromkeys(x for r in rows+[v for v in body.splitlines() if len(v)<500] if '语文' in clean(r)
                                   for x in [excerpt(r)] if '语文' in x))[:60]
    if stamp and stamp<'2026-06-01' and not re.search('202[78]',title):
        return None,False
    if not evidence and not re.search(TEACH,title) and not re.search('语文|中小学|中学教师|小学教师|高中教师|初中教师|教育局所属',body+' '+' '.join(rows)) and not failed:
        return None,False
    def snippets(pattern):
        lines = re.split('[。；\\n]',body)
        return list(dict.fromkeys(re.sub(PHONE,'…',s)[:245] for s in lines if re.search(pattern,s)
                                   and not re.search(CONTACT+'|http',s) and len(s)>6))[:5]
    times=snippets(r'(报名|延期|延长).{0,45}(?:\d月|:\d|：\d|年\d|截止|即日)|\d月\d.{0,45}报名')
    conditions=snippets(r'届毕业生|应届生|普通话|硕士|研究生|教[师育]资格|专业要求|不限届|学科教学|毕业证书')
    reviewed=[x for x in read('jobs.json') if x['source']==url or
              (x['title']==title and x['published'] and x['published']==stamp and x['city']==city)]
    known=reviewed[0] if reviewed else None
    if known:
        stamp=known['published'] or stamp
        if known['start'] and known['end'] and all((x['start'],x['end'])==(known['start'],known['end']) for x in reviewed):
            times=['本站核对的报名时段 '+known['start'].replace('T',' ')+' 至 '+known['end'].replace('T',' ')]+times
        files=list({u:(name,u) for name,u in files+known['files'] if valid(u) and not re.search(CONTACT,name)}.values())
        files=[list(p) for p in files]
    proof=title+' '+' '.join(evidence+conditions)
    cycles = [y+' 届' for y in ['2028','2027','2026'] if re.search(y+'(?:[年 ]*届|年(?:普通高校|普通高等学校|应届)?毕业生)',proof)]
    if re.search(r'不限毕业届别|不限届别|毕业届别不限|不限制毕业届别',proof):
        cycles.append('不限届别')
    stages=[s for s in ['高中','初中','小学'] if s+'语文' in proof or s+'学段语文' in proof or (s=='高中' and '高级中学语文' in proof)]
    for job in reviewed:
        label=str(job['cycle'])+' 届' if job['cycle'] else '不限届别'
        if label not in cycles:
            cycles.append(label)
        if job['stage'] not in stages:
            stages.append(job['stage'])
    match=bool(('语文' in title or evidence) and ('2028 届' in cycles or '不限届别' in cycles or
               (re.search('2028年',proof) and not cycles)) and not re.search('仅限博士|仅招博士|具有博士研究生学历',proof))
    return dict(city=city,area=area,title=title,url=url,published=stamp,kind=category(title),files=files,
                times=times,conditions=conditions,evidence=evidence,cycles=cycles,stages=stages,
                possible=match,partial=failed),failed


def merge(history, records):
    out={n['url']:n for n in history}
    changed={}
    for n in records:
        if n is None:
            continue
        prev = out.get(n['url'])
        if not prev and n['published'] and len(n['title'])>19 and '部分事业单位公开招聘信息' not in n['title']:
            prev=next((v for v in out.values() if (v['city'],v['title'],v['published'])==
                       (n['city'],n['title'],n['published'])),None)
            if prev:
                n['url']=prev['url']
        if prev:
            if n['partial'] and not n['conditions'] and not n['evidence'] and not n['times']:
                continue
            for key in ('times','conditions','published','evidence','files','stages','cycles'):
                n[key]=n[key] or prev[key]
            n['files']=list({u:(label,u) for label,u in prev['files']+n['files']}.values())
            n['files']=[list(p) for p in n['files']]
            if n['evidence']==prev['evidence'] and n['conditions']==prev['conditions']:
                n['possible']=n['possible'] or prev['possible']
        if prev!=n:
            out[n['url']]=n
            changed[n['url']]=n
    return sorted(out.values(),key=lambda x:(x['published'] or '',x['url']),reverse=True),list(changed.values())

def run():
    config=read('sources.json')
    sources=[(c,k,'https://'+v) for c,a in config.items() for k,v in a.items()]
    history=read('notices.json')
    status=read('status.json')
    ids={x['id'] for x in read('jobs.json')}
    assert len(ids)>=78
    failures,cities,items=[],set(),{}
    with futures.ThreadPoolExecutor(6) as pool:
        for (city,area,_),(ok,found) in zip(sources,pool.map(scan,sources)):
            if not ok:
                failures.append(city+' · '+area)
                continue
            cities.add(city)
            for record in found:
                items.setdefault(record[3],record)
    count=len(sources)-len(failures)
    print('读取栏目',count,'/',len(sources),'详情候选',len(items),flush=True)
    if count<max(1,len(sources)//5) or len(cities)<3:
        raise RuntimeError('多个城市无法读取，保留上次发布的数据')
    def per_host(group):
        answer=[]
        for item in group:
            answer.append(inspect(item))
            time.sleep(.45)
        return answer
    groups={}
    for item in items.values():
        groups.setdefault(urlsplit(item[3]).netloc,[]).append(item)
    with futures.ThreadPoolExecutor(6) as pool:
        results=[x for group in pool.map(per_host,groups.values()) for x in group]
    partial=sum(int(p) for _,p in results)
    if results and partial==len(results):
        raise RuntimeError('所有详情或附件均不完整，保留历史')
    merged,changes=merge(history,[x for x,_ in results])
    assert set(x['url'] for x in history)<=set(n['url'] for n in merged)
    now=datetime.now(BEIJING).isoformat(timespec='minutes')
    report=dict(lastSuccess=now,lastAllCities=now if len(cities)==5 else status['lastAllCities'],
                read=count,total=len(sources),failed=failures,partial=partial)
    if os.getenv('GITHUB_ACTIONS') == 'true' and os.getenv('GITHUB_RUN_ID','').isdigit():
        report['runId']=os.environ['GITHUB_RUN_ID']
        report['trigger']=os.getenv('SCAN_MODE',os.getenv('GITHUB_EVENT_NAME',''))
    write('notices.json',merged)
    write('status.json',report)
    warnings=[n for n in changes if n['possible']]
    print('公告',len(merged),'新增或调整',len(changes),'待复核详情',partial,'2028线索',len(warnings))
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'],'a',encoding='utf8') as out:
            print('possible='+str(len(warnings)),file=out)
            print('degraded='+str(bool(failures or partial)).lower(),file=out)
        with open(os.environ['GITHUB_STEP_SUMMARY'],'a',encoding='utf8') as f:
            print(f'北京时间 {now}，读取 {count}/{len(sources)} 个入口，新增或调整 {len(changes)} 条，详情或附件未完整读取 {partial} 条。',file=f)
            print('\n未读栏目：'+'、'.join(failures),file=f)
        Path('alerts.txt').write_text('\n'.join(n['city']+' '+n['title']+' '+n['url'] for n in warnings),encoding='utf8')
if __name__=='__main__':
    run()
