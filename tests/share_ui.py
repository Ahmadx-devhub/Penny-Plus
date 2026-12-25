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
 for folder in ['Plus','Share']:
  page.goto(Path(folder+'/www/index.html').resolve().as_uri())
  page.click('[data-settings]');page.click('[data-sync]')
  page.check('[data-source="receipts"]')
  page.click('[data-savesync]')
  page.wait_for_timeout(300)
  for count in range(2):
   page.evaluate("""()=>{const orig=PennyNative.call;let text={provider:'JazzCash',category:'Food',incoming:false,ref:'ref1234',amount:'123.45'};PennyNative.call=(a,p)=>{if(a==='shared'&&text){let r=text;text=null;return JSON.stringify(r)}return orig(a,p)};checkShared()}""")
   page.click('[data-saveshare]')
   page.wait_for_timeout(200)
   assert page.evaluate('saved.length')==1
   assert page.evaluate('saved[0].amount')==123.45
  print(folder,'passed payment review, save, duplicate reference')
 b.close()
