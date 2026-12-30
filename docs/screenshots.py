"""Makes the pictures in docs/screenshots from the real interface, with sample beans and brews. Run from the project folder."""
import os
from playwright.sync_api import sync_playwright
U='file://'+os.getcwd()+'/assets/index.html'; O='docs/screenshots/'
SEED="""()=>{const curve=(end,marks,at)=>{const p=[];let w=0;for(let t=0;t<=end;t+=1.5){let i=at.filter(a=>a<=t).length-1;w=Math.min(marks[i],w+7.4+Math.sin(t)*1.2);p.push([t,Math.round(w*10)/10])}return p};
  const B=(id,name,roaster,roast,left,s)=>({id,name,roaster,roast,date:today(),notes:'',bag:250,left,refs:[{g:'opus',r:'iced',s,n:''}]});
  db.beans=[B('b1','Yirgacheffe washed','Sample Roasters','Light',182,5.25),B('b2','Huila natural','Sample Roasters','Medium',96,5.5),B('b3','House espresso','Sample Roasters','Medium dark',210,2)];db.bean='b1';
  const J=(ago,id,time,at,rate,note,b)=>{const r=byId('recipes',id),water=Math.round(r.dose*r.ratio*(1-r.ice/100)),marks=r.pours.map(p=>Math.round(water*p.to/100));return{id:String(Date.now()-ago*36e5),name:r.name,dose:r.dose,ice:Math.round(r.dose*r.ratio*r.ice/100),temp:r.temp,time,water,rate,note,bean:b.name,beanId:b.id,grind:b.refs[0].s+' on Fellow Opus',grinderId:'opus',setting:b.refs[0].s,recipe:copy(r),marks,curve:curve(time,marks,at)}};
  db.brews=[J(2,'iced',165,[0,45,75,105],5,'Bright and clean. Keep this grind.',db.beans[0]),J(26,'v60',182,[0,45,90],4,'',db.beans[1]),J(50,'five',208,[0,45,90,130,165],4,'',db.beans[0])];save();render()}"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
    def page(w=869,h=411,scheme='enamel',mode='day'):
        c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,has_touch=True); g=c.new_page(); g.clock.install(time='2026-03-02T10:24:00'); g.goto(U); g.clock.run_for(400); g.evaluate(SEED); g.evaluate("([s,m])=>setLook({scheme:s,mode:m})",[scheme,mode]); g.wait_for_timeout(900); return g
    def shot(g,n): g.clock.run_for(600); g.wait_for_timeout(700); g.screenshot(path=O+n+'.png'); print(n)
    T=lambda g,s:g.clock.run_for(int(s*1000))
    # a guided brew on the simulated scale, in the third pour
    g=page(); g.evaluate("Sim.start()"); T(g,.5); g.evaluate("startRun(byId('recipes','iced'),db.beans[0],db.grinders[0],5.25)"); T(g,.3); g.click('#rskip'); T(g,.3); g.evaluate('Sim.w+=150'); T(g,2); g.click('#rtare'); T(g,1)
    for at,goal in [(0,45),(45,90),(75,118)]:
        while g.evaluate('elapsed()')<at: T(g,1)
        g.evaluate('Sim.pouring=true')
        while g.evaluate('S.w')<goal-1: T(g,.1)
        if goal!=118: g.evaluate('Sim.pouring=false')
    T(g,.1); g.wait_for_timeout(500); g.screenshot(path=O+'brew.png'); print('brew')
    g=page(); g.evaluate("go('brew')"); shot(g,'recipes'); g.evaluate("open('recipes','iced')"); shot(g,'recipe')
    g.click('#v-brew [data-a=go]'); shot(g,'beans')
    g=page(); g.evaluate("go('log')"); shot(g,'journal'); g.evaluate("open('brews',db.brews[0].id)"); shot(g,'journal-brew')
    g=page(); g.evaluate("go('shelf')"); shot(g,'shelf')
    g=page(); g.evaluate("go('look')"); shot(g,'colors')
    g=page(scheme='palm',mode='night'); g.evaluate("App.on({t:'state',s:'waiting',m:''});saverOn()"); shot(g,'screen-saver')
    g=page(390,780,'saffron'); g.evaluate("go('brew')"); shot(g,'phone-recipes')
