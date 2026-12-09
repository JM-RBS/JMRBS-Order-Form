# JMB Order Form Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Online order form: customer fills + signs, promoter completes sale details with auto-calculated totals, counter copies data and prints onto the original A5×2 form.

**Architecture:** Static site in `site/` (GitHub Pages) calls a Google Apps Script web app (`backend/`) as a JSON API; Google Sheet is the only data store. Pure calculation/mapping logic lives in ES modules under `site/js/core/` and is unit-tested with `node --test`. A `?mock=1` in-browser fake API (localStorage) lets the whole flow be exercised by Playwright without Google.

**Tech Stack:** Vanilla HTML/CSS/JS (ES modules, no build), Google Apps Script V8, Node 18+ `node:test`, Playwright (pre-installed), GitHub Actions for Pages.

**Spec:** `docs/superpowers/specs/2026-12-09-jmb-order-form-design.md` (+ `…-seed-data.md`, `mockups/`)

## Global Constraints

- No customer data, PINs or secrets in git. `.gitignore`: `*.csv *.xlsx .clasprc.json data-export/`.
- Branch `1480 โรบินสันสุรินทร์ ชั้น 2`; order no. `1480-YYYYMMDD-NNN` (Asia/Bangkok, daily counter).
- Retention 90 days, daily cleanup trigger.
- Polling every 3 s with version check; pause when tab hidden; diff-render.
- All screens responsive (phone/tablet/desktop), tap targets ≥ 44px, no horizontal scroll.
- Print = original form image background + overlay text (pt coordinates from mockup `printmock.py`), left offset 0, right offset 420.94pt.
- Money formatted `en-US` thousands; VAT `Math.round(disc*0.07)`.

## Review Focus

1. Discount > down payment, SDC > down, ADP1 > accessories → must match spec §9 formulas; tests in Task 1.
2. Device price at a band edge (15,000 / 15,001 / 29,990 / 29,991) and outside all bands → correct plan price or plan hidden; tests in Task 1.
3. Two promoters claiming the same order → second gets "มีคนรับแล้ว" (version conflict); test in Task 4 (mock API + backend logic share `applyClaim`).
4. Long text (company names, colours, notes) on print → shrinks to box, never overlaps; Playwright check in Task 7.
5. Phone width 360px → no horizontal scroll on all three views; Playwright check in Task 8.

---

### Task 1: Core calculation module

**Files:** Create `site/js/core/calc.js`, `site/js/core/insurance.js`, `site/js/core/validate.js`, `test/calc.test.mjs`, `test/insurance.test.mjs`, `test/validate.test.mjs`, `package.json` (`"type":"module"`, script `test: node --test test/`).

**Interfaces (produces):**
- `computeTotals(o) -> {isFinance, vat, afterSdc, adp, adp1, downRemain, accNet, insCash, total, error|null}` where `o = {price, aisDiscount, aisAdvance, finance:'none'|'KBJ'|'LNV'|'SG'|'RB', down, sdc, accessories:[{price, gadgetCare}], insurance:{price, payBy:'cash'|'installment'}|null}`.
- `eligiblePlans({brand, deviceType, finance, price}, rows) -> [{plan, term, price, min, max}]`; `insurancePrice(plan, term, price, deviceType, rows) -> {price,min,max}|null`; `gadgetCarePrice(term, accPrice, rows)`.
- `PLAN_META` (plan → {brands:'all'|'Apple'|'Samsung'|'other', finance?, payChoice:boolean, printSlot:'1'|'3'|'X'})
- `validThaiId(s) -> bool`, `paymentCheck(payments, total) -> {paid, diff}`, `formatBaht(n)`.
- Seed rows: `site/js/core/seed.js` exports `INSURANCE_ROWS`, `GIFT_ROWS` (from seed-data md) — also copied into `backend/Seed.gs` by Task 3.

- [ ] Tests: spec examples A (6,528 with ins 1,650), B (4,938), cash (42,078); ADP1 > acc → error `ต้องซื้ออุปกรณ์เสริมอย่างน้อย 4,000 ฿`; insurance installment excluded; Ultra 3 ปี @39,900 = 4,790; iPlus @28,000 → not eligible; MAX Z Flip 42,900 1 ปี = 3,399; SG Shield only when finance SG and brand not Apple/Samsung; edges 15,000→599, 15,001→799; Thai ID `1101700207030` valid, last digit changed invalid; paymentCheck diff.
- [ ] Implement, run `npm test` → PASS, commit.

### Task 2: Print mapping + renderer

**Files:** Create `site/js/core/printmap.js` (pure: order → list of `{x,y,text,align,maxW,fs}` and ticks), `site/js/print.js` (DOM: builds `.sheet` pages, auto-shrink, `window.print()`), `site/css/print.css`, `site/assets/form-a4.png`, `test/printmap.test.mjs`.

