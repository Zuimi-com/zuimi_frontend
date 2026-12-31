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
