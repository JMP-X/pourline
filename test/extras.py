"""Added steps: a version 2 database, adding, changing and removing them, and how the guide, the journal, a backup and the iPhone treat them."""
import json, os, sqlite3, subprocess, tempfile
from playwright.sync_api import sync_playwright
PICK=";if(sheetKind==='beans')($('#sheet .bags .on')||$('#sheet [data-a=none]')).click()" # the app asks for the beans before a brew
JNI='-Djava.library.path=/usr/lib/jni:/usr/lib/x86_64-linux-gnu/jni:/usr/lib/aarch64-linux-gnu/jni' # where Ubuntu keeps SQLite for Java; other JDKs do not look there
J='/usr/share/java/'; OUT=tempfile.mkdtemp(); CP=OUT+':'+J+'json-android.jar:'+J+'sqlite-jdbc.jar:'+J+'slf4j-api.jar:'+J+'slf4j-nop.jar'
subprocess.run(f"javac -nowarn -cp {CP} -d {OUT} $(find test/fakedb test/harness test/fake/android/content test/fake/android/bluetooth test/fake/android/os -name '*.java') src/app/pourline/Store.java",shell=True,check=True,stderr=subprocess.DEVNULL)
D=tempfile.mkdtemp(); F=D+'/pourline.db'; U='file://'+os.getcwd()+'/assets/index.html'
c=sqlite3.connect(F); c.executescript("""CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE recipes (id TEXT PRIMARY KEY, pos INTEGER, name TEXT, dose_g REAL, ratio REAL, ice_pct REAL, temp_c REAL, end_s INTEGER, kind TEXT, steep_s INTEGER, whisk_s INTEGER, early_g REAL, milk_g REAL);
CREATE TABLE pours (recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE, pos INTEGER, name TEXT, start_s INTEGER, share_pct REAL, PRIMARY KEY (recipe_id, pos));
CREATE TABLE grinders (id TEXT PRIMARY KEY, pos INTEGER, name TEXT, finest REAL, coarsest REAL, click REAL);
CREATE TABLE beans (id TEXT PRIMARY KEY, pos INTEGER, name TEXT, roaster TEXT, roast TEXT, roasted_on TEXT, notes TEXT, bag_g REAL, left_g REAL);
CREATE TABLE grind_settings (bean_id TEXT NOT NULL REFERENCES beans(id) ON DELETE CASCADE, pos INTEGER, grinder_id TEXT, recipe_id TEXT, setting REAL, note TEXT, PRIMARY KEY (bean_id, pos));
CREATE TABLE brews (id TEXT PRIMARY KEY, name TEXT, dose_g REAL, ice_g REAL, temp_c REAL, time_s INTEGER, water_g REAL, rating INTEGER, note TEXT, bean_name TEXT, grind_text TEXT, bean_id TEXT, grinder_id TEXT, setting REAL, recipe_json TEXT, targets_json TEXT, curve_json TEXT);
INSERT INTO settings VALUES ('modes','1'),('bean','"b1"'),('grinder','"opus"'),('dose','18'); INSERT INTO grinders VALUES ('opus',0,'Fellow Opus',1,11,.25); INSERT INTO beans VALUES ('b1',0,'Haraaz','','','','',250,200);
INSERT INTO recipes VALUES ('v',0,'My V60',15,16,0,93,180,'v60',0,0,0,0),('m',1,'My matcha',3,20,0,80,15,'mat',0,15,0,100),('e',2,'My shot',18,2,0,0,28,'esp',0,0,2,0);
INSERT INTO pours VALUES ('v',0,'Bloom',0,25),('v',1,'Rest',45,100),('m',0,'Water',0,100),('e',0,'Shot',0,100);
INSERT INTO brews VALUES ('1766500000000','My V60',15,0,93,180,240,4,'nice','Haraaz','','b1','opus',NULL,'{"id":"v","name":"My V60","kind":"v60","dose":15,"ratio":16,"ice":0,"temp":93,"end":180,"pours":[{"n":"Bloom","at":0,"to":25},{"n":"Rest","at":45,"to":100}]}','[60,240]','[[0,0],[160,240]]');
PRAGMA user_version=2;"""); c.commit(); c.close()
q=lambda sql:(lambda c:(c.execute(sql).fetchall(),c.close())[0])(sqlite3.connect(F)); adds=lambda i:json.loads(q(f"select adds_json from recipes where id='{i}'")[0][0] or '[]')
srv=subprocess.Popen(['java',JNI,'-cp',CP,'app.pourline.StoreHarness',D],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True); port=srv.stdout.readline().strip()
NATIVE="""(()=>{const X=(p,b)=>{const x=new XMLHttpRequest();x.open('POST','http://127.0.0.1:%s'+p,false);x.send(b||'');return x.responseText};window.buzz=[];
window.Native=new Proxy({dbLoad:()=>X('/load'),dbWrite:o=>X('/write',o),vibrate:m=>buzz.push(m),dark:()=>false,known:()=>false},{get:(t,k)=>t[k]||(()=>undefined)})})()"""%port
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None,args=['--disable-web-security']); g=b.new_page(viewport={'width':869,'height':412}); er=[]; g.on('pageerror',lambda e:er.append(str(e))); g.set_default_timeout(5000)
    g.add_init_script(NATIVE); g.clock.install(); g.goto(U); T=lambda s:g.clock.run_for(int(s*1000)); ev=g.evaluate; tx=lambda s:g.inner_text(s); T(.5)
    # 1. a version 2 database opens, keeps everything, and has no added steps
    assert ev('sql') and not ev('dbError') and q('pragma user_version')==[(3,)] and ev("db.recipes.map(r=>r.id+r.adds.length).join()")=='v0,m0,e0' and q('select note from brews')==[('nice',)] and ev("brewFacts(db.brews[0]).find(f=>f[0]==='Extras')[1]")==''
    # 2. add, change, remove
    rows=lambda:[r.replace('\t',' ').replace('\n','').strip() for r in g.locator('#v-brew tr').all_inner_texts()]
    ev("tab='brew';open('recipes','m')"); g.click('text=Add step'); assert g.input_value('#aw')=='whisk' and g.input_value('#an')=='Vanilla syrup'; g.locator('[data-s="amt,1"]').click(); g.click('text=Save step'); T(.3); assert adds('m')==[{'t':'sweet','n':'Vanilla syrup','a':11,'u':'g','at':'whisk'}]
    assert ['Vanilla' in r for r in rows()]==[False,False,False,True,False],rows()
    g.click('text=Add step'); g.click('[data-t=flavor]'); g.click('text=Cinnamon'); assert tx('[data-o=amt]')=='1 pinch'; g.select_option('#aw','milk'); g.click('text=Save step'); T(.3); assert 'Cinnamon' in rows()[-1] and '1 pinch' in rows()[-1]
    g.click('text=Add step'); g.fill('#an','  '); g.click('text=Save step'); assert g.is_visible('#an'); g.fill('#an','<b>Rose & oud</b>'); g.click('[data-u=pump]'); g.locator('[data-s="amt,-1"]').click(); assert tx('[data-o=amt]')=='1 pump'; g.select_option('#aw',''); g.click('text=Save step'); T(.3); assert '<b>Rose & oud</b>' in rows()[0]
    g.click('tr.added >> nth=0'); assert g.input_value('#an')=='<b>Rose & oud</b>'; g.click('#v-brew >> text=Remove'); T(.3); assert [a['n'] for a in adds('m')]==['Vanilla syrup','Cinnamon']
    g.click('tr.added >> nth=0'); g.locator('[data-s="amt,-1"]').click(); g.click('text=Save step'); T(.3); assert adds('m')[0]['a']==10
    # the settings beside the steps keep the right rows up to date, and a step follows when the one before it goes away
    g.locator('[data-s="water,1"]').click(); T(.2); assert '65 g' in rows()[1] and '10 g' in rows()[3]
    ev("(()=>{const r=byId('recipes','m');r.milk=0;put('recipes',r);rerender()})()"); assert 'Vanilla' in rows()[-2] and 'Cinnamon' in rows()[-1]; ev("(()=>{const r=byId('recipes','m');r.milk=100;put('recipes',r);rerender()})()"); assert 'Cinnamon' in rows()[-1] and 'milk' in rows()[-2]
    g.reload(); T(.5); assert len(ev("byId('recipes','m').adds"))==2
    ev("tab='brew';edit('recipes',byId('recipes','m'))"); g.fill('#en','Morning matcha'); g.click('text=Save recipe'); T(.2); assert len(adds('m'))==2 # editing the recipe keeps them
    ev("(()=>{const r=copy(byId('recipes','m'));r.kind='esp';window.k=CLEAN.recipes(r)})()"); assert ev("k.adds.map(a=>a.at).join()")=='end,end'
    # 3. checked when they come from outside
    bad=ev("cleanAdds([null,{n:''},{n:'x'.repeat(99),a:-4,u:'constructor',t:'toString',at:'nowhere'},{n:'Y',a:1e9,u:'tsp',t:'sweet',at:'end'},...Array(40).fill({n:'z',a:1,u:'g'})],'v60')"); assert len(bad)==12 and bad[0]=={'t':'other','n':'x'*24,'a':.5,'u':'g','at':'end'} and bad[1]['a']==20 and ev("cleanAdds('no','mat').length")==0
    assert ev("(()=>{const d=readBackup(makeBackup());return JSON.stringify(d.recipes.find(r=>r.id==='m').adds)===JSON.stringify(byId('recipes','m').adds)})()")
    assert ev("(()=>{const o=JSON.parse(makeBackup());o.recipes.forEach(r=>delete r.adds);return readBackup(JSON.stringify(o)).recipes.every(r=>r.adds.length===0)})()")
    assert 'rev' in json.loads(ev("""App.remote(JSON.stringify({op:'put',kind:'recipes',item:Object.assign(copy(byId('recipes','v')),{adds:[{t:'sweet',n:'Honey',a:12,u:'g',at:'rinse'},{t:'flavor',n:'Orange zest',a:1,u:'pinch',at:'end'}]})}))""")) and len(adds('v'))==2
    # 4. every screen fits
    g.emulate_media(reduced_motion='reduce')
    for w,h in [(869,412),(412,869),(844,390),(390,780)]:
        g.set_viewport_size({'width':w,'height':h}); T(.3)
        for r in ['v','m','e']:
            ev("i=>open('recipes',i)",r); T(.6); g.wait_for_timeout(450); assert ev("[...document.querySelectorAll('#v-brew .stepper,#v-brew table,#v-brew .pair')].every(e=>e.getBoundingClientRect().right<=innerWidth)"),(w,r); g.click('text=Add step'); T(.6); g.wait_for_timeout(450)
            for t in ['sweet','flavor','other']: g.click(f'[data-t={t}]'); T(.1); assert ev("document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('#v-brew button:not([data-s]),#v-brew input,#v-brew select')].every(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().right<=innerWidth)"),(w,r,t)
            if w>h: assert ev("document.querySelector('[data-a=save]').getBoundingClientRect().bottom<=innerHeight"),(w,r)
    g.emulate_media(reduced_motion='no-preference'); g.set_viewport_size({'width':869,'height':412}); print('add, change, remove, checks and layout ok')
    # 5. matcha guide: the syrup is counted from zero, the pinch waits for a tap
    ev("Sim.start()"); T(.3); ev("S.demo=false;link.tare=()=>Sim.tare()"); ev("brewRecipe('m')"+PICK); T(.3); at=ev("run.setup.findIndex(q=>q.row==='Vanilla syrup')"); ev(f"setupGo({at-1})"); ev('Sim.w+=10'); T(.4); g.click('#rgo'); T(15.5); g.click('#rgo'); T(.4)
    assert tx('#rhead')=='Add 10 g of vanilla syrup' and 'tare' in tx('#rsub'); g.click('#rtare'); T(.4); ev('Sim.w+=6'); T(.4); assert '4' in tx('#rsub') and 'to go' in tx('#rsub'); ev('Sim.w+=4'); T(.4); assert tx('#rhead')=='That is enough'; g.click('#rgo'); T(.4)
    assert tx('#rhead')=='Add 100 g of milk'; g.click('#rtare'); T(.3); ev('Sim.w+=100'); T(.4); assert tx('#rgo')=='Next'; g.click('#rgo'); T(.3); assert tx('#rhead')=='Add cinnamon' and tx('#rw')=='1' and tx('#rgo')=='Finish' and 'Tap Finish' in tx('#rsub'); g.click('#rgo'); T(.3); g.click('#sheet >> text=Save brew'); T(.3)
    ev("tab='log';open('brews',db.brews[0].id)"); assert 'Vanilla syrup 10 g, Cinnamon 1 pinch' in tx('#v-log table')
    # 6. a step after the shot: the shot is finished first, and what is added does not change it
    ev("""(()=>{const r=byId('recipes','e');r.adds=[{t:'flavor',n:'Cardamom',a:2,u:'pinch',at:''},{t:'sweet',n:'Honey',a:8,u:'g',at:'end'},{t:'other',n:'Salt',a:1,u:'pinch',at:'end'}];put('recipes',CLEAN.recipes(r))})()"""); ev("brewRecipe('e')"+PICK); T(.3); assert tx('#rhead')=='Add cardamom' and g.is_disabled('#rtare'); g.click('#rskip'); T(.3); assert g.is_enabled('#rtare') and tx('#rhead')=='Cup on, then tare'; g.click('#rtare'); T(.4); g.click('#rgo'); ev('Sim.pouring=true')
    while ev('S.w')<34: T(.1)
    ev('Sim.pouring=false'); T(4); water=ev('run.peak'); time=tx('#rtime'); g.click('#rgo'); T(.4); assert tx('#rhead')=='Add 8 g of honey' and tx('#rtime')==time and not g.is_visible('#rskip') and not g.locator('#sheet >> text=Save brew').is_visible(); assert 'tare' in tx('#rsub')
    g.click('#rquit'); assert g.is_visible('text=Leave this brew?'); g.click('text=Keep brewing'); T(.4); g.click('#rtare'); T(.4); ev('Sim.w+=8'); T(.4); assert tx('#rhead')=='That is enough' and tx('#rgo')=='Next'; g.click('#rgo'); T(.3); assert tx('#rhead')=='Add salt' and tx('#rgo')=='Finish'; g.click('#rtare'); T(.3); assert 'honey' in tx('#rhead'); g.click('#rgo'); T(.3); g.click('#rgo'); T(.3); g.click('#sheet >> text=Save brew'); T(.3)
    x=json.loads(ev('JSON.stringify(db.brews[0])')); assert abs(x['water']-water)<.11 and len(x['recipe']['adds'])==3 and q('select left_g from beans')==[(182.0,)],x['water']
    # 7. timed pours: the honey is weighed after the rinse, before the first pour; a brew can be made again with the same steps
    ev("brewRecipe('v')"+PICK); T(.3); assert ev("run.setup.map(q=>q.k).join()")=='beans,grind,rinse,add,place'; ev('setupGo(4)'); g.click('#rtare'); T(.4); g.click('#rgo'); T(.3); assert ev('run.phase')=='pour'; g.click('#rgo'); T(.3); assert tx('#rhead')=='Add orange zest'; ev('endRun()'); T(.3); assert ev('run===null')
    ev("brewAgain(db.brews[0])"+PICK); T(.3); assert ev('run.tail.length')==2; ev('endRun()'); assert not er,er; print('guides ok, errors',er)
finally: srv.kill()
