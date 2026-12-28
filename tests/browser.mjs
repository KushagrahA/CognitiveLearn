import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
const page=await browser.newPage({viewport:{width:1430,height:910}})
page.setDefaultTimeout(30000)
page.on('response',async r=>{if(r.url().includes('/api/learn')){const s=await r.json();console.log(r.request().method(),s.version,s.error,s.position)}})
page.on('pageerror',e=>console.log(e.message.slice(0,120)))
page.on('response',r=>{if(r.status()>=400)console.log(r.status(),new URL(r.url()).pathname)})
const click=name=>page.getByRole('button',{name,exact:true}).click()
await page.goto(process.argv[2]||'http://127.0.0.1:4398',{waitUntil:'networkidle'})
await page.waitForTimeout(900)
await page.screenshot({path:'private/desktop.jpg',quality:78})
await page.setViewportSize({width:390,height:844})
await page.screenshot({path:'private/phone.jpg',fullPage:true})
assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
await click('Start assessment')
for(let i=0;i<10;i++){
 await page.locator('.answers button').first().click()
 await click('Submit')
 await page.waitForFunction(i=>document.querySelector('.quiz .tag')?.textContent.includes('complete')||document.querySelector('progress')?.value===i+2,i)
 if(i===1){await page.reload({waitUntil:'networkidle'});await click('Resume assessment')}
}
await page.locator('details').first().waitFor()
await page.locator('.evidence-box').waitFor()
await page.locator('.engine-badge').waitFor()
console.log('diagnostic completed + evidence box visible')
for(let i=0;i<3;i++){
 if(await page.locator('.quiz .primary').innerText()==='New assessment')break
 await page.locator('.quiz .primary').click()
 await page.locator('.answers button').last().click()
 await click('Submit')
 await page.locator('details').first().waitFor()
}
await click('Profile');assert(await page.locator('.stat').count()===7)
await click('Class demo')
await page.locator('.person').first().waitFor()
await page.locator('.person').last().click()
const demoText=await page.locator('.wide').innerText()
assert(demoText.includes('Simulated'))
assert(demoText.includes('Follow-up probe'))
await click('How it works')
page.once('dialog',dialog=>dialog.accept())
await click('Delete my progress')
await page.getByRole('button',{name:'Start assessment'}).waitFor()
await page.reload({waitUntil:'networkidle'})
await page.getByRole('button',{name:'Start assessment'}).waitFor()
console.log('profile, demo, reset and reload passed')
}finally{await browser.close()}
