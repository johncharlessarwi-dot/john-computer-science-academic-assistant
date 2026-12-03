import { DocumentChunk } from '../types.js';
import { ExtractedPage } from './docProcessor.js';

export function chunkDocumentPages(
  pages: ExtractedPage[],
  documentId: string,
  userId: string,
  courseId: string,
  fileName: string,
  targetChunkSize = 600,
  overlap = 100
): DocumentChunk[] {
  if (!Number.isSafeInteger(targetChunkSize) || targetChunkSize < 32) {
    throw new RangeError('targetChunkSize must be an integer of at least 32');
  }
  if (!Number.isSafeInteger(overlap) || overlap < 0 || overlap >= targetChunkSize) {
    throw new RangeError('overlap must be a non-negative integer smaller than targetChunkSize');
  }
  const chunks: DocumentChunk[] = [];
  let globalChunkIndex = 0;

  for (const page of pages) {
    const pText = page.text;
    if (!pText || pText.length === 0) continue;

    // Detect section titles if available (e.g. lines starting with # or uppercase)
    const lines = pText.split('\n');
    let currentSection = `Page ${page.pageNumber}`;
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.length > 3 && trimmed.length < 80 && (trimmed.startsWith('#') || trimmed === trimmed.toUpperCase())) {
        currentSection = trimmed.replace(/^#+\s*/, '');
        break;
      }
    }

    let start = 0;
    while (start < pText.length) {
      let end = Math.min(start + targetChunkSize, pText.length);
      // Keep UTF-16 surrogate pairs intact so OCR text and emoji are never corrupted.
      if (end < pText.length) {
        // Try to break at a period, newline, or space
        const lastPeriod = pText.lastIndexOf('.', end);
        const lastNewline = pText.lastIndexOf('\n', end);
        const breakPoint = Math.max(lastPeriod, lastNewline);
        if (breakPoint > start + targetChunkSize / 2) {
          end = breakPoint + 1;
        }
      } else {
        end = pText.length;
      }

      if (end < pText.length && end > start) {
        const previous = pText.charCodeAt(end - 1);
        const next = pText.charCodeAt(end);
        if (previous >= 0xd800 && previous <= 0xdbff && next >= 0xdc00 && next <= 0xdfff) end--;
      }
      const chunkContent = pText.slice(start, end).trim();
      if (chunkContent.length > 20) {
        chunks.push({
          id: `chunk_${documentId}_${globalChunkIndex}`,
          documentId,
          userId,
          courseId,
          fileName,
          pageNumber: page.pageNumber,
          sectionTitle: currentSection,
          chunkIndex: globalChunkIndex,
          content: chunkContent,
        });
        globalChunkIndex++;
      }

      start = end - overlap;
      if (start > 0 && start < pText.length) {
        const previous = pText.charCodeAt(start - 1);
        const current = pText.charCodeAt(start);
        if (previous >= 0xd800 && previous <= 0xdbff && current >= 0xdc00 && current <= 0xdfff) start--;
      }
      if (start < 0 || start >= pText.length || end === pText.length) {
        break;
      }
    }
  }

  return chunks;
}
