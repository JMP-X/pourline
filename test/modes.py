"""Recipe categories: an older database, the category screens, and the espresso, AeroPress and matcha guides."""
import json, os, sqlite3, subprocess, tempfile
from playwright.sync_api import sync_playwright
PICK=";if(sheetKind==='beans')($('#sheet .bags .on')||$('#sheet [data-a=none]')).click()" # the app asks for the beans before a brew
JNI='-Djava.library.path=/usr/lib/jni:/usr/lib/x86_64-linux-gnu/jni:/usr/lib/aarch64-linux-gnu/jni' # where Ubuntu keeps SQLite for Java; other JDKs do not look there
J='/usr/share/java/'; OUT=tempfile.mkdtemp(); CP=OUT+':'+J+'json-android.jar:'+J+'sqlite-jdbc.jar:'+J+'slf4j-api.jar:'+J+'slf4j-nop.jar'
subprocess.run(f"javac -nowarn -cp {CP} -d {OUT} $(find test/fakedb test/harness test/fake/android/content test/fake/android/bluetooth test/fake/android/os -name '*.java') src/app/pourline/Store.java",shell=True,check=True,stderr=subprocess.DEVNULL)
D=tempfile.mkdtemp(); F=D+'/pourline.db'; U='file://'+os.getcwd()+'/assets/index.html'
c=sqlite3.connect(F); c.executescript("""CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE recipes (id TEXT PRIMARY KEY, pos INTEGER, name TEXT, dose_g REAL, ratio REAL, ice_pct REAL, temp_c REAL, end_s INTEGER);
CREATE TABLE pours (recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE, pos INTEGER, name TEXT, start_s INTEGER, share_pct REAL, PRIMARY KEY (recipe_id, pos));
CREATE TABLE grinders (id TEXT PRIMARY KEY, pos INTEGER, name TEXT, finest REAL, coarsest REAL, click REAL);
CREATE TABLE beans (id TEXT PRIMARY KEY, pos INTEGER, name TEXT, roaster TEXT, roast TEXT, roasted_on TEXT, notes TEXT, bag_g REAL, left_g REAL);
CREATE TABLE grind_settings (bean_id TEXT NOT NULL REFERENCES beans(id) ON DELETE CASCADE, pos INTEGER, grinder_id TEXT, recipe_id TEXT, setting REAL, note TEXT, PRIMARY KEY (bean_id, pos));
CREATE TABLE brews (id TEXT PRIMARY KEY, name TEXT, dose_g REAL, ice_g REAL, temp_c REAL, time_s INTEGER, water_g REAL, rating INTEGER, note TEXT, bean_name TEXT, grind_text TEXT, bean_id TEXT, grinder_id TEXT, setting REAL, recipe_json TEXT, targets_json TEXT, curve_json TEXT);
INSERT INTO settings VALUES ('bean','"b1"'),('grinder','"opus"'),('dose','20'); INSERT INTO grinders VALUES ('opus',0,'Fellow Opus',1,11,.25);
INSERT INTO recipes VALUES ('iced',0,'My iced V60',22,15,40,88,165),('cold',1,'Cold brew',60,12,0,0,60),('rx',2,'AeroPress my way',14,14,0,90,120);
INSERT INTO pours VALUES ('iced',0,'Bloom',0,25),('iced',1,'Rest',45,100),('cold',0,'Fill',0,100),('rx',0,'All in',0,100);
INSERT INTO beans VALUES ('b1',0,'Haraaz','','','','',250,200); INSERT INTO brews VALUES ('1766500000000','My iced V60',22,132,88,160,198,4,'nice','Haraaz','','b1','opus',NULL,'{"id":"iced","name":"My iced V60","dose":22,"ratio":15,"ice":40,"temp":88,"end":165,"pours":[{"n":"Bloom","at":0,"to":25},{"n":"Rest","at":45,"to":100}]}','[50,198]','[[0,0],[5,40],[160,198]]');
PRAGMA user_version=1;"""); c.commit(); c.close()
q=lambda sql:(lambda c:(c.execute(sql).fetchall(),c.close())[0])(sqlite3.connect(F))
srv=subprocess.Popen(['java',JNI,'-cp',CP,'app.pourline.StoreHarness',D],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True); port=srv.stdout.readline().strip()
NATIVE="""(()=>{const X=(p,b)=>{const x=new XMLHttpRequest();x.open('POST','http://127.0.0.1:%s'+p,false);x.send(b||'');return x.responseText};window.buzz=[];
window.Native=new Proxy({dbLoad:()=>X('/load'),dbWrite:o=>X('/write',o),vibrate:m=>buzz.push(m),dark:()=>false,known:()=>false},{get:(t,k)=>t[k]||(()=>undefined)})})()"""%port
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None,args=['--disable-web-security']); g=b.new_page(viewport={'width':869,'height':412}); er=[]; g.on('pageerror',lambda e:er.append(str(e))); g.set_default_timeout(5000)
    g.add_init_script(NATIVE); g.clock.install(); g.goto(U); T=lambda s:g.clock.run_for(int(s*1000)); ev=g.evaluate; tx=lambda s:g.inner_text(s); T(.5)
    # 1. a version 1 database: nothing lost, each recipe gets a category, the new recipes come once
    assert ev('sql') and not ev('dbError') and q('pragma user_version')==[(3,)]
    assert q("select id,name,dose_g,ratio,kind from recipes order by pos limit 3")==[('iced','My iced V60',22.0,15.0,'v60'),('cold','Cold brew',60.0,12.0,'oth'),('rx','AeroPress my way',14.0,14.0,'oth')]
    assert q('select count(*) from recipes')==[(11,)] and q("select name,share_pct from pours where recipe_id='iced' order by pos")==[('Bloom',25.0),('Rest',100.0)] and q('select note,rating from brews')==[('nice',4)] and q('select left_g from beans')==[(200.0,)]
    ev("db.recipes=db.recipes.filter(r=>r.id!=='espdark');save()"); g.reload(); T(.5); assert ev("db.recipes.length")==10 and not ev("byId('recipes','espdark')"); print('4.2 data upgraded, deleted recipe stays deleted')
    ev("go('log')"); assert g.locator('#v-log .card .kico').count()==1
    # 2. categories
    ev("go('brew')"); T(.5); names=lambda:g.locator('#v-brew .recs .card b').all_inner_texts(); assert names()==['My iced V60']; g.click('[data-k=oth]'); assert names()==['Cold brew','AeroPress my way']; g.click('[data-k=mat]'); assert len(names())==3
    g.emulate_media(reduced_motion='reduce')
    for w,h in [(869,412),(412,869),(844,390),(390,780)]:
        g.set_viewport_size({'width':w,'height':h}); T(.3)
        for k in ['v60','aero','esp','mat','oth']:
            ev("k=>{mode=k;sub=null;render()}",k); assert ev("document.documentElement.scrollWidth")<=w
            for r in ev("db.recipes.filter(r=>kindOf(r)===mode).map(r=>r.id)"):
                ev("i=>{open('recipes',i)}",r); assert ev("[...document.querySelectorAll('#v-brew .stepper, #v-brew table')].every(e=>e.getBoundingClientRect().right<=innerWidth)"),(w,r)
    g.emulate_media(reduced_motion='no-preference'); g.set_viewport_size({'width':869,'height':412}); T(.3)
    ev("window.canon=x=>JSON.stringify(x,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort()):v)") # the database may hand the fields back in another order
    # 3. settings: water keeps its amount when the dose changes, and every step lands exactly
    for i in ['aero','aeroiced','matcha','matlatte','maticed']:
        assert ev("""i=>{const r=copy(byId('recipes',i)),h=hot(r);let ok=true;for(let n=0;n<6;n++){FIELD.dose[2](r,1);ok=ok&&Math.abs(hot(r)-h)<=1}for(let n=1;n<30;n++){const a=hot(r);FIELD.water[2](r,1);ok=ok&&Math.abs(hot(r)-(Math.round(a/5)+1)*5)<=1}const c=CLEAN.recipes(r);return ok&&canon(c)===canon(r)}""",i),i
    ev("sub=null;mode='esp';render()"); g.click('text=Double espresso'); T(.2); g.locator('[data-s="ratio,1"]').click(); T(.1); assert tx('[data-o=ratio]')=='1:2.1' and '37.8 g' in tx('#v-brew table') and q("select ratio,kind,early_g from recipes where id='double'")==[(2.1,'esp',2.0)]; g.locator('[data-s="ratio,-1"]').click()
    # 4. new recipe, category first, then a change of mind that keeps the pours
    ev("sub=null;render()"); g.click('text=New recipe'); g.click('.picks [data-k=mat]'); g.fill('#en','Usucha'); g.click('text=Save recipe'); T(.2); assert ev("db.recipes[db.recipes.length-1].kind+mode")=='matmat'; ev('up()'); assert 'Usucha' in names()
    ev("edit('recipes',byId('recipes','iced'))"); g.select_option('#ek','aero'); assert g.is_visible('text=Steep'); g.select_option('#ek','v60'); g.click('text=Save recipe'); T(.2); assert ev("byId('recipes','iced').pours.length")==2 and ev("byId('recipes','iced').dose")==22
    old=ev("(()=>{const o=JSON.parse(makeBackup());o.recipes.forEach(r=>{delete r.kind;delete r.steep;delete r.whisk;delete r.early;delete r.milk});return readBackup(JSON.stringify(o)).recipes.find(r=>r.id==='iced')})()"); assert old['kind']=='v60' and len(old['pours'])==2
    same=ev("(()=>{const d=readBackup(makeBackup()),k=canon;return d.recipes.every((r,i)=>k(r)===k(db.recipes[i]))})()"); assert same
    # 5. espresso: stops early, waits for the last drips, takes the dose off the beans
    ev("Sim.start()"); T(.3); ev("S.demo=false;link.tare=()=>Sim.tare()"); ev("brewRecipe('double')"+PICK); T(.3); ev('Sim.w+=18'); T(.4); g.click('#rgo'); g.click('#rgo'); T(.3); assert tx('#rhead')=='Cup on, then tare'; ev('Sim.w+=90'); T(.4); g.click('#rtare'); T(.5); assert tx('#rhead')=='Start the pump'
    g.click('#rgo'); T(6); assert tx('#rsub')=='Waiting for the first drops'; ev('Sim.pouring=true'); T(5); assert tx('#rhead')=='Stop at 34, lands at 36' and 'g per second' in tx('#rsub')
    while ev('S.w')<34: T(.1)
    T(.2); assert tx('#rhead')=='Stop now' and 350 in ev('buzz'); ev('Sim.pouring=false'); T(3); assert tx('#rhead')=='Shot done',tx('#rhead'); a=tx('#rtime'); T(5); assert tx('#rtime')==a
    g.click('#rgo'); T(.3); g.click('#sheet >> text=Save brew'); T(.3); x=json.loads(ev('JSON.stringify(db.brews[0])')); assert x['recipe']['kind']=='esp' and 34<x['water']<38 and 18<x['time']<30 and q('select left_g from beans')==[(182.0,)]
    ev("brewRecipe('double')"+PICK); T(.3); g.click('#rskip'); g.click('#rtare'); T(.4); ev('Sim.pouring=true'); T(4); assert ev('run.phase')=='pour'; ev('Sim.pouring=false'); T(1); g.click('#rtare'); T(.3); assert ev('run.phase')=='prep' and tx('#rhead')=='Cup on, then tare'; ev('endRun()'); print('espresso ok')
    # 6. AeroPress: taking it off the scale to press does not change the result
    ev("brewRecipe('aero')"+PICK); T(.3); g.click('#rskip'); T(.2); g.click('#rtare'); T(.5); ev('Sim.pouring=true')
    while ev('S.w')<200: T(.2)
    ev('Sim.pouring=false'); T(2); assert tx('#rhead')=='Plunger on, then wait' and tx('#rsub').startswith('Swirl in 1:'); T(121-ev('elapsed()')); assert tx('#rhead')=='Swirl gently'; ev('Sim.w+=400'); T(1); ev('Sim.w-=900'); T(151-ev('elapsed()')); assert tx('#rhead')=='Press slowly' and tx('#run .big')[-6:]=='s left'; T(32); assert tx('#rhead')=='Done'
    T(20); g.click('#rgo'); T(.3); g.click('#sheet >> text=Save brew'); T(.3); x=json.loads(ev('JSON.stringify(db.brews[0])')); assert 199<x['water']<204 and x['time']==180 and max(w for _,w in x['curve'])<204,x['water']; print('AeroPress ok')
    # 7. matcha: beans are left alone
    left=q('select left_g from beans'); ev("brewRecipe('matlatte')"+PICK); T(.3); g.click('#rtare'); T(.3); ev('Sim.w+=3'); T(.4); assert tx('#rhead')=='That is enough'; g.click('#rgo'); g.click('#rgo'); T(.3); g.click('#rtare'); T(.4); ev('Sim.w+=100'); T(1.5); g.click('#rgo'); T(.3); assert tx('#rgo')=='Start' and tx('#rw')=='15'; g.click('#rgo'); T(6); assert tx('#rw') in ('9','10'); T(10); assert tx('#rhead')=='Stop whisking'
    g.click('#rgo'); T(.3); assert tx('#rhead')=='Add 100 g of milk' and tx('#rgo')=='Finish'; g.click('#rquit'); assert g.is_visible('text=Leave this brew?'); g.click('text=Keep brewing'); g.click('#rtare'); T(.4); ev('Sim.w+=100'); T(.5); assert tx('#rhead')=='That is enough'; g.click('#rgo'); T(.3); assert 'is ready' in tx('#sheet h1'); g.click('#sheet >> text=Save brew'); T(.3)
    x=json.loads(ev('JSON.stringify(db.brews[0])')); assert x['recipe']['kind']=='mat' and x['water']==100 and x['dose']==3 and not x['beanId'] and q('select left_g from beans')==left
    g.reload(); T(.5); assert ev('db.brews.length')==4; ev("open('brews',db.brews[0].id)"); ev("tab='log';render()"); assert 'Whisk' in tx('#v-log table') and 'Milk' in tx('#v-log table'); print('matcha ok'); assert not er,er; print('errors',er)
finally: srv.kill()
