import { lookup } from 'node:dns/promises';
import { get } from 'node:https';
import { isIP } from 'node:net';

const MAX_BYTES = 3_000_000;

/** Block local, private, link-local, documentation and multicast addresses before opening a PDF image URL. */
export function isPublicImageAddress(address: string): boolean {
  const mapped = address.toLowerCase().startsWith('::ffff:') ? address.slice(7) : address;
  if (isIP(mapped) === 4) {
    const [a, b, c] = mapped.split('.').map(Number);
    return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || b === 0 || (b === 0 && c === 2))) ||
      (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
      (a === 203 && b === 0 && c === 113));
  }
  if (isIP(address) !== 6) return false;
  const lower = address.toLowerCase();
  return !(lower === '::' || lower === '::1' || lower.startsWith('fc') || lower.startsWith('fd') ||
    lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb') ||
    lower.startsWith('ff') || lower.startsWith('2001:db8:'));
}

export async function loadPdfImage(raw: string): Promise<string | undefined> {
  let url: URL;
  try { url = new URL(raw); } catch { return undefined; }
  if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443')) return undefined;
  if (isIP(url.hostname) && !isPublicImageAddress(url.hostname)) return undefined;
  if (url.hostname === 'res.cloudinary.com' && url.pathname.includes('/image/upload/')) {
    url.pathname = url.pathname.replace('/image/upload/', '/image/upload/f_jpg,q_85,w_1200/');
  }
  return new Promise(resolve => {
    let settled = false;
    const finish = (value?: string) => { if (!settled) { settled = true; resolve(value); } };
    const request = get(url, {
      lookup: (hostname, _options, callback) => {
        void lookup(hostname, { all: true }).then(addresses => {
          const safe = addresses.find(row => isPublicImageAddress(row.address));
          if (!safe) callback(new Error('PDF image host does not resolve to a public address'), _options.all ? [] : '', 4);
          else if (_options.all) callback(null, [safe]);
          else callback(null, safe.address, safe.family);
        }).catch(error => callback(error as Error, _options.all ? [] : '', 4));
      },
    }, response => {
      const type = String(response.headers['content-type'] || '').split(';')[0].toLowerCase();
      const size = Number(response.headers['content-length'] || 0);
      if (response.statusCode !== 200 || !['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(type) || size > MAX_BYTES) {
        response.resume(); finish(); return;
      }
      const chunks: Buffer[] = [];
      let length = 0;
      response.on('data', (chunk: Buffer) => {
        length += chunk.length;
        if (length > MAX_BYTES) { response.destroy(); finish(); }
        else chunks.push(chunk);
      });
      response.on('end', () => finish(length ? `data:${type};base64,${Buffer.concat(chunks).toString('base64')}` : undefined));
      response.on('error', () => finish());
    });
    request.setTimeout(6000, () => request.destroy());
    request.on('error', () => finish());
  });
}
