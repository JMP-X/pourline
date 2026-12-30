"""The screen saver: when it comes, when it must not, that the Dot still gets through it, and that the time fits every screen."""
import os
from playwright.sync_api import sync_playwright
U='file://'+os.getcwd()+'/assets/index.html'; O=os.environ.get('SHOTS','build/shots')+'/'; os.makedirs(O,exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None); er=[]
    def page(w=869,h=411,at='2026-03-02T15:05:00',**k):
        c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=1.5,has_touch=True,timezone_id='UTC',**k); c.set_default_timeout(4000); g=c.new_page(); g.on('pageerror',lambda e:er.append(str(e)))
        g.add_init_script("window.calls=[];window.Native=new Proxy({},{get:(t,k)=>(...a)=>{calls.push([k,...a]);return k==='known'}})")
        g.clock.install(time=at); g.goto(U); g.clock.run_for(300); g.evaluate('document.fonts.ready'); return g
    # the digits stay on the screen and above the wave, also at the end of the drift
    FIT="""()=>{const c=$('#saver .clock'),r=document.createRange(),low=$('#saver .tide').getBoundingClientRect().top,bad=[];r.selectNodeContents(c);c.style.transition='none';
      for(let m=0;m<240;m++){saver.minute=m;const W=innerWidth,H=innerHeight;c.style.transform=`translate(${W*.035*Math.sin(m*.13)}px,${H*.05*Math.sin(m*.21)-10}px)`;
        const x=r.getBoundingClientRect(),size=parseFloat(getComputedStyle(c).fontSize),mid=(x.top+x.bottom)/2;if(x.left<0||x.right>W||mid-size*.42<0||mid+size*.42>low)bad.push([m,x.left,x.right,mid-size*.42,mid+size*.42,low])}
      return bad.slice(0,2)}"""
    g=page(); ev=g.evaluate; T=lambda s:g.clock.run_for(int(s*1000)); st=lambda s,m='':ev("([s,m])=>App.on({t:'state',s,m})",[s,m]); on=lambda:ev('saver.on'); tx=lambda:g.inner_text('#saver').strip()
    dims=lambda:[c[1] for c in ev('calls') if c[0]=='dim']
    # comes after two minutes without a touch, and a tap only closes it
    st('waiting'); T(110); assert not on(); g.mouse.click(400,30); T(110); assert not on(); T(12); assert on(); g.wait_for_timeout(900); assert dims()==[False]
    n=len(ev('calls')); g.mouse.click(100,380); assert not on() and not ev('!!sheetKind') and [c[0] for c in ev('calls')][n:]==['dim']
    T(118); assert not on(); T(4); assert on()
    # the time and nothing else, and it moves on by itself
    g.clock.set_system_time('2026-03-02T15:09:00'); T(1); assert tx()=='3:09',tx(); T(60); assert tx()=='3:10',tx()
    # the wave moves but stays at the bottom, and the time drifts
    seen=set(); spots=set()
    for i in range(40):
        T(60); seen.add(ev("$('#saver .tide').style.clipPath")); spots.add(ev("$('#saver .clock').style.transform")); assert ev("$('#saver .tide').getBoundingClientRect().height")<=30
    assert len(seen)==40 and len(spots)>30 and on()
    # the Dot wakes: straight to the scale, from any page, and live
    ev("App.back()"); assert not on(); ev("go('log')"); T(122); assert on(); st('connected','Dot'); assert not on() and ev('tab')=='scale'
    ev("App.on({t:'w',w:18.4,f:0,s:0,o:false})"); T(.3); assert g.inner_text('#w')=='18.4'; g.wait_for_timeout(500); assert ev("getComputedStyle($('#saver')).visibility")=='hidden'
    T(600); assert not on(); st('reconnecting'); T(100); assert not on(); T(30); assert on(); ev('App.back()') # counts from when the link was lost
    # a recipe that waits for the Dot starts by itself
    ev("go('brew');open('recipes','v60')"); g.click('#v-brew [data-a=go]'); T(125); assert on(); st('connected','Dot'); T(.3); assert not on() and ev('run.r.id')=='v60' and ev('tab')=='brew'
    # never over a brew, an edit, pairing or iPhone setup
    st('reconnecting'); T(400); assert not on(); ev('endRun();saverOff()')
    ev("go('brew')"); T(.2); g.click('text=New recipe'); T(400); assert not on(); ev('App.back();saverOff()')
    ev('remoteSheet()'); T(400); assert not on(); ev('closeSheet()'); st('pairing'); T(400); assert not on()
    st('waiting'); ev("menu(true)"); T(125); assert on(); ev('App.back()'); assert not on() and ev("document.body.classList.contains('menu')"); ev('menu(false)')
    ev("Sim.start()"); T(300); assert not on(); ev("Sim.stop()"); T(125); assert on()
    # night: dimmed while it shows, back to normal on a tap
    g=page(); ev=g.evaluate; g.clock.set_system_time('2026-03-02T21:57:00'); st('waiting'); T(123); assert on() and dims()[-1] is False; g.clock.set_system_time('2026-03-02T22:01:00'); T(90); assert dims()[-1] is True; g.mouse.click(300,200); assert dims()[-1] is False
    # midnight and noon read 12
    for at in ['2026-03-02T00:05:00','2026-03-02T12:05:00']: g=page(at=at); ev=g.evaluate; ev('saverOn()'); assert tx()=='12:05'
    # the widest time in every shape, and turned in place
    for w,h in [(869,411),(411,869),(740,360),(360,640),(1200,560),(1280,800)]:
        g=page(w,h,at='2026-03-02T12:58:00'); ev=g.evaluate; ev("setLook({scheme:'palm',mode:'night'});App.on({t:'state',s:'waiting',m:''});saverOn()"); T(.2); g.wait_for_timeout(900); g.screenshot(path=O+f'saver_{w}.png'); assert ev(FIT)==[],(w,h,ev(FIT))
    g.set_viewport_size({'width':800,'height':1280}); T(.5); g.wait_for_timeout(200); assert ev('saver.w')==800 and ev(FIT)==[],ev(FIT)
    # animations off on the phone: the water stands still
    g=page(reduced_motion='reduce'); ev=g.evaluate; ev("App.on({t:'state',s:'waiting',m:''});saverOn()"); c=lambda:ev("$('#saver .tide').style.clipPath"); a=c(); T(46); assert a==c()
    print('errors',er); assert not er
