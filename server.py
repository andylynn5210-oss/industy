# -*- coding: utf-8 -*-
"""NEXUS 企业运营中台 — 本地持久化后端
Python 标准库 HTTP 服务 + SQLite 数据库，无第三方依赖。
启动: python server.py   或   PORT=8787 python server.py
"""
import os, json, sqlite3, random, datetime, mimetypes, traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, unquote

BASE = os.path.dirname(os.path.abspath(__file__))
# In a container, point NEXUS_DATA_DIR at a mounted volume so the SQLite file survives restarts.
DATA_DIR = os.environ.get('NEXUS_DATA_DIR', BASE)
os.makedirs(DATA_DIR, exist_ok=True)
DB = os.path.join(DATA_DIR, 'nexus.db')
NOW = datetime.datetime.now()
SEED = 20261213

DEPTS = ['华东大区','华北大区','华南大区','西南大区','海外事业部']
CHANNELS = ['直销','渠道代理','线上商城','战略合作','老客续约']
PEOPLE = ['陈亦舟','林知夏','周予安','沈墨','许清和','苏念','江砚','陆星野','温言','顾行舟']
CUSTOMERS = ['远景科技','恒越集团','星海数科','中汇实业','启明网络','蓝川智能','云枢信息','嘉禾医疗','拓维物流','安泰能源','知行教育','澜图文化','卓远电子','锦程建筑','博联金融','禾木生物','天工智造','南屿传媒','正衡咨询','辰光零售']
PROJECTS = ['企业版年度授权','数据中台建设','运维服务年费','定制化开发','云资源扩容','安全合规咨询','BI 分析平台','系统集成实施','信创迁移改造','智能客服升级']
AP_TYPES = ['费用报销','采购申请','请假申请','合同审批','用章申请','差旅申请']
AP_TITLES = ['Q4 客户拜访差旅报销','研发测试服务器采购','年度团建费用申请','华东区渠道合同签署','数据平台二期采购','秋季招聘预算申请','客户现场支持差旅','办公设备更新申请','品牌合作协议用章','云资源续费申请']
ORDER_ST = ['执行中','待启动','已交付','已验收','已暂停']
LOG_ACTS = ['通过审批','驳回申请','新增合同','导出数据','修改权限','登录系统','更新记录','提交申请']
REASONS = ['业务拓展需要，已附报价单与预算说明。','按季度计划执行，相关材料见附件。','客户要求提前交付，需加急处理。','常规流程续签，条款与上一周期一致。','补充上期未覆盖的实施范围，金额在预算内。']

SCHEMA = '''
CREATE TABLE IF NOT EXISTS approvals(
  id TEXT PRIMARY KEY, title TEXT, type TEXT, applicant TEXT, dept TEXT,
  amount INTEGER, date TEXT, ts REAL, status TEXT, reason TEXT, files INTEGER, urgency INTEGER);
CREATE TABLE IF NOT EXISTS orders(
  id TEXT PRIMARY KEY, customer TEXT, project TEXT, dept TEXT, amount INTEGER,
  owner TEXT, date TEXT, ts REAL, status TEXT, channel TEXT);
CREATE TABLE IF NOT EXISTS logs(
  id TEXT PRIMARY KEY, actor TEXT, act TEXT, target TEXT, time TEXT, ts REAL, ip TEXT);
CREATE TABLE IF NOT EXISTS members(
  name TEXT PRIMARY KEY, role TEXT, dept TEXT, status TEXT, initial TEXT);
CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT);
CREATE INDEX IF NOT EXISTS idx_logs_ts ON logs(ts DESC);
CREATE INDEX IF NOT EXISTS idx_orders_ts ON orders(ts DESC);
CREATE INDEX IF NOT EXISTS idx_ap_ts ON approvals(ts DESC);
'''

def conn():
    c = sqlite3.connect(DB, timeout=10)
    c.row_factory = sqlite3.Row
    c.execute('PRAGMA foreign_keys=ON')
    return c

def tstr(d):
    return d.strftime('%Y-%m-%d %H:%M')

def dstr(d):
    return d.strftime('%Y-%m-%d')

def ago(r, n, h=None):
    d = NOW - datetime.timedelta(days=n)
    d = d.replace(hour=h if h is not None else 9 + (n*3)%9, minute=(n*7)%60, second=0, microsecond=0)
    if d > NOW:
        d = NOW - datetime.timedelta(minutes=r.randint(1,50))
    return d

def add_log(c, act, target, actor='陈亦舟', ip='10.24.3.86', when=None):
    when = when or NOW
    lid = 'LG-' + str(int(when.timestamp()*1000))[-9:] + str(random.randint(10,99))
    c.execute('INSERT OR REPLACE INTO logs VALUES(?,?,?,?,?,?,?)',
              (lid, actor, act, target, tstr(when), when.timestamp(), ip))

