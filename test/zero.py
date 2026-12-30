"""The scale going back to zero during a brew, a drifting scale before the water, and what must not be mistaken for either.
Usage: python3 test/zero.py [folder of the app]"""
import os, sys
from playwright.sync_api import sync_playwright
U='file://'+os.path.abspath(sys.argv[1] if len(sys.argv)>1 else '.')+'/assets/index.html'; bad=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
    def case(name,f):
        g=b.new_page(viewport={'width':869,'height':412}); er=[]; g.on('pageerror',lambda e:er.append(str(e))); g.clock.install(); g.goto(U)
        ev=g.evaluate; T=lambda s:g.clock.run_for(round(s*1000)); T(.3)
        # the real app never runs Sim's timer: feed readings by hand, every 100 ms, like the Dot
        ev("""()=>{Sim.start();clearInterval(Sim.id);window.raw=0;window.rate=0;window.stop=false;window.log=[];const tm=Sim.timer.bind(Sim);Sim.timer=a=>{log.push('timer'+a);tm(a)};Sim.tare=()=>{log.push('tare');raw=0};
          setInterval(()=>{if(stop)return;raw+=rate/10;App.on({t:'w',w:Math.round(raw*10)/10,f:rate,s:0,o:false})},100)}""")
        def prep(): ev("brewRecipe('iced')"); T(.3); g.click('#rskip'); T(.2); ev('raw=420'); T(1); g.click('#rtare'); T(1); assert ev('run.phase')=='prep' and ev('S.w')==0
        def pour(n,r=6): ev(f'rate={r}'); T(n/r); ev('rate=0'); T(.2)
        def near(a,b,t=1.5): assert abs(a-b)<=t,(a,b)
        try: f(g,ev,T,prep,pour,near); assert not er,er; print('ok  ',name)
        except AssertionError as e: bad.append(name); print('FAIL',name,'|',str(e)[:200].replace('\n',' '),'| shown',ev('S.w'),'|',g.inner_text('#rhead'),'|',g.inner_text('#rsub'))
        g.close()
    def zero_mid(g,ev,T,prep,pour,near):
        prep(); pour(30); ev('raw=0'); T(1); near(ev('S.w'),30); assert 'to 45' in g.inner_text('#rhead') and '15 g' in g.inner_text('#rsub'),g.inner_text('#rsub')
        pour(15); near(ev('S.w'),45); T(45); pour(45); near(ev('S.w'),90); near(ev('run.peak'),90)
    case('zeroed at 30 g of the first pour',zero_mid)
    def zero_flow(g,ev,T,prep,pour,near):
        prep(); ev('rate=6'); T(4); w=ev('raw'); ev('raw=0'); T(3); ev('rate=0'); T(.3); near(ev('S.w'),w+18,2.5)
    case('zeroed while the water is still running',zero_flow)
    def zero_ramp(g,ev,T,prep,pour,near):
        prep(); pour(40)
        for x in (28,11,2,0): ev(f'raw={x}'); T(.1)
        T(1); near(ev('S.w'),40)
    case('zeroed over several readings',zero_ramp)
    def zero_twice(g,ev,T,prep,pour,near):
        prep(); pour(20); ev('raw=0'); T(1); pour(20); ev('raw=0'); T(1); near(ev('S.w'),40)
    case('zeroed twice',zero_twice)
    def zero_gap(g,ev,T,prep,pour,near):
        prep(); pour(30); ev("stop=true"); T(6); ev('raw=0;stop=false'); T(1); near(ev('S.w'),30)
    case('restarted at zero after a lost link',zero_gap)
    def drift(g,ev,T,prep,pour,near):
        prep(); ev('raw=1.1'); T(50); assert ev('run.phase')=='prep'; pour(12); T(.5); assert ev('run.phase')=='pour'; near(ev('elapsed()'),2.7,1.5); assert 'to 45' in g.inner_text('#rhead'),g.inner_text('#rhead')
    case('1 g of drift for 50 s before the water',drift)
    def creep(g,ev,T,prep,pour,near):
        prep(); ev('rate=.05'); T(60); ev('rate=0'); assert ev('run.phase')=='prep',ev('elapsed()'); pour(12); T(.5); assert ev('run.phase')=='pour'; near(ev('elapsed()'),2.7,1.5)
    case('slow creep to 3 g is not water',creep)
    def slow(g,ev,T,prep,pour,near):
        prep(); pour(6,1); assert ev('run.phase')=='pour'; near(ev('elapsed()'),6,1.5)
    case('a very slow pour still starts the timer',slow)
    def lift(g,ev,T,prep,pour,near):
        prep(); pour(45); 
        for x in (20,0,-180,-420,-420,-420): ev(f'raw={x}'); T(.1)
        T(3); near(ev('S.w'),-420)
        for x in (-200,0,30,45): ev(f'raw={x}'); T(.1)
        T(1); near(ev('S.w'),45); near(ev('run.peak'),45)
    case('server lifted to swirl and put back',lift)
    def dripper(g,ev,T,prep,pour,near): # by chance the dripper weighs as much as the water that is in
        prep(); pour(90); ev('raw=40'); T(.1); ev('raw=0'); T(3); ev('raw=50'); T(.1); ev('raw=90'); T(1); near(ev('S.w'),90); assert ev('run.peak')<95,ev('run.peak')
    case('something of the same weight taken off and put back',dripper)
    def splash(g,ev,T,prep,pour,near):
        prep(); pour(5)
        for x in (.2,5,.1,5.5,6): ev(f'raw={x}'); T(.1)
        T(1); near(ev('S.w'),6,.2)
    case('unsteady readings at the start',splash)
    def drain(g,ev,T,prep,pour,near):
        prep(); pour(180); T(1); ev('raw=0'); T(2); near(ev('S.w'),0)
    case('after the last pour nothing is held',drain)
    def late(g,ev,T,prep,pour,near): # the Dot takes the tare only after 2 s
        ev("void(Sim.tare=()=>setTimeout(()=>raw=0,2000))"); ev("brewRecipe('iced')"); T(.3); g.click('#rskip'); T(.2); ev('raw=420'); T(1); g.click('#rtare'); T(1)
        assert 'then tare' in g.inner_text('#rhead'),g.inner_text('#rhead'); T(2); assert g.inner_text('#rhead')=='Start pouring'
    case('no "Start pouring" before the scale reads zero',late)
    def quiet(g,ev,T,prep,pour,near):
        prep(); ev('log.length=0'); pour(12); T(1); l=ev('log'); assert l==['timer1'],l
    case('the first water only starts the timer',quiet)
    b.close()
print('zero tests failed: '+', '.join(bad) if bad else 'zero tests passed'); sys.exit(bool(bad))
