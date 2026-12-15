import { paginate } from './paginate';

export interface ImportedContent { text: string; title?: string; author?: string }

function stripHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script,style').forEach((e) => e.remove());
  const out: string[] = [];
  doc.body.querySelectorAll('h1,h2,h3,h4,p,li,blockquote,div').forEach((el) => {
    if (el.tagName === 'DIV' && el.children.length) return;
    const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (t) out.push(/^H[1-4]$/.test(el.tagName) ? t.toUpperCase() : t);
  });
  return out.join('\n\n');
}

async function readEpub(file: File): Promise<ImportedContent> {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const container = await zip.file('META-INF/container.xml')?.async('string');
  const opfPath = container?.match(/full-path="([^"]+)"/)?.[1];
  if (!opfPath) throw new Error('EPUB paket dosyası bulunamadı');
  const opf = await zip.file(opfPath)!.async('string');
  const base = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
  const manifest = new Map<string, string>();
  for (const m of opf.matchAll(/<item\b[^>]*>/g)) {
    const id = m[0].match(/\bid="([^"]+)"/)?.[1]; const href = m[0].match(/\bhref="([^"]+)"/)?.[1];
    if (id && href) manifest.set(id, href);
  }
  const spine = [...opf.matchAll(/<itemref\b[^>]*idref="([^"]+)"/g)].map((m) => m[1]);
  const parts: string[] = [];
  for (const id of spine) {
    const href = manifest.get(id); if (!href) continue;
    const f = zip.file(decodeURIComponent(base + href)); if (!f) continue;
    parts.push(stripHtml(await f.async('string')));
  }
  const title = opf.match(/<dc:title[^>]*>([^<]+)</)?.[1]; const author = opf.match(/<dc:creator[^>]*>([^<]+)</)?.[1];
  return { text: parts.join('\n\n'), title, author };
}

async function readPdf(file: File): Promise<ImportedContent> {
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const parts: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i); const tc = await page.getTextContent();
    parts.push(tc.items.map((it) => ('str' in it ? it.str + ('hasEOL' in it && it.hasEOL ? '\n' : ' ') : '')).join('').replace(/[ ]{2,}/g, ' '));
  }
  return { text: parts.join('\n\n') };
}

/** TXT / MD / EPUB / PDF (metin katmanlı) dosyasını okur. */
export async function importFile(file: File): Promise<ImportedContent> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.epub')) return readEpub(file);
  if (name.endsWith('.pdf')) return readPdf(file);
  return { text: await file.text() };
}
export const toPages = (text: string) => paginate(text);

/** Kapak görselini küçültüp JPEG data URL döndürür */
export async function fileToCover(file: File, maxH = 640): Promise<string> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, maxH / bmp.height);
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.85);
}
