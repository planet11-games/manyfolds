import {mkdirSync} from 'node:fs'
mkdirSync('test-results',{recursive:true})
import {chromium} from 'playwright'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
const p=await browser.newPage({viewport:{width:930,height:650}})
p.on('console',m=>console.log(m.text().slice(0,500)));p.on('pageerror',console.error)
await p.goto(process.env.TEST_URL ?? 'http://localhost:3000')
await p.selectOption('#spp','1')
for(let i=0;i<4;i++){
 await p.selectOption('#shape',{index:i})
 await p.waitForTimeout(500)
 await p.waitForSelector('#status:text("Resolved")')
 await p.screenshot({path:'test-results/'+i+'.png'})
}
await p.selectOption('#spp','4')
await p.waitForSelector('#status:text("4 spp")')
await p.mouse.move(300,300);await p.mouse.wheel(0,80)
await p.waitForSelector('#status:text("Interactive")')
await p.waitForSelector('#status:text("4 spp")')
console.log('passed')
await browser.close()
