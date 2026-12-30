"""The page, the real Store class and a real SQLite file together."""
import json, os, sqlite3, subprocess, tempfile, time
from playwright.sync_api import sync_playwright
PICK=";if(sheetKind==='beans')($('#sheet .bags .on')||$('#sheet [data-a=none]')).click()" # the app asks for the beans before a brew
JNI='-Djava.library.path=/usr/lib/jni:/usr/lib/x86_64-linux-gnu/jni:/usr/lib/aarch64-linux-gnu/jni' # where Ubuntu keeps SQLite for Java; other JDKs do not look there
J='/usr/share/java/'; CP='/tmp/st:'+J+'json-android.jar:'+J+'sqlite-jdbc.jar:'+J+'slf4j-api.jar:'+J+'slf4j-nop.jar'
os.makedirs('/tmp/st',exist_ok=True)
subprocess.run(f"javac -nowarn -cp {CP} -d /tmp/st $(find test/fakedb test/harness test/fake/android/content test/fake/android/bluetooth test/fake/android/os -name '*.java') src/app/pourline/Store.java",shell=True,check=True,stderr=subprocess.DEVNULL)
D=tempfile.mkdtemp(); F=D+'/pourline.db'; procs=[]
def serve(d):
    p=subprocess.Popen(['java',JNI,'-cp',CP,'app.pourline.StoreHarness',d],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True); procs.append(p); return p.stdout.readline().strip()
NATIVE="""(()=>{const X=(p,b)=>{const x=new XMLHttpRequest();x.open('POST','http://127.0.0.1:%s'+p,false);x.send(b||'');return x.responseText};window.writes=[];window.failWrite='';window.files=[];
window.Native=new Proxy({dbLoad:()=>X('/load'),dbWrite:o=>{writes.push(JSON.parse(o));return failWrite||X('/write',o)},saveBackup:(n,t)=>files.push([n,t]),dark:()=>false,known:()=>false},{get:(t,k)=>t[k]||(()=>undefined)})})()"""
U='file://'+os.getcwd()+'/assets/index.html'; O=os.environ.get('SHOTS','build/shots')+'/'; os.makedirs(O,exist_ok=True)
def same(a,b,at=''):
    if type(a)==type(b)==dict:
        assert a.keys()==b.keys(),(at,a.keys()^b.keys())
        for k in a: same(a[k],b[k],at+'.'+k)
    elif type(a)==type(b)==list:
        assert len(a)==len(b),(at,len(a),len(b))
        for i in range(len(a)): same(a[i],b[i],at+'.'+str(i))
    else: assert a==b,(at,a,b)
