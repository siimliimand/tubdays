## 1. Foundation (run alone: it touches files everywhere)

- [x] 1.1 Tokens and Inter in `globals.css` and `layout.tsx`; `color-scheme: light`; remove `dark:` classes; contrast test for every text pair
- [x] 1.2 `src/components/ui/`: Button, Field, Card, OptionCard, Notice, PriceLines, BottomBar, with render tests
- [x] 1.3 `src/components/illustration/` per product type and the choice for a company (first type, fallback), with tests
- [x] 1.4 Brand TubDays in `site.name`, titles, JSON-LD, `llms.txt` and emails; header with sign-in; footer
- [x] 1.5 `admin/styles.ts` on the tokens; look through every `/admin` page once
- [ ] 1.6 "Sina" in interface texts and customer emails in `et.ts`; legal texts and invitations unchanged; the owner reads the list of changed texts

## 2. Public pages

- [x] 2.1 Place field with device location, towns and addresses in one list; tests for In-ADS down and keyboard
- [x] 2.2 Home: search with dates and type, map, places by region
- [x] 2.3 Company card and `/otsi`: map and results first, filter and sort buttons that work without scripts
- [x] 2.4 Company page: picture, days, price lines, products, contact; the bottom bar for booking, contact and unclaimed
- [x] 2.5 Pass dates from search to the company page and booking, with tests
- [x] 2.6 Place, product type, price guide, guide, company info, claim, login and text pages on the new components
- [x] 2.7 Compare page weight and load time of `/` and `/otsi` before and after
      (phone, throttled: `/` 513 to 593 KB, 56 to 30 requests, first paint 0.58 to 0.58 s; `/otsi` 355 to 628 KB,
      26 to 37 requests, 0.58 to 0.60 s; the growth is the map, now always visible, and comes after the first paint)

## 3. Booking

- [ ] 3.1 Free and taken days of a product for a month, in `src/lib/booking/`; tests for buffers, return day, 2027-03-28 and no reason given
- [ ] 3.2 Price preview for the rental alone; the submit total still needs the address; tests
- [ ] 3.3 Day picker with keyboard use and range rules, with tests
- [ ] 3.4 Three steps in one form: history, focus, server errors open their step; tests
- [ ] 3.5 Sent page, and the customer's booking page `/broneering/<token>`
- [ ] 3.6 Booking link and widget: company colour, no fixed bar, frame height per step; update the widget tests

## 4. Dashboard

- [ ] 4.1 Section layout: tab bar, side menu, company switch
- [ ] 4.2 Overview in the specified order, with answering a request there; test the order and the empty case
- [ ] 4.3 `/minu/<slug>/leht` and `/minu/<slug>/seaded`; move the forms, keep every old address; test links used in emails
- [ ] 4.4 Bookings with requests, confirmed and earlier, and adding a booking
- [ ] 4.5 Calendar with booked, waiting, blocked and imported days
- [ ] 4.6 Photos, prices, calendars, booking settings, share and export pages on the new components

## 5. Checks

- [ ] 5.1 Screenshots of every page at 360, 390 and 1280 px next to the chosen screens; nothing scrolls sideways
- [ ] 5.2 Keyboard and screen reader through search, booking and answering a request
- [ ] 5.3 Brand decided in `docs/README.md` and `docs/09`; status in `docs/11`
- [ ] 5.4 On staging, from a phone: set up a test company, then search, book, answer and cancel, and let one request expire (also closes `add-booking-setup` 3.2 and `add-booking-requests` 5.2)
