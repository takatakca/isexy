import assert from "node:assert/strict";
import { newState, installMock, seedBrowser, makeUser, completeProfile } from "./accounts-mockdb.mjs";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "/opt/node22/lib/node_modules/playwright/index.mjs");
const base=process.env.E2E_BASE ?? "http://127.0.0.1:4173";
assert.equal(new URL(base).hostname,"127.0.0.1","isolated preview only");
const browser=await chromium.launch();
try {
 for(const [locale,title,join] of [
 ["fr-CA","Faites de nouvelles connaissances sur ISEXY","Créer un compte"],
 ["en-CA","Make new friends on ISEXY","Create an account"],
 ["es-ES","Haz nuevas amistades en ISEXY","Crear una cuenta"]]){
 const ctx=await browser.newContext({locale,viewport:{width:390,height:844}});
 await seedBrowser(ctx);
 await installMock(ctx,newState());
 const page=await ctx.newPage();
 await page.goto(base);
 const dialog=page.getByRole("dialog").filter({hasText:title});
 await dialog.waitFor({timeout:15000});
 const box=await dialog.boundingBox();
 assert(box && box.x>=0 && box.x+box.width<=391,"dialog fits mobile");
 await dialog.getByRole("link",{name:join}).click();
 await page.waitForURL(/\/auth\?mode=signup/);
 assert.equal(await page.evaluate(()=>localStorage.getItem("isexy_signup_invitation_seen")),"1");
 await page.goto(base);
 await page.waitForTimeout(6000);
 assert.equal(await dialog.count(),0,"dismissal persists");
 console.log("PASS signup invitation",locale);
 await ctx.close();
 }
 const ctx=await browser.newContext({viewport:{width:390,height:844}});
 const user=makeUser("dddddddd-0000-4000-8000-000000000046");
 const state=newState();completeProfile(state,user.id);
 await seedBrowser(ctx,user);await installMock(ctx,state,{user});
 const page=await ctx.newPage();await page.goto(base);
 await page.waitForURL(/\/discover/);
 await page.waitForTimeout(6000);
 assert.equal(await page.getByText("Make new friends on ISEXY",{exact:true}).count(),0);
 console.log("PASS signed-in invitation suppressed");
 await ctx.close();
} finally {await browser.close();}
