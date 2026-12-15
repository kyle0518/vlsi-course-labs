"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const {chromium} = require("playwright");
const payload = path.join(__dirname, "../_site");
const prefix = "/vlsi-course-labs/";
const assets = {"index.html":"text/html; charset=utf-8","style.css":"text/css","app.js":"text/javascript",
                "trace-data.js":"text/javascript","favicon.svg":"image/svg+xml","ring.csv":"text/csv",
                "traffic.csv":"text/csv","minimum.csv":"text/csv"};
const server = http.createServer((req,res)=>{
  const u=new URL(req.url,"http://127.0.0.1");
  if (!u.pathname.startsWith(prefix)) { res.writeHead(404).end(); return; }
  const name=u.pathname.slice(prefix.length)||"index.html";
  if (!Object.hasOwn(assets, name)) { res.writeHead(404).end(); return; }
  res.setHeader("Content-Type",assets[name]);
  fs.createReadStream(path.join(payload,name)).pipe(res);
});

async function main() {
  await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
  const url="http://127.0.0.1:"+server.address().port+prefix;
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true});
  try {
    for (const width of [320,390,1280]) {
      const page=await browser.newPage({viewport:{width,height:900},acceptDownloads:true});
      const errors=[];
      page.on("pageerror",e=>errors.push(e.message));
      page.on("response",r=>{if(r.status()>=400)errors.push(r.url());});
      page.on("request",r=>{if(!r.url().startsWith(url))errors.push("external "+r.url());});
      const show = id=>page.locator(id).textContent();
      const click = id=>page.locator(id).click();
      const slider = n=>page.locator("#edge").fill(String(n));
      await page.goto(url);
      assert.equal(await page.title(),"VLSI Course Labs · Clock Edge Explorer");
      assert.equal(await show("#hex-state"),"0xA5A5A5A5A5A5A5A5");
      assert.equal(await page.locator("#cells button").count(),64);
      await click("#next");
      assert.equal(await show("#capture"),"Sample captured");
      assert.equal(await show("#residue"),String(0xA5A5A5A5A5A5A5A5n%21n));
      await click("#next");
      assert.equal(await show("#capture"),"Held output");
      await page.locator("#seed").selectOption("8000000000000000");
      assert.equal(await show("#hex-state"),"0x8000000000000000");
      assert.match(await show("#rule"),/\[0, 63, 2, 1\]/);
      assert.equal(await page.locator("#cells .neighbor").count(),3);
      await click("#next");
      assert.equal(await show("#residue"),String(0x8000000000000000n%21n));
      await page.locator("#seed").selectOption("0000000000000000");
      await click("#play");
      await page.waitForFunction(()=>Number(document.getElementById("edge").value)>=2);
      await click("#play");
      assert.equal(await show("#hex-state"),"0x0000000000000000");

      await click("#tab-traffic");
      assert.match(page.url(),/#traffic$/);
      assert.equal(await show("#active"),"Green");
      await slider(4); assert.equal(await show("#active"),"Yellow");
      await slider(8); assert.equal(await show("#active"),"Red");
      await slider(9); assert.equal(await show("#phase"),"Yellow toward green");
      await slider(10); assert.equal(await show("#active"),"Green");

      await page.locator("#tab-traffic").press("ArrowRight");
      assert.equal(await page.locator("#tab-minimum").getAttribute("aria-selected"),"true");
      await slider(2);
      assert.equal(await show("#min-bits"),"001");
      assert.equal(await show("#min-decision"),"Oldest wins");
      await slider(4);
      assert.equal(await show("#min-bits"),"000");
      const [download]=await Promise.all([page.waitForEvent("download"),click("#csv")]);
      assert.equal(download.suggestedFilename(),"minimum.csv");
      assert.deepEqual(fs.readFileSync(await download.path()),fs.readFileSync(path.join(payload,"minimum.csv")));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.deepEqual(errors,[]);
      if (process.env.SCREENSHOT_DIR) {
        await page.goto(url);
        await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,"vlsi-"+width+".png"),fullPage:true});
      }
      console.log("Chromium "+browser.version()+", "+width+"px: all labs, selection, replay, keyboard and exact CSV passed.");
      await page.close();
    }
    const page=await browser.newPage();
    await page.goto(url+"#traffic");
    assert.equal(await page.locator("#tab-traffic").getAttribute("aria-selected"),"true");
    assert.equal(await page.locator("#active").textContent(),"Green");
    await page.close();
  } finally { await browser.close(); }
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
