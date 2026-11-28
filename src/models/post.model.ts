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
