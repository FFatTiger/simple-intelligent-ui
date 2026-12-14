// Fixed, public image paths so the gallery and the reply use the same photos.
export const PHOTOS = [
  "1509042239860-f550ce710b93", "1510591509098-f4fdc6d0ff04", "1442512595331-e89e73853f31",
  "1447933601403-0c6688de566e", "1495474472287-4d71bcdd2085", "1498804103079-a6351b050096",
].map(id => `https://images.unsplash.com/photo-${id}?w=960&q=80`);

export function scenes(zh: boolean) {
  const t = (en: string, cn: string) => zh ? cn : en;
  const log = [t("Build complete", "构建完成"), t("Cache miss", "缓存未命中"), t("Probe timeout", "探测超时")].map((line, i) =>
    `<item title="09:0${i * 2} · ${line}" badge="${["INFO", "WARN", "ERROR"][i]}" tone="${["success", "warning", "danger"][i]}" />`);
  const logs = `<tabs label="${t("Log level", "日志级别")}">
  <tab label="${t("All", "全部")}">${log.join("\n")}</tab>
  <tab label="INFO">${log[0]}</tab>
  <tab label="WARN">${log[1]}</tab>
  <tab label="ERROR">${log[2]}</tab>
</tabs>`;
  const care = `<checklist title="${t("Daily cleaning", "每日清洁")}">
  <toggle name="tray" label="${t("Empty the drip tray", "清空接水盘")}" checked />
  <toggle name="grounds" label="${t("Discard used grounds", "清理咖啡渣")}" checked />
  <toggle name="head" label="${t("Rinse the brew head", "冲洗冲煮头")}" hint="${t("Let it cool first", "待设备冷却后操作")}" />
  <toggle name="tank" label="${t("Refill the tank", "补充清水")}" />
  <toggle name="wand" label="${t("Wipe the steam wand", "擦拭蒸汽棒")}" />
</checklist>`;
  const slider = `<slider name="temp" label="${t("Water temperature", "水温")}" min="80" max="100" step="0.5" unit="°C" default="92.5" />`;
  const rating = `<rating name="taste" label="${t("Taste", "口感评分")}" hint="${t("Choose one to five stars", "选择 1 到 5 星")}" required />`;
  const range = `<bars mode="range" title="${t("Temperature change", "温度变化区间")}" unit="°C">
  <part label="${t("Morning", "上午")}" min="-3" max="9" sub="${t("120 readings", "采样 120 次")}" />
  <part label="${t("Afternoon", "下午")}" min="4" max="7" />
  <part label="${t("Evening", "晚间")}" min="-1" max="-1" />
</bars>`;
  const grid = `<stats layout="grid">
  <stat label="${t("Uptime", "可用率")}" value="99.98" unit="%" icon="server" badge="${t("OK", "正常")}" badge-tone="success" />
  <stat label="${t("Avg. latency", "平均延迟")}" value="128" unit="ms" icon="clock" />
  <stat label="${t("Errors", "异常")}" value="2" icon="alert" tone="bad" badge="${t("Check", "待查")}" badge-tone="warning" />
  <stat label="${t("Passing tests", "回归通过")}" value="186/186" icon="check" tone="good" />
</stats>`;
  const accordion = `<details open controls subtitle="${t("3 today", "今日 3 条")}"><summary>${t("Checks", "检查记录")}</summary>${t("All three checks finished.", "三轮检查均已完成。")}</details>
<details subtitle="${t("Weekly", "每周复核")}"><summary>${t("Maintenance", "维护安排")}</summary>${t("Review the cache hit rate next week.", "下周复核缓存命中率。")}</details>`;
  const carousel = `<carousel title="${t("Tasting notes", "风味笔记")}">
${[t("Morning blend", "晨光拼配"), t("Highland roast", "山岚深焙"), t("Citrus bloom", "橙花浅焙"), t("Midnight decaf", "午夜低因")].map((title, i) => `  <slide title="${title}" cover="${PHOTOS[i]}" source="Unsplash" subtitle="${t("Whole beans · 250 g", "整豆 · 250 克")}" rating="${[4.5, 4.8, 4.3, 4.6][i]}" value="¥${[88, 108, 96, 118][i]}" points="${t(["Mellow|Hazelnut", "Rich body|Cocoa", "Bright acidity|Orange", "Silky|Caramel"][i], ["顺滑|榛果香", "醇厚|可可香", "明亮果酸|橙子香", "柔和|焦糖香"][i])}"${i === 0 ? ` badge="${t("Light", "清爽")}" badge-tone="success"` : ""}>
    ${i === 3 ? `<button url="https://en.wikipedia.org/wiki/Decaffeination">${t("About decaf", "了解低因")}</button>` : `<button action="pick${i}">${t("Choose this", "选这款")}</button>`}
  </slide>`).join("\n")}
</carousel>`;
  const photos = (n: number) => PHOTOS.slice(0, n).map((url, i) => `![${t("Coffee study", "咖啡剪影")} ${i + 1}](${url})`).join("\n");
  const questions = `<choice name="goal" label="${t("What would you like to practice?", "你想练习什么？")}" options="${t("Reading|Speaking", "阅读|口语")}" allow-custom required />
<input name="minutes" label="${t("Minutes per day", "每日时长（分钟）")}" type="number" min="10" max="60" required />
<input name="note" type="multiline" label="${t("Anything else?", "其他要求")}" />
<button primary submit action="plan" hint="${t("Create a seven-day schedule", "提交后生成一周安排")}">${t("Make my plan", "生成计划")}</button>`;
  const study = `<flashcards title="${t("HTTP status codes", "HTTP 状态码")}">
  <flash front="${t("What does 301 mean?", "301 表示什么？")}" back="${t("Moved permanently", "资源永久迁移到新地址。")}" />
  <flash front="304" hint="${t("Think about the cache", "想想浏览器缓存")}" back="${t("Not modified", "资源未修改，可以复用缓存。")}" />
  <flash front="404" back="${t("Not found", "未找到资源。")}" />
  <flash front="503" back="${t("Service unavailable", "服务暂时不可用。")}" />
</flashcards>`;
  const live=`${slider}
<calc name="fahrenheit" value="{temp*1.8+32}"/>
<stat label="${t('Fahrenheit','华氏温度')}" value="{round(fahrenheit,1)}" unit="°F" />
<when test="{temp >= 95}"><callout tone="warning">${t('Try a coarser grind for a longer brew.','长时间浸泡时可尝试稍粗的研磨度。')}</callout></when>`;
  const curve=`<slider name="gb" label="${t('Storage','存储容量')}" min="100" max="5000" step="100" default="1000" unit="GB" />
<slider name="reads" label="${t('Monthly reads','每月读取次数')}" min="10" max="1000" step="10" default="100" unit="${t('× 10k','万次')}" />
<calc name="standard" value="{gb*0.12+reads*0.01}" />
<calc name="archive" value="{gb*0.03+reads}" />
<stats layout="grid">
  <stat label="${t('Standard','标准存储')}" value="¥{round(standard,2)}" />
  <stat label="${t('Archive','归档存储')}" value="¥{round(archive,2)}" />
</stats>
<when test="{standard >= archive}"><callout tone="success">${t('Archive saves','归档每月可省')} ¥{round(standard-archive,2)}</callout></when>
<when test="{archive > standard}"><callout tone="warning">${t('Standard saves','标准存储每月可省')} ¥{round(archive-standard,2)}</callout></when>
<trend title="${t('Monthly cost by capacity (GB)','月费用随容量变化（GB）')}" unit="¥" x="gb" from="100" to="5000" points="40">
  <series label="${t('Standard','标准存储')}" value="{standard}" />
  <series label="${t('Archive','归档存储')}" value="{archive}" />
</trend>`;
  const walkthrough=`<steps>
<step title="SYN">
**${t('Client requests a connection','客户端发起连接')}**
<item title="${t('Client','客户端')}" badge="SYN_SENT" tone="info"/>
<item title="${t('Server','服务端')}" badge="LISTEN"/>
<callout>${t('Send the initial sequence number','发送初始序号')} <badge>Seq = 1000</badge></callout>
</step>
<step title="SYN + ACK">
**${t('Server acknowledges','服务端确认请求')}**
<item title="${t('Client','客户端')}" badge="SYN_SENT" tone="info"/>
<item title="${t('Server','服务端')}" badge="SYN_RCVD" tone="warning"/>
<callout>${t('Return acknowledgment','返回确认号')} <badge tone="success">Ack = 1001</badge></callout>
</step>
<step title="ACK">
**${t('Client confirms','客户端完成确认')}**
<item title="${t('Client','客户端')}" badge="ESTABLISHED" tone="success"/>
<item title="${t('Server','服务端')}" badge="ESTABLISHED" tone="success"/>
<callout tone="success">${t('Ready to transfer data','连接建立，可以传输数据。')}</callout>
</step>
</steps>`;
  return { live,curve,walkthrough,logs, care, slider, rating, range, grid, accordion, carousel, photos, questions, study };
}