def q(sql,f=None): c=sqlite3.connect(f or F); r=c.execute(sql).fetchall(); c.close(); return r
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None,args=['--disable-web-security']); er=[]
    def page(port,ctx=None):
        c=ctx or b.new_context(viewport={'width':412,'height':869},device_scale_factor=1.5); g=c.new_page(); g.on('pageerror',lambda e:er.append(str(e))); g.add_init_script(NATIVE%port); g.goto(U); g.wait_for_timeout(300); return g
    # 1. an old install: data in browser storage, awkward text, numeric ids, fields missing in old brews
    c=b.new_context(viewport={'width':412,'height':869},device_scale_factor=1.5); g=c.new_page(); g.goto(U)
    g.evaluate("""()=>{const cur=[...Array(330)].map((_,i)=>[i/2,Math.round(i*5.5)/10]),o={recipes:PRESETS.map(({kind,steep,whisk,early,milk,...r})=>JSON.parse(JSON.stringify(r))),dose:18.2,bean:'b1',grinder:'opus',grinders:[OPUS,{id:'g2',name:"Hand's \\"mill\\"",min:0,max:40,step:1}],
      beans:[{id:'b1',name:'حراز طبيعي',roaster:"O'Brien; DROP TABLE beans",roast:'Dark',date:'2026-12-10',notes:'a\\nb',refs:[{g:'opus',r:'iced',s:5.25,n:'x'},{g:'g2',r:'',s:12,n:''}]}],
      brews:[{id:'1766500000000',name:'Japanese iced V60',dose:20.1,ice:120,temp:88,curve:cur,time:165,water:180.4,marks:[45,90,135,180],rate:4,note:'sweet',bean:'حراز طبيعي',grind:'5.25 on Fellow Opus'},{id:1766400000000,name:'Free brew',dose:0,ice:0,curve:cur.slice(0,40),time:20,water:21,marks:[],rate:0,note:'',bean:'',grind:''}]};o.recipes[1].name='My V60';
      localStorage.setItem('pourline',JSON.stringify(o));localStorage.setItem('look',JSON.stringify({scheme:'cherry',mode:'night'}))}""")
    old=json.loads(g.evaluate("localStorage.getItem('pourline')")); g.close()
    port=serve(D); g=page(port,c); ev=g.evaluate
    assert ev('sql') is True; assert q('select count(*) from brews')==[(2,)] and q("select name,roaster from beans")==[('حراز طبيعي',"O'Brien; DROP TABLE beans")] and q('select count(*) from pours')==[(4+3+5+1+8,)] and q("select setting from grind_settings order by pos")==[(5.25,),(12.0,)]
    g.evaluate("localStorage.clear()"); g.reload(); g.wait_for_timeout(300); new=ev('db'); assert ev('look.scheme')=='cherry' and ev("document.documentElement.style.getPropertyValue('--paper')")=='#4b0a20'
    assert len(new['recipes'])==12 and [r['kind'] for r in new['recipes'][:4]]==['v60','v60','v60','oth']
    for a,z in zip(old['recipes'],new['recipes']): assert all(z[k]==v for k,v in a.items()),(a,z)
    for k in ['grinders','dose','bean','grinder']: assert new[k]==old[k],(k,new[k],old[k])
    for a,z in zip(old['brews'],new['brews']): assert all(z[k]==(str(v) if k=='id' else v) for k,v in a.items()),(a.keys(),z)
    assert new['beans'][0]['refs']==old['beans'][0]['refs']; assert ev('writes.length')==0; print('old data moved intact')
    # 2. small writes, all or nothing
    ev("writes.length=0;byId('brews','1766500000000').note='new note';save()"); w=ev('writes'); assert len(w)==1 and len(w[0])==1 and 'curve' not in w[0][0]['item']; assert q("select note,length(curve_json)>2000 from brews where id='1766500000000'")==[('new note',1)]
    assert ev("save()") and ev('writes.length')==1
    assert ev("""Native.dbWrite(JSON.stringify([{op:'put',kind:'grinders',pos:9,item:{id:'half',name:'x'}},{op:'put',kind:'beans',pos:0,item:{id:'zz'}}]))""")!=''; assert q("select count(*) from grinders where id='half'")==[(0,)]
    assert 'unknown kind' in ev("Native.dbWrite(JSON.stringify([{op:'del',kind:'brews; DROP TABLE brews',id:'1'}]))")
    ev("failWrite='disk full';db.dose=30;"); assert ev('save()') is False and 'disk full' in g.inner_text('#toast'); ev("failWrite=''"); assert ev('save()') and q("select value from settings where key='dose'")==[('30',)]
    ev("setLook({scheme:'enamel',mode:'day'})"); g.wait_for_timeout(600)
    # 3. stock: enter a bag, brew, see it go down
    nav=lambda t:(g.click('#menubtn'),g.wait_for_timeout(500),g.click(f'nav >> text={t}'),g.wait_for_timeout(500)); shot=lambda n:(g.wait_for_timeout(600),g.screenshot(path=O+n+'.png'))
    ev("go('shelf');open('beans','b1')"); g.click('text=Edit beans'); g.fill('[data-f=bag]','250'); assert g.input_value('[data-f=left]')=='250'; g.fill('[data-f=left]','61,5'); g.click('text=Save beans'); g.wait_for_timeout(300); assert q('select bag_g,left_g from beans')==[(250.0,61.5)]; shot('n_bean'); 
    ev("Sim.start()"); g.wait_for_timeout(300)
    def brew(start,dose,demo=False):
        start(); g.wait_for_timeout(700); assert ev("run&&run.phase")=='setup'; g.click('#rtare'); g.wait_for_timeout(300); ev(f"Sim.w+={dose}"); g.wait_for_timeout(400); g.click('#rgo'); g.wait_for_timeout(350); r=g.inner_text('#rw'); g.click('#rskip'); g.click('#rtare'); g.wait_for_timeout(400); ev("Sim.pouring=true"); g.wait_for_timeout(3500); ev("Sim.pouring=false;S.demo=%s"%('true' if demo else 'false')); g.click('#rgo'); ev("S.demo=true"); g.wait_for_timeout(400); return r
    r=brew(lambda:ev("go('brew');open('recipes','iced');brewRecipe('iced')"+PICK),20.2); assert r=='5.25'; g.click('.rate >> text=5'); g.click('#sheet >> text=Save brew'); g.wait_for_timeout(500)
    assert q('select left_g from beans')==[(41.3,)] and q("select bean_id,setting,dose_g from brews order by id desc limit 1")==[('b1',5.25,20.2)]
    # 4. brew again, with the recipe as it was even after an edit
    ev("byId('recipes','iced').dose=25;save()"); r=brew(lambda:(ev("go('log');open('brews',db.brews[0].id)"),shot('n_brew'),g.click('text=Brew again'),ev('0'+PICK)),20); assert r=='5.25' and ev('run.r.dose')==20,ev('run.r.dose'); g.click('#sheet >> text=Save brew'); g.wait_for_timeout(500); assert q('select left_g from beans')==[(21.3,)] and 'left' in g.inner_text('#toast'),g.inner_text('#toast'); print('toast:',g.inner_text('#toast span'))
    brew(lambda:(ev("go('log');open('brews','1766500000000')"),g.click('text=Brew again'),ev('0'+PICK)),20); g.click('#sheet >> text=Discard'); g.wait_for_timeout(400); assert q('select left_g from beans')==[(21.3,)]
    n=ev('db.brews.length'); brew(lambda:ev("brewRecipe('v60')"+PICK),15,True); assert 'not saved' in g.inner_text('#sheet'); g.click('#sheet >> text=Close'); g.wait_for_timeout(400); assert ev('db.brews.length')==n and ev('!run') and q('select left_g from beans')==[(21.3,)]
    ev("go('log');open('brews','1766400000000')"); assert not g.is_visible('text=Brew again')
    ev("$('#toast').classList.remove('on');go('shelf')"); shot('n_shelf')
    # 5. compare
    ev("db.brews[0].curve=byId('brews','1766500000000').curve.map(([t,w])=>[t,Math.min(181,Math.round((w*1.25-Math.sin(t/9)*9)*10)/10)]);go('log');open('brews','1766500000000')"); g.click('text=Compare'); g.wait_for_timeout(400); shot('n_pick'); g.click('#sheet .card >> nth=0'); g.wait_for_timeout(500); shot('n_cmp'); ev('App.back()'); assert ev("sub.id=='1766500000000'&&!sub.vs")
    # 6. backup, wipe, restore
    nav('Backup'); shot('n_backup'); g.click('text=Back up now'); n,t=ev('files[0]'); assert n.startswith('Pourline backup 2') and n.endswith('.json'); ev("App.on({t:'backup',saved:true})"); assert 'Backed up today' in g.inner_text('#v-data') and q("select count(*) from settings where key='lastBackup'")==[(1,)]
    full=ev('JSON.stringify([db.recipes,db.beans,db.grinders,db.brews])')
    D2=tempfile.mkdtemp(); g2=page(serve(D2)); e2=g2.evaluate; assert e2('db.brews.length')==0; R=lambda x:e2("t=>App.on({t:'backup',text:t})",x)
    for bad in ['','{}','[1]','{"app":"pourline"}','null']: R(bad); assert not e2('sheetKind') and 'not a Pourline backup' in g2.inner_text('#toast')
    R(t); g2.wait_for_timeout(600); g2.screenshot(path=O+'n_restore.png'); g2.click('text=Replace everything here'); g2.wait_for_timeout(400); same(json.loads(e2('JSON.stringify([db.recipes,db.beans,db.grinders,db.brews])')),json.loads(full)); g2.reload(); g2.wait_for_timeout(300); assert json.loads(e2('JSON.stringify([db.recipes,db.beans,db.grinders,db.brews])'))==json.loads(full); print('restored on a new phone, identical')
    # undo, merge, hostile file
    e2("db.beans=[];save()"); R(t); g2.click('text=Replace everything here'); g2.wait_for_timeout(200); g2.click('#toast button'); g2.wait_for_timeout(200); assert e2('db.beans.length')==0 and q('select count(*) from beans',D2+'/pourline.db')==[(0,)]
    e2("byId('recipes','iced').name='Mine now';save()"); R(t); g2.click('text=Add what is missing'); g2.wait_for_timeout(300); assert e2("db.beans.length==1&&byId('recipes','iced').name")=='Mine now'
    x=json.loads(t); x['brews'][0].update(id='<img>'); x['brews'][1].update(name='<img src=x onerror=alert(1)>',curve=[[1,'a'],[2,3],None],dose='1e9'); x['beans'].append(None); x['settings']={'look':{'scheme':'"><x'},'bean':'../'}; R(json.dumps(x)); assert '2 damaged items' in g2.inner_text('#sheet'); g2.click('text=Replace everything here'); g2.wait_for_timeout(300); e2("go('log')"); g2.wait_for_timeout(300); assert e2("document.querySelectorAll('#v-log img').length")==0
    # 7. an unreadable database is never overwritten
    D3=tempfile.mkdtemp(); open(D3+'/pourline.db','wb').write(b'this is not a database at all, sorry'*50); before=open(D3+'/pourline.db','rb').read(); g3=page(serve(D3)); assert g3.evaluate('dbError') and g3.evaluate('save()') is False and open(D3+'/pourline.db','rb').read()==before
    # 8. speed with 600 brews
    e2("(()=>{const cur=[...Array(400)].map((_,i)=>[i/2,i/2]);for(let i=0;i<600;i++)db.brews.push({id:String(1700000000000+i),name:'x',dose:20,ice:0,temp:90,time:200,water:300,rate:0,note:'',bean:'',grind:'',beanId:'',grinderId:'',setting:null,recipe:null,marks:[],curve:cur});save()})()"); print('ms to save one change with 600 brews:',e2("(()=>{const t=performance.now();db.brews[5].note='q'+t;save();return Math.round(performance.now()-t)})()"),' load:',e2("(()=>{const t=performance.now();fromSql(JSON.parse(Native.dbLoad()));return Math.round(performance.now()-t)})()"))
    assert all(ev("(t)=>{go(t);return document.documentElement.scrollWidth<=412}",t) for t in ['scale','brew','shelf','log','look','data']); print('page errors',er)
for x in procs: x.kill()
