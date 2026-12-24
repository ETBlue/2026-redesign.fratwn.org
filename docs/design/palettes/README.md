# 網站配色方案（三選一）

> 網站現在使用青綠（teal）配色。另外兩套配色留在這裡作為紀錄。
> 預覽網址的切換功能已經移除，下面的預覽網址和 `shoot.mjs` 不再有作用。

圓桌設計有三套配色。版面、字體、內容都相同，只有顏色不同。
福和會的標誌（地球、台灣、FRA）是註冊商標，三套配色都原樣使用，不做任何更動。

## 字體

三套配色使用同一組字體：標語、標題、使命和六點保守價值是襯線字體（明體），內文和選單是黑體。
字體的說明與字體檔大小，請看 [`docs/design/type/`](../type/README.md)。

## 主色：福和會的標準青綠色

三套配色的主色，都是福和會的標準青綠色。這個顏色有兩個來源：

| 來源 | 色碼 |
|---|---|
| 舊網站的頁首（`darkcyan`） | `#008b8b` |
| 標語橫幅（`FRAslogan.svg`） | `#00a89c`、`#129f94` |

- **圓桌的桌面**直接使用這兩個色碼（後方 `#008b8b`，前方 `#00a89c`）。
- **標題帶、頁尾、主要按鈕**上面有白色小字。白字放在上面兩個色碼上，對比不足
  （分別是 4.1:1 和 3.0:1，標準是 4.5:1）。所以這些地方用同一個色相、稍微深一點的青綠色，
  深到白字剛好符合標準為止。

## 怎麼在網站上預覽

打開下面任一個網址，整個網站就會換成那一套配色。
在同一個瀏覽器分頁裡點到其他頁面，配色會維持不變。關掉分頁就恢復原狀。

| 方案 | 預覽網址 |
|---|---|
| 青綠 teal | https://etblue.github.io/2026-redesign.fratwn.org/zh-tw/?palette=teal |
| 暖銅 warm | https://etblue.github.io/2026-redesign.fratwn.org/zh-tw/?palette=warm |
| 初版 classic | https://etblue.github.io/2026-redesign.fratwn.org/zh-tw/?palette=classic |

沒有加 `?palette=` 的時候，網站顯示青綠。

## 三套配色

### 青綠 teal

- **特色：** 冷色、簡潔。頁面是帶一點青色的淺灰，讓青綠色最顯眼。座位是銀灰色，桌上的台灣是白色。
- **主要顏色：**

| 用途 | 色碼 |
|---|---|
| 標題帶、頁尾、主要按鈕 | `#007b78`、`#008482` |
| 連結 | `#006664` |
| 頁面底色 | `#ecf1f1` |
| 內文 | `#0e2627` |
| 圓桌上的北回歸線 | `#ffffff` |

### 暖銅 warm

- **特色：** 「橋樑」設計方向的象牙白頁面與黃銅色。座位、桌上的台灣和線條是黃銅色。
- **主要顏色：**

| 用途 | 色碼 |
|---|---|
| 標題帶、頁尾、主要按鈕 | `#007a71`、`#00847a` |
| 連結 | `#00635c` |
| 頁面底色 | `#f3efe4` |
| 內文 | `#121c2e` |
| 黃銅（座位、圓桌上的線條） | `#c9a862`、`#ecd28e` |
| 黃銅小字 | `#6f5318` |
| 圓桌上的北回歸線 | `#f8e6ae` |

### 初版 classic

- **特色：** 新網站第一個版本的紙白 `#faf9f6`、墨黑 `#12161c`、磚紅 `#8c2f24`。
  座位是墨黑色，桌上的台灣是紙白色。磚紅只用在連結。金色 `#c9b458` 只用在細線。
- **主要顏色：**

| 用途 | 色碼 |
|---|---|
| 標題帶、頁尾、主要按鈕 | `#007a7a`、`#008484` |
| 連結 | `#8c2f24` |
| 頁面底色 | `#f3f1eb` |
| 頁首、卡片底色 | `#faf9f6` |
| 內文 | `#12161c` |
| 圓桌上的線條 | `#e6d68e` |
| 圓桌上的北回歸線 | `#f3e6a6` |

三套配色的文字與底色對比，都符合 WCAG AA 標準。

## 對照圖

| 檔案 | 內容 |
|---|---|
| [`compare-home.png`](compare-home.png) | 首頁上方、國際夥伴交流、頁尾 |
| [`compare-inner.png`](compare-inner.png) | 關於本會、福和會成員頁、十分鐘知天下的一天 |
| [`compare-phone.png`](compare-phone.png) | 手機上的首頁 |

![首頁對照](compare-home.png)

![內頁對照](compare-inner.png)

![手機對照](compare-phone.png)

## 各畫面截圖

每套配色各有七張，檔名是 `<方案>-<畫面>.webp`：

| 畫面 | 寬度 | teal | warm | classic |
|---|---|---|---|---|
| 首頁上方 | 1440 px | [teal-home](teal-home.webp) | [warm-home](warm-home.webp) | [classic-home](classic-home.webp) |
| 國際夥伴交流 | 1440 px | [teal-alliance](teal-alliance.webp) | [warm-alliance](warm-alliance.webp) | [classic-alliance](classic-alliance.webp) |
| 關於本會上方 | 1440 px | [teal-about](teal-about.webp) | [warm-about](warm-about.webp) | [classic-about](classic-about.webp) |
| 福和會成員頁上方 | 1440 px | [teal-members](teal-members.webp) | [warm-members](warm-members.webp) | [classic-members](classic-members.webp) |
| 十分鐘知天下的一天，上方 | 1440 px | [teal-day](teal-day.webp) | [warm-day](warm-day.webp) | [classic-day](classic-day.webp) |
| 頁尾 | 1440 px | [teal-footer](teal-footer.webp) | [warm-footer](warm-footer.webp) | [classic-footer](classic-footer.webp) |
| 手機首頁上方 | 390 px | [teal-home-phone](teal-home-phone.webp) | [warm-home-phone](warm-home-phone.webp) | [classic-home-phone](classic-home-phone.webp) |

截圖是 2026-12-23 的網站：襯線標題字體、圓桌外圈與座位落在桌子的底面上、關於本會各頁上方沒有標語區塊，改為桌面色的橫帶；區塊標題前面是一條短線，沒有座位圖示。

截圖由 `shoot.mjs` 產生：先執行 `npm run build`，再執行 `node docs/design/palettes/shoot.mjs`。
