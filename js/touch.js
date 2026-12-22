// Phones and touch screens (since Dec 22). What a mouse gets by hovering, a finger
// needs another way to reach:
//  - Column guide: under each table whose headers explain themselves on hover, a
//    "What the columns mean" line that opens into the same words.
//  - Tap a "+2" chip on a card: the tags that didn't fit.
//  - The menu, and rows of buttons too wide for the screen, slide so the current one
//    is in view.
// Nothing here runs for a mouse on a wide window.
(function () {
  const SB = (window.SB = window.SB || {});
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const touchy = () => window.matchMedia('(hover: none), (max-width: 680px)').matches;

  // ---------- the menu ----------
  function menu() {
    const nav = document.getElementById('views');
    const on = nav?.querySelector('a.on');
    if (!on || nav.scrollWidth <= nav.clientWidth) return;
    const [n, a] = [nav.getBoundingClientRect(), on.getBoundingClientRect()];
    nav.scrollLeft += a.left - n.left - (n.width - 46 - a.width) / 2;
  }

  // Rows of buttons that slide (a sport filter, the Rankings tabs): the chosen one in
  // full view when the row is first drawn. Later redraws leave the row where the finger put it.
  const seen = new WeakSet();
  function rows(root) {
    for (const row of root.querySelectorAll('.seg, .rank-tabs')) {
      if (seen.has(row) || !row.offsetWidth) continue;
      seen.add(row);
      const on = row.querySelector('.on');
      if (!on || row.scrollWidth <= row.clientWidth) continue;
      const [n, a] = [row.getBoundingClientRect(), on.getBoundingClientRect()];
      if (a.right > n.right - 4 || a.left < n.left + 4) row.scrollLeft += a.left - n.left - (n.width - a.width) / 2;
    }
  }

  // ---------- the column guide ----------
  // One per page: the tables on a page mostly share their columns, so each header is
  // explained once, under the last table that has it.
  const open = new Set(); // page ids whose guide is open (a redraw rebuilds the page)
  function guide(root) {
    root.querySelectorAll('.col-guide').forEach((d) => d.remove());
    if (!touchy() || root.hidden) return;
    const cols = new Map();
    let last = null;
    for (const t of root.querySelectorAll('.ptable-wrap table')) {
      for (const th of t.querySelectorAll('thead th[title]')) {
        const label = th.textContent.replace(/[▼▲▾▴]/g, ' ').replace(/\s*\(.*$/s, '').replace(/\s+/g, ' ').trim(); // a header's spoken-only words are in brackets
        if (label && !cols.has(label) && !/^Sort by /.test(th.title)) cols.set(label, th.title.replace(/\s*\(hover[^)]*\)/i, ''));
      }
      if (t.querySelector('thead th[title]')) last = t.closest('.ptable-wrap');
    }
    if (!last || !cols.size) return;
    const d = document.createElement('details');
    d.className = 'col-guide';
    d.open = open.has(root.id);
    d.innerHTML = `<summary>What the columns mean</summary><dl>${[...cols].map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
    d.addEventListener('toggle', () => (d.open ? open.add(root.id) : open.delete(root.id)));
    last.after(d);
  }

  // ---------- tap for the tags that didn't fit ----------
  let tip = null;
  const close = () => {
    tip?.remove();
    tip = null;
  };
  document.addEventListener(
    'click',
    (e) => {
      const had = tip;
      close();
      const more = touchy() && e.target.closest?.('.chip.more');
      if (!more || !more.title) return;
      e.preventDefault();
      e.stopPropagation(); // not a tap on the card (which pins it)
      if (had?.from === more) return; // a second tap closes it
      tip = document.createElement('div');
      tip.className = 'tap-tip';
      tip.setAttribute('role', 'status');
      tip.textContent = more.title;
      tip.from = more;
      document.body.append(tip);
      const r = more.getBoundingClientRect();
      tip.style.top = `${r.bottom + 6}px`;
      tip.style.left = `${Math.max(12, Math.min(r.left, innerWidth - tip.offsetWidth - 12))}px`;
    },
    true
  );
  window.addEventListener('scroll', close, { passive: true });

  document.addEventListener('DOMContentLoaded', () => {
    for (const id of ['players', 'season', 'nflseason', 'standings']) {
      const root = document.getElementById(id);
      if (!root) continue;
      let due = 0;
      const obs = new MutationObserver((ms) => {
        // Not our own line going in.
        if (ms.every((m) => [...m.addedNodes, ...m.removedNodes].every((n) => n.classList?.contains('col-guide')))) return;
        cancelAnimationFrame(due);
        due = requestAnimationFrame(() => {
          guide(root);
          rows(root);
        });
      });
      obs.observe(root, { childList: true, subtree: true });
    }
    menu();
  });

  SB.touch = { menu };
})();
