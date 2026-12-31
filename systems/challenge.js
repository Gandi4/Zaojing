// 计时挑战和库存转换只使用作品数据。结算在读档时按相同操作还原。
const Challenge={
 defaults:()=>({days:7,rent:0,product:"成品",initial:0,brief:"在期限内完成世界目标。",win:"挑战成功",loss:"挑战结束"}),
 check(w,{need,number,str,keys}){
 const c=w.challenge;keys(c,Object.keys(this.defaults()));
 if(w.goal==="无"||w.rules?.mode!=="独立")throw Error("计时挑战需要独立模式和世界目标。");
 number(c.days,1,365);number(c.rent,0,100000);number(c.initial,0,100000);
 str(c.product,16);str(c.brief,300);str(c.win,80);str(c.loss,80);
 need(c.product!==w.rules.resource);
 },
 value(s){return s.world.goal==="动手"?s.craft:s.world.goal==="沟通"?s.social:s.cash+(s.sim.savings||0)-s.debt},
 result(s){
 const c=s.world?.challenge;if(!c)return null;
 return this.value(s)>=s.world.target?c.win:s.day-5>=c.days?c.loss:null
 },
 show(root,s,again,exit){
 const c=s.world.challenge,finish=this.result(s);
 const panel=Hub.node(root,"section","challenge"+(finish?" final":""));
 Hub.node(panel,"strong","",finish||("第 "+(s.day-4)+" / "+c.days+" 天　·　每天成本 ¥"+c.rent));
 Hub.node(panel,"p","",finish?s.world.name+"　"+s.world.goal+" "+this.value(s)+" / "+s.world.target+"　·　欠款 ¥"+s.debt:c.brief);
 if(finish){Hub.btn(panel,"再玩一局",again);Hub.btn(panel,"返回",exit)}
 },
 edit({w,form,field,btn,el,draw,persist}){
 el(form,"strong","","结算规则");
 if(!w.challenge){
 el(form,"p","","设定期限与成本，启用第二种库存。每晚扣费，达标即时胜利，最后一晚未达标则结束。");
 btn(form,"启用计时挑战",()=>{w.rules??=WorldRules.defaults();w.rules.mode="独立";if(w.goal==="无"){w.goal="净资产";w.target=1500}w.challenge=this.defaults();persist();draw()});return
 }
 const c=w.challenge;
 const grid=el(form,"div","worldRow");
 field(grid,c,"days","经营天数 1–365","number");field(grid,c,"rent","每日固定成本","number");
 field(grid,c,"product","第二资源名称","text",16);field(grid,c,"initial","初始数量","number");
 field(grid,w,"goal","胜利条件",["净资产","动手","沟通"].map(x=>[x,x]));field(grid,w,"target","目标值","number");
 field(form,c,"brief","关卡提示","body",300);field(form,c,"win","胜利结语","text",80);field(form,c,"loss","失败结语","text",80);
 btn(form,"取消计时挑战",()=>{if(confirm("取消期限、每日成本并移除第二资源？")){delete w.challenge;for(const a of w.rules.actions)delete a.product;persist();draw()}})
 }
};
const Bakery={
 make(){
 const w=Board.make();
 Object.assign(w,{name:"潮汐面包房",cash:180,goal:"净资产",target:1000,challenge:{days:7,rent:30,product:"面包",initial:0,brief:"在码头进货，到烘焙间做面包，再到店里卖。旅店收批量订单，缺钱可去码头搬货。",win:"新招牌亮了，面包房留在了港口。",loss:"租期到了。下次试试先接旅店的预订。"}});
 Object.assign(w.rules,{resource:"面粉",stock:4,recovery:36});
 const act=(label,hours,money,stock,product,energy,target=0,reward=0)=>w.rules.actions.push({...WorldRules.action(),label,hours,money,stock,product,energy,target,reward});
 act("采购面粉",1,-70,6,0,-2);act("帮船工搬货",3,38,0,0,-10);
 act("烤一炉",3,0,-2,4,-8);act("加开夜炉",4,-12,-2,4,-13);
 act("开店零售",3,132,0,-4,-6,3,75);act("旅店配送",2,165,0,-6,-5,2,120);
 act("出售余量",1,23,0,-1,-2);
 const tiles=w.board.tiles;
 for(const i of [0,1,2,3,4,5,6,7,13,20,27,33,34])tiles[i]=Board.tile("水面");
 for(const i of [10,15,16,17,18,19,24,31])tiles[i]=Board.tile("道路");
 for(const i of [8,12,21,26,28,29,32])tiles[i]=Board.tile("树林");
 const site=(i,kind,name,actions=[],talk=null)=>tiles[i]={...Board.tile(kind),name,actions,talk};
 site(15,"地点","码头",[0,1]);site(16,"工坊","烘焙间",[2,3]);site(17,"商店","面包房",[4,6]);site(19,"商店","旅店",[5]);site(10,"人物","老船长",[],0);
 w.nodes=[{title:"第一批客人",body:"船长想给水手们订早餐。收定金能立刻进货，等靠港结清则多赚些。",delay:0,choices:[{label:"先收定金",money:60,craft:0,next:null},{label:"两天后结清",money:0,craft:0,next:1}]},{title:"船回来了",body:"水手们把最后一篮面包搬上船，船长留下了货款。",delay:2,choices:[{label:"收下货款",money:105,craft:0,next:null}]}];
 return Sandbox.check(w)
 }
};
