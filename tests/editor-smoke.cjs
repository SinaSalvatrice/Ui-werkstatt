const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const screenshots=process.env.LAYOUT_SCREENSHOTS;
if(screenshots) fs.mkdirSync(screenshots,{recursive:true});
const { pathToFileURL } = require('node:url');
(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args:['--no-sandbox']});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
    const errors=[];
    page.on('pageerror', e=>errors.push(e.message));
    await page.addInitScript(()=>{window.savedExports=[];window.AndroidWerkstatt={saveFile:(name,data,type)=>window.savedExports.push({name,data,type})}});
    await page.goto(pathToFileURL(path.resolve(__dirname,'../app/src/main/assets/index.html')).href);
    await page.locator('[data-mobile-panel="palette"]').first().click();
    await page.locator('#palette [data-type="button"]').click();
    assert.equal(await page.evaluate(()=>project.elements.length),1);
    assert.equal(await page.locator('.main').getAttribute('data-mobile-panel'),'canvas');
    assert.ok((await page.locator('#viewport').boundingBox()).width>350);
    // Same editor and independent views; fresh view remains truly empty.
    page.once('dialog', d=>d.accept('Zweite Ansicht'));
    await page.locator('#addViewBtn').click();
    assert.equal(await page.evaluate(()=>visibleEls().length),0);
    await page.locator('[data-mobile-panel="palette"]').first().click();
    await page.locator('#palette [data-type="text"]').click();
    assert.equal(await page.evaluate(()=>visibleEls()[0].type),'text');
    await page.locator('#currentView').selectOption('main');
    assert.equal(await page.evaluate(()=>visibleEls()[0].type),'button');
    await page.evaluate(()=>saveProject());
    await page.evaluate(()=>exportHTML());
    const outputs=await page.evaluate(()=>savedExports);
    assert.equal(outputs.length,2);
    assert.equal(JSON.parse(outputs[0].data).views.length,2);
    assert.equal(JSON.parse(outputs[0].data).elements.length,2);
    assert.match(outputs[1].data,/<!doctype html>/i);
    assert.ok(outputs[0].name.endsWith('.ui.json'));
    assert.ok(outputs[1].name.endsWith('.html'));
    await page.reload();
    assert.equal(await page.evaluate(()=>project.views.length),2);
    assert.equal(await page.evaluate(()=>project.elements.length),2);
    await page.locator('[data-mobile-panel="inspector"]').first().click();
    assert.equal(await page.locator('.right').isVisible(),true);
    assert.equal(await page.evaluate(()=>androidBack()),true);
    assert.equal(await page.locator('.main').getAttribute('data-mobile-panel'),'canvas');
    // Native system file chooser handled separately; simulate user's selected JSON file.
    await page.locator('#fileOpen').setInputFiles({name:'Test.ui.json',mimeType:'application/json',buffer:Buffer.from(outputs[0].data)});
    await page.waitForFunction(()=>project.elements.length===2);
    // Rotation to landscape preserves data and view; no editor remount.
    for(const size of [{width:800,height:320},{width:915,height:412},{width:844,height:390}]){
      await page.setViewportSize(size);
      await page.waitForFunction(()=>document.querySelector('.app').classList.contains('landscape-layout'));
      const area=await page.locator('#viewport').boundingBox();
      assert.ok(area.height>=size.height*.65,JSON.stringify({size,area}));
      const left=await page.locator('.sidebar.left').boundingBox();
      const right=await page.locator('.sidebar.right').boundingBox();
      assert.ok(left&&right, 'both Windows-style sidebars visible');
      assert.ok(left.x+left.width<=area.x+1 && area.x+area.width<=right.x+1,JSON.stringify({left,area,right}));
      assert.ok(area.width>=300,JSON.stringify({size,area}));
      assert.ok(Math.abs(left.height-area.height)<=1&&Math.abs(right.height-area.height)<=1);
      assert.equal(await page.locator('#palette').evaluate(e=>getComputedStyle(e).overflowY),'auto');
      assert.equal(await page.locator('#propertyArea').evaluate(e=>getComputedStyle(e).overflowY),'auto');
      await page.locator('.sidebar.right [data-tab="layers"]').click();
      assert.equal(await page.locator('#layerArea').isVisible(),true);
      await page.locator('.sidebar.right [data-tab="props"]').click();
      if(screenshots) await page.screenshot({path:path.join(screenshots,`landscape-${size.width}x${size.height}.png`)});
      assert.ok((await page.locator('.top').boundingBox()).height<=42);
      assert.ok((await page.locator('.landscape-tools').boundingBox()).height<=42);
      assert.equal(await page.locator('.landscape-tools .workbar').count(),1);
      assert.equal(await page.locator('.landscape-tools .viewbar').count(),1);
      assert.equal(await page.evaluate(()=>project.elements.length),2);
    }
    await page.setViewportSize({width:390,height:844});
    await page.waitForFunction(()=>!document.querySelector('.app').classList.contains('landscape-layout'));
    assert.equal(await page.locator('.work > .workbar').count(),1);
    assert.equal(await page.locator('.work > .viewbar').count(),1);
    if(screenshots) await page.screenshot({path:path.join(screenshots,'portrait-390x844.png')});
    assert.equal(errors.length,0,errors.join('\n'));
    console.log('PASS touch panels, independent views, export bridge JSON/HTML, persistence, import, back and rotation');
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exit(1)});
