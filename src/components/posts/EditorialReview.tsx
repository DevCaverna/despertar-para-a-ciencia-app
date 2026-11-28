import { isAxiosError } from 'axios';
import type { User } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormMessage } from '@/components/FormMessage';
import { ReviewAcademicWork } from '@/components/posts/ReviewAcademicWork';
import { useApi } from '@/hooks/useApi';
import type { ReviewDecision, ReviewQueueDetail, ReviewQueuePage } from '@/models/post.model';
import { PostService } from '@/services/post.service';

export function EditorialReview({ user }: { user: User }) {
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let active = true;
    void user.getIdTokenResult().then(
      ({ claims }) => {
        if (active) setIsAdmin(Array.isArray(claims.roles) && claims.roles.includes('ADMIN'));
      },
      () => {
        if (active) setIsAdmin(false);
      },
    );
    return () => {
      active = false;
    };
  }, [user]);

  return isAdmin ? <ReviewQueue /> : null;
}

type ReviewOutcome = ReviewDecision | 'unavailable';
type LoadResult<T> = T | 'error' | null;

function ReviewQueue() {
  const { t } = useTranslation();
  const api = useApi();
  const [request, setRequest] = useState({ page: 1 });
  const { page } = request;
  const [queue, setQueue] = useState<LoadResult<ReviewQueuePage>>(null);
  const [selectedId, setSelectedId] = useState<string>();
  const [outcome, setOutcome] = useState<ReviewOutcome>();

  useEffect(() => {
    const controller = new AbortController();
    void new PostService(api).listReviewQueue(request.page, controller.signal).then(
      ({ data }) => {
        if (!controller.signal.aborted) setQueue(data);
      },
      () => {
        if (!controller.signal.aborted) setQueue('error');
      },
    );
    return () => controller.abort();
  }, [api, request]);

  function loadPage(nextPage: number) {
    setSelectedId(undefined);
    setQueue(null);
    setRequest({ page: nextPage });
  }

  function finishReview(result: ReviewOutcome) {
    setOutcome(result);
    loadPage(1);
  }

  return (
    <section
      aria-labelledby="editorial-review"
      className="max-w-4xl border-t border-line pt-8 pb-16"
    >
      <h2 id="editorial-review" className="mb-5 text-3xl">
        {t('reviewTitle')}
      </h2>
      {outcome && (
        <FormMessage kind={outcome === 'unavailable' ? 'error' : 'success'}>
          {t(
            outcome === 'unavailable'
              ? 'reviewUnavailable'
              : outcome === 'PUBLISHED'
                ? 'reviewPublished'
                : 'reviewRejected',
          )}
        </FormMessage>
      )}
      {selectedId ? (
        <ReviewPost
          key={selectedId}
          id={selectedId}
          onBack={() => setSelectedId(undefined)}
          onComplete={finishReview}
        />
      ) : (
        <div className="mt-4 grid gap-4">
          {queue === null && <p role="status">{t('loading')}</p>}
          {queue === 'error' && (
            <div className="grid justify-items-start gap-3">
              <FormMessage>{t('reviewQueueError')}</FormMessage>
              <button type="button" className="button" onClick={() => loadPage(page)}>
                {t('tryAgain')}
              </button>
            </div>
          )}
          {queue && queue !== 'error' && (
            <>
              {queue.items.length === 0 && <p>{t('reviewEmpty')}</p>}
              {queue.items.length > 0 && (
                <ul className="grid gap-3">
                  {queue.items.map((post) => (
                    <li key={post.id}>
                      <button
                        type="button"
                        className="grid w-full cursor-pointer gap-1 rounded-lg border border-line bg-surface px-4 py-3 text-left wrap-anywhere hover:border-brand"
                        onClick={() => {
                          setSelectedId(post.id);
                          setOutcome(undefined);
                        }}
                      >
                        <span className="font-semibold">{post.title}</span>
                        <span className="text-sm text-ink-secondary">
                          {post.author
                            ? t('feedByAuthor', { name: post.author.name })
                            : t('feedUnknownAuthor')}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {(page > 1 || queue.hasNextPage) && (
                <nav
                  aria-label={t('reviewPagination')}
                  className="flex flex-wrap items-center gap-3"
                >
                  <button
                    type="button"
                    className="button"
                    disabled={page === 1}
                    onClick={() => loadPage(page - 1)}
                  >
                    {t('feedPrevious')}
                  </button>
                  <span aria-current="page">{t('feedPage', { page })}</span>
                  <button
                    type="button"
                    className="button"
                    disabled={!queue.hasNextPage}
                    onClick={() => loadPage(page + 1)}
                  >
                    {t('feedNext')}
                  </button>
                </nav>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}

function ReviewPost({
  id,
  onBack,
  onComplete,
}: {
  id: string;
  onBack: () => void;
  onComplete: (outcome: ReviewOutcome) => void;
}) {
  const { t } = useTranslation();
  const api = useApi();
  const [post, setPost] = useState<LoadResult<ReviewQueueDetail> | 'unavailable'>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void new PostService(api).getReviewQueuePost(id, controller.signal).then(
      ({ data }) => {
        if (!controller.signal.aborted) setPost(data);
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        const status = isAxiosError(error) ? error.response?.status : undefined;
        setPost(status === 404 ? 'unavailable' : 'error');
      },
    );
    return () => controller.abort();
  }, [api, id]);

  async function decide(status: ReviewDecision) {
    setSaving(true);
    setSaveError(false);
    try {
      await new PostService(api).decideReview(id, status);
      onComplete(status);
    } catch (error) {
      const code = isAxiosError(error) ? error.response?.status : undefined;
      if (code === 404 || code === 409) {
        onComplete('unavailable');
      } else {
        setSaveError(true);
        setSaving(false);
      }
    }
  }

  return (
    <div className="mt-4 grid justify-items-start gap-5">
      <button
        type="button"
        className="button"
        disabled={saving}
        onClick={post === 'unavailable' ? () => onComplete('unavailable') : onBack}
      >
        {t('reviewBack')}
      </button>
      {post === null && <p role="status">{t('loading')}</p>}
      {post === 'error' && <FormMessage>{t('postErrorMessage')}</FormMessage>}
      {post === 'unavailable' && <FormMessage>{t('reviewUnavailable')}</FormMessage>}
      {post && post !== 'error' && post !== 'unavailable' && (
        <div className="w-full">
          <div className="grid items-start gap-4 md:grid-cols-2">
            <article className="min-w-0 rounded-xl border border-line bg-surface p-5 sm:p-7">
              <h3 className="text-2xl wrap-anywhere">{post.title}</h3>
              <p className="mt-2 text-sm wrap-anywhere text-ink-secondary">
                {post.author
                  ? t('feedByAuthor', { name: post.author.name })
                  : t('feedUnknownAuthor')}
              </p>
              <p className="mt-6 leading-relaxed wrap-anywhere whitespace-pre-wrap">
                {post.content}
              </p>
            </article>
            <ReviewAcademicWork work={post.externalWork} />
          </div>
          {saveError && (
            <div className="mt-4">
              <FormMessage>{t('reviewSaveError')}</FormMessage>
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              className="button button--primary"
              disabled={saving}
              onClick={() => void decide('PUBLISHED')}
            >
              {t('reviewApprove')}
            </button>
            <button
              type="button"
              className="button"
              disabled={saving}
              onClick={() => void decide('REJECTED')}
            >
              {t('reviewReject')}
            </button>
          </div>
          {saving && (
            <p role="status" className="mt-3">
              {t('completing')}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
