export interface AcademicSource {
  id: string;
  name: string;
  issn: string;
}

export interface AcademicWork {
  id: string;
  doi: string;
  title: string;
  authors: string[];
  abstract: string | null;
  publicationDate: string | null;
  journal: string | null;
  url: string | null;
  source: AcademicSource;
}

export interface AcademicWorkPage {
  items: AcademicWork[];
  page: number;
  perPage: number;
  hasNextPage: boolean;
}

export interface AcademicWorkSyncRequest {
  issn: string;
  name: string;
  fromDate?: string;
  untilDate?: string;
  requireAbstract: boolean;
  cursor?: string;
}

export interface AcademicWorkSyncResult {
  found: number;
  imported: number;
  ignored: number;
  nextCursor?: string;
}

export interface AcademicWorkSummary {
  externalWorkId: string;
  summary: string;
  keyPoints: string[];
}
