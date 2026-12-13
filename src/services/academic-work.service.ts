import type { AxiosInstance, AxiosResponse } from 'axios';

import type {
  AcademicWork,
  AcademicWorkPage,
  AcademicWorkSummary,
  AcademicWorkSyncRequest,
  AcademicWorkSyncResult,
} from '@/models/academic-work.model';

export class AcademicWorkService {
  constructor(private readonly api: AxiosInstance) {}

  list(
    page: number,
    perPage: number,
    signal?: AbortSignal,
    search?: string,
  ): Promise<AxiosResponse<AcademicWorkPage>> {
    const params = search ? { page, perPage, search } : { page, perPage };
    return this.api.get<AcademicWorkPage>('/academic-works', { params, signal });
  }

  get(id: string, signal?: AbortSignal): Promise<AxiosResponse<AcademicWork>> {
    return this.api.get<AcademicWork>(`/academic-works/${encodeURIComponent(id)}`, { signal });
  }

  sync(request: AcademicWorkSyncRequest, signal?: AbortSignal) {
    // A synchronization can query up to ten Crossref pages sequentially.
    return this.api.post<AcademicWorkSyncResult>('/academic-works/sync', request, {
      signal,
      timeout: 110_000,
    });
  }

  generateSummary(id: string, signal?: AbortSignal): Promise<AxiosResponse<AcademicWorkSummary>> {
    return this.api.post<AcademicWorkSummary>(
      `/academic-works/${encodeURIComponent(id)}/summary`,
      undefined,
      { signal, timeout: 30_000 },
    );
  }
}
