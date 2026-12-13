/* ================= lưu trữ file task ================= */
/* Sau khi chuyển file, sửa các link markdown tương đối bên trong nó (vd ../task-manager.md).
 * Link nào đã đúng từ chỗ mới thì giữ nguyên, nên chạy cùng tính năng tự sửa link của Obsidian vẫn an toàn. */
async function fixRelLinks(app, file, oldDir) {
  const newDir = dirOf(file.path);
  if (newDir === oldDir) return;
  /* ghép đường dẫn, trả về null nếu "../" vượt ra ngoài vault */
  const join = (dir, rel) => {
    const out = dir ? dir.split('/') : [];
    for (const x of rel.split('/')) {
      if (x === '..') { if (!out.length) return null; out.pop(); } else if (x && x !== '.') out.push(x);
    }
    return out.join('/');
  };
  const exists = (q) => q != null && !!app.vault.getAbstractFileByPath(normalizePath(q));
  await app.vault.process(file, (text) => text.replace(/(!?\[[^\]]*\]\()([^)\s]+)(\))/g, (all, a, target, c) => {
    if (/^[a-z][\w+.-]*:/i.test(target) || /^[#/<]/.test(target)) return all;
    const h = target.indexOf('#');
    const path = h < 0 ? target : target.slice(0, h);
    const hash = h < 0 ? '' : target.slice(h);
    let dec = path;
    try { dec = decodeURIComponent(path); } catch (e) { /* giữ nguyên */ }
    if (!dec || exists(join(newDir, dec))) return all;
    const old = join(oldDir, dec);
    if (!exists(old)) return all;
    return a + relPath(newDir, old) + hash + c;
  }));
}
