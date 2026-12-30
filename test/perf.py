"""Main-thread work on a large phone screen (412x869 at 3.5x) with the CPU slowed 4x."""
import os
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None); g=b.new_page(viewport={'width':412,'height':869},device_scale_factor=3.5); g.goto('file://'+os.path.abspath(sys.argv[1] if len(sys.argv)>1 else 'assets')+'/index.html'); c=g.context.new_cdp_session(g); c.send('Performance.enable')
    M=lambda:{m['name']:m['value'] for m in c.send('Performance.getMetrics')['metrics']}
    def run(name,act,ms):
        a=M(); act(); g.wait_for_timeout(ms); z=M(); s=ms/1000; print(f"{name:12} busy {100*(z['TaskDuration']-a['TaskDuration'])/s:5.0f}%  layouts/s {(z['LayoutCount']-a['LayoutCount'])/s:5.0f}  restyles/s {(z['RecalcStyleCount']-a['RecalcStyleCount'])/s:5.0f}")
    g.evaluate("Sim.start()"); c.send('Emulation.setCPUThrottlingRate',{'rate':4})
    run('scale pour',lambda:g.evaluate("Sim.pouring=true"),4000); run('scale rest',lambda:g.evaluate("Sim.pouring=false"),4000)
    run('menu',lambda:g.evaluate("menu(true)"),700); g.evaluate("menu(false)"); g.wait_for_timeout(700)
    g.evaluate("startRun(db.recipes[0],null,db.grinders[0],null);link.tare();run.tared=true;begin()"); g.wait_for_timeout(700)
    run('brew pour',lambda:g.evaluate("Sim.pouring=true"),4000)
