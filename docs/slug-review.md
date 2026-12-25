# URL slugs

**Status:** approved by the owner on 2026-09-21 and written into the content
files. All 68 have one.

Decision 22 gives every dated page a URL made of its date and an English slug,
the same slug in all three languages:

```
/zh-tw/events/2025-12-11-7th-anniversary-annual-meeting/
/ja/events/2025-12-11-7th-anniversary-annual-meeting/
/en/events/2025-12-11-7th-anniversary-annual-meeting/
```

These slugs are now **frozen**. They are the public URLs. Changing one after
launch needs a redirect, so changes should happen now, not later.

## Pages waiting on an answer

_None. Every one of the 68 dated pages has a slug._

A page can be held again later: see HELD in `scripts/generate-slugs.mjs`. A
held page is served at its date alone, so a guess never reaches a public URL.

## The three people's names, answered

福和會 gave these on 2026-09-21. Recorded as decision 26 in
[`decisions.md`](decisions.md).

| Chinese | English used in the URL | Slug | Note |
|---|---|---|---|
| 李席舟 | Robert Hsi-Chou Lee | `memorial-for-elder-robert-lee` | 福和會’s own English pages call him "Elder Robert Lee", which is the form in the URL. |
| 林逸民 | Yi-Min Lin | `yi-min-lin-book-launch` | The chairman of 福和會. |
| 曾聖光 | Jonathan Tseng | `memorial-concert-for-jonathan-tseng` | **Sincyang Diway** in Amis. Both names are his. The owner chose the English one for the URL. |

A URL can hold only one form of a name, so the table is the record of the rest.

## How to read the tables

| Column | What it is |
|---|---|
| Date | The page's date. It is the first half of the URL. |
| Chinese title | The title as it is on the page. Unchanged. |
| English source | The English the slug was built from. |
| From | `en.md` - the page's own English title. `owner` - 福和會 gave us the English. `translated` - English written for this migration, because the page has no English title. `en.md (shortened)` / `en.md (reworded)` - the page has an English title, but it is a full headline, so a shorter form was used for the URL. |
| Slug | What is in the URL now. |

## The rules the slugs follow

- Lower case, only `a-z`, `0-9` and `-`.
- At most 40 characters, cut at a word, never inside one.
- No leading "the", "a" or "an".
- American spelling, following 福和會's own English titles: `defense`, `labor`.
- The name 福和會 / FRA is left out. Every event is 福和會's, so it would be in
  all 60 URLs and tell the reader nothing.
- A year is left out when it is the page's own year. The URL already starts
  with the full date.
- Two pages on the same day with the same slug: the second gets `-2`. This
  has not been needed: no two pages on one day share a slug.

## Where the English came from

| | Events | Articles |
|---|---|---|
| From `en.md` | 10 | 0 |
| Given by 福和會 | 3 | 0 |
| Translated here | 47 | 8 |
| **Total** | **60** | **8** |
| of which held empty | 0 | 0 |

## Events (60)

