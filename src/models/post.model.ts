export interface PublicPostAuthor {
  id: string;
  name: string;
}

export interface PublishedPost {
  id: string;
  title: string;
  publishedAt: string;
  author: PublicPostAuthor | null;
}

export interface PublishedPostPage {
  items: PublishedPost[];
  page: number;
  perPage: number;
  hasNextPage: boolean;
}

export interface PublishedPostDetail extends PublishedPost {
  content: string;
  academicSource: AcademicSourceReference | null;
}

export interface AcademicSourceReference {
  title: string;
  journal: string | null;
  doi: string;
  url: string | null;
}

export interface DraftPost {
  id: string;
  authorId: string;
  externalWorkId?: string | null;
  title: string;
  content: string;
  status: 'DRAFT' | 'PENDING_REVIEW' | 'PUBLISHED' | 'REJECTED';
  rejectionReason: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ReviewDecision = 'PUBLISHED' | 'REJECTED';

export interface ReviewQueueItem {
  id: string;
  title: string;
  author: PublicPostAuthor | null;
}

export interface ReviewQueuePage {
  items: ReviewQueueItem[];
  hasNextPage: boolean;
}

export interface ReviewExternalWork {
  id: string;
  title: string;
  authors: readonly string[];
  journal: string | null;
  publicationDate: string | null;
  abstract: string | null;
  doi: string;
  url: string | null;
}

export interface ReviewQueueDetail extends ReviewQueueItem {
  content: string;
  externalWork: ReviewExternalWork | null;
}
