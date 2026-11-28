import type { AcademicSourceReference } from '@/models/post.model';

export function getAcademicSourceUrl(source: AcademicSourceReference): string | undefined {
  const sourceUrl = source.url?.trim();
  if (sourceUrl) {
    try {
      const parsedUrl = new URL(sourceUrl);
      if (parsedUrl.protocol === 'http:' || parsedUrl.protocol === 'https:') {
        return parsedUrl.href;
      }
    } catch {
      // Fall back to the DOI resolver when the imported URL is malformed.
    }
  }

  const doi = source.doi.trim();
  return doi ? `https://doi.org/${encodeURIComponent(doi).replaceAll('%2F', '/')}` : undefined;
}
