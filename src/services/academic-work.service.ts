import type { AxiosInstance, AxiosResponse } from 'axios';

import type {
  AcademicWork,
  AcademicWorkPage,
  AcademicWorkSyncRequest,
  AcademicWorkSyncResult,
} from '@/models/academic-work.model';

export class AcademicWorkService {
  constructor(private readonly api: AxiosInstance) {}

  list(
    page: number,
    perPage: number,
    signal?: AbortSignal,
  ): Promise<AxiosResponse<AcademicWorkPage>> {
    return this.api.get<AcademicWorkPage>('/academic-works', { params: { page, perPage }, signal });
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
}
