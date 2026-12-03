const paths = {
  'arrow-ne':'<path d="M5 19 18.5 5.5M7 5h12v12"/>',
  'arrow-down':'<path d="M12 4v15m-6-6 6 6 6-6"/>',
  crosshair:'<circle cx="12" cy="12" r="7"/><path d="M12 1.5v5m0 11v5m-10.5-10.5h5m11 0h5"/><circle cx="12" cy="12" r="1"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6.5v6l3.5 2"/>',
  moon:'<path d="M20.7 14a8.8 8.8 0 0 1-10.9-10.7A9.1 9.1 0 1 0 20.7 14Z"/>',
  sun:'<circle cx="12" cy="12" r="3.8"/><path d="M12 2.5v2m0 15v2M2.5 12h2m15 0h2M5.2 5.2l1.5 1.5m10.6 10.6 1.5 1.5m0-13.6-1.5 1.5M6.7 17.3l-1.5 1.5"/>',
  share:'<circle cx="17.8" cy="5.6" r="2.6"/><circle cx="6.2" cy="12" r="2.6"/><circle cx="17.8" cy="18.4" r="2.6"/><path d="m8.6 10.7 6.9-3.8m-6.9 6.4 6.9 3.8"/>',
  copy:'<rect x="8" y="8" width="12" height="13" rx="2.2"/><path d="M15.5 8V5a2 2 0 0 0-2-2H5.7a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2H8"/>',
  search:'<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.7 4.7"/>',
  compass:'<circle cx="12" cy="12" r="9"/><path d="m15.9 8.1-2.5 5.3-5.3 2.5 2.5-5.3 5.3-2.5Z"/>',
  map:'<path d="m3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2V5Z"/><path d="M9 3v15m6-12v15"/>',
  hand:'<path d="M7.8 12.3V6a1.4 1.4 0 0 1 2.8 0v5.3-7.5a1.4 1.4 0 0 1 2.8 0v7.4-5.8a1.4 1.4 0 0 1 2.8 0v6.2-4.1a1.4 1.4 0 1 1 2.8 0v7c0 3.8-2.4 6.5-6.2 6.5h-.4c-2.1 0-3.7-.7-5-2.3l-4.2-5.4a1.55 1.55 0 0 1 2.2-2.2l2.4 2.1Z"/>',
  minus:'<path d="M5 12h14"/>',plus:'<path d="M5 12h14m-7-7v14"/>',
  rotate:'<path d="M20 5v5h-5"/><path d="M19.2 10a7.6 7.6 0 1 0 .1 4"/>',
  pause:'<path d="M9 5v14m6-14v14"/>',pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.2"/>',
  menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',x:'<path d="m6 6 12 12M18 6 6 18"/>',
  book:'<path d="M3 4.7c3.4-.7 6.5-.2 9 2.1 2.5-2.3 5.6-2.8 9-2.1v14.8c-3.4-.7-6.5-.2-9 2.1-2.5-2.3-5.6-2.8-9-2.1V4.7Z"/><path d="M12 6.8v14"/>',
  layers:'<path d="m3 9 9-5 9 5-9 5-9-5Zm0 4 9 5 9-5m-18 4 9 5 9-5"/>',
  lecture:'<path d="M3 4h18M5 4v12h14V4M12 16v4m-3 1 3-2 3 2"/><path d="M8 12l3-3 2 2 3-4"/>',
  quiz:'<rect x="4" y="3" width="16" height="18" rx="3"/><path d="m7 8 1.4 1.4L11 7m2 1.5h3M7 15l1.4 1.4L11 14m2 1.5h3"/>',
  'chevron-down':'<path d="m6 9 6 6 6-6"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.1"/>',
  check:'<path d="m4 12 5 5L20 6"/>',list:'<path d="M8 6h12M8 12h12M8 18h12"/><path d="M4 6h.1M4 12h.1M4 18h.1"/>',
  globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><ellipse cx="12" cy="12" rx="4" ry="9"/>'
};
export function icon(name) {
  return '<svg class="icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24">' + (paths[name] || paths.globe) + '</svg>';
}
export function mountIcons(root=document) {
  for (const placeholder of root.querySelectorAll('i[data-icon]')) placeholder.outerHTML=icon(placeholder.dataset.icon);
}
export function escapeHTML(value) {
  const special={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
  return String(value ?? '').replace(/[&<>"']/g,char=>special[char]);
}
export function searchText(value) {
  return String(value ?? '').toLocaleLowerCase('pl').replace(/ł/g,'l')
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
export function sourceLink(url,label) {
  try {
    const link=new URL(url,location.href);
    if (!['https:','http:'].includes(link.protocol)) return escapeHTML(label);
    return '<a href="'+escapeHTML(link.href)+'" target="_blank" rel="noopener noreferrer">'+escapeHTML(label)+'</a>';
  } catch { return escapeHTML(label); }
}
export function showDialog(dialog) {
  if (!dialog.open) dialog.showModal();
  document.body.style.overflow='hidden';
}
export function syncModalScroll() {
  document.body.style.overflow=document.querySelector('dialog[open]')?'hidden':'';
}
