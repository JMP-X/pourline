import os
from playwright.sync_api import sync_playwright
PICK=";if(sheetKind==='beans')($('#sheet .bags .on')||$('#sheet [data-a=none]')).click()" # the app asks for the beans before a brew
U='file://'+os.getcwd()+'/assets/index.html'; O=os.environ.get('SHOTS','build/shots')+'/'; os.makedirs(O,exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None); c=b.new_context(viewport={'width':390,'height':780},device_scale_factor=1.5,has_touch=True,color_scheme='light'); g=c.new_page()
    reds=[]; errs=[]; g.on('pageerror',lambda e:errs.append(str(e))); g.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
    g.clock.install(); g.goto(U); g.clock.run_for(300)
    ev=g.evaluate; shot=lambda n:(g.wait_for_timeout(550),g.screenshot(path=O+n+'.png')); T=lambda s:g.clock.run_for(int(s*1000)); tx=lambda s:g.inner_text(s); nav=lambda t:(g.click('#menubtn'),g.wait_for_timeout(500),g.click(f'nav >> text={t}'),T(.3),g.wait_for_timeout(450))
    def land(n,dark=False):
        g.set_viewport_size({'width':844,'height':390}); T(.3); g.wait_for_timeout(300); g.wait_for_timeout(200); T(.3); assert not ev("!!run") or abs(ev("$('#tape').width/$('#tape').clientWidth-$('#tape').height/$('#tape').clientHeight"))<.05; shot(n); w=ev('[document.documentElement.scrollWidth,document.documentElement.scrollHeight]'); assert w==[844,390],w; g.set_viewport_size({'width':390,'height':780}); g.wait_for_timeout(200); T(.3)
    # old saved data still opens
    ev("""()=>{const o=JSON.parse(JSON.stringify(db));delete o.beans;delete o.grinders;delete o.bean;delete o.grinder;localStorage.setItem('pourline',JSON.stringify(o))}"""); g.reload(); T(.3); assert ev('db.grinders[0].name')=='Fellow Opus'
    g.click('#status'); shot('conn'); g.click('text=Try without a scale'); T(.5)
    ev('Sim.pouring=true'); T(3); ev('Sim.pouring=false'); T(1); g.click('#dose'); T(6); g.click('#wtare'); g.click('#wstart'); ev('Sim.pouring=true'); T(39); ev('Sim.pouring=false'); T(8); shot('scale'); land('scale_l')
    g.click('#wstart'); T(.3); g.click('#wreset'); T(.5); assert tx('#wt')=='0:00'
    nav('Shelf'); shot('shelf0'); g.click('text=Add beans'); g.fill('[data-f=name]','Haraaz natural'); g.fill('[data-f=roaster]','Test Roaster'); g.select_option('[data-f=roast]','Medium dark'); g.click('text=Save beans'); T(.2)
    g.click('text=Add grind setting'); g.select_option('#fr','iced'); 
    for _ in range(4): g.click('#sheet [data-s="set,-1"]')
    assert tx('[data-o=set]')=='5'; g.click('#sheet [data-s="set,1"]'); assert tx('[data-o=set]')=='5.25'; g.click('#sheet [data-s="set,-1"]'); g.fill('#fn','Slow pulses'); shot('refsheet'); g.click('text=Save setting'); T(.2); shot('bean')
    nav('Recipes'); shot('recipes'); g.click('text=Japanese iced V60'); T(.2); shot('recipe'); land('recipe_l'); assert ev('db.recipes[0].dose')==20
    ev("$('#v-brew').scrollTop=9999"); shot('recipe_end'); assert ev("(()=>{const b=$('[data-a=copy]').getBoundingClientRect();return document.elementFromPoint(b.x+b.width/2,b.y+b.height/2).closest('button').dataset.a})()")=='copy'; g.click('.act.main'); ev('0'+PICK); T(.5); shot('prep'); assert ev("$('#run').scrollTop")==0; assert tx('#rhead')=='Weigh 20 g of coffee'; ev('Sim.w+=80'); T(.5); g.click('#rtare'); T(.5); ev('Sim.w+=12'); T(.5); assert tx('#rsub')=='8.0 g to go'; ev('Sim.w+=9.5'); T(.5); assert 'too much' in tx('#rsub'); ev('Sim.w-=1.4'); T(1); assert tx('#rhead')=='That is enough'; shot('su1'); land('su1_l'); assert abs(ev("$('#tape').width/$('#tape').clientWidth-$('#tape').height/$('#tape').clientHeight"))<.05; g.click('#rgo'); T(.5); assert ev('run.dose')==20.1
    assert tx('#rw')=='5' and 'Fellow Opus at 5' in tx('#rsub'); shot('su2'); g.click('#rgo'); T(.5); assert tx('#rw')=='88'; g.click('#rtare'); T(.3); assert tx('#rw')=='5'; g.click('#rgo'); g.click('#rgo'); T(.5); assert tx('#rhead')=='Add 120 g of ice'; ev('Sim.w-=101'); g.click('#rtare'); T(.5); ev('Sim.w+=70'); T(1.5); shot('su3'); land('su3_l'); assert ev("(()=>{const p=$('#plan').getBoundingClientRect(),m=$('#plan .now').getBoundingClientRect();return m.top>=p.top-1&&m.bottom<=p.bottom+1})()"); ev('Sim.w+=52'); T(1); assert tx('#rhead')=='That is enough'; g.click('#rgo'); T(.5); assert ev('run.phase')=='prep'; shot('su4'); assert ev("(()=>{const p=$('#plan').getBoundingClientRect(),m=$('#plan .now').getBoundingClientRect();return m.top>=p.top-1&&m.bottom<=p.bottom+1})()"); g.click('#plan [data-k="1"]'); T(.3); assert ev('run.phase')=='setup'; g.click('#rskip'); T(.3); assert ev('run.phase')=='prep'
    ev('Sim.w+=150'); T(2); g.click('#rtare'); T(1); ev('Sim.w+=120'); T(3); assert ev('run.phase')=='prep'; g.click('#rtare'); T(1)
    for i,(at,goal) in enumerate([(0,45),(45,90),(75,135),(105,180)]):
        while ev('elapsed()')<at: T(1)
        ev('Sim.pouring=true')
        while ev('S.w')<goal-1.5: 
            T(.1)
            if i==1 and 70<ev('S.w')<71: T(.05); [(T(.2),reds.append(ev("$('#rw').classList.contains('alert')"))) for _ in range(4)]; assert not any(reds); shot('pour'); assert ev("(()=>{const p=$('#plan').getBoundingClientRect(),m=$('#plan .now').getBoundingClientRect();return m.top>=p.top-1&&m.bottom<=p.bottom+1})()"); land('pour_l'); g.wait_for_timeout(500); assert ev("(()=>{const p=$('#plan').getBoundingClientRect(),m=$('#plan .now').getBoundingClientRect();return m.top>=p.top-1&&m.bottom<=p.bottom+1})()")
        ev('Sim.pouring=false'); T(1.5); print(i,tx('#rtime'),tx('#rw'),tx('#rhead'),'/',tx('#rsub'))
    ev('Sim.w+=8'); T(.5); assert ev("$('#rw').classList.contains('alert')") and '8 g over' in tx('#rsub'); ev('Sim.w-=8'); T(.5); assert not ev("$('#rw').classList.contains('alert')")
    g.click('#rtare'); a=ev('elapsed()'); T(10); assert abs(ev('elapsed()')-a)<.01; g.click('#rtare')
    ev("S.demo=false;App.on({t:'state',s:'reconnecting',m:''})"); T(5); assert tx('#rconn')=='Reconnecting' and ev('elapsed()')>a+4; ev("S.demo=true;App.on({t:'state',s:'connected',m:''})")
    T(60); ev("S.demo=false"); g.click('#rgo'); ev("S.demo=true"); T(.3); g.click('#sheet [data-s="dg,1"]'); g.check('#keep'); g.click('.rate >> text=4'); g.fill('#note','Sweet, a bit <b>thin</b>'); shot('done'); g.click('#sheet >> text=Save brew'); T(.3)
    assert ev('db.beans[0].refs.length')==1 and ev('db.beans[0].refs[0].s')==5.25 and ev('db.brews[0].grind')=='5.25 on Fellow Opus' and ev('db.brews[0].dose')==20.1
    g.click('#toast button'); T(.3); shot('brew'); g.click('#back'); T(.2); shot('journal')
    nav('Recipes'); g.click('text=New recipe'); g.click('.picks [data-k=v60]'); T(.2); g.fill('#en','Test'); g.click('text=Add pour'); T(.2); shot('edit'); g.click('text=Save recipe'); T(.2); assert ev('db.recipes.length')==13
    nav('Shelf'); g.click('text=Add grinder'); g.fill('[data-f=name]','Hand grinder'); g.click('text=Save grinder'); T(.2); assert ev('db.grinders.length')==2; g.click('text=Hand grinder'); g.click('text=Delete grinder'); T(.2); g.click('#toast button'); assert ev('db.grinders.length')==2
    ev("App.on({t:'server',on:true,url:'http://192.168.1.20:8080',code:'111111'})"); g.click('#menubtn'); T(.1); shot('menu'); land('menu_l'); g.click('#menufoot >> text=iPhone'); T(.1); shot('remote'); land('remote_l'); assert ev('App.back()')
    nav('Colors'); shot('colors'); land('colors_l')
    for k in ['cherry','saffron','palm','grape']:
        g.click(f'[data-c={k}]'); T(1); g.wait_for_timeout(900); ev("go('scale')"); shot('s_'+k); ev("go('look')"); g.wait_for_timeout(450)
    assert ev('look.scheme')=='grape'; g.click('[data-m=night]'); T(1); g.wait_for_timeout(900); shot('colors_d'); ev("go('scale')"); shot('dark'); ev("go('look')"); g.click('[data-m=auto]'); g.wait_for_timeout(900); ev("App.on({t:'theme',dark:true})"); assert ev('isDark()'); ev("App.on({t:'theme',dark:false})"); assert not ev('isDark()')
    for t in ['scale','brew','shelf','log','look']: ev(f"go('{t}')"); assert ev('document.documentElement.scrollWidth')<=390
    assert ev('App.back()') and not ev('App.back()'); g.reload(); T(.3); assert ev('db.beans.length')==1 and ev('db.brews.length')==1 and ev('look.scheme')=='grape'
    print('errors',errs)
