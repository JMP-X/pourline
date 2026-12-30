"""Real server + phone page + iPhone-sized browser page, end to end."""
import asyncio, json, subprocess, os
SHOTS=os.environ.get('SHOTS','build/shots')+'/'; os.makedirs(SHOTS,exist_ok=True)
from playwright.async_api import async_playwright
async def curl(*a):
    q=await asyncio.create_subprocess_exec('curl','-s','--noproxy','*','-m','8','-o','/dev/stdout','-w','|%{http_code}',*a,stdout=asyncio.subprocess.PIPE); return (await q.communicate())[0].decode(errors='replace')
async def main():
    os.makedirs('/tmp/t',exist_ok=True)
    subprocess.run('javac -nowarn -d /tmp/t src/app/pourline/RemoteServer.java test/RemoteHarness.java',shell=True,check=True,stderr=subprocess.DEVNULL)
    j=await asyncio.create_subprocess_exec('java','-cp','/tmp/t','RemoteHarness',stdin=asyncio.subprocess.PIPE,stdout=asyncio.subprocess.PIPE,stderr=asyncio.subprocess.DEVNULL,limit=2**22)
    port=(await j.stdout.readline()).decode().split()[1]; base='http://127.0.0.1:'+port; locks=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None); phone=await b.new_page(); await phone.goto('file://'+os.getcwd()+'/assets/index.html')
        async def pump():
            while (l:=(await j.stdout.readline()).decode()):
                if l.startswith('LOCK'): locks.append(1)
                if l.startswith('REQ '): j.stdin.write((await phone.evaluate('s=>App.remote(s)',l[4:].strip())+'\n').encode())
        t=asyncio.create_task(pump())
        # access control
        H=['-H','Content-Type: application/json']
        assert (await curl('-XPOST',base+'/api','-d','{"op":"get"}')).endswith('401')
        assert (await curl(base+'/api')).endswith('405')
        assert (await curl(base+'/','-H','Host: evil.example')).endswith('403')
        for u in ['/../AndroidManifest.xml','/pourline.keystore','/%2e%2e/x']: assert (await curl('--path-as-is',base+u)).endswith('404')
        ok=['-XPOST',base+'/api','-H','X-Code: 111111']
        assert (await curl(*ok,'-d','{"op":"put","kind":"__proto__","item":{"id":"a"}}')).startswith('{"error"')
        assert (await curl(*ok,'-d','not json')).startswith('{"error"')
        await curl(*ok,'-d',json.dumps({'op':'put','kind':'recipes','item':{'id':'evil','name':'<img src=x onerror=alert(1)>','dose':1e9,'ratio':'x','pours':[{'n':'a','at':-5,'to':900},{'at':1e9,'to':3}]}}))
        r=await phone.evaluate("byId('recipes','evil')"); assert r['dose']==200 and r['pours'][1]['to']==100, r
        await curl(*ok,'-d','{"op":"del","kind":"recipes","id":"evil"}'); assert await phone.evaluate("db.recipes.length")==12
        # an iPhone
        c=await b.new_context(viewport={'width':430,'height':760},device_scale_factor=2,has_touch=True,is_mobile=True,color_scheme='light'); i=await c.new_page(); errs=[]; i.on('pageerror',lambda e:errs.append(str(e)))
        await i.goto(base+'/'); await i.fill('#gc','999999'); await i.click('#gate .act'); await i.wait_for_selector('text=not accepted'); await i.fill('#gc','111111'); await i.click('#gate .act'); await i.wait_for_selector('text=Japanese iced V60')
        await i.click('text=Japanese iced V60'); await i.click('[data-s="dose,1"]'); await i.click('[data-s="dose,1"]'); await i.wait_for_timeout(900); assert await phone.evaluate("byId('recipes','iced').dose")==21
        await i.click('#menubtn'); await i.wait_for_timeout(500); await i.click('nav >> text=Recipes'); await i.wait_for_timeout(500); await i.click('text=New recipe'); await i.click('.picks [data-k=v60]'); await i.fill('#en','From my iPhone'); await i.click('text=Save recipe'); await i.click('#menubtn'); await i.wait_for_timeout(500); await i.click('nav >> text=Shelf'); await i.wait_for_timeout(500); await i.click('text=Add beans'); await i.fill('[data-f=name]','Haraaz natural'); await i.click('text=Save beans')
        await i.click('text=Add grind setting'); await i.click('[data-s="set,-1"]'); await i.click('text=Save setting'); await i.wait_for_timeout(1000); await i.screenshot(path=SHOTS+'iphone.png')
        d=await phone.evaluate("({r:db.recipes.map(r=>r.name),b:db.beans})"); print(d); assert 'From my iPhone' in d['r'] and d['b'][0]['refs'][0]['s']==5.75
        # change on the phone shows up on the iPhone
        await phone.evaluate("db.beans[0].name='Renamed on phone';save()"); await i.wait_for_selector('text=Renamed on phone',timeout=8000)
        await i.set_viewport_size({'width':932,'height':430}); await i.wait_for_timeout(300); assert await i.evaluate('document.documentElement.scrollWidth')<=932; await i.screenshot(path=SHOTS+'iphone_l.png')
        # the strip iOS reads for the bar behind its clock: full width, over 10px deep, on top at the centre, in the color of what is under it
        await i.set_viewport_size({'width':430,'height':760}); assert (await curl(base+'/apple-touch-icon.png')).endswith('200') and (await curl(base+'/tint.js')).endswith('200')
        cap=lambda:i.evaluate("""()=>{const c=document.querySelector('#cap'),r=c.getBoundingClientRect(),n=getComputedStyle(c),v=k=>getComputedStyle(document.documentElement).getPropertyValue(k).trim(),h=s=>'rgb('+[1,3,5].map(k=>parseInt(s.substr(k,2),16)).join(', ')+')';c.style.pointerEvents='auto';const top=document.elementFromPoint(innerWidth/2,4)===c;c.style.pointerEvents='';return {ok:top&&n.position==='fixed'&&r.width===innerWidth&&r.height>10,bg:n.backgroundColor,paper:h(v('--paper')),ink:h(v('--ink'))}}""")
        for s in ['cherry','grape']:
            for m in ['day','night']: await i.evaluate(f"setLook({{scheme:'{s}',mode:'{m}'}})"); await i.wait_for_timeout(500); k=await cap(); assert k['ok'] and k['bg']==k['paper'],k
        assert k['paper']=='rgb(38, 15, 82)'; await i.evaluate('menu(true)'); k=await cap(); assert k['ok'] and k['bg']==k['ink'],k
        await i.evaluate('menu(false)'); assert (await cap())['bg']==k['ink']; await i.wait_for_timeout(400); assert (await cap())['bg']==k['paper']
        await i.evaluate("sheet('x','<h2>x</h2>')"); assert (await cap())['bg'] not in (k['paper'],k['ink']); await i.evaluate('closeSheet()')
        # a reload starts in the chosen color, before app.js runs
        await i.route('**/app.js',lambda r:r.abort()); await i.reload(); assert (await cap())['bg']=='rgb(38, 15, 82)'; await i.unroute('**/app.js'); await i.reload(); await i.wait_for_selector('text=Japanese iced V60')
        assert await phone.evaluate("getComputedStyle(document.querySelector('#cap')).display")=='none'
        # deleting a brew on the iPhone and undoing it brings all of it back, in order; a plain edit cannot create one
        await phone.evaluate("db.brews=['1766500000003','1766500000002','1766500000001'].map((id,k)=>({id,name:'Brew '+k,dose:20,ice:0,temp:90,time:9,water:30,rate:3,note:'n',bean:'',grind:'5 on Fellow Opus',beanId:'',grinderId:'opus',setting:5,recipe:copy(db.recipes[0]),marks:[10,30],curve:[[0,0],[1,10.5],[9,30]]}));save()"); want=await phone.evaluate("JSON.stringify(byId('brews','1766500000002'))"); await i.wait_for_timeout(1500)
        await i.evaluate("tab='log';open('brews','1766500000002')"); await i.click('text=Delete brew'); await i.wait_for_timeout(1500); assert await phone.evaluate("db.brews.length")==2; await i.click('#toast button'); await i.wait_for_timeout(1500)
        assert json.loads(await phone.evaluate("JSON.stringify(byId('brews','1766500000002'))"))==json.loads(want) and await phone.evaluate("db.brews.map(b=>b.id).join()")=='1766500000003,1766500000002,1766500000001' and await i.evaluate("db.brews.length")==3
        await i.evaluate("tab='log';open('brews','1766500000002');drop('brews',byId('brews','1766500000002'));$('#toast button').click()"); await i.wait_for_timeout(1500); assert await phone.evaluate("db.brews.length")==3
        # changing the beans of a brew on the iPhone moves the grams on the phone, and the open page shows it
        await phone.evaluate("db.beans=[['b1','Right bag',100],['b2','Wrong bag',60]].map(([id,name,left])=>({id,name,roaster:'',roast:'',date:'',notes:'',bag:250,left,refs:[]}));Object.assign(db.brews[1],{bean:'Wrong bag',beanId:'b2'});save()"); await i.wait_for_timeout(4500); assert await i.evaluate('db.beans.length')==2
        await i.evaluate("tab='log';open('brews','1766500000002')"); await i.click('text=Change beans'); await i.wait_for_timeout(500); await i.screenshot(path=SHOTS+'iphone_beans.png'); await i.click('#sheet [data-b=b1]'); await i.wait_for_selector('h1 >> text=Right bag',timeout=4000)
        assert await phone.evaluate("[db.beans[0].left,db.beans[1].left,db.brews[1].beanId]")==[80,80,'b1'] and await i.evaluate("[db.beans[0].left,db.beans[1].left]")==[80,80] and '20 g back to Wrong bag' in await i.inner_text('#toast')
        await i.click('.rate >> text=5'); await i.wait_for_timeout(900); assert await phone.evaluate("[db.brews[1].rate,db.brews[1].beanId]")==[5,'b1']
        assert (await curl(*ok,'-d','{"op":"put","kind":"brews","item":{"id":"1766500000009","name":"x"}}')).startswith('{"error"')
        # reopening keeps access; guessing codes locks the old one out
        await i.reload(); await i.wait_for_selector('text=From my iPhone')
        for k in range(12): await curl('-XPOST',base+'/api','-H',f'X-Code: {k:06d}','-d','{}')
        assert locks; assert (await curl(*ok,'-d','{"op":"get"}')).endswith('401'); await i.wait_for_selector('#gate',timeout=8000)
        print('remote ok, page errors',errs); t.cancel(); j.kill()
asyncio.run(main())
