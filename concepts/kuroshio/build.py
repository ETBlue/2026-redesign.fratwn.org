#!/usr/bin/env python3
"""把 src/pages/*.html 套上共用的 head / header / footer，輸出到專案根目錄。

用法：python3 build.py
每個頁面檔第一行是設定：<!-- title | description | 目前導覽 key | header 主題(dark/light) | 額外 script -->
"""
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).parent
SRC = ROOT / "src" / "pages"

NAV = [
    ("stance", "stance.html", "主張"),
    ("work", "work.html", "行動"),
    ("views", "views.html", "觀點"),
    ("about", "about.html", "關於"),
]

LOGO = "assets/fra-mark.svg"


def mark(uid: str) -> str:
    """福和會的「黑潮」徽記：深海圓盤上三道洋流北上轉東北，浮標黃點是台北。

    與 assets/fra-mark.svg 同一個圖形。顏色用 CSS 變數，深色與淺色 header 都適用。
    uid 讓同頁的 header 與 footer 各有自己的 clipPath id。
    """
    return f"""<svg class="brand-mark" viewBox="0 0 48 48" width="40" height="40" aria-hidden="true" focusable="false">
        <defs><clipPath id="fm-{uid}"><circle cx="24" cy="24" r="21.5"/></clipPath></defs>
        <circle cx="24" cy="24" r="23" fill="var(--ink)" stroke="currentColor" stroke-opacity=".55" stroke-width="1.2"/>
        <g clip-path="url(#fm-{uid})" fill="none" stroke="var(--teal-lite)" stroke-linecap="round">
          <path d="M13 52C14 35 19 25 50 7" stroke-width="3.2"/>
          <path d="M19.5 52C20.5 37 25.5 29 52 14.5" stroke-width="2.1" stroke-opacity=".72"/>
          <path d="M26 52C27 39 32 33 54 22.5" stroke-width="1.4" stroke-opacity=".45"/>
        </g>
        <circle cx="13" cy="15.5" r="6" fill="none" stroke="var(--buoy)" stroke-opacity=".5" stroke-width="1.2"/>
        <circle cx="13" cy="15.5" r="2.8" fill="var(--buoy)"/>
      </svg>"""
FONT_CSS = "https://fonts.googleapis.com/css2"


def font_links() -> str:
    """中文字型只請求網站實際用到的字。

    Google Fonts 的 text= 參數太長會失效，所以每 250 字切一批；
    同一個 font-family 的多個 @font-face 會由瀏覽器依 unicode-range 合併。
    以 media=print 非同步載入，先用系統字顯示，不擋第一次繪製。
    """
    sources = list(SRC.glob("*.html")) + [ROOT / "build.py", *(ROOT / "assets" / "js").glob("*.js")]
    chars = sorted({c for f in sources for c in f.read_text(encoding="utf-8") if ord(c) > 0x2000})
    text = "".join(chars)
    urls = [f"{FONT_CSS}?family=Archivo:wdth,wght@100..125,500..800&display=swap"]
    for i in range(0, len(text), 250):
        chunk = quote(text[i:i + 250] + "0123456789")
        urls.append(f"{FONT_CSS}?family=Chiron+Sung+HK:wght@700..900&display=swap&text={chunk}")
        urls.append(f"{FONT_CSS}?family=Noto+Sans+TC:wght@400..700&display=swap&text={chunk}")
    tags = "".join(f'<link rel="stylesheet" href="{u}" media="print" onload="this.media=\'all\'">\n' for u in urls)
    return tags + "<noscript>" + "".join(f'<link rel="stylesheet" href="{u}">' for u in urls) + "</noscript>\n"


def head(title: str, desc: str, lang: str = "zh") -> str:
    L = LANGS[lang]
    full = "福和會 FRA Taiwan" if title in ("首頁", "Home", "ホーム") else f"{title}｜福和會 FRA Taiwan"
    return f"""<!DOCTYPE html>
<html lang="{L['html']}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{full}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#0b2c3d">
<meta property="og:title" content="{full}">
<meta property="og:description" content="{desc}">
<meta property="og:type" content="website">
<meta property="og:image" content="images/2026080809_01-1200.webp">
<link rel="icon" href="{LOGO}" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
{font_links()}<link rel="stylesheet" href="assets/css/site.css">
</head>
<body>
<a class="skip" href="#main">{L['skip']}</a>
"""


