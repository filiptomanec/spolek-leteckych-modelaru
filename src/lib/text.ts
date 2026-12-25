/** Úryvek na kartu aktuality: text bez Markdownu, max ~170 znaků (zkrácený po celém slově). */
export function uryvek(markdown = '') {
  const plain = markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s*(?:-{3,}|[-*]\s+)/gm, '')
    .replace(/[*_#>`|]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return plain.length > 170 ? plain.slice(0, 170).replace(/\s\S*$/, '') + '…' : plain;
}
