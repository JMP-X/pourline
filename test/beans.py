"""Choosing beans: the pop-up before a brew, the row on the save sheet, and changing them on a saved brew. Data goes through the real Store."""
import json, os, sqlite3, subprocess, tempfile
from playwright.sync_api import sync_playwright
JNI='-Djava.library.path=/usr/lib/jni:/usr/lib/x86_64-linux-gnu/jni:/usr/lib/aarch64-linux-gnu/jni' # where Ubuntu keeps SQLite for Java; other JDKs do not look there
J='/usr/share/java/'; OUT=tempfile.mkdtemp(); CP=OUT+':'+J+'json-android.jar:'+J+'sqlite-jdbc.jar:'+J+'slf4j-api.jar:'+J+'slf4j-nop.jar'
subprocess.run(f"javac -nowarn -cp {CP} -d {OUT} $(find test/fakedb test/harness test/fake/android/content test/fake/android/bluetooth test/fake/android/os -name '*.java') src/app/pourline/Store.java",shell=True,check=True,stderr=subprocess.DEVNULL)
D=tempfile.mkdtemp(); U='file://'+os.getcwd()+'/assets/index.html'
q=lambda s:(lambda c:(c.execute(s).fetchall(),c.close())[0])(sqlite3.connect(D+'/pourline.db'))
srv=subprocess.Popen(['java',JNI,'-cp',CP,'app.pourline.StoreHarness',D],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True); port=srv.stdout.readline().strip()
NATIVE="""(()=>{const X=(p,b)=>{const x=new XMLHttpRequest();x.open('POST','http://127.0.0.1:%s'+p,false);x.send(b||'');return x.responseText};
window.Native=new Proxy({dbLoad:()=>X('/load'),dbWrite:o=>X('/write',o),dark:()=>false,known:()=>false},{get:(t,k)=>t[k]||(()=>undefined)})})()"""%port
SEED="""(()=>{const B=(id,name,left,s)=>({id,name,roaster:'R',roast:'Medium',date:'',notes:'',bag:250,left,refs:s?[{g:'opus',r:'iced',s,n:''}]:[]});
db.beans=[B('b1','Haraaz',142,5),B('b2','Guji',205,5.25),B('b3','Huila',14,5.5)];db.bean='b1';const r=byId('recipes','iced');
db.brews=[{id:String(Date.now()-6e4),name:r.name,dose:20,ice:120,temp:88,time:150,water:180,rate:0,note:'',bean:'Haraaz',beanId:'b1',grind:'5 on Fellow Opus',grinderId:'opus',setting:5,recipe:copy(r),marks:[45,180],curve:[[0,0],[150,180]]}];save()})()"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None,args=['--disable-web-security']); g=b.new_page(viewport={'width':869,'height':412}); er=[]; g.on('pageerror',lambda e:er.append(str(e))); g.set_default_timeout(5000)
    g.add_init_script(NATIVE); g.clock.install(); g.goto(U); T=lambda s:g.clock.run_for(int(s*1000)); ev=g.evaluate; tx=g.inner_text; T(.5); ev(SEED)
    left=lambda:[x[0] for x in q('select left_g from beans order by pos')]; top=lambda:q('select bean_name,bean_id,grind_text from brews order by id desc limit 1')[0]; pick=lambda i:(g.click(f'#sheet [data-b={i}]'),T(.3))
    # before the brew: also while the scale is away, then the brew waits for it with the beans kept
    ev("go('brew');open('recipes','iced')"); g.click('text=Start brew'); T(.3); assert tx('#sheet h1')=='Which beans?' and tx('.bags .on b')=='Haraaz' and not ev('!!run'); assert 'Only 14 g left' in tx('#sheet [data-b=b3]') and '5.25' in tx('#sheet [data-b=b2]')
    g.click('#sheet [data-a=x]'); assert ev('!run&&!sheetKind&&db.bean')=='b1'
    g.click('text=Start brew'); pick('b2'); assert ev("sheetKind")=='conn' and ev('!!waiting') and q("select value from settings where key='bean'")==[('"b2"',)]
    ev("App.on({t:'state',s:'connected',m:''})"); T(2); assert ev('[run.bean.id,run.ref.s]')==['b2',5.25]
    # the save sheet can still correct it, with that bag's grind
    ev("done({name:run.r.name,dose:20,ice:120,temp:88,curve:[[0,0]],time:160,water:180,marks:[],recipe:run.r},'iced',endRun,run)"); g.select_option('#whose','b1'); assert tx('[data-o=dg]')=='5'; g.click('text=Save brew'); T(.3)
    assert left()==[122,205,14] and top()==('Haraaz','b1','5 on Fellow Opus')
    # in the journal: grams move, grind and curve stay, undo, and it is in the database
    ev("go('log');open('brews',db.brews[0].id)"); T(.3); g.click('text=Change beans'); pick('b2'); assert left()==[142,185,14] and top()==('Guji','b2','5 on Fellow Opus') and '20 g back to Haraaz, 20 g off Guji' in tx('#toast') and ev('db.bean')=='b2'
    g.click('#toast button'); assert left()==[122,205,14] and top()[1]=='b1' and ev('db.bean')=='b1'
    g.click('text=Change beans'); pick('b1'); assert left()==[122,205,14]
    g.click('text=Change beans'); g.click('text=No beans'); assert left()==[142,205,14] and top()[0]==''; T(6)
    g.click('text=Choose beans'); pick('b3'); assert left()==[142,205,0]; g.click('#toast button'); assert left()==[142,205,14]
    g.click('text=Choose beans'); pick('b2'); g.reload(); T(.5); assert ev('[db.brews[0].bean,db.beans[1].left,db.brews[0].curve.length]')==['Guji',185,1]
    # an older brew does not change the beans marked as last used; a bag roasted after the brew keeps its grams; a bag never overfills
    ev("go('log');open('brews',db.brews[1].id);byId('beans','b2').date='2099-01-01';byId('beans','b1').left=240;save()"); g.click('text=Change beans'); pick('b2'); assert left()==[250,185,14] and ev('db.bean')=='b2'
    ev("db.bean='b1'"); g.click('text=Change beans'); pick('b3'); assert ev('db.bean')=='b1'
    # a refused write leaves everything as it was
    was=ev('JSON.stringify([db.beans,db.brews])'); ev("window.keep=Native;const n=N.dbWrite;window.oldSave=n"); ev("dbError='x'"); g.click('text=Change beans'); pick('b1'); assert ev('JSON.stringify([db.beans,db.brews])')==was; ev("dbError=''")
    # brew again marks that brew's beans and uses its grind for them, but another bag gets its own
    ev("S.conn='connected';db.brews[0].beanId='b1';db.brews[0].bean='Haraaz';db.brews[0].setting=7;db.bean='b3';go('log');open('brews',db.brews[0].id)"); g.click('text=Brew again'); assert 'Used in that brew' in tx('.bags .on'); pick('b1'); assert ev('run.ref.s')==7; ev('endRun()'); g.click('text=Brew again'); pick('b2'); assert ev('run.ref.s')==5.25; ev('endRun()')
    # no beans, no question; matcha never asks
    ev("brewRecipe('iced')"); g.click('text=Brew without beans'); assert ev('run.bean')is None and ev('db.bean')==''; ev('endRun()')
    ev("brewRecipe(db.recipes.find(r=>r.kind==='mat').id)"); assert ev('!!run&&!sheetKind'); ev('endRun()')
    ev("brewRecipe('iced')"); g.click('text=Add new beans'); T(.3); g.fill('[data-f=name]','New bag'); g.click('text=Save beans'); assert ev('db.beans.length')==4
    ev("db.beans=[];save();brewRecipe('iced')"); assert ev('!!run&&!sheetKind'); assert not er,er; print('beans ok, page errors',er)
finally: srv.kill()
