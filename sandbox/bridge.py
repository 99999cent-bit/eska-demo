"""Browser request adapter for the existing Python API, without a network socket."""
import ast, io, json, base64, types, pathlib, textwrap
from email.message import Message
import server, workflow
db=pathlib.Path('/eska-data/test.sqlite')
server.a=types.SimpleNamespace(db=db)
tree=ast.parse(pathlib.Path(server.__file__).read_text())
main=next(x for x in tree.body if isinstance(x,ast.FunctionDef) and x.name=='main')
handler=next(x for x in main.body if isinstance(x,ast.ClassDef) and x.name=='H')
exec(compile(ast.Module(body=[handler],type_ignores=[]),server.__file__,'exec'),server.__dict__)
# Browser fallback for native PDF tools: the frontend already offers browser printing.
server.print_packet.available=lambda:False

class LocalHandler(server.H):
 def __init__(self,path,body):
  self.path=path
  self.headers=Message()
  self.body=body.encode('utf-8')
  self.headers['Content-Type']='application/json'
  self.headers['Content-Length']=str(len(self.body))
  self.rfile=io.BytesIO(self.body)
  self.reply=None
 def allowed(self):return True
 def send(self,b,typ,code=200,extra=None):
  self.reply={'code':code,'headers':{'Content-Type':typ,**(extra or {})},'body':base64.b64encode(b).decode('ascii')}

def init():
 new=not db.exists()
 with server.contextlib.closing(server.connect(db)) as c:
  c.executescript(server.SCHEMA)
  server.import_export.ensure_schema(c)
  if new:
   c.execute("insert into clients(name,address) values('ООО Демо-покупатель','Тестовый адрес')")
   c.executemany('insert into catalog(name,sku,unit,price) values(?,?,?,?)',[('Бумага A4','DEMO-A4','уп',45000),('Кабель HDMI 2 м','DEMO-HDMI','шт',35000)])
   for i,qty,price in [(1,'8','450'),(2,'12','350')]:
    server.make(c,dict(kind='receipt',items=[dict(product=i,qty=qty,price=price)],posted=True,date='2026-12-22T12:00',comment='Демонстрационные данные'))
   order=server.make(c,dict(kind='order',items=[dict(product=1,qty='3',price='450')],client=1,posted=True,reserve=True,vat_mode='without',date='2026-12-22T12:00',address='Тестовый адрес',comment='Демонстрационные данные'))
  c.commit()

def request(path,method,body):
 if not path.startswith('/api/') or method not in ('GET','POST'):
  return json.dumps({'code':404,'headers':{'Content-Type':'application/json'},'body':base64.b64encode(b'{}').decode()})
 h=LocalHandler(path,body)
 try:h.go(method=='POST')
 except Exception as e:
  h.result({'error':str(e)[:200] or 'Ошибка тестовой среды.'},500)
 if h.reply is None:h.result({'error':'Пустой ответ.'},500)
 return json.dumps(h.reply,ensure_ascii=False)
