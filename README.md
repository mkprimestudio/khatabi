<div align="center">

# خطابي · Khatabi

**Official letters and government paperwork for Saudi Arabia, in Arabic, offline.**

[![Live](https://img.shields.io/badge/live-khatabi--sa.pages.dev-102b25?style=flat-square)](https://khatabi-sa.pages.dev)
[![License](https://img.shields.io/badge/license-MIT-102b25?style=flat-square)](LICENSE)

<img src="docs/home.png" width="240" alt="Khatabi home screen"> <img src="docs/template.png" width="240" alt="Filling a letter template"> <img src="docs/guides.png" width="240" alt="Guide to government transactions">

</div>

Khatabi is a small Arabic app for the paperwork side of life in Saudi Arabia: fill in a ready letter, print it or save it as a PDF, and read what a government transaction actually needs before you start it.

Everything runs on the device. There is no server, no account, no tracking and no upload.

## What is inside

- **49 letter templates** in 9 sections (jobs, sponsorship, complaints, official requests, contracts, undertakings, powers of attorney, bank letters, personal letters). Fill the fields, then export A4 PDF or print.
- **A guide to 20 government transactions**, each with a link to the official page it was summarised from.
- **End-of-service calculator** following Saudi Labour Law articles 84 to 87, with the working shown step by step.
- **Arabic search** that ignores hamza and diacritic differences, so "اجازه" finds "إجازة".
- **Favourites and drafts** saved in the browser.

## Run it

It is a static site, no build step:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

The service worker caches the app for offline use. On a host, serve `privacy` and `privacy-en` as they are named; both are plain HTML files without an extension.

## How it is built

Plain HTML, CSS and JavaScript, no framework. PDF output uses jsPDF, the print layout uses html2canvas, the font is IBM Plex Sans Arabic. The app state lives in `localStorage`, so nothing leaves the device.

- `app.js` holds the interface and the PDF export.
- `data-templates.js`, `data-templates2.js`, `data-templates3.js` hold the letter templates.
- `data-guides.js` holds the transaction guide and the source links.

## The Android app

The Google Play build (`tech.mkprime.awraqi`) is a thin WebView shell around these same files. That wrapper is not part of this repository.

## About the content

Khatabi is not affiliated with, endorsed by, or connected to any government body. The transaction guide summarises public official pages and links each entry to its source; where a detail could not be confirmed on an official page it is marked as such instead of being filled in.

## Licence

MIT, see [LICENSE](LICENSE). Third-party notices are in [LICENSES.md](LICENSES.md).

---

## بالعربي

خطابي تطبيق عربي للنماذج الرسمية والمعاملات الحكومية في السعودية. تختار النموذج، تدخل بياناتك، وتصدّر خطابك PDF أو تطبعه. وفيه دليل لـ20 معاملة حكومية بروابط مصادرها الرسمية، وحاسبة مكافأة نهاية الخدمة على مواد نظام العمل السعودي 84 إلى 87.

كل شيء يعمل على جهازك: لا سيرفر، ولا حساب، ولا رفع لأي بيانات.

- الموقع: https://khatabi-sa.pages.dev
- الكود: HTML وCSS وJavaScript بدون أي framework، وبدون خطوة بناء.
- التشغيل: `python3 -m http.server 8000` ثم افتح المتصفح.

خطابي تطبيق مستقل وليس تابعاً لأي جهة حكومية ولا يمثلها.
