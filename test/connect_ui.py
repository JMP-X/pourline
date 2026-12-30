import os
SHOTS=os.environ.get('SHOTS','build/shots')+'/'; os.makedirs(SHOTS,exist_ok=True)
from playwright.sync_api import sync_playwright
from PIL import Image
import io
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None); g=b.new_page(viewport={'width':869,'height':412},device_scale_factor=1.5); er=[]; F=[]; g.on('pageerror',lambda e:er.append(str(e)))
    g.add_init_script("window.calls=[];window.Native=new Proxy({},{get:(t,k)=>()=>{calls.push(k);return k==='known'}})")
    g.goto('file://'+os.getcwd()+'/assets/index.html'); st=lambda s,m:g.evaluate("([s,m])=>App.on({t:'state',s,m})",[s,m])
    def snap(): g.wait_for_timeout(500); F.append(Image.open(io.BytesIO(g.screenshot())).convert('RGB')); r=g.evaluate("(()=>{const s=$('#sheet');return [s.scrollHeight,s.clientHeight]})()"); print(r); assert r[0]<=r[1]+1
    A="The Dot is not showing up. It is asleep, or another phone is holding it. Press its button to wake it, and turn off Bluetooth on your other phone."
    g.click('#status'); assert g.is_visible('#sheet >> text=Connect'); st('connecting','Looking for your Dot.'); g.wait_for_timeout(100); st('connecting',A); snap()
    st('error',A); snap(); g.click('text=Try again'); assert 'reconnect' in g.evaluate('calls'); g.click('text=Pair it again'); snap(); g.click('#sheet [data-a=go]'); assert 'forget' in g.evaluate('calls'); st('scanning',''); st('connected','Dot'); g.wait_for_timeout(400); assert not g.evaluate("$('#veil').classList.contains('on')")
    # not connected: the recipe waits, then starts by itself; closing the sheet cancels that
    st('idle',''); g.evaluate("go('brew');open('recipes','v60')"); g.click('#v-brew [data-a=go]'); g.wait_for_timeout(300); assert 'Everyday V60 starts once' in g.inner_text('#sheet'); st('connecting','Looking for your Dot.'); st('connected','Dot'); g.wait_for_timeout(500); assert g.evaluate("run&&run.r.id")=='v60'
    g.evaluate("endRun()"); st('idle',''); g.evaluate("go('brew');open('recipes','v60')"); g.click('#v-brew [data-a=go]'); g.evaluate('App.back()'); st('connected','Dot'); assert not g.evaluate('!!run')
    # asleep for long: it says so, offers a way out, and a waiting recipe starts when the Dot wakes
    g.evaluate("closeSheet()"); st('waiting','Press its button to wake it.'); g.evaluate("whenReady('Everyday V60',()=>{window.went=1})"); snap(); x=g.inner_text('#sheet'); assert 'Waiting for the Dot' in x and 'Press its button' in x and 'Stop waiting' in x and 'Everyday V60 starts once' in x, x; st('connected','Dot'); assert g.evaluate('window.went')==1
    g.evaluate("go('scale')"); st('waiting','x'); g.click('#status'); g.click('text=Stop waiting'); assert 'disconnect' in g.evaluate('calls')
    # starting a demo: the late goodbye from the real scale must not end it
    st('idle',''); g.evaluate("Sim.start()"); st('idle',''); st('waiting','x'); assert g.evaluate("S.conn")=='connected'; g.evaluate("Sim.stop()"); assert g.evaluate("S.conn")=='idle'
    print(er); o=Image.new('RGB',(F[0].width,F[0].height*len(F)+14*(len(F)-1)),'#888'); [o.paste(x,(0,i*(x.height+14))) for i,x in enumerate(F)]; o.save(SHOTS+'conn3.png')
