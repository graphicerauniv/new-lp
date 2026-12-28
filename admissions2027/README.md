# Admissions 2027–28 landing page (`/lp/admissions2027/`)

General admissions page in the visit-page design. **Do not edit `index.html` or `thankyou.html` by hand**:
they are generated. Change the data and rebuild:

```
node _build/build.js admissions2027
```

| What | Where |
|---|---|
| LeadSpan widget settings and tracking tags | `_build/pages.json` → `admissions2027` |
| Hero heading and intro text | `_build/v2/content.json` → `admissions2027` |
| FAQs | `_build/v2/faqs.json` → `admissions2027` |
| Card and page styles | `_build/v2/lp-additions.css` (built into `/lp/assets/v2/css/style.css`) |

## LeadSpan enquiry form

The hero card (`#apply`) embeds the institution-wide `admission-2027` widget for Graphic Era.
It uses the MBA and law form theme, including the “Start your enquiry” heading, counsellor callback
message and “Submit” button. LeadSpan supplies the institution-wide programme choices.

## Thank-you page

After LeadSpan confirms a submission, the shared theme opens the URL in `data-redirect-url`,
carrying over the landing page's query string for campaign tracking.

## Old URL
`/lp/admissions2026/` now only redirects here (`.htaccess` 301, with an HTML fallback). Query strings (UTM) are kept.

The old OTP-form files (`index-backup.html`, `index.html.bac`, `index.html.original`, `assets/css/`) are not used.
