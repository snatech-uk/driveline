/** Writes (or replaces) a page's one JSON-LD script in <head>. Also used while prerendering, so it is in the page HTML. */
export function setJsonLd(document: Document, id: string, data: unknown): void {
  let script = document.getElementById(id) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = id;
    document.head.appendChild(script);
  }
  // "<" escaped, so no text from the stock feed can close the script tag
  script.textContent = JSON.stringify(data).replace(/</g, '\\u003c');
}

export interface Crumb {
  name: string;
  /** Full public address. */
  item: string;
}

/** schema.org BreadcrumbList with the steps of the page's visible breadcrumb. */
export function breadcrumbList(steps: Crumb[]): Record<string, unknown> {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: steps.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s.name, item: s.item })),
  };
}