**Interfaces:** `printItems(order) -> {texts:[…], ticks:[[x,y]…], signature:{x,y,w,h}}` (coordinates in pt, left half); `renderSheets(orders, container)`; `printOrders(orders)`.
- [ ] Tests: AIS mapping table (§12) all 6 rows; plan slot mapping (Ultra 3 ปี→'3', SG Shield→'1', iPlus→'X'); gift tick mapping + leftovers into note `Set 4: ผ้าห่ม`; payments: 0% AIS → JMB tick, 0% Sup → Sub tick, card → note.
- [ ] Implement, test, commit.

### Task 3: Apps Script backend

**Files:** `backend/appsscript.json` (timeZone Asia/Bangkok, webapp executeAs USER_DEPLOYING, access ANYONE_ANONYMOUS), `backend/Api.gs` (doPost router, JSON in/out), `backend/Store.gs` (sheet IO, version counter, order no.), `backend/Auth.gs` (PIN login, token in CacheService 12h, lockout 5/10min), `backend/Setup.gs` (`setupSheets()`, `installTriggers()`), `backend/Cleanup.gs` (`cleanupOld()`), `backend/Seed.gs`, `backend/.clasp.json.example`.

**Interfaces (API actions, body `{action, ...}` → `{ok, ...}|{ok:false,error}`):**
`getConfig` → `{branch, brands, sales, insurance, gifts}` · `submitCustomer {brandLink, customer, signature}` → `{id, no}` · `login {role, pin}` → `{token, user}` · `poll {token, since, epoch}` → `{version, epoch, orders[]}` · `claim {token,id,version}` · `saveSale {token,id,version,sale,submit:boolean}` · `editCustomer {token,id,version,customer}` · `setStatus {token,id,version,status:'printed'|'returned',note}` · `getSignature {token,id}`.
Sheets: `Orders(id,no,status,version,createdAt,updatedAt,brandLink,promoterId,promoterName,customerName,phone,total,data)`, `Signatures(id,data)`, `Promoters(id,name,brand,pin,active)`, `Sales(name,active)`, `Insurance`, `GiftSets`, `Settings(key,value)`.
- [ ] Shared pure rules in `site/js/core/rules.js` (`canSee(user, order)`, `applyClaim(order,user,version)`, `nextStatus`) — tested in Node, mirrored in `backend/Rules.gs` (copied by `scripts/sync-backend.mjs`, test asserts files identical after strip of `export`).
- [ ] Commit.

### Task 4: Front-end shell, API client, mock API

**Files:** `site/index.html` (router by `?view=`), `site/config.js` (`API_URL`), `site/js/api.js` (`api(action, body)`; `?mock=1` → `mockApi.js`), `site/js/mockApi.js` (same actions on localStorage, uses `rules.js`), `site/js/ui.js` (toast, copy, formatInputs, modal, poller `startPolling(onChanges)`), `site/css/app.css` (responsive), `site/assets/logo.png`, `.github/workflows/pages.yml`.
- [ ] Mock claim-conflict test (node, mockApi with in-memory storage). Commit.

### Task 5: Customer view

**Files:** `site/js/customer.js`, `site/js/address.js` (+ `site/data/th-address.json` compact `[[tambon, amphoe, province, zip]]`), `site/js/countries.js`, `site/js/signature.js`.
Fields/validation per spec §6; email domain suggestions; address search by any of 4 fields (top 8 matches); no-data toggle; tax invoice sub-forms; 3 questions; PDPA; signature (PNG ≤ 45k chars base64, downscale 600px wide). After submit: brand link → PIN modal (+ "ให้โปรโมเตอร์รับภายหลัง") → on success redirect to `?view=promoter&order=<id>`; general link → success modal with order no.
- [ ] Unit test address search (`32000` → includes ในเมือง/เมืองสุรินทร์). Playwright: fill + submit in mock. Commit.

### Task 6: Promoter view

**Files:** `site/js/promoter.js`. Login (PIN) → queue (unclaimed for own brand/general + own) with live polling → order form sections 2–5 per spec §7–10 using `calc.js`/`insurance.js`; sticky total bar; send disabled until `paymentCheck.diff===0` and no error; draft save; edit customer.
- [ ] Playwright (mock): example A values → total 9,668 with Ultra 3 ปี; send enabled after paying. Commit.

### Task 7: Counter view

**Files:** `site/js/counter.js`. PIN login → list with status tabs/search, live polling with new-order highlight + sound; detail with key block (tax invoice / J Point logic §11) and 📋 on every value; multi-select print → `printOrders`; mark printed; return to promoter with note.
- [ ] Playwright: print preview of long company name doesn't overflow (element width ≤ maxW). Commit.

### Task 8: Docs + responsive check

**Files:** `README.md` (setup steps in Thai: create Sheet → Apps Script paste/clasp → `setupSheets` → `installTriggers` → deploy → paste URL into `site/config.js` → enable Pages → QR links), `scripts/smoke.mjs` (Playwright at 360/768/1280 widths, all views, assert `scrollWidth<=clientWidth`, no console errors).
- [ ] Run smoke, commit, push.
