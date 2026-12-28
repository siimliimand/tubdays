/** What a company copies to take bookings on its own channels. */
export function bookingSnippets(origin: string, slug: string) {
  const id = encodeURIComponent(slug);
  return {
    link: `${origin}/broneeri/${id}`,
    script: `<script src="${origin}/widget/v1.js" data-company="${id}"></script>`,
    // Without the script the height can't follow the content, so it is generous and the frame scrolls.
    iframe: `<iframe src="${origin}/vidin/${id}" title="Broneerimine" style="width:100%;height:900px;border:0"></iframe>`,
  };
}
