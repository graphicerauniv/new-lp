# Admissions 2027–28 landing page (`/lp/admissions2027/`)

General admissions page in the visit-page design. **Do not edit `index.html` or `thankyou.html` by hand**:
they are generated. Change the data and rebuild:

```
node _build/build.js admissions2027
```

| What | Where |
|---|---|
| Form widget key, form height, tracking tags | `_build/pages.json` → `admissions2027` |
| Hero heading and intro text | `_build/v2/content.json` → `admissions2027` |
| FAQs | `_build/v2/faqs.json` → `admissions2027` |
| Card and page styles | `_build/v2/lp-additions.css` (built into `/lp/assets/v2/css/style.css`) |

## Enquiry form (NoPaperForms)
- Widget `92ea1d626be649723be7a933c066ddf8`, shown in the hero card (`#apply`): navy header band + the form.
  Submissions go straight to NoPaperForms; this site stores nothing.
- **Height**: `form.height` in `pages.json` (now `610px`, the value measured for this widget on the visit page).
  The card is exactly header + this height. Form shows its own scrollbar → raise it; empty space under
  Submit → lower it. `form.heightWide` can set a different value for desktop.
- NoPaperForms serves only whitelisted domains. On `localhost`/LAN the card stays blank at its real size.

## Thank-you page
In the NoPaperForms admin, set this widget's redirect URL to
`https://<same domain as the landing page>/lp/admissions2027/thankyou.html` (same origin, same `www`/non-`www`).
NPF opens it inside the form; the page then shows a compact "Enquiry received" card there and moves the whole
tab to the full thank-you page. Conversion tags run only in the full page, so each submission counts once.

## Old URL
`/lp/admissions2026/` now only redirects here (`.htaccess` 301, with an HTML fallback). Query strings (UTM) are kept.

The old OTP-form files (`index-backup.html`, `index.html.bac`, `index.html.original`, `assets/css/`) are not used.