| Date | Chinese title | English source | From | Slug |
|---|---|---|---|---|
| 2026-10-17 | 福和會射擊練習及花蓮歷史文化之旅 | Shooting practice and Hualien tour | translated | `shooting-practice-and-hualien-tour` |
| 2026-09-12 | 「反共 2.0，21世紀重新省思：徹底清除共產主義」論壇 | Anti-communism 2.0 forum | translated | `anti-communism-2-0-forum` |
| 2026-08-08 | 「民主之盾」台日美三邊合作機制倡議，第一次政經模擬推演 | Shield of Democracy, Taiwan–Japan–U.S. Trilateral Cooperation Mechanism Initiative : First Political‑Economic Simulation | en.md (shortened) | `shield-of-democracy-simulation` |
| 2026-05-02 | 數位平台反詐欺治理國是論壇 | Digital platform anti-fraud forum | translated | `digital-platform-anti-fraud-forum` |
| 2026-04-18 | 「走向文明或退回野蠻？台灣的抉擇」曹興誠講座 | Robert Tsao lecture | translated | `robert-tsao-lecture` |
| 2026-04-11 | 「民主之盾：第一島鏈全社會韌性合作」論壇 | Shield of Democracy forum | translated | `shield-of-democracy-forum` |
| 2026-04-11 | 福和會2026民防聯合演訓 | Civil defense joint exercise | translated | `civil-defense-joint-exercise` |
| 2026-02-05 | 「面對應對突發災難的民間韌性：台灣民防架構探討」論壇 | Civil resilience forum | translated | `civil-resilience-forum` |
| 2026-01-17 | 福和會左右大論壇 第三場 | Left-Right Forum, third session | translated | `left-right-forum-third-session` |
| 2025-12-11 | 福和會七週年年會 | 7th anniversary annual meeting | translated | `7th-anniversary-annual-meeting` |
| 2025-10-18 | 福和會左右大論壇 第二場 | FRA Hosts Second “Left-Right Forum.” | en.md (reworded) | `left-right-forum-second-session` |
| 2025-10-18 | 愛、信念、勇氣──查理柯克紀念會 | The FRA Holds “Love, Faith, Courage” Memorial for Charlie Kirk– Calls Echo Across Society to Defend Freedom and Faith | en.md (shortened) | `charlie-kirk-memorial` |
| 2025-09-27 | 福和會2025民防論壇 | Civil defense forum | translated | `civil-defense-forum` |
| 2025-09-21 | 西門町悼念查理柯克 | Charlie Kirk vigil in Ximending | translated | `charlie-kirk-vigil-in-ximending` |
| 2025-08-16 | 福和會左右大論壇 第一場 | Left-Right Forum, first session | translated | `left-right-forum-first-session` |
| 2025-08-07 | 福和會航太參訪 | Aerospace industry visit | translated | `aerospace-industry-visit` |
| 2025-04-26 | 福和會2025民防聯合演訓 | FRA 2025 Civil Defense Joint Exercise | en.md | `civil-defense-joint-exercise` |
| 2025-01-06 | 福和會「邁向世界永久和平：美台的共同使命」論壇 | “Towards Permanent World Peace: The Shared Mission of the US and Taiwan”forum | en.md (shortened) | `towards-permanent-world-peace-forum` |
| 2024-12-21 | 福和會2024食品安全論壇 | Food safety forum | translated | `food-safety-forum` |
| 2024-09-07 | 福和會2024能源暨零碳論壇 | Energy and net zero forum | translated | `energy-and-net-zero-forum` |
| 2024-07-12 | 福和會協辦並參與日本戰略研究論壇第四屆「台灣海峽危機政策模擬」兵棋推演 | Taiwan Strait crisis tabletop exercise | translated | `taiwan-strait-crisis-tabletop-exercise` |
| 2024-06-06 | 福和會中台灣冠軍產業參訪 | Central Taiwan champions visit | translated | `central-taiwan-champions-visit` |
| 2024-05-21 | 福和會「寸步不讓」龐培歐演講暨新書座談 | Pompeo Never Give an Inch lecture | translated | `pompeo-never-give-an-inch-lecture` |
| 2024-04-13 | 美國台灣關係法45週年福和會論壇──邁向台美關係新里程碑 | Taiwan Relations Act 45th anniversary forum | translated | `taiwan-relations-act-45th-anniversary` |
| 2024-02-01 | 捍衛台灣戰士推廣計畫座談會‧學者組 | Defend Taiwan warriors forum, scholars | translated | `defend-taiwan-warriors-forum-scholars` |
| 2023-10-28 | 福和會2023全民國防論壇 | All-out defense forum | translated | `all-out-defense-forum` |
| 2023-08-24 | 福和會2023訪日 | Visit to Japan | translated | `visit-to-japan` |
| 2023-08-10 | 福和會生醫無人機參訪 | Biomedical and drone industry visit | translated | `biomedical-and-drone-industry-visit` |
| 2023-08-01 | 林逸民理事長新書發表會 | Yi-Min Lin book launch | owner | `yi-min-lin-book-launch` |
| 2023-07-01 | 福和會2023國安論壇 | National security forum | translated | `national-security-forum` |
| 2023-04-13 | 福和會能源戰略參訪 | FRA Strategic Energy Industry Tour | en.md (reworded) | `energy-strategy-visit` |
| 2023-04-08 | 福和會2023勞動力國是論壇 | Labor force forum | translated | `labor-force-forum` |
| 2022-12-25 | 福和會共同主辦埔里紙教堂追思曾聖光祈禱音樂會 | Memorial concert for Jonathan Tseng | owner | `memorial-concert-for-jonathan-tseng` |
| 2022-10-22 | 福和會2022勞動力國是論壇 | Labor force forum | translated | `labor-force-forum` |
| 2022-08-20 | 福和會參與共同主辦「台灣摯友日本前首相安倍晉三慈善追思音樂會」 | Memorial concert for Shinzo Abe | translated | `memorial-concert-for-shinzo-abe` |
| 2022-03-02 | 福和會歡迎美國前國務卿龐培歐訪台 | FRA Welcomed Former US Secretary of State Pompeo Visiting Taiwan | en.md (shortened) | `pompeo-visits-taiwan` |
| 2022-01-27 | 日本疫情復燃，福和會承辦捐贈日本100台血氧計 | Oximeters donated to Japan | translated | `oximeters-donated-to-japan` |
| 2022-01-15 | 福和會2022青年國安論壇 | FRA 2022 Youth National Security Forum | en.md (earlier title) | `youth-national-security-confluence` |
| 2021-06-25 | 福和會捐贈日本40萬片口罩回報日本贈台灣疫苗 | Masks donated to Japan | translated | `masks-donated-to-japan` |
| 2021-06-13 | 福和會參與在產經新聞登報感謝日本贈台灣疫苗 | Sankei Shimbun vaccine thank you advert | translated | `sankei-shimbun-vaccine-thank-you-advert` |
| 2021-04-25 | 福和會2021健保國是論壇 | National health insurance forum | translated | `national-health-insurance-forum` |
| 2021-03-27 | 福和會台南文化巡禮二日遊 | Tainan culture tour | translated | `tainan-culture-tour` |
| 2021-02-19 | 「救救無尾熊，澳洲紅酒喝起來」聲援澳洲活動 | Save the koalas, drink Australian wine | translated | `save-the-koalas-drink-australian-wine` |
| 2021-02-08 | 福和會捐贈北海道20萬片口罩支持日本抗疫 | Masks donated to Hokkaido | translated | `masks-donated-to-hokkaido` |
| 2021-01-05 | 「潔車自愛．擦亮台灣」彰化起跑 | Clean cars polish Taiwan, Changhua launch | translated | `clean-cars-polish-taiwan-changhua-launch` |
| 2020-12-19 | 福和會2020年度慶祝晚會 | Annual celebration dinner | translated | `annual-celebration-dinner` |
| 2020-11-21 | 福和會參訪台灣晉陞太空科技公司 | TiSPACE visit | translated | `tispace-visit` |
| 2020-10-29 | 福和會追思倡議發起人李席舟長老 | Elder Robert Lee, the founder of the FRA Memorial Initiative | owner | `memorial-for-elder-robert-lee` |
| 2020-10-03 | 福和會2020健保國是論壇 | National health insurance forum | translated | `national-health-insurance-forum` |
| 2020-08-13 | 福和會追悼李前總統登輝先生 | Memorial for President Lee Teng-hui | translated | `memorial-for-president-lee-teng-hui` |
| 2020-07-11 | 福和會中彰產業參訪一日遊 | Taichung and Changhua industry visit | translated | `taichung-and-changhua-industry-visit` |
| 2020-04-28 | 福和會捐贈防護衣及防護面罩助日本防疫 | Protective gear donated to Japan | translated | `protective-gear-donated-to-japan` |
| 2019-12-14 | 福和會「強化日本與台灣策略夥伴關係」國際論壇 | Japan Taiwan partnership forum | translated | `japan-taiwan-partnership-forum` |
| 2019-10-27 | 福和會10月憲政研討會 | Constitutional seminar | translated | `constitutional-seminar` |
| 2019-10-27 | 福和會慶祝晚宴 | Celebration banquet | translated | `celebration-banquet` |
| 2019-08-31 | 日本保守政治行動大會J-CPAC 2019 | J-CPAC 2019 | en.md | `j-cpac` |
| 2019-08-22 | 怪怪貿易有限公司參訪 | G and G Armament visit | translated | `g-and-g-armament-visit` |
| 2019-03-17 | 「迷失的台灣財經政策」座談會 | Taiwan's lost economic policy forum | translated | `taiwans-lost-economic-policy-forum` |
| 2019-02-27 | 美國保守政治行動大會CPAC 2019 | CPAC 2019 | en.md | `cpac` |
| 2018-12-10 | 福和會宣布成立記者會 | Founding press conference | translated | `founding-press-conference` |

