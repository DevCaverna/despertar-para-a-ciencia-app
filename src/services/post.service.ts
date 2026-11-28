import type { AxiosInstance, AxiosResponse } from 'axios';

import type {
  PublishedPostDetail,
  PublishedPostPage,
  ReviewDecision,
  ReviewQueueDetail,
  ReviewQueuePage,
} from '@/models/post.model';

export class PostService {
  constructor(private readonly api: AxiosInstance) {}

  listPublished(
    page: number,
    perPage: number,
    signal?: AbortSignal,
  ): Promise<AxiosResponse<PublishedPostPage>> {
    return this.api.get<PublishedPostPage>('/posts', {
      params: { page, perPage },
      signal,
      // Axios omits headers with a false value when sending the request.
      headers: { Authorization: false },
    });
  }

  getPublished(id: string, signal?: AbortSignal): Promise<AxiosResponse<PublishedPostDetail>> {
    return this.api.get<PublishedPostDetail>(`/posts/${encodeURIComponent(id)}`, {
      signal,
      headers: { Authorization: false },
    });
  }

  listReviewQueue(page: number, signal: AbortSignal): Promise<AxiosResponse<ReviewQueuePage>> {
    return this.api.get<ReviewQueuePage>('/posts/review-queue', { params: { page }, signal });
  }

  getReviewQueuePost(id: string, signal: AbortSignal): Promise<AxiosResponse<ReviewQueueDetail>> {
    return this.api.get<ReviewQueueDetail>(`/posts/review-queue/${encodeURIComponent(id)}`, {
      signal,
    });
  }

  async decideReview(id: string, status: ReviewDecision): Promise<void> {
    await this.api.patch(`/posts/review-queue/${encodeURIComponent(id)}/decision`, { status });
  }
}
