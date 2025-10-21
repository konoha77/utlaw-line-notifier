const URL = "https://www.j.u-tokyo.ac.jp/undergraduate/students/news/";

function checkNotices() {
  const html = UrlFetchApp.fetch(URL).getContentText("UTF-8");
  const notices = parseNotices(html);

  // 既存のお知らせのリストは PropertiesService に格納している
  const props = PropertiesService.getScriptProperties();
  const oldJson = props.getProperty("notices");
  const old = JSON.parse(oldJson);
  // お知らせごとにユニークなキーを用いて新規情報の有無を確認
  const oldKeys = old ? old.map(n => n.key): [];
  const newNotices = notices.filter(n => !oldKeys.includes(n.key));

  if (newNotices.length > 0) {
    let message = "📢 新しいお知らせがあります！\n";
    newNotices.forEach(n => {
      message += `\n📅 ${n.date}\n${n.title}\n${n.link}\n`;
    });
    sendLineNotify(message);
    Logger.log(message);
  } else {
    Logger.log('新しいお知らせを検知しませんでした。');
  }

  //更新したリストを PropertiesService に格納
  props.setProperty("notices", JSON.stringify(notices));
  
}

function parseNotices(html) {
  const notices = [];
  // .article_list_item のクラスを有する <div> 要素
  const liRegex = /<div[^>]*class=["']article_list_item["'][^>]*>([\s\S]*?)<\/div>/g;
  let liMatch;
  while ((liMatch = liRegex.exec(html)) !== null) {
    const liHtml = liMatch[1];

    if (liHtml == '現在、新しいお知らせはありません。') {
      continue;
    }

    // 新規情報の掲載日を取得
    const dateMatch = liHtml.match(/<dt[^>]*>(\d{4}\/\d{1,2}\/\d{1,2})<\/dt>/);
    let date = dateMatch ? dateMatch[1] : "日付不明";

    // <dd> 要素内のテキスト（＝タイトル）を取得
    const ddMatch = liHtml.match(/<dd[^>]*>([\s\S]*?)<\/dd>/);
    let title = ddMatch ? ddMatch[1].replace(/<[^>]*>/g, "").trim() : "タイトル不明";
    // 新規情報には NEW がつくので、それを削除
    title = title.replace(/[ 　]*NEW\s*$/i, "");

    // リンクを取得
    const aMatch = liHtml.match(/<a[^>]*href=["']([^"']+)["'][^>]*>/);
    let link = aMatch ? aMatch[1] : "";
    // 相対リンクを絶対リンクに修正
    if (link && link.indexOf("http") !== 0) {
      const base = "https://www.j.u-tokyo.ac.jp";
      link = base + (link.startsWith("/") ? link : ("/" + link));
    }
    
    // 掲載日とタイトルでユニークなキーを生成
    const key = date + "|" + title;
    
    notices.push({
      key: key,
      date: date,
      title: title,
      link: link || ""
    });
  }

  return notices;
  
}

function sendLineNotify(message) {
  // ACCESS_TOKEN は PropertiesService に格納している
  const ACCESS_TOKEN = PropertiesService.getScriptProperties().getProperty('LINE_ACCESS_TOKEN');

  const options = {
    "method": "post",
    "headers": {
      "Authorization": "Bearer " + ACCESS_TOKEN,
      "Content-Type": "application/json"
    },
    "payload": JSON.stringify({
      "messages": [{
        "type": "text",
        "text": message
      }]
    })
  };
  
  try {
    UrlFetchApp.fetch("https://api.line.me/v2/bot/message/broadcast", options);
  } catch(e) {
    Logger.log(e);
  }
  
}