## Articles (8)

| Date | Chinese title | English source | From | Slug |
|---|---|---|---|---|
| 2021-03-09 | 環保法利賽人 | Environmental Pharisees | translated | `environmental-pharisees` |
| 2021-01-21 | 美國國策不因政權交接有根本變動，斷章取義見縫插針只是貽笑大方 | US policy unchanged | translated | `us-policy-unchanged` |
| 2021-01-14 | 美國國務院取消美台交往限制，不會是曇花一現 | State Department lifts contact limits | translated | `state-department-lifts-contact-limits` |
| 2021-01-06 | 美國重大法案連續挺台抗中，台灣應堅定立場勿再觀望搖擺 | US laws back Taiwan against China | translated | `us-laws-back-taiwan-against-china` |
| 2020-12-29 | 美國國會支持駐美代表處正名，台灣應團結呼應美國友人善意 | US Congress backs office renaming | translated | `us-congress-backs-office-renaming` |
| 2020-12-07 | 逞口舌之快無法得民心，政院應誠心向人民說明昨非今是 | Cabinet should explain itself | translated | `cabinet-should-explain-itself` |
| 2020-11-17 | 台灣不是中國的一部分，不應又退回「中華民國」空殼 | Taiwan is not part of China | translated | `taiwan-is-not-part-of-china` |
| 2020-11-10 | 變動時代更不能自斷外貿與盟友，執政者應謙卑坦然面對昨非今是 | Do not cut off trade and allies | translated | `do-not-cut-off-trade-and-allies` |

## Slugs that repeat on a different date

These are fine: the date is part of the URL, so the two pages still have
different addresses. They are listed only so you can rename one if you would
rather they read differently.

- `national-health-insurance-forum` - 2020-10-03, 2021-04-25
- `labor-force-forum` - 2022-10-22, 2023-04-08
- `civil-defense-joint-exercise` - 2025-04-26, 2026-04-11

---

_Written by `scripts/generate-slugs.mjs`. Run it with `--write` to put the
slugs back into the content files; run it without to rebuild this file alone._