def seed(c):
    r = random.Random(SEED)
    pick = lambda a: a[r.randrange(len(a))]
    ri = lambda a,b: r.randint(a,b)
    for i in range(28):
        st = pick(['pending','pending','pending','approved','approved','rejected'])
        d = ago(r, ri(0,26), ri(9,17))
        c.execute('INSERT INTO approvals VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
                  ('AP-'+str(261200+i+1), pick(AP_TITLES), pick(AP_TYPES), pick(PEOPLE), pick(DEPTS),
                   ri(2,180)*1000+ri(0,9)*100, tstr(d), d.timestamp(), st, pick(REASONS), ri(0,3), 1 if ri(0,9)>6 else 0))
    for i in range(137):
        d = ago(r, ri(0,180), 10)
        c.execute('INSERT INTO orders VALUES(?,?,?,?,?,?,?,?,?,?)',
                  ('SO-'+str(2610001+i), pick(CUSTOMERS), pick(PROJECTS), pick(DEPTS),
                   ri(8,860)*1000+ri(0,9)*100, pick(PEOPLE), dstr(d), d.timestamp(), pick(ORDER_ST), pick(CHANNELS)))
    for i in range(52):
        d = ago(r, ri(0,20), ri(8,20))
        add_log(c, pick(LOG_ACTS), pick(['AP-2612'+str(ri(10,28)), 'SO-2610'+str(ri(100,137)), '权限配置', '业务台账', '系统设置']),
                pick(PEOPLE), '10.24.'+str(ri(1,9))+'.'+str(ri(20,240)), d)
    for i,p in enumerate(PEOPLE):
        role = 'admin' if i==0 else ('manager' if i<4 else ('finance' if i<6 else 'staff'))
        c.execute('INSERT INTO members VALUES(?,?,?,?,?)', (p, role, DEPTS[i%5], '休假中' if i==7 else '在职', p[0]))
    c.execute('INSERT OR REPLACE INTO meta VALUES(?,?)', ('seed_version','1'))
    c.execute('INSERT OR REPLACE INTO meta VALUES(?,?)', ('created_at', tstr(NOW)))

def init_db():
    c = conn()
    c.executescript(SCHEMA)
    if c.execute('SELECT COUNT(*) FROM approvals').fetchone()[0] == 0:
        seed(c)
        c.commit()
    c.close()

def rows(c, table, order='ts DESC'):
    return [dict(x) for x in c.execute('SELECT * FROM '+table+' ORDER BY '+order)]

def bootstrap():
    c = conn()
    data = {'approvals':rows(c,'approvals'), 'orders':rows(c,'orders'),
            'logs':rows(c,'logs'), 'members':rows(c,'members','name'),
            'meta':{'database':'SQLite','file':os.path.basename(DB),
                    'created':{x['k']:x['v'] for x in c.execute('SELECT k,v FROM meta')}}}
    c.close()
    return data

def new_id(prefix):
    return prefix + '-' + str(int(datetime.datetime.now().timestamp()*1000))[-9:] + str(random.randint(10,99))

def handle_write(path, method, body):
    c = conn()
    try:
        parts = [p for p in path.split('/') if p]
        # parts: ['api', ...]
        key = (method, parts[1] if len(parts)>1 else '')
        if key == ('POST','reset'):
            c.execute('DELETE FROM approvals'); c.execute('DELETE FROM orders')
            c.execute('DELETE FROM logs'); c.execute('DELETE FROM members')
            seed(c); c.commit()
            return {'ok':True,'message':'演示数据已重置'}
        if key == ('POST','logs'):
            add_log(c, body.get('act','更新记录'), str(body.get('target',''))[:120], body.get('actor','陈亦舟'))
            c.commit(); return {'ok':True}
        if key == ('POST','approvals') and len(parts)==2:
            d = NOW
            a = {'id':new_id('AP'), 'title':str(body.get('title',''))[:120], 'type':body.get('type','费用报销'),
                 'applicant':body.get('applicant','陈亦舟'), 'dept':body.get('dept',random.choice(DEPTS)),
                 'amount':int(body.get('amount',0)), 'date':tstr(d), 'ts':d.timestamp(), 'status':'pending',
                 'reason':body.get('reason','') or '待补充说明', 'files':0, 'urgency':0}
            c.execute('INSERT INTO approvals VALUES(:id,:title,:type,:applicant,:dept,:amount,:date,:ts,:status,:reason,:files,:urgency)', a)
            add_log(c,'提交申请',a['id']); c.commit(); return {'ok':True,'id':a['id']}
        if key == ('POST','approvals') and len(parts)==4 and parts[3]=='decision':
            aid = unquote(parts[2]); dec = body.get('decision')
            if dec not in ('approved','rejected'): return {'ok':False,'error':'invalid decision'}, 400
            cur = c.execute('SELECT status,title FROM approvals WHERE id=?',(aid,)).fetchone()
            if not cur: return {'ok':False,'error':'not found'}, 404
            if cur['status']!='pending': return {'ok':False,'error':'已处理，不能重复审批'}, 409
            c.execute('UPDATE approvals SET status=? WHERE id=?',(dec,aid))
            add_log(c,'通过审批' if dec=='approved' else '驳回申请', aid, body.get('actor','陈亦舟'))
            c.commit(); return {'ok':True,'status':dec}
        if key == ('POST','orders') and len(parts)==3 and parts[2]=='bulk':
            ids = body.get('ids',[]); st = body.get('status','已交付')
            if not isinstance(ids,list) or len(ids)>200: return {'ok':False,'error':'invalid ids'}, 400
            for oid in ids: c.execute('UPDATE orders SET status=? WHERE id=?',(st,str(oid)))
            add_log(c,'更新记录',str(len(ids))+' 条订单状态',body.get('actor','陈亦舟'))
            c.commit(); return {'ok':True,'count':len(ids)}
        if key == ('POST','orders') and len(parts)==2:
            d = NOW
            o = {'id':new_id('SO'), 'customer':str(body.get('customer',''))[:120], 'project':body.get('project',random.choice(PROJECTS)),
                 'dept':body.get('dept',random.choice(DEPTS)), 'amount':int(body.get('amount',0)),
                 'owner':random.choice(PEOPLE), 'date':dstr(d), 'ts':d.timestamp(),
                 'status':body.get('status','待启动'), 'channel':random.choice(CHANNELS)}
            c.execute('INSERT INTO orders VALUES(:id,:customer,:project,:dept,:amount,:owner,:date,:ts,:status,:channel)', o)
            add_log(c,'新增合同',o['id']); c.commit(); return {'ok':True,'id':o['id']}
        if key == ('PATCH','orders') and len(parts)==3:
            oid = unquote(parts[2]); st = body.get('status')
            if st not in ORDER_ST: return {'ok':False,'error':'invalid status'}, 400
            c.execute('UPDATE orders SET status=? WHERE id=?',(st,oid))
            add_log(c,'更新记录',oid,body.get('actor','陈亦舟'))
            c.commit(); return {'ok':True}
        return {'ok':False,'error':'unknown endpoint'}, 404
    except Exception as e:
        c.rollback(); traceback.print_exc()
        return {'ok':False,'error':str(e)}, 500
    finally:
        c.close()