LANGS = {
    "zh": {
        "html": "zh-Hant-TW", "skip": "跳到主要內容", "nav_label": "主要導覽", "menu": "選單",
        "nav": NAV, "cta": ("support.html", "支持福和會"), "home": "index.html",
        "about": "社團法人福和會，2018 年 12 月於台北成立。成員來自醫療、企業、學術與外交等領域。",
        "site": "網站", "site_links": [("stance.html", "我們的主張"), ("work.html", "活動紀錄"), ("views.html", "福和觀點"), ("about.html", "理監事與大事紀"), ("support.html", "捐款與入會")],
        "contact": "聯絡", "addr": "105403 台北市松山區<br>南京東路三段 346 號 3 樓", "tel": "(02) 2716-6180",
        "other": "語言", "note": "網站改版提案・照片取自福和會活動紀錄",
    },
    "en": {
        "html": "en", "skip": "Skip to content", "nav_label": "Main", "menu": "Menu",
        "nav": [("work", "#work", "What we do"), ("latest", "#latest", "Latest"), ("support", "#support", "Support")],
        "cta": ("#support", "Support FRA"), "home": "en.html",
        "about": "Formosa Republican Association, a civic association founded in Taipei in December 2018. Most members are doctors, founders and academics.",
        "site": "Pages", "site_links": [("#work", "What we do"), ("#latest", "Latest"), ("#support", "Support us"), ("index.html", "Full site (Taiwanese Mandarin)")],
        "contact": "Contact", "addr": "3F, No. 346, Sec. 3, Nanjing E. Rd.,<br>Songshan Dist., Taipei 105403, Taiwan", "tel": "+886 2 2716 6180",
        "other": "Languages", "note": "Redesign proposal · Photos from FRA events",
    },
    "ja": {
        "html": "ja", "skip": "本文へ移動", "nav_label": "メイン", "menu": "メニュー",
        "nav": [("work", "#work", "活動内容"), ("latest", "#latest", "最近の活動"), ("support", "#support", "支援する")],
        "cta": ("#support", "福和会を支援"), "home": "ja.html",
        "about": "社団法人福和会は 2018 年 12 月に台北で設立された市民団体です。会員の多くは医師、起業家、研究者です。",
        "site": "ページ", "site_links": [("#work", "活動内容"), ("#latest", "最近の活動"), ("#support", "支援する"), ("index.html", "台湾華語版サイト")],
        "contact": "連絡先", "addr": "〒105403 台北市松山区<br>南京東路三段 346 号 3 階", "tel": "+886-2-2716-6180",
        "other": "言語", "note": "サイトリニューアル案・写真は福和会の活動記録より",
    },
}
LANG_SWITCH = [("zh", "index.html", "zh-Hant", "中文", "中文"), ("en", "en.html", "en", "EN", "English"), ("ja", "ja.html", "ja", "日本語", "日本語")]


def header(active: str, theme: str, lang: str) -> str:
    L = LANGS[lang]
    current = ' aria-current="page"'
    links = "".join(
        f'<a href="{href}"{current if key == active else ""}>{label}</a>'
        for key, href, label in L["nav"]
    )
    switch = "".join(
        f'<a href="{href}" lang="{code}"{" aria-current=\"true\"" if k == lang else ""}>'
        + (f'<span class="l-long">{name}</span><span class="l-short" aria-hidden="true">{short}</span>' if short != name else name)
        + '</a>'
        for k, href, code, short, name in LANG_SWITCH
    )
    light = " is-light" if theme == "light" else ""
    return f"""<header class="site-head{light}">
  <div class="wrap head-row">
    <a class="brand" href="{L['home']}" aria-label="福和會 FRA Taiwan">
      {mark("h")}
      <span class="brand-text"><span class="brand-name" lang="zh-Hant">福和會</span><span class="brand-en">FRA Taiwan</span></span>
    </a>
    <nav class="nav" id="nav" aria-label="{L['nav_label']}">{links}</nav>
    <div class="lang" role="group" aria-label="{L['other']}">{switch}</div>
    <a class="btn btn--buoy head-cta" href="{L['cta'][0]}">{L['cta'][1]}</a>
    <button class="menu-btn" type="button" aria-expanded="false" aria-controls="nav"><span>{L['menu']}</span></button>
  </div>
</header>
"""


def footer(lang: str) -> str:
    L = LANGS[lang]
    site = "".join(f'<li><a href="{h}">{t}</a></li>' for h, t in L["site_links"])
    langs = "".join(
        f'<li><a href="{h}" lang="{c}"{" aria-current=\"true\"" if k == lang else ""}>{name}</a></li>'
        for k, h, c, _, name in LANG_SWITCH
    )
    return f"""<footer class="site-foot">
  <div class="wrap">
    <div class="foot-grid">
      <div class="foot-brand">
        <div class="foot-mark">{mark("f")}<span class="brand-text"><span class="brand-name" lang="zh-Hant">福和會</span><span class="brand-en">FRA Taiwan</span></span></div>
        <p>{L['about']}</p>
      </div>
      <div>
        <h2 class="foot-h">{L['site']}</h2>
        <ul>{site}</ul>
      </div>
      <div>
        <h2 class="foot-h">{L['contact']}</h2>
        <ul>
          <li><a href="tel:+886227166180" class="num">{L['tel']}</a></li>
          <li><a href="mailto:fratwn2018@gmail.com">fratwn2018@gmail.com</a></li>
          <li>{L['addr']}</li>
        </ul>
      </div>
      <div>
        <h2 class="foot-h">{L['other']}</h2>
        <ul>{langs}</ul>
      </div>
    </div>
    <div class="foot-base">
      <span>© 2018–2026 社團法人福和會 Formosa Republican Association</span>
      <span>{L['note']}</span>
    </div>
  </div>
</footer>
<script src="assets/js/data.js"></script>
<script src="assets/js/site.js"></script>
"""


def build() -> None:
    for page in sorted(SRC.glob("*.html")):
        raw = page.read_text(encoding="utf-8")
        first, body = raw.split("\n", 1)
        meta = [p.strip() for p in first.strip()[4:-3].split("|")]
        title, desc, active, theme = meta[:4]
        extra = meta[4] if len(meta) > 4 and meta[4] else ""
        lang = meta[5] if len(meta) > 5 and meta[5] else "zh"
        scripts = "".join(f'<script src="assets/js/{s.strip()}"></script>\n' for s in extra.split(",") if s.strip())
        html = head(title, desc, lang) + header(active, theme, lang) + body + footer(lang) + scripts + "</body>\n</html>\n"
        (ROOT / page.name).write_text(html, encoding="utf-8")
        print("built", page.name)


if __name__ == "__main__":
    build()
