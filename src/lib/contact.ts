// src/lib/contact.ts
//
// The contact block and the donation account, as the legacy footers print
// them. The footer (src/components/SiteFooter.astro) and the home page's
// support block both read them from here, so the two can never disagree.
// The reasons behind each value are in the footer's header comment.
import type { Locale } from './locale';

/** Row labels, from each locale's own legacy footer. */
export const LABEL: Record<Locale, { tel: string; mail: string; address: string; account: string }> = {
  'zh-tw': { tel: '聯絡電話', mail: '服務信箱', address: '聯絡地址', account: '捐款帳號' },
  ja: { tel: '電話番号', mail: 'メール', address: 'アドレス', account: '寄付口座' },
  en: { tel: 'Tel', mail: 'e-mail', address: 'Address', account: 'Account' },
};

/**
 * The phone as it is printed, per locale, and the one form `tel:` needs.
 * legacy/index.html prints the domestic form and the other two the
 * international one; the link is international in all three, because a `tel:`
 * href with a leading 0 does not dial from abroad.
 */
export const PHONE: Record<Locale, string> = {
  'zh-tw': '(02) 2716-6180',
  ja: '+886-2-2716-6180',
  en: '+886-2-2716-6180',
};
export const PHONE_HREF = '+886227166180';

/** The organisation's own published address, lower-case f, as the old footer writes it. */
export const EMAIL = 'fratwn2018@gmail.com';

/** The postal address. The Chinese one is the fallback; see the note above. */
export const ADDRESS_ZH = '105403 台北市南京東路三段346號3樓';
export const ADDRESS: Record<Locale, { text: string; chinese: boolean }> = {
  'zh-tw': { text: ADDRESS_ZH, chinese: true },
  ja: { text: ADDRESS_ZH, chinese: true },
  en: {
    text: '3F, No. 346, Sec 3, Nanjing E. Rd., Songshan Dist., Taipei City 105, Taiwan',
    chinese: false,
  },
};

/** The bank, the branch, the institution code and the account number. */
export const ACCOUNT: Record<Locale, { text: string; chinese: boolean }> = {
  'zh-tw': { text: '台灣企銀南京東路分行 金融機構代碼 050-0902　帳號 090-12-095195', chinese: true },
  ja: { text: '台湾企業銀行南京東路支店 050-0902 090-12-095195', chinese: false },
  en: { text: 'Taiwan Business Bank Nan King East Road Branch 050-0902 090-12-095195', chinese: false },
};

/** Whose account it is. The registered name is Chinese in all three locales. */
export const HOLDER = '社團法人福和會';

