# Company research data

The research spreadsheet and the database use the same format, so data is cleaned only once.
Start from [`companies-template.csv`](companies-template.csv): **one row per company**.

What to collect and where to look: [docs/02 §2.2](../02-phase1-directory-seo.md#22-finding-all-companies).

## Rules

- Collect **facts only**. Never copy photos or descriptive text from a company's site.
- **Never copy data from Google Maps.**
- Every row needs a source URL and the date you collected it. Every price also needs the page it is published on.
- Price columns are only for **publicly published** prices. A price you heard on the phone goes in `notes`.
- A **blank cell means "no information"**. On a later import it leaves the stored value as it is; it never erases it.

## Editing and exporting

Google Sheets or any spreadsheet program works. Export as **CSV, UTF-8**. The delimiter may be `,`, `;` or tab.

Set the columns `registry_code` and `phone` to **plain text** before typing, otherwise a spreadsheet may
turn `+372 …` into a formula or drop leading zeros.

## Formats

| Kind | Write it like | Notes |
|------|---------------|-------|
| Price | `89`, `89,50`, `89.50 €`, `1 200 €` | Euros, VAT included, at most 2 decimals. `1,200` is rejected as unclear |
| Coordinate | `58.378` or `58,378` | Decimal degrees (WGS84). Must be inside Estonia: lat 57.5–59.9, lng 21.5–28.3 |
| Date | `2027-01-15` or `15.01.2027` | |
| Yes/no | `yes`/`no`, `jah`/`ei` | |
| Several values | `a; b; c` | Separate with `;` |
| Web address | `https://…` | `https://` is added if missing |

## Columns

Required in every row: `name`, `lat`, `lng`, `source_url`, `collected_at`.

### Company

| Column | Content |
|--------|---------|
| `example` | `yes` only on the example row. Rows marked `yes` are **not imported**. Leave blank |
| `slug` | The page address. Leave blank for a new company (see [Slugs](#slugs)). Lowercase letters, digits and `-` |
| `name` | Name customers know the company by |
| `legal_name` | Name in the business register |
| `registry_code` | 8 digits |
| `company_type` | `OU`, `FIE`, `AS`, `MTU` or `unknown`. `OÜ` and `MTÜ` are accepted |
| `description` | Short neutral text **written by us** |
| `website`, `facebook`, `instagram` | Web addresses |
| `email` | One address |
| `phone` | One number |
| `address` | Town or village, or full address |
| `lat`, `lng` | Base location; approximate is fine |

### Service area

A company may have a radius, a county list, or both.

| Column | Content |
|--------|---------|
| `service_radius_km` | Delivery radius from the base, in km |
| `service_counties` | County names or ISO codes, separated by `;` (`Tartumaa; Põlva` or `EE-79; EE-64`) |

| Code | County | Code | County | Code | County |
|------|--------|------|--------|------|--------|
| EE-37 | Harju | EE-56 | Lääne | EE-74 | Saare |
| EE-39 | Hiiu | EE-60 | Lääne-Viru | EE-79 | Tartu |
| EE-45 | Ida-Viru | EE-64 | Põlva | EE-81 | Valga |
| EE-50 | Jõgeva | EE-68 | Pärnu | EE-84 | Viljandi |
| EE-52 | Järva | EE-71 | Rapla | EE-87 | Võru |

### Products

`products` lists what the company rents, separated by `;`. Add the capacity (persons) after `:`.

Types: `wood_tub` (wood-fired tub), `electric_tub`, `jacuzzi`, `sauna` (e.g. on a trailer), `combo`, `other`.

Example: `wood_tub:6; wood_tub:8; sauna`

### Delivery

Leave `delivery_type` blank when the fee is not published. Don't guess "free".

| `delivery_type` | Also fill in |
|-----------------|--------------|
| `free` | nothing |
| `fixed` | `delivery_fee` |
| `per_km` | `delivery_per_km` (e.g. `0,80`); optionally `delivery_free_km`, `delivery_min_fee` |
| `bands` | `delivery_bands` as `km:price`, e.g. `20:15; 50:35` (up to 20 km 15 €, up to 50 km 35 €) |

| Column | Content |
|--------|---------|
| `delivery_max_km` | Furthest delivery distance |
| `delivery_round_trip` | `yes` if the fee is charged twice (delivery and collection) |
| `self_pickup` | `yes` if customers may fetch it themselves |

### Prices

The "from" price per day. Use `price_from` for one company-wide price, or the per-type columns.

| Column | Content |
|--------|---------|
| `price_from` | Lowest advertised price, not tied to a product |
| `price_wood_tub`, `price_electric_tub`, `price_jacuzzi`, `price_sauna`, `price_combo`, `price_other` | "From" price for that type. The type must be listed in `products`. With several of one type, the price goes to the **first listed**, so list the cheapest first |
| `price_note` | Short note shown with the price, e.g. `E–N` |
| `price_source_url` | Page where the price is published. **Required** if any price is filled |
| `price_checked_at` | Date the price was checked. Blank means `collected_at` |

### Source

| Column | Content |
|--------|---------|
| `source_url` | Where the facts come from; several separated by `;` |
| `collected_at` | Date collected |

### Research only (kept in the spreadsheet, not imported)

`price_weekday`, `price_weekend`, `price_extra_day`, `deposit`, `extras`, `units_count`, `booking_system`, `notes`

## Slugs

With a blank `slug` the importer makes one from the name (`Võru Tünn` → `voru-tunn`, then `voru-tunn-2` …).
The import report lists each new slug. **Copy it into the `slug` column**: it then identifies the company
on every later import, even if you change its name or contacts. A slug never changes once created.

## Importing

```bash
npm run import:companies -- research.csv --env local --dry-run   # report only, writes nothing
npm run import:companies -- research.csv --env local
npm run import:companies -- research.csv --env staging
```

The database needs its tables first: `npx wrangler d1 migrations apply DB --local`
(or `--env staging --remote`).

Rows with errors are reported with their spreadsheet row number and skipped; the other rows are imported.
Companies that manage their own data are never overwritten, and removed companies stay removed.