STATIC = {'/':'index.html', '/index.html':'index.html', '/styles.css':'styles.css', '/app.js':'app.js'}

class Handler(BaseHTTPRequestHandler):
    server_version = 'NEXUS/1.0'
    def log_message(self, fmt, *args):
        if os.environ.get('NEXUS_QUIET') != '1':
            print('[%s] %s' % (self.log_date_time_string(), fmt % args))
    def _send(self, code, obj=None, raw=None, ctype='application/json; charset=utf-8'):
        data = raw if raw is not None else json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control','no-store')
        self.send_header('Access-Control-Allow-Origin','*')
        self.send_header('Access-Control-Allow-Headers','Content-Type')
        self.send_header('Access-Control-Allow-Methods','GET,POST,PATCH,OPTIONS')
        self.end_headers()
        try: self.wfile.write(data)
        except (BrokenPipeError, ConnectionResetError): pass
    def do_OPTIONS(self): self._send(204, raw=b'')
    def do_GET(self):
        p = urlparse(self.path).path
        if p == '/api/health':
            c = conn(); n = c.execute('SELECT COUNT(*) FROM orders').fetchone()[0]; c.close()
            return self._send(200, {'ok':True,'service':'NEXUS','database':'SQLite','orders':n})
        if p == '/api/bootstrap':
            try: return self._send(200, bootstrap())
            except Exception as e: return self._send(500, {'ok':False,'error':str(e)})
        if p.startswith('/api/'): return self._send(404, {'ok':False,'error':'unknown endpoint'})
        fn = STATIC.get(p)
        if not fn: return self._send(404, raw=b'Not Found', ctype='text/plain; charset=utf-8')
        fp = os.path.join(BASE, fn)
        if not os.path.isfile(fp): return self._send(404, raw=b'Not Found', ctype='text/plain; charset=utf-8')
        ctype = mimetypes.guess_type(fp)[0] or 'application/octet-stream'
        if ctype.startswith('text/') or 'javascript' in ctype or 'json' in ctype: ctype += '; charset=utf-8'
        with open(fp,'rb') as f: self._send(200, raw=f.read(), ctype=ctype)
    def _body(self):
        try:
            n = int(self.headers.get('Content-Length','0'))
            return json.loads(self.rfile.read(n).decode('utf-8')) if n else {}
        except Exception: return {}
    def _write(self, method):
        p = urlparse(self.path).path
        if not p.startswith('/api/'): return self._send(404, {'ok':False,'error':'unknown endpoint'})
        res = handle_write(p, method, self._body())
        if isinstance(res, tuple): return self._send(res[1], res[0])
        return self._send(200, res)
    def do_POST(self): self._write('POST')
    def do_PATCH(self): self._write('PATCH')

if __name__ == '__main__':
    port = int(os.environ.get('PORT','8787'))
    init_db()
    srv = ThreadingHTTPServer(('0.0.0.0', port), Handler)
    print('NEXUS 后端已启动: http://127.0.0.1:%d' % port)
    print('数据库: %s' % DB)
    print('接口: /api/health  /api/bootstrap  /api/approvals  /api/orders  /api/logs  /api/reset')
    try: srv.serve_forever()
    except KeyboardInterrupt: print('\n已停止')
