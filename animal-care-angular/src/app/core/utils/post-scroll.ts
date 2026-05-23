export const POST_DOM_ID_PREFIX = 'post-';

export function postDomId(postId: string): string {
  return `${POST_DOM_ID_PREFIX}${postId}`;
}

export function scrollAndHighlightPost(postId: string): boolean {
  const el = document.getElementById(postDomId(postId));
  if (!el) return false;

  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.add('post-highlight');
  window.setTimeout(() => el.classList.remove('post-highlight'), 2500);
  return true;
}
