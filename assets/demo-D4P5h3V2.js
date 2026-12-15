import{s as E,j as e,u as L,a as q,r as c,T as M,P as $,L as O,b as I,c as F,I as S,Z as w,d as G,C as W,R as H,e as D}from"./Playground-X88iMbuG.js";const R=[{id:"stat",tag:"<stat>",name:{en:"Key numbers",zh:"关键数字"},desc:{en:"Headline values with a note, tone and optional sparkline.",zh:"醒目的数字，带说明、好坏色，可加走势小线。"},src:{en:`<card title="Coffee cart · today">
<stat label="Cups sold" value="214" note="+12% vs Monday" tone="good" trend="160,171,188,190,214" />
<stat label="Avg. wait" value="3.4" unit="min" note="Peak 7 min" />
<stat label="Oat milk left" value="2" unit="cartons" note="Restock" tone="bad" />
</card>`,zh:`<card title="咖啡车 · 今天">
<stat label="卖出" value="214" unit="杯" note="比周一 +12%" tone="good" trend="160,171,188,190,214" />
<stat label="平均等待" value="3.4" unit="分钟" note="高峰 7 分钟" />
<stat label="燕麦奶" value="2" unit="盒" note="该补货了" tone="bad" />
</card>`}},{id:"share",tag:"<share>",name:{en:"Proportion charts",zh:"占比图"},desc:{en:"Inspect the ring or segmented bar with a tap or arrow keys.",zh:"轻触或用方向键查看占比环和分段条的数值。"},src:{en:`<card title="Where the weekend went">
<share unit="h" total-label="Total">
  <part label="Hiking" value="6" />
  <part label="Cooking" value="3" />
  <part label="Reading" value="2.5" />
  <part label="Errands" value="1.5" />
</share>
<share style="bar" unit="GB">
  <part label="Photos" value="182" />
  <part label="Apps" value="64" />
  <part label="Free" value="10" />
</share>
</card>`,zh:`<card title="周末时间花在哪">
<share unit="小时" total-label="合计">
  <part label="徒步" value="6" />
  <part label="做饭" value="3" />
  <part label="看书" value="2.5" />
  <part label="跑腿" value="1.5" />
</share>
<share style="bar" unit="GB">
  <part label="照片" value="182" />
  <part label="应用" value="64" />
  <part label="剩余" value="10" />
</share>
</card>`}},{id:"trend",tag:"<trend>",name:{en:"Trend chart",zh:"趋势图"},desc:{en:"Focus a chart and use arrow keys to compare all series at each point.",zh:"聚焦图表，按方向键查看同一时点各系列的数值。"},src:{en:`<card title="Bakery footfall">
<trend unit="visitors" labels="Mon|Tue|Wed|Thu|Fri|Sat" values="86|74|92|101|133|168" />
<trend style="bar" unit="loaves" labels="Wk 1|Wk 2|Wk 3">
  <series label="Sourdough" values="120|135|150" />
  <series label="Rye" values="60|58|71" />
</trend>
</card>`,zh:`<card title="面包店客流">
<trend unit="人" labels="周一|周二|周三|周四|周五|周六" values="86|74|92|101|133|168" />
<trend style="bar" unit="个" labels="第1周|第2周|第3周">
  <series label="酸种" values="120|135|150" />
  <series label="黑麦" values="60|58|71" />
</trend>
</card>`}},{id:"bars",tag:"<bars>",name:{en:"Bar chart",zh:"条形图"},desc:{en:"Inspect sorted values with a tap or arrow keys.",zh:"轻触或用方向键查看排序后的数值。"},src:{en:`<card title="Book club votes">
<bars unit="votes" sort="desc">
  <part label="The Long Way Home" value="14" />
  <part label="Salt and Stars" value="9" sub="2 abstained" />
  <part label="Paper Lanterns" value="6" />
</bars>
</card>`,zh:`<card title="读书会投票">
<bars unit="票" sort="desc">
  <part label="《回家的长路》" value="14" />
  <part label="《盐与星》" value="9" sub="2 人弃权" />
  <part label="《纸灯笼》" value="6" />
</bars>
</card>`}},{id:"progress",tag:"<progress>",name:{en:"Progress indicator",zh:"进度指示器"},desc:{en:"Named steps with the current one, or value out of total.",zh:"分步骤标出当前一步，或者「已完成 / 总数」。"},src:{en:`<card title="Moving house">
<progress label="Plan" steps="Pack|Load|Drive|Unpack" current="2" />
<progress label="Boxes packed" value="31" total="40" />
</card>`,zh:`<card title="搬家">
<progress label="步骤" steps="打包|装车|运输|拆箱" current="2" />
<progress label="已打包" value="31" total="40" />
</card>`}},{id:"item",tag:"<item>",name:{en:"Item rows",zh:"条目行"},desc:{en:"Icon, title, detail, a value or badge — and buttons inside.",zh:"图标、标题、说明、数值或徽标，行里还能放按钮。"},src:{en:`<card title="Trip bookings">
<item icon="cal" title="Train to Lisbon" sub="Fri 08:12 · Seat 42A" badge="Confirmed" tone="success" />
<item icon="key" title="Alfama guesthouse" sub="2 nights" value="€186" value-sub="€93/night" value-tone="good" />
<item icon="alert" title="Museum tickets" sub="Sold out for Saturday">
  <button action="sunday">Try Sunday</button>
</item>
</card>`,zh:`<card title="行程预订">
<item icon="cal" title="去杭州的高铁" sub="周五 08:12 · 5 车 12F" badge="已出票" tone="success" />
<item icon="key" title="西湖边民宿" sub="住 2 晚" value="¥860" value-sub="每晚 ¥430" value-tone="good" />
<item icon="alert" title="博物馆门票" sub="周六已约满">
  <button action="sunday">改约周日</button>
</item>
</card>`}},{id:"table",tag:"table · <badge>",name:{en:"Tables and badges",zh:"表格和徽标"},desc:{en:"Status badges sit alongside text in Markdown cells.",zh:"直接写 Markdown 表格；徽标哪里都能插。"},src:{en:`<card title="Plant watering">
| Plant | Every | Last | Status |
| --- | ---: | --- | --- |
| Monstera | 7 days | Mon | <badge tone="success">OK</badge> |
| Fiddle fig | 10 days | 12 days ago | <badge tone="danger">Overdue</badge> +2d |
| Pothos | 5 days | Wed | <badge tone="warning">Tomorrow</badge> |
</card>`,zh:`<card title="浇水表">
| 植物 | 间隔 | 上次 | 状态 |
| --- | ---: | --- | --- |
| 龟背竹 | 7 天 | 周一 | <badge tone="success">正常</badge> |
| 琴叶榕 | 10 天 | 12 天前 | <badge tone="danger">超时</badge> 2 天 |
| 绿萝 | 5 天 | 周三 | <badge tone="warning">明天</badge> |
</card>`}},{id:"timeline",tag:"<timeline>",name:{en:"Timeline",zh:"时间线"},desc:{en:"What happened when, with tone per event.",zh:"什么时候发生了什么，每件事可以标颜色。"},src:{en:`<card title="Parcel #A-2291">
<timeline>
  <event time="Mon 09:40" title="Picked up" tone="success" />
  <event time="Tue 22:15" title="Customs hold" sub="Invoice requested" tone="danger" />
  <event time="Wed 11:02" title="Released, out for delivery" tone="active" />
</timeline>
</card>`,zh:`<card title="包裹 A-2291">
<timeline>
  <event time="周一 09:40" title="已揽收" tone="success" />
  <event time="周二 22:15" title="海关扣留" sub="要求补发票" tone="danger" />
  <event time="周三 11:02" title="已放行，派送中" tone="active" />
</timeline>
</card>`}},{id:"callout",tag:"<callout>",name:{en:"Callouts",zh:"提示框"},desc:{en:"Info, warning or danger notes the reader shouldn't miss.",zh:"不想让人漏看的说明、提醒或警告。"},src:{en:`<card title="Before you repaint">
<callout tone="warning" title="Lead paint possible">
The house is from 1962. Test a chip before sanding.
</callout>
<callout tone="success" badge="Ready" badge-tone="success">Primer dries in 4 hours at 20 °C.</callout>
</card>`,zh:`<card title="刷墙之前">
<callout tone="warning" title="可能有含铅涂料">
房子是 1962 年的，打磨前先取一小块检测。
</callout>
<callout tone="success" badge="就绪" badge-tone="success">底漆 20 °C 下 4 小时干透。</callout>
</card>`}},{id:"columns",tag:"<columns> · <details>",name:{en:"Columns and fold-outs",zh:"分栏和折叠"},desc:{en:"Side-by-side blocks; tuck long detail behind a summary.",zh:"左右并排；长内容折起来，点开再看。"},src:{en:`<card title="Two laptops">
<columns weights="1 1">
<col>
**Light 13"**
1.1 kg · 18 h battery
</col>
<col>
**Pro 14"**
1.6 kg · better screen
</col>
</columns>
<details>
<summary>Full spec comparison</summary>

- RAM: 16 GB vs 32 GB
- Ports: 2 vs 4
</details>
</card>`,zh:`<card title="两台笔记本">
<columns weights="1 1">
<col>
**轻薄 13 寸**
1.1 kg · 续航 18 小时
</col>
<col>
**专业 14 寸**
1.6 kg · 屏幕更好
</col>
</columns>
<details>
<summary>完整参数对比</summary>

- 内存：16 GB 对 32 GB
- 接口：2 个对 4 个
</details>
</card>`}},{id:"choice",tag:"<choice>",name:{en:"Choice group",zh:"选项组"},desc:{en:"Single or multiple; chips when few, a dropdown when many, or let people write their own.",zh:"单选或多选；选项少摆成小块，多了变下拉，也能让人自己写。"},src:{en:`<card title="Dinner order">
<choice name="main" label="Main" options="Ramen|Bibimbap|Pad thai" default="Ramen" required />
<choice name="extras" label="Extras" options="Egg|Kimchi|Extra noodles|Spicy oil" multiple />
<choice name="note" label="Allergies" options="None|Peanuts" allow-custom placeholder="Something else" />
<button primary submit>Place order</button>
</card>`,zh:`<card title="晚饭点什么">
<choice name="main" label="主食" options="拉面|拌饭|炒河粉" default="拉面" required />
<choice name="extras" label="加料" options="溏心蛋|泡菜|加面|辣油" multiple />
<choice name="note" label="忌口" options="没有|花生" allow-custom placeholder="其他忌口" />
<button primary submit>下单</button>
</card>`}},{id:"fields",tag:"<input> · <date> · <toggle>",name:{en:"Form fields",zh:"表单字段"},desc:{en:"Text, numbers, dates, times and switches. Values save as people type.",zh:"文字、数字、日期、时间、开关。边填边存。"},src:{en:`<card title="Dog walking request">
<input name="dog" label="Dog's name" placeholder="e.g. Biscuit" required />
<input name="walks" label="Walks per week" type="number" min="1" max="14" default="3" />
<date name="start" label="Start on" default="2026-12-21" />
<time name="at" label="Preferred time" default="07:30" />
<toggle name="photos" label="Send me a photo" hint="After each walk" checked />
<button primary submit>Send request</button>
</card>`,zh:`<card title="遛狗预约">
<input name="dog" label="狗狗名字" placeholder="比如：饼干" required />
<input name="walks" label="每周几次" type="number" min="1" max="14" default="3" />
<date name="start" label="从哪天开始" default="2026-12-21" />
<time name="at" label="希望的时间" default="07:30" />
<toggle name="photos" label="发张照片给我" hint="每次遛完后" checked />
<button primary submit>提交预约</button>
</card>`}},{id:"buttons",tag:"<button>",name:{en:"Buttons",zh:"按钮"},desc:{en:"Primary, normal, quiet, destructive, or a plain link.",zh:"主按钮、普通、低调、危险操作，或者直接是链接。"},src:{en:`<card title="Your table at Nori, Sat 19:30">
<button primary submit hint="Keep your original table">Keep booking</button>
<button>Change time</button>
<button ghost>Add a note</button>
<button danger>Cancel booking</button>
<button url="https://example.com/menu">See menu</button>
</card>`,zh:`<card title="周六 19:30 · 海苔小馆 4 人位">
<button primary submit hint="保留原来的四人位">保留预订</button>
<button>改时间</button>
<button ghost>加备注</button>
<button danger>取消预订</button>
<button url="https://example.com/menu">看菜单</button>
</card>`}},{id:"quick",tag:"quick reply",name:{en:"Quick replies",zh:"快捷回复"},desc:{en:"One choice and no buttons: the options become reply buttons.",zh:"只有一道单选、没有按钮时，选项直接变成回复按钮。"},src:{en:`<card title="Where should we shoot this weekend?">
<choice name="spot" label="Pick one" options="Botanic garden|Old harbour|River reeds" />
</card>`,zh:`<card title="周末去哪拍照？">
<choice name="spot" label="挑一个" options="植物园温室|老码头仓库|江边芦苇滩" />
</card>`}}],b=E(!1),g=E(!0);function f(n,a,l,r,t,s){const o=d=>`<card title="${r[d]}"${n==="paged"?" paged":""}>
${s[d]}
</card>`;return{id:n,tag:`<${a}>`,name:l,desc:t,src:{en:o("en"),zh:o("zh")}}}R.push(f("tabs","tabs",{en:"Tabs",zh:"标签页"},{en:"Log levels",zh:"日志级别"},{en:"Browse read-only panels using arrow keys.",zh:"用方向键切换只读面板。"},{en:b.logs,zh:g.logs}),f("checklist","checklist",{en:"Checklist",zh:"检查清单"},{en:"Daily care",zh:"每日养护"},{en:"Restore only the original checks in this group.",zh:"只恢复这个分组的初始勾选。"},{en:b.care,zh:g.care}),f("slider","slider",{en:"Slider and calculation",zh:"滑块与动态计算"},{en:"Brew temperature",zh:"冲煮温度"},{en:"Half-degree increments from 80 to 100 °C.",zh:"从 80 到 100 °C，每格半度。"},{en:b.live,zh:g.live}),f("computed-trend","trend x",{en:"Reactive chart",zh:"响应式曲线"},{en:"Storage cost",zh:"存储费用对比"},{en:"Sample rates for illustration only.",zh:"调整滑块，比较两种示例费率。"},{en:b.curve,zh:g.curve}),f("walkthrough","steps",{en:"Steps",zh:"分步引导"},{en:"TCP handshake",zh:"TCP 三次握手"},{en:"Read one step at a time.",zh:"按步骤查看连接状态。"},{en:b.walkthrough,zh:g.walkthrough}),f("rating","rating",{en:"Star rating",zh:"星级评分"},{en:"Taste test",zh:"试饮打分"},{en:"Choose one to five stars, or clear your rating.",zh:"选 1 至 5 星，也可以清除评分。"},{en:b.rating,zh:g.rating}),f("carousel","carousel",{en:"Carousel",zh:"轮播"},{en:"Roast finder",zh:"咖啡豆对比"},{en:"Swipe to compare. Only the button chooses a roast.",zh:"横滑比较，点击按钮选款。"},{en:b.carousel,zh:g.carousel}),f("collage","collage",{en:"Photo collage",zh:"图片拼贴"},{en:"Coffee studies",zh:"咖啡剪影"},{en:"Open the last tile to see the hidden photos.",zh:"点击末格查看折叠的原图。"},{en:`<collage>
${b.photos(6)}
</collage>`,zh:`<collage>
${g.photos(6)}
</collage>`}),f("stats-grid","stats",{en:"Metric grid",zh:"指标网格"},{en:"Service health",zh:"服务状态"},{en:"Group related metrics in a grid.",zh:"在宫格里对照相关指标。"},{en:b.grid,zh:g.grid}),f("range-bars",'bars mode="range"',{en:"Range bars",zh:"区间条形图"},{en:"Daily spread",zh:"日间区间"},{en:"Compare ranges, including negative and equal endpoints.",zh:"对比跨零区间和等值点。"},{en:b.range,zh:g.range}),f("accordion","details",{en:"Accordion",zh:"折叠面板"},{en:"Inspection notes",zh:"检查笔记"},{en:"Expand individual sections or the entire group.",zh:"逐条查看或全部展开。"},{en:b.accordion,zh:g.accordion}),f("paged","card paged",{en:"Paged form",zh:"分页表单"},{en:"Practice plan",zh:"练习计划"},{en:"One question per page, one final answer.",zh:"每页一题，最后统一提交。"},{en:b.questions,zh:g.questions}),f("flashcards","flashcards",{en:"Flashcards",zh:"翻卡"},{en:"Quick review",zh:"翻卡自测"},{en:"Flip, mark and restart locally.",zh:"翻面、标记和重来都在本地。"},{en:b.study,zh:g.study}));const _=/(<!--[\s\S]*?-->)|(<\/?)([a-z][\w-]*)|([\w-]+)(=)|("[^"]*")|(\/?>)|(\*\*[^*\n]+\*\*)|(`[^`\n]+`)/gi;function K(n){const a=[];let l=0,r=0,t=!1;for(const s of n.matchAll(_)){const o=s.index??0;o>l&&a.push(n.slice(l,o)),s[1]?a.push(e.jsx("span",{className:"t-com",children:s[1]},r++)):s[2]?(t=!0,a.push(e.jsx("span",{className:"t-pun",children:s[2]},r++),e.jsx("span",{className:"t-tag",children:s[3]},r++))):s[4]&&t?a.push(e.jsx("span",{className:"t-attr",children:s[4]},r++),e.jsx("span",{className:"t-pun",children:"="},r++)):s[6]&&t?a.push(e.jsx("span",{className:"t-str",children:s[6]},r++)):s[7]&&t?(t=!1,a.push(e.jsx("span",{className:"t-pun",children:s[7]},r++))):s[8]&&!t?a.push(e.jsx("span",{className:"t-strong",children:s[8]},r++)):s[9]&&!t?a.push(e.jsx("span",{className:"t-code",children:s[9]},r++)):a.push(s[0]),l=o+s[0].length}return a.push(n.slice(l)),a}const Z=/(\/\/[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(import|from|export|const|let|function|return|await|async|new)\b|(<\/?)([A-Z][\w.]*)|([a-zA-Z]+)(?==\{)|(\/>)|\b([a-z]\w*)(?=\()/g;function V(n){const a=[];let l=0,r=0;for(const t of n.matchAll(Z)){const s=t.index??0;s>l&&a.push(n.slice(l,s)),t[1]?a.push(e.jsx("span",{className:"t-com",children:t[1]},r++)):t[2]?a.push(e.jsx("span",{className:"t-str",children:t[2]},r++)):t[3]?a.push(e.jsx("span",{className:"t-kw",children:t[3]},r++)):t[4]?a.push(e.jsx("span",{className:"t-pun",children:t[4]},r++),e.jsx("span",{className:"t-tag",children:t[5]},r++)):t[6]?a.push(e.jsx("span",{className:"t-attr",children:t[6]},r++)):t[7]?a.push(e.jsx("span",{className:"t-pun",children:t[7]},r++)):t[8]&&a.push(e.jsx("span",{className:"t-fn",children:t[8]},r++)),l=s+t[0].length}return a.push(n.slice(l)),a}const k="https://github.com/FFatTiger/simple-intelligent-ui",Y="https://www.npmjs.com/package/simple-intelligent-ui",C="npm i simple-intelligent-ui";function T({text:n,s:a}){const[l,r]=c.useState(""),t=c.useRef(0);c.useEffect(()=>()=>clearTimeout(t.current),[]);async function s(){try{await navigator.clipboard.writeText(n),r(a.copied)}catch{r(a.copyFailed)}clearTimeout(t.current),t.current=window.setTimeout(()=>r(""),1600)}return e.jsx("button",{type:"button",className:"d-copy",onClick:s,"aria-label":l||a.copy,title:l||a.copy,"aria-live":"polite",children:e.jsx("svg",{viewBox:"0 0 20 20",width:"16",height:"16",fill:"none",stroke:"currentColor",strokeWidth:"1.5","aria-hidden":"true",children:l?e.jsx("path",{d:l===a.copied?"M3 10l5 5 9-10":"M4 4l12 12M16 4 4 16"}):e.jsxs(e.Fragment,{children:[e.jsx("rect",{x:"7",y:"7",width:"10",height:"11",rx:"2"}),e.jsx("path",{d:"M4.5 13A2 2 0 0 1 3 11V4a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2"})]})})})}const P=["top","gallery","host","start"];function J({lang:n,setLang:a,dark:l,toggleTheme:r}){const t=M[n],[s,o]=c.useState("top"),[d,m]=c.useState(!1),[u,h]=c.useState(!1),x=c.useRef(null),v=c.useRef(null);return c.useEffect(()=>{const i=P.map(y=>document.getElementById(y));function p(){const y=window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-2,A=i.findLast(B=>B.getBoundingClientRect().top<=90);o(y?"start":A?.id??"top"),m(window.scrollY>1)}p();const N=new ResizeObserver(p);return i.forEach(y=>N.observe(y)),window.addEventListener("scroll",p,{passive:!0}),window.addEventListener("resize",p),()=>{N.disconnect(),window.removeEventListener("scroll",p),window.removeEventListener("resize",p)}},[]),c.useEffect(()=>{if(!u)return;const i=p=>{v.current?.contains(p.target)||h(!1)};return document.addEventListener("pointerdown",i),document.addEventListener("focusin",i),()=>{document.removeEventListener("pointerdown",i),document.removeEventListener("focusin",i)}},[u]),e.jsx("header",{className:"d-bar","data-scrolled":d,children:e.jsxs("nav",{className:"d-wrap d-nav","aria-label":t.menu,ref:v,onKeyDown:i=>{u&&i.key==="Escape"&&(h(!1),x.current?.focus())},children:[e.jsxs("a",{className:"d-brand",href:"#top",onClick:()=>h(!1),children:[e.jsx(O,{}),"simple-intelligent-ui"]}),e.jsx("button",{type:"button",className:"d-icon d-menu","aria-label":t.menu,"aria-expanded":u,"aria-controls":"sections",onClick:()=>h(!u),ref:x,children:e.jsx("svg",{viewBox:"0 0 20 20","aria-hidden":"true",stroke:"currentColor",strokeWidth:"1.6",strokeLinecap:"round",children:e.jsx("path",{d:u?"M4 4l12 12M16 4 4 16":"M2 6.5h16M2 13.5h16"})})}),e.jsx("div",{id:"sections",className:"d-nav-links","data-open":u,children:P.map(i=>e.jsx("a",{href:`#${i}`,"aria-current":s===i?"location":void 0,onClick:()=>h(!1),children:i==="top"?t.play:t[i]},i))}),e.jsxs("div",{className:"d-settings",children:[e.jsx(I,{lang:n,setLang:a,dark:l,toggleTheme:r}),e.jsxs("a",{className:"d-repo",href:k,"aria-label":"GitHub",children:[e.jsx("span",{children:"GitHub"}),e.jsx("svg",{viewBox:"0 0 24 24",fill:"currentColor",width:"18",height:"18","aria-hidden":"true",children:e.jsx("path",{d:"M12 1a11 11 0 0 0-3.48 21.44c.55.1.75-.24.75-.53v-2.05c-3.06.66-3.7-1.3-3.7-1.3-.5-1.27-1.22-1.6-1.22-1.6-1-.68.08-.67.08-.67 1.1.08 1.69 1.13 1.69 1.13.98 1.68 2.58 1.2 3.2.92.1-.71.38-1.2.7-1.47-2.45-.28-5.02-1.22-5.02-5.44 0-1.2.43-2.19 1.14-2.96-.11-.28-.5-1.4.11-2.92 0 0 .93-.3 3.03 1.12a10.5 10.5 0 0 1 5.5 0c2.1-1.42 3.02-1.12 3.02-1.12.61 1.52.22 2.64.11 2.92a4.3 4.3 0 0 1 1.14 2.96c0 4.23-2.58 5.16-5.03 5.43.4.34.75 1 .75 2.04v3.01c0 .3.2.64.76.53A11 11 0 0 0 12 1Z"})})]})]})]})})}function Q(n){const a=n==="zh";return{schema:"2.0",header:{title:a?"练习安排":"Practice schedule"},body:{elements:[{tag:"form",name:"questions",paged:!0,elements:[{tag:"select_static",name:"q0",label:a?"练习内容":"Topic",allow_custom:!0,required:!0,options:[{text:a?"阅读":"Reading",value:"A"},{text:a?"口语":"Speaking",value:"B"}]},{tag:"input",name:"q1",label:a?"分钟数":"Minutes",input_type:"number",min:1,max:90,required:!0},{tag:"picker_time",name:"q2",label:a?"开始时间":"Start time",required:!0},{tag:"button",text:a?"提交安排":"Submit schedule",type:"primary_filled",form_action_type:"submit"}]}]}}}const z=[...R,{id:"programmatic-paged",name:{zh:"JSON 分页表单",en:"JSON paged form"},desc:{zh:"在浏览器里保存答案，填完最后一题即可提交。",en:"Answers stay in this browser. Complete the final question to submit."}}],j=[z,...[["stat","share","trend","bars","progress","table","computed-trend","stats-grid","range-bars"],["item","timeline","callout","columns","tabs","walkthrough","accordion"],["choice","fields","buttons","quick","checklist","slider","rating","paged","programmatic-paged"],["carousel","collage","flashcards"]].map(n=>z.filter(a=>n.includes(a.id)))];function U({item:n,s:a,lang:l,grid:r}){const[t,s]=c.useState(!1),o=G(),[d,m]=c.useState(),u=c.useMemo(()=>"src"in n?null:Q(l),[n,l]),h="src"in n?n.src[l]:JSON.stringify(u,null,2),x=l==="zh";return e.jsxs("article",{className:"d-tile","data-gallery-id":n.id,children:[r&&e.jsx("h3",{children:n.name[l]}),e.jsxs("header",{children:[e.jsx("p",{children:n.desc[l]}),e.jsx("button",{className:"d-more","aria-expanded":t,onClick:()=>s(!t),children:t?a.hideSource:a.showSource})]}),t&&e.jsx("pre",{className:"d-snippet",children:e.jsx("code",{children:u?h:K(h)})}),u?e.jsx(W,{mode:"form",disableIncompleteSubmit:!0,record:{card:u,status:d?"done":"open",result:d},onAction:v=>m({action:v.action,values:v.form_value}),messages:x?w:void 0},d?"receipt":"form"):e.jsx(H,{text:h,lang:l,cards:o}),d&&e.jsx("button",{className:"d-reset",onClick:()=>m(void 0),children:x?"重新填写":"Start again"})]})}function X({s:n,lang:a}){const[l,r]=c.useState(0),[t,s]=c.useState(z[0]),[o,d]=c.useState(!1),[m,u]=c.useState(!1),h=c.useRef(null),x=j[l];function v(i){u(!1),r(i),j[i].includes(t)||s(j[i][0])}return e.jsxs("section",{className:"d-section d-gallery",id:"gallery",children:[e.jsxs("header",{className:"d-gallery-head",children:[e.jsx("h2",{children:n.galleryTitle}),e.jsx("div",{className:"d-filters",children:n.categories.map((i,p)=>e.jsxs("button",{"aria-pressed":l===p,onClick:()=>v(p),children:[i,p===0&&` ${z.length}`]},p))}),e.jsxs("div",{className:"d-mode",children:[e.jsx("button",{"aria-pressed":!o,onClick:()=>d(!1),children:n.single}),e.jsx("span",{"aria-hidden":"true",children:"/"}),e.jsx("button",{"aria-pressed":o,onClick:()=>{u(!1),d(!0)},children:n.grid})]})]}),e.jsxs("div",{className:o?"d-grid":"d-split",children:[!o&&e.jsxs("nav",{className:"d-catalog","aria-label":n.galleryTitle,onKeyDown:i=>{m&&i.key==="Escape"&&(u(!1),h.current?.focus())},children:[e.jsxs("button",{ref:h,className:"d-picker","aria-expanded":m,"aria-controls":"directory",onClick:()=>u(!m),children:[t.name[a],e.jsx("span",{className:"d-arrow"})]}),e.jsx("div",{className:"d-directory",id:"directory","data-open":m,children:e.jsx("div",{children:x.map(i=>e.jsx("button",{"aria-pressed":i===t,onClick:()=>{s(i),m&&(u(!1),h.current?.focus())},children:i.name[a]},i.id))})},l)]}),(o?x:[t]).map(i=>e.jsx(U,{item:i,s:n,lang:a,grid:o},`${a}-${i.id}`))]})]})}function ee({lang:n,s:a,dark:l}){const[r,t]=c.useState(0),s=n==="zh",o=r===1,d=l?o?"#dfa784":"#83c9b4":o?"#99522e":"#216f61",m=l?o?"#271f1c":"#142623":o?"#fff9f4":"#f6fbfa",u=`<card title="${s?"每周计划":"Weekly plan"}">
<slider name="days" label="${s?"天数":"Days"}" min="1" max="7" default="3"/>
<choice name="time" label="${s?"时间":"Time"}" options="${s?"早晨|中午|傍晚|夜间|不限":"AM|Noon|PM|Night|Any"}" display="dropdown"/>
<trend x="days" from="1" to="7" unit="min"><series value="{days*20}"/></trend>
${s?"练习":"Practice"} · {days*20} min
![${s?"咖啡":"Coffee"}](${F[0]})
</card>`;return e.jsxs("section",{className:"d-section d-split",id:"host",children:[e.jsxs("div",{className:"d-notes",children:[e.jsx("h2",{children:a.hostTitle}),a.hostBody]}),e.jsxs("div",{children:[e.jsx("div",{className:"d-palettes",children:a.palettes.map((h,x)=>e.jsx("button",{"aria-pressed":r===x,onClick:()=>t(x),children:h},x))}),r===2?e.jsx(S,{formulas:!1,messages:s?w:void 0,text:`<card title="${a.palettes[2]}"><slider label="N" name="n" default="8"/> {n*2}</card>`}):e.jsx(S,{text:u,imagePolicy:"click",messages:s?w:void 0,cardStyle:{"--siu-control":d,"--siu-chart-0":d,"--siu-live":d,"--siu-focus":d,"--siu-panel":m,"--siu-bg":m,"--siu-surface":m},cardStyles:{title:{color:d},menu:{borderColor:d},tooltip:{borderColor:d}}})]})]})}function te(){const[n,a]=L(),[l,r]=q(),t=M[l];return c.useEffect(()=>{const s=location.hash.slice(1);s&&document.getElementById(s)?.scrollIntoView({behavior:"instant"})},[]),e.jsxs("div",{className:"d-page",id:"top",children:[e.jsx(J,{lang:l,setLang:r,dark:n==="dark",toggleTheme:a}),e.jsxs("main",{className:"d-wrap",children:[e.jsxs("header",{className:"d-hero",children:[e.jsxs("p",{children:["simple-intelligent-ui ",e.jsx("span",{children:"·"})," React"]}),e.jsx("h1",{children:t.headline}),e.jsx("p",{className:"d-lede",children:t.lede})]}),e.jsx($,{lang:l}),e.jsx(X,{s:t,lang:l}),e.jsx(ee,{s:t,lang:l,dark:n==="dark"}),e.jsxs("section",{className:"d-section d-split",id:"start",children:[e.jsxs("div",{className:"d-notes",children:[e.jsx("h2",{children:t.startTitle}),e.jsx("p",{children:t.startBody}),e.jsxs("div",{className:"d-install",children:[e.jsxs("code",{children:[e.jsx("span",{children:"$ "}),C]}),e.jsx(T,{text:C,s:t})]}),e.jsx("a",{className:"d-more",href:`${k}#readme`,children:t.guide})]}),e.jsxs("div",{className:"d-code",children:[e.jsxs("div",{className:"d-code-head",children:[e.jsx("span",{children:"chat.tsx"}),e.jsx(T,{text:t.quick,s:t})]}),e.jsx("pre",{children:e.jsx("code",{children:V(t.quick)})})]})]})]}),e.jsx("footer",{className:"d-wrap",children:e.jsxs("div",{className:"d-foot",children:[e.jsx("span",{children:"simple-intelligent-ui · MIT"}),e.jsx("a",{href:k,children:"GitHub"}),e.jsx("a",{href:Y,children:"npm"})]})})]})}D.createRoot(document.getElementById("root")).render(e.jsx(c.StrictMode,{children:e.jsx(te,{})}));
