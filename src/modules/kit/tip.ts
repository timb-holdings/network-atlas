// Tooltip text for the module shell, kept apart so it can be tested on its own.
// A parsed document is inert (no scripts run, no images load), and only b, i and br survive the copy.

export /** tooltips accept a little markup (b, i, br); anything else is shown as text, so stray HTML in client data cannot run */
function setTip(el: HTMLElement, html: string) {
  el.textContent = '';
  // a tip written for an HTML attribute (the originals' esc around the whole tip) arrives escaped once more in React: undo that one layer
  if (/&lt;(b|i|br)\b/.test(html)) { const ta = new DOMParser().parseFromString('<textarea>' + html + '</textarea>', 'text/html').querySelector('textarea'); if (ta) html = ta.value; }
  const doc = new DOMParser().parseFromString('<div>' + String(html || '') + '</div>', 'text/html');
  (function copy(src: Node, dst: Node) {
    src.childNodes.forEach(n => {
      if (n.nodeType === 3) { dst.appendChild(document.createTextNode(n.nodeValue || '')); return; }
      if (n.nodeType !== 1) return;
      const tag = (n as Element).tagName;
      if (tag === 'B' || tag === 'I' || tag === 'BR') { const c = document.createElement(tag.toLowerCase()); dst.appendChild(c); copy(n, c); } else copy(n, dst);
    });
  })(doc.body.firstChild || doc.body, el);
}
