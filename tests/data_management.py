from pathlib import Path
from playwright.sync_api import sync_playwright
import json,tempfile
# Run from the project root after building. No personal Chrome profile is used.
import sys
extension = Path(sys.argv[1] if len(sys.argv)>1 else 'dist').resolve()
with tempfile.TemporaryDirectory(dir='benchmarks') as tmp, sync_playwright() as p:
 b=p.chromium.launch_persistent_context(str(Path(tmp).resolve()/'profile'),channel='chrome',headless=True,accept_downloads=True,downloads_path=str(Path(tmp).resolve()),ignore_default_args=['--disable-extensions'],args=['--enable-unsafe-extension-debugging'])
 b.browser.new_browser_cdp_session().send('Extensions.loadUnpacked',{'path':str(extension)})
 t=b.new_page()
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.on('console',lambda m:print(m.text) if m.type=='error' else None)
 t.set_default_timeout(3000)
 t.goto('chrome://newtab/')
 t.wait_for_selector('#new-group')
 def data():return t.evaluate('chrome.storage.local.get(null)')
 def panel():
  t.click('#settings')
  t.click('#manage')
  t.wait_for_selector('#export-data')
 def upload(o):
  t.set_input_files('input[type=file]',dict(name='backup.json',mimeType='application/json',buffer=json.dumps(o).encode()))
 def commit():
  t.click('#commit-data')
  t.wait_for_selector('#export-data')
 t.click('#add')
 t.fill('[name=address]','github.com')
 t.click('dialog footer button:last-child')
 t.wait_for_selector('nav a')
 t.click('#settings')
 t.select_option('#preferred-engine','YouTube')
 t.wait_for_selector('#preferred-engine selectedcontent img[src="icons/youtube.svg"]')
 t.locator('form[action="https://www.youtube.com/results"]').wait_for()
 t.click('#clock')
 t.uncheck('.preference input')
 t.locator('time').wait_for(state='hidden')
 t.click('#manage')
 t.wait_for_selector('#export-data')
 assert len(data()['snapshots'])==3
 with t.expect_download() as download:t.click('#export-data')
 cfg=json.loads(download.value.path().read_text(encoding='utf8'))
 assert cfg['data']['preferences']==dict(showClock=False,searchEngine='YouTube')
 assert 'snapshots' not in cfg['data']
 print('export ok')
 saved=data()
 for mod in [dict(schema=2),dict(app='bad'),dict(data={**cfg['data'],'shortcuts':[dict(cfg['data']['shortcuts'][0],url='javascript:alert(1)')]})]:
  upload({**cfg,**mod})
  t.wait_for_selector('.data [role=alert]:not(:empty)')
  assert data()==saved
 print('validation ok')
 extra=json.loads(json.dumps(cfg))
 extra['data']['groups'].append(dict(extra['data']['groups'][0],id='other',name='Extra'))
 extra['data']['shortcuts'].append(dict(extra['data']['shortcuts'][0],id='another',group='other'))
 extra['data']['preferences']['searchEngine']='Baidu'
 upload(extra)
 commit()
 assert len(data()['shortcuts'])==2 and data()['preferences']['searchEngine']=='YouTube'
 upload(extra)
 commit()
 assert len(data()['shortcuts'])==2
 print('merge ok')
 t.click('#reset-data')
 t.click('.data footer button:first-child')
 assert len(data()['shortcuts'])==2
 t.click('#reset-data')
 commit()
 assert not data()['shortcuts'] and len(data()['snapshots'])==3
 t.click('#history button:first-of-type >> nth=0')
 commit()
 assert len(data()['shortcuts'])==2
 assert len(data()['snapshots'])==3
 print('reset restore ok')
 upload(cfg)
 t.select_option('.data select','replace')
 commit()
 for k,v in cfg['data'].items():assert data()[k]==v
 print('replace ok')
 upload(extra)
 t.evaluate("chrome.storage.local.set({preferences:{showClock:true,searchEngine:'Google'}})")
 t.click('#commit-data')
 t.wait_for_selector('.data [role=alert]:not(:empty)')
 assert len(data()['shortcuts'])==1
 t.reload()
 t.wait_for_selector('nav a')
 assert t.is_visible('time') and not errors,errors
 print('stale preview and reload ok')
 b.close()
