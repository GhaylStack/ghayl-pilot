import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const b = await chromium.launch();
try {
  const page = await b.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/^https?:/, route => {errors.push('Unexpected network request'); return route.abort();});
  for (const path of ['index.html','index.en.html','docs/ar/index.html','docs/en/index.html','demo.html']) {
    for (const width of [375, 1280]) {
      await page.setViewportSize({width,height:840});
      await page.goto(new URL(path,process.argv[2]).href);
      assert(await page.evaluate(()=>[...document.images].every(el=>el.naturalWidth>0)),path);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),path+' layout at '+width);
      if(path!=='demo.html') continue;
      await page.locator('#sequence').click();
      await page.locator('#examples button').first().click();
      assert.equal(await page.locator('#steps button').count(),3);
      await page.locator('#steps button').last().click();
      assert.match(await page.locator('#metrics').textContent(),/110.*55/);
      await page.locator('#lang').click();
      assert.match(await page.locator('#metrics').textContent(),/Zoom 110%.*55%/);
      await page.locator('#earlier').click();
      await page.locator('#removeStep').click();
      await page.locator('#search').fill('التنزيلات');
      await page.locator('#entries button').first().click();
      assert.equal(await page.locator('#screenTitle').textContent(),'Downloads');
      await page.locator('#batch').fill('next tab\nunsupported');
      await page.locator('#batch').press('Control+Enter');
      assert.equal(await page.locator('#practice').isVisible(),false);
      assert.equal(await page.locator('#kind').textContent(),'Line 2');
      await page.locator('#erase').click();
      await page.locator('#examples button').first().click();
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
      assert.equal(await page.locator('#brand').textContent(),'Ghayl Pilot');
      await page.locator('#theme').click();
      assert.equal(await page.locator('#mic').isVisible(),false);
    }
  }
  await page.goto(new URL('demo.html?lang=en&mode=steps', process.argv[2]).href);
  assert.equal(await page.locator('#steps button').count(),3);
  assert.deepEqual(errors,[]);
} finally { await b.close(); }
