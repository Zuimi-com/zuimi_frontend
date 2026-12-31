const assert = require('node:assert/strict');
const test = require('node:test');
const { chromium } = require('playwright');

async function workspace(t, permissions, routes) {
  const baseURL = process.env.ZUIMI_E2E_BASE_URL || 'http://127.0.0.1:3303';
  assert.ok(['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname));
  const browser = await chromium.launch({ executablePath: process.env.ZUIMI_BROWSER_PATH || undefined });
  t.after(() => browser.close());
  const page = await browser.newPage({ baseURL, viewport: {width: 390, height: 844} });
  page.setDefaultTimeout(12000);
  const unexpected = [];
  await page.route('**/api/admin/session', route => route.fulfill({json:{user:{
    id:'reader', email:'test@example.test', is_dashboard_admin:true, is_staff:true, is_superuser:false, permissions
  }}}));
  await page.route('**/api/admin/backend/**', route => {
    const key = new URL(route.request().url()).pathname.split('/backend/')[1].replace(/\/$/,'');
    if (!Object.hasOwn(routes,key) || route.request().method() !== 'GET') unexpected.push(key);
    return route.fulfill({status: routes[key] ? 200 : 503, json: routes[key] || {}});
  });
  t.after(() => assert.deepEqual(unexpected, []));
  return page;
}

test('review readers see permitted tasks and can filter without writing', async t => {
  const page = await workspace(t,{creators:'view',reports:'view'}, {
    'coordination/applications':[
      { id:'c1', film_title:'Orchid', name:'Adé', status:'new' },
      { id:'c2', film_title:'Old submission', status:'approved' }
    ],
    'community/report-review':{count:1,next:null,results:[
      {id:'r1',reason:'Duplicate',target:{title:'Orange'},author:{name:'Bola'}}
    ]}
  });
  await page.goto('/admin/review');
  const report = page.getByRole('link',{name:/Orange/});
  await report.waitFor();
  const creator = page.getByRole('link',{name:/Orchid/});
  assert.equal(await creator.getAttribute('href'), '/admin/creator-applications#application-c1');
  assert.equal(await page.getByText('Old submission').count(),0);
  await page.getByLabel('Review type').selectOption('Application');
  assert.equal(await report.count(),0);
  await page.getByLabel('Search reviews').fill('missing');
  await page.getByText('No matches in loaded reviews').waitFor();
  assert.ok(await page.locator('main').evaluate(el => el.scrollWidth <= el.clientWidth));
});

test('review queue does not fetch restricted sections', async t => {
  const page=await workspace(t,{newsletter:'manage'},{});
  await page.goto('/admin/review');
  await page.getByText('Access restricted').waitFor();
});

test('a failed source keeps other reviews visible and offers retry',async t=>{
  const routes={'movies':[], 'movies/admin/media/assets':[{id:'asset-1',movie_title:'Encoding failed',status:'failed'}], 'coordination/applications':null};
  const page=await workspace(t,{creators:'view',catalog:'view'},routes);
  await page.goto('/admin/review');
  await page.getByText('Encoding failed').waitFor();
  await page.getByText('Could not load Applications.',{exact:false}).waitFor();
  routes['coordination/applications']=[];
  await page.getByRole('button',{name:'Retry'}).click();
  await page.getByText('Could not load Applications.',{exact:false}).waitFor({state:'hidden'});
  assert.equal(await page.getByText('Encoding failed').count(),1);
});

test('the overview compares subscriber periods, exports totals and adapts to a phone',async t=>{
 const page=await workspace(t,{overview:'view',newsletter:'manage',catalog:'view',creators:'view',reports:'view',audit:'view'},{
  'newsletter/admin/summary':{subscriber_count:12,draft_count:3,queued_count:0,sent_count:4},
  'newsletter/waitlist':Array.from({length:12},(_,i)=>({subscribed_at:new Date(Date.now()-i*86400000).toISOString()})),
  'movies':[{id:'m1',title:'Film title'}],
  'movies/admin/media/assets':[{movie:'m1',id:'vid',movie_title:'Film title',status:'ready',can_publish:true,created_at:new Date().toISOString(),updated_at:new Date().toISOString()}],
  'coordination/applications':[{id:'c1',name:'Ada',film_title:'New submission',status:'new',created_at:new Date().toISOString()}],
  'community/report-review':{count:0,next:null,results:[]},
  'dashboard-admins/audit':{events:[{id:1,actor:'Actor',action:'film.updated',created_at:new Date().toISOString()}]}
 });
 await page.goto('/admin');
 await page.getByLabel('Date range').selectOption('7');
 await page.getByText('7 new',{exact:true}).waitFor();
 await page.getByText('New submission').waitFor();
 await page.getByText('film updated').waitFor();
 const slider=page.getByRole('slider');
 await slider.focus();
 await slider.press('ArrowLeft');
 assert.equal(await slider.getAttribute('aria-valuenow'),'6');
 for(const width of [320,390,768,1024,1440]){
   await page.setViewportSize({width,height:920});
   assert.ok(await page.locator('main').evaluate(el=>el.scrollWidth<=el.clientWidth), 'overflow at '+width);
   if(process.env.ADMIN_SCREENSHOTS)await page.screenshot({path:process.env.ADMIN_SCREENSHOTS+'/dashboard-'+width+'.png'});
 }
 const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export CSV'}).click()]);
 const csv=require('node:fs').readFileSync(await file.path(),'utf8');
 assert.match(csv,/"Subscribers","12"/);
 assert.doesNotMatch(csv,/example.test/);
});
test('overview-only admins receive totals without fetching subscriber addresses',async t=>{
 const page=await workspace(t,{overview:'view'},{'newsletter/admin/summary':{subscriber_count:42,draft_count:0,queued_count:1,sent_count:0}});
 await page.goto('/admin');
 await page.getByText('42').waitFor();
 assert.equal(await page.getByLabel('Date range').count(),0);
 assert.equal(await page.getByText('Needs review').count(),0);
});

test('keyboard search respects permissions and only offers writable destinations in Quick add',async t=>{
 const page=await workspace(t,{newsletter:'manage',overview:'view'},{'newsletter/admin/summary':{subscriber_count:0},'newsletter/waitlist':[]});
 await page.goto('/admin');
 await page.getByRole('button',{name:'Search workspace'}).waitFor();
 await page.keyboard.press('Control+k');
 const dialog=page.getByRole('dialog');
 await dialog.waitFor();
 assert.equal(await dialog.getByText('Films').count(),0);
 await dialog.getByRole('searchbox').fill('letter');
 await dialog.getByRole('link',{name:'Compose letter'}).waitFor();
 await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'Quick add'}).click();
 await dialog.getByRole('link',{name:'Upload image'}).waitFor();
 assert.equal(await dialog.getByRole('link',{name:'Add film'}).count(),0);
 await dialog.getByRole('button',{name:'Close'}).click();
 await dialog.waitFor({state:'hidden'});
});

