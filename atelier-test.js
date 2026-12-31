const {chromium}=require('playwright-core'),assert=require('assert/strict')
;(async()=>{const b=await chromium.launch({channel:'msedge'})
try{
const p=await b.newPage(),errors=[]
p.setDefaultTimeout(2300);p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
const click=async name=>p.getByRole('button',{name,exact:true}).first().click()
const fill=(name,value)=>p.getByLabel(name,{exact:true}).last().fill(value)
const has=async str=>assert((await p.locator('body').innerText()).includes(str),str)
await p.goto(require('url').pathToFileURL(__dirname+'/index.html').href)
await click('创作中心');await click('新建空白对话');await fill('正文','车要开了');await click('试玩');await has('车要开了');await click('查看结局');await click('返回编辑')
await click('资源');await click('＋ 添加资源');await fill('资源名称','车票');await fill('开局数量','1');await click('对话')
await click('＋ 添加选项');await fill('选项文字','上车');await p.locator('details summary').first().click();await click('＋ 条件');await click('＋ 添加选项');await fill('选项文字','留下')
await click('试玩');await click('快存');await p.keyboard.down('Enter');await p.keyboard.up('Enter');await has('你会怎么做');await click('上车');await has('故事结束');await click('返回编辑');await click('资源');await fill('开局数量','0');await click('试玩');await has('还差 1');await click('留下');await click('返回编辑');await click('发布');await click('新开一局');await click('快存');await p.reload();await click('继续这局');await has('车要开了');await click('菜单');await click('保存并回作品详情');await p.reload();await click('创作中心');await click('继续编辑');assert.equal(await p.getByLabel('选项文字',{exact:true}).first().inputValue(),'上车');assert.equal(await p.getByLabel('正文',{exact:true}).inputValue(),'车要开了')
await click('试玩');await click('隐藏界面');await click('显示界面');await click('历史');await click('← 返回');await has('你会怎么做');await click('菜单');await click('继续游戏');await click('退出试玩');console.log('PASS text');assert.deepEqual(errors,[])
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})

