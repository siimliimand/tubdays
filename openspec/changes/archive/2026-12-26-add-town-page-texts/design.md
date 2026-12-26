## Context

`/tynni-rent/<slug>` renders `content_md` as plain text with line breaks, read through the cached directory. The place seed
never overwrites it, and the daily backup includes it.

## Goals / Non-Goals

**Goals:** the owner can give each important town its own text quickly.

**Non-Goals:** generated text, Markdown rendering, changing which pages are indexed.

## Decisions

1. **Plain text** up to 3,000 characters, as the page shows it. The column keeps its name.
2. **Facts beside the editor**, from the same functions the public page uses: companies serving the place, lowest "from"
   price, nearest company, self pick-up count.
3. **Duplicates:** saving a text equal to another place's, ignoring case, spacing and the place name, is refused. That
   catches copy-and-rename, the realistic mistake.
4. **Server action** with the admin check, then expire the directory cache tag.
5. **Order:** county centres and towns without text first, with their company count.
6. **No invented text** is shipped. The guide says what makes one useful: local areas, delivery habits, typical season.

## Risks / Trade-offs

- [Texts go stale when companies change] → Tell the writer not to repeat counts and prices, which the page already shows.
- [Lightly reworded copies pass the check] → Accept; there is one author.
