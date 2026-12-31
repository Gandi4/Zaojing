const {chromium}=require('playwright-core'),assert=require('assert/strict')
;(async()=>{const b=await chromium.launch({channel:'msedge'})
try{
const p=await b.newPage(),errors=[];p.setDefaultTimeout(2300);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept())
const click=name=>p.getByRole('button',{name,exact:typeof name==='string'}).first().click(),has=async t=>assert((await p.locator('main').innerText()).includes(t),t)
await p.goto(require('url').pathToFileURL(__dirname+'/index.html').href)
await click('创作中心');await click('新建混合示例');await click('发布')
for(const type of ['no','delay','collect','both']){
await click('新开一局')
for(let i=0;i<(type==='both'?2:1);i++){await click('接待小满');await click(type==='no'?'婉拒':/^同意赊账/)}
if(type==='both'){
await click('托管计划');await click('加入收工到次日');await click('加入制作');await click('开始托管')
await p.getByText('延期一天').waitFor()
}else await click('收工到次日')
if(type!=='no'){
await has('现金 17元');assert.equal(await p.getByRole('button',{name:/制作/}).count(),0)
await click(type==='collect'?'现在收清':'延期一天')
if(type==='both'){
await click('菜单');await click('设置');await click('← 返回');await click('继续游戏');await p.reload();await click('继续这局');await has('第 2 笔');await has('现金 17元');await click('现在收清');await has('继续托管');await click('改为手动')
}
}
await has(type==='collect'||type==='both'?'现金 31元':'现金 21元')
await click('收工到次日');await has('现金 '+({both:41,no:21,delay:31,collect:31})[type]+'元')
await click('菜单');await click('保存并回作品详情')
}
assert.deepEqual(errors,[]);console.log('PASS mixed')
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
