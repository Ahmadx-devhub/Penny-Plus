import os
from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox'])
 page=b.new_page(viewport={'width':380,'height':800})
 page.set_default_timeout(2500)
 page.on('pageerror',lambda e: print(e))
 page.add_init_script('''window.state={version:0,entries:[],auto:false,sms:false,granted:true,rows:[]};
 window.PennyNative={call:(action,txt)=>{
 const args=JSON.parse(txt);
 if(action==="configure")Object.assign(state,args);
 if(action==="test")window.tested=true;
 if(action==="save"){if(args.version!==state.version)throw Error("conflict");state.version++;state.entries=args.entries;}
 if(action==="preview")return JSON.stringify({rows:[{amount:'300.00',category:'Food',incoming:false}]});
 return JSON.stringify(state)}}''')
 page.goto(Path('Plus/www/index.html').resolve().as_uri())
 page.click('[data-settings]');page.click('[data-sync]')
 for k in ['auto','sms','JazzCash','receipts']:page.check('[data-source="'+k+'"]')
 page.click('[data-testreceipt]');assert page.evaluate('window.tested');page.click('[data-savesync]')
 page.wait_for_timeout(200)
 page.evaluate("""()=>{let r={amount:'500.00',time:Date.now()-1000,provider:'JazzCash',category:'Other',incoming:false,auto:true,sms:false,id:'abc'};
 state.version=1;state.entries=[{id:'alert:abc',category:'Other',amount:500,date:localDate(),type:'expense',description:'JazzCash payment',createdAt:r.time}];state.rows=[{...r,posted:true},{...r,sms:true,id:'def'},{...r,id:'ghi',incoming:true,category:'Income'}];
 document.dispatchEvent(new Event('visibilitychange'))}""")
 page.wait_for_timeout(150)
 assert page.evaluate('saved.length')==1
 page.click('[data-settings]');page.click('[data-sync]')
 assert page.locator('[data-pick]').count()==2
 assert 'Possible duplicate' in page.inner_text('#sheet')
 page.check('[data-pick="1"]');page.click('[data-skip]')
 page.check('[data-pick="0"]');page.click('[data-accept]')
 assert page.evaluate('saved.length')==2
 page.click('[data-close]');page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
 page.wait_for_timeout(150)
 assert page.evaluate('saved.length')==2
 print('Auto-add, duplicates, dismiss, income, replay passed')
 page.click('[data-settings]');page.click('[data-sync]');page.click('[data-past]');page.fill('#pastText','Paid Rs 300 at Foodpanda');page.click('[data-previewpast]');page.check('[data-pick]');page.click('[data-accept]');assert page.evaluate('saved.length')==3;print('Past payment import passed')
 b.close()
