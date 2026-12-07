import { CircularItem } from '../components/admin/CircularsTable';

export interface GroupedCircularItem extends CircularItem {
  groupedPageCount?: number;
}

/**
 * Derive a normalized site group key from a crawled URL document title
 * so multiple crawled subpages of the same university portal collapse
 * into a single clean representative entry in the Admin Knowledge Base UI.
 */
function getSiteGroupKey(doc: CircularItem): string {
  const lower = doc.title.toLowerCase();
  if (lower.includes('marwadi university') || lower.includes('marwadi')) {
    return 'site:marwadi-university';
  }

  // Fallback: check suffix after " - " or " | " (e.g. "Topic | Portal Name")
  const sepMatch = doc.title.split(/\s[|\-]\s/);
  if (sepMatch.length > 1) {
    const tail = sepMatch[sepMatch.length - 1].trim().toLowerCase();
    if (tail.length >= 4) {
      return `site:${tail}`;
    }
  }

  return `doc:${doc.id}`;
}

/**
 * Group crawled webpage documents by website into a single representative entry
 * (preferring the homepage/root entry) with summed chunk and page counts,
 * while leaving PDF/DOCX/TXT circulars untouched.
 */
export function groupWebsiteDocuments(documents: CircularItem[]): GroupedCircularItem[] {
  const nonUrlDocs: GroupedCircularItem[] = [];
  const urlGroups = new Map<string, CircularItem[]>();

  for (const doc of documents) {
    const isUrl = doc.file_format === 'URL' || doc.file_format === 'WEB';
    if (!isUrl) {
      nonUrlDocs.push(doc);
      continue;
    }

    const key = getSiteGroupKey(doc);
    const existing = urlGroups.get(key) || [];
    existing.push(doc);
    urlGroups.set(key, existing);
  }

  const groupedUrlDocs: GroupedCircularItem[] = [];
  for (const group of urlGroups.values()) {
    // Prefer root / official home page as representative item
    const representative =
      group.find((d) => d.title.toLowerCase().includes('official home')) ||
      group.find((d) => d.title.toLowerCase().includes('home')) ||
      group[0];

    const totalChunks = group.reduce((sum, d) => sum + (d.chunk_count || 0), 0);
    const anyProcessing = group.some((d) => d.status === 'Processing');
    const anyReady = group.some((d) => d.status === 'Ready');

    groupedUrlDocs.push({
      ...representative,
      page_count: group.length,
      chunk_count: totalChunks,
      status: anyProcessing ? 'Processing' : anyReady ? 'Ready' : representative.status,
      groupedPageCount: group.length,
    });
  }

  // Preserve original relative ordering: non-URL circulars + grouped URL entries
  return [...groupedUrlDocs, ...nonUrlDocs];
}
