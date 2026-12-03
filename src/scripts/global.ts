// 全站通用交互：收藏、加入对比
import { store } from './store';

function toast(text: string) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = text;
  document.body.append(t);
  setTimeout(() => t.remove(), 1600);
}

function syncFavButtons() {
  const favs = store.favs();
  document.querySelectorAll<HTMLElement>('[data-fav]').forEach((b) => {
    const on = favs.includes(b.dataset.fav!);
    b.textContent = on ? '★' : '☆';
    b.setAttribute('aria-pressed', String(on));
  });
}

document.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  const fav = t.closest<HTMLElement>('[data-fav]');
  if (fav) {
    const on = store.toggleFav(fav.dataset.fav!);
    toast(on ? '已收藏（保存在本机浏览器）' : '已取消收藏');
    syncFavButtons();
  }
  const cmp = t.closest<HTMLElement>('[data-compare-add]');
  if (cmp) {
    const ids = store.compare();
    const id = cmp.dataset.compareAdd!;
    if (ids.includes(id)) { toast('已在对比列表中'); return; }
    if (ids.length >= 4) { toast('最多对比 4 家，已替换最早加入的品牌'); ids.shift(); }
    store.setCompare([...ids, id]);
    toast(`已加入对比（${Math.min(4, ids.length + 1)}/4）· 前往 /compare/ 查看`);
  }
});
syncFavButtons();