test('a creator deep link expands the record and keeps read-only review controls disabled',async t=>{
 const source={source:'Direct',name:'Direct',referrer:''};
 const page=await workspace(t,{creators:'view'},{'coordination/applications':[
   {id:'c1',film_title:'Orchid',name:'Adé',status:'new',review_notes:'',first_source:source,latest_source:source,created_at:'2026-12-31T00:00:00Z'}
 ]});
 await page.goto('/admin/creator-applications#application-c1');
 await page.locator('#application-c1[open]').waitFor();
 assert.ok(await page.getByLabel('Review status').isDisabled());
 assert.ok(await page.locator('main').evaluate(el=>el.scrollWidth<=el.clientWidth));
});

test('subscriber search resets pagination and limits CSV exports to matched rows',async t=>{
 const page=await workspace(t,{newsletter:'view'},{'newsletter/waitlist':Array.from({length:35},(_,id)=>({
  id:String(id),email:'user'+id+'@example.test',first_name:'Test',last_name:'Reader',subscribed_at:'2026-12-30T10:00:00Z'
 }))});
 await page.goto('/admin/subscribers');
 await page.getByRole('button',{name:'Next',exact:true}).click();
 assert.equal(await page.locator('main [aria-live]').innerText(),'26–35 of 35');
 await page.getByLabel('Search subscribers').fill('user1@');
 await page.getByText('user1@example.test').waitFor();
 const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export CSV'}).click()]);
 const rows=require('node:fs').readFileSync(await file.path(),'utf8').split('\r\n');
 assert.equal(rows.length,2);
 assert.match(rows[1],/user1@example.test/);
});

test('admins without overview see only their assigned links and trigger no metrics requests', async t => {
  const page = await workspace(t, { newsletter: 'view' }, {});
  await page.goto('/admin');
  const main = page.getByRole('main');
  await main.getByRole('heading', { name: 'Your workspace' }).waitFor();
  assert.deepEqual(await main.getByRole('link').allTextContents(), [
    'Newsletters', 'Subscribers', 'Image library', 'Tutorials & Help',
  ]);
  assert.ok(await main.evaluate(el => el.scrollWidth <= el.clientWidth));
});
