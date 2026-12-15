import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const b = await chromium.launch();
try {
  const page = await b.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/^https?:/, route => {errors.push('Unexpected network request'); return route.abort();});
  for (const path of ['index.html','index.en.html','docs/ar/index.html','docs/en/index.html','demo.html']) {
    for (const width of [390, 1280]) {
      await page.setViewportSize({width,height:840});
      await page.goto(new URL(path,process.argv[2]).href);
      assert(await page.evaluate(()=>[...document.images].every(el=>el.naturalWidth>0)),path);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),path+' layout at '+width);
      if(path!=='demo.html') continue;
      await page.locator('#sequence').click();
      await page.locator('#examples button').first().click();
      assert.equal(await page.locator('#steps button').count(),3);
      await page.locator('#lang').click();
      assert.equal(await page.locator('#brand').textContent(),'Ghayl Pilot');
      await page.locator('#theme').click();
      assert.equal(await page.locator('#mic').isVisible(),false);
    }
  }
  assert.deepEqual(errors,[]);
} finally { await b.close(); }
