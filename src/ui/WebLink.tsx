import { webLabel, webUrl } from '../lib/maps';
import { Icon } from './Icon';

/** Link facoltativo a un sito o a Instagram: solo http/https, con un'etichetta corta. */
export function WebLink({ url }: { url?: string }) {
  const href = webUrl(url);
  if (!href) return null;
  return <a class="act-place act-web" href={href} target="_blank" rel="noopener noreferrer"><Icon name="link" size={16} /><span>{webLabel(href)}</span></a>;
}
