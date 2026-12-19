import assert from "node:assert/strict";
import {newState,installMock,seedBrowser} from "./accounts-mockdb.mjs";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE ?? "/opt/node22/lib/node_modules/playwright/index.mjs");
const base=process.env.E2E_BASE ?? "http://127.0.0.1:4173";
assert.equal(new URL(base).hostname,"127.0.0.1");
const browser=await chromium.launch();
try {
 for(const width of [320,390,430]){
 const ctx=await browser.newContext({viewport:{width,height:844}});
 await seedBrowser(ctx);await installMock(ctx,newState());
 const page=await ctx.newPage();
 for(const route of ["/auth?mode=signup","/contact-us","/tourist-signup"]){
 await page.goto(base+route);await page.waitForTimeout(1500);
 assert.equal(await page.locator('button[aria-label^="Open "]').count(),0,"floating help absent on "+route);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"no horizontal overflow "+route);
 console.log("PASS mobile form",width,route);
 }
 await ctx.close();
 }
}finally{await browser.close();}
