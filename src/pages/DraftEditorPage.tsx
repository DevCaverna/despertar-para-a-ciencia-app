import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';

import { FormMessage } from '@/components/FormMessage';
import { LoadingState } from '@/components/LoadingState';
import { useApi } from '@/hooks/useApi';
import type { AcademicWork, AcademicWorkPage } from '@/models/academic-work.model';
import { draftSchema, type DraftValues } from '@/schemas/post.schemas';
import { AcademicWorkService } from '@/services/academic-work.service';
import { PostService } from '@/services/post.service';
import { extractAxiosErrorMessage } from '@/utils/extract-axios-error-message.util';
import { translateValidationMessage } from '@/utils/validation-message';

const WORKS_PER_PAGE = 20;

type AcademicWorksResult = { status: 'success'; data: AcademicWorkPage } | { status: 'error' };

type SelectedAcademicWorkResult =
  | { id: string; status: 'success'; work: AcademicWork }
  | { id: string; status: 'error' };

export function DraftEditorPage() {
  const { id } = useParams();
  return <DraftEditorForm key={id ?? 'new'} id={id} />;
}

function DraftEditorForm({ id }: { id: string | undefined }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const api = useApi();
  const posts = useMemo(() => new PostService(api), [api]);
  const [loading, setLoading] = useState(Boolean(id));
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [worksPage, setWorksPage] = useState(1);
  const [worksAttempt, setWorksAttempt] = useState(0);
  const [worksResult, setWorksResult] = useState<{
    page: number;
    attempt: number;
    result: AcademicWorksResult;
  }>();
  const [selectedWorkResult, setSelectedWorkResult] = useState<SelectedAcademicWorkResult>();
  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<DraftValues>({
    resolver: zodResolver(draftSchema),
    defaultValues: { title: '', content: '', externalWorkId: null },
  });
  const externalWorkId = useWatch({ control, name: 'externalWorkId' });
  const currentWorks =
    worksResult?.page === worksPage && worksResult.attempt === worksAttempt
      ? worksResult.result
      : undefined;
  const availableWorks = currentWorks?.status === 'success' ? currentWorks.data.items : [];
  const selectedWorkFromPage = availableWorks.find((work) => work.id === externalWorkId);
  const currentSelectedWork =
    selectedWorkResult?.id === externalWorkId ? selectedWorkResult : undefined;
  const selectedWork =
    selectedWorkFromPage ??
    (currentSelectedWork?.status === 'success' ? currentSelectedWork.work : undefined);

  useEffect(() => {
    if (!id) return;
    let active = true;
    posts
      .getDraft(id)
      .then(({ data }) => {
        if (active)
          reset({
            title: data.title,
            content: data.content,
            externalWorkId: data.externalWorkId ?? null,
          });
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(extractAxiosErrorMessage(reason, 'draft'));
          setLoadFailed(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, posts, reset]);

  useEffect(() => {
    const controller = new AbortController();
    void new AcademicWorkService(api).list(worksPage, WORKS_PER_PAGE, controller.signal).then(
      ({ data }) => {
        if (!controller.signal.aborted)
          setWorksResult({
            page: worksPage,
            attempt: worksAttempt,
            result: { status: 'success', data },
          });
      },
      () => {
        if (!controller.signal.aborted)
          setWorksResult({
            page: worksPage,
            attempt: worksAttempt,
            result: { status: 'error' },
          });
      },
    );
    return () => controller.abort();
  }, [api, worksAttempt, worksPage]);

  useEffect(() => {
    if (!externalWorkId) return;
    const controller = new AbortController();
    void new AcademicWorkService(api).get(externalWorkId, controller.signal).then(
      ({ data }) => {
        if (!controller.signal.aborted)
          setSelectedWorkResult({ id: externalWorkId, status: 'success', work: data });
      },
      () => {
        if (!controller.signal.aborted)
          setSelectedWorkResult({ id: externalWorkId, status: 'error' });
      },
    );
    return () => controller.abort();
  }, [api, externalWorkId]);

  async function save(values: DraftValues) {
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      if (id) {
        const { data } = await posts.updateDraft(id, values);
        reset({
          title: data.title,
          content: data.content,
          externalWorkId:
            data.externalWorkId === undefined ? values.externalWorkId : data.externalWorkId,
        });
        setSuccess(t('draftSaved'));
      } else {
        const { data } = await posts.createDraft(values);
        navigate(`/drafts/${data.id}/edit`, { replace: true });
      }
    } catch (reason) {
      setError(extractAxiosErrorMessage(reason, 'draft'));
    } finally {
      setBusy(false);
    }
  }

  async function submitForReview(values: DraftValues) {
    if (!id) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await posts.updateDraft(id, values);
      await posts.submitDraft(id);
      setSubmitted(true);
    } catch (reason) {
      setError(extractAxiosErrorMessage(reason, 'draft'));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingState label={t('loadingDraft')} />;

  return (
    <section
      className="mx-auto w-[calc(100%_-_3rem)] max-w-3xl py-12 max-[720px]:w-[calc(100%_-_2rem)]"
      aria-labelledby="draft-editor-heading"
    >
      <Link className="mb-6 inline-block text-sm" to="/drafts">
        {t('backToDrafts')}
      </Link>
      <h1 id="draft-editor-heading" className="mb-2 font-editorial text-3xl">
        {t(id ? 'editDraft' : 'createDraft')}
      </h1>
      <p className="mb-8 text-ink-secondary">{t('draftEditorDescription')}</p>
      {error && <FormMessage>{error}</FormMessage>}
      {success && <FormMessage kind="success">{success}</FormMessage>}
      {submitted && (
        <div className="grid justify-items-start gap-4">
          <FormMessage kind="success">{t('draftSubmittedForReview')}</FormMessage>
          <Link className="button" to="/drafts">
            {t('backToDrafts')}
          </Link>
        </div>
      )}
      {!loadFailed && !submitted && (
        <form
          className="mt-4 grid gap-5 rounded-xl border border-line bg-surface p-6"
          onSubmit={handleSubmit(save)}
          noValidate
        >
          <div className="form-field">
            <label htmlFor="draft-title">{t('draftTitle')}</label>
            <input
              id="draft-title"
              {...register('title')}
              readOnly={busy}
              aria-invalid={Boolean(errors.title)}
            />
            {errors.title && (
              <span className="field-error" role="alert">
                {translateValidationMessage(errors.title.message ?? '')}
              </span>
            )}
          </div>
          <div className="form-field">
            <label htmlFor="draft-content">{t('draftContent')}</label>
            <textarea
              id="draft-content"
              rows={14}
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-ink focus:border-brand focus:outline-brand"
              {...register('content')}
              readOnly={busy}
              aria-invalid={Boolean(errors.content)}
            />
            {errors.content && (
              <span className="field-error" role="alert">
                {translateValidationMessage(errors.content.message ?? '')}
              </span>
            )}
          </div>
          <div className="form-field">
            <label htmlFor="draft-academic-source">{t('draftAcademicSourceLabel')}</label>
            <Controller
              name="externalWorkId"
              control={control}
              render={({ field }) => (
                <select
                  id="draft-academic-source"
                  name={field.name}
                  ref={field.ref}
                  value={field.value ?? ''}
                  onBlur={field.onBlur}
                  onChange={(event) => field.onChange(event.target.value || null)}
                  disabled={busy}
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-ink focus:border-brand focus:outline-brand"
                >
                  <option value="">{t('draftAcademicSourceNone')}</option>
                  {externalWorkId && !availableWorks.some((work) => work.id === externalWorkId) && (
                    <option value={externalWorkId}>
                      {selectedWork?.title ??
                        t(
                          currentSelectedWork?.status === 'error'
                            ? 'academicWorkUnavailable'
                            : 'academicWorkLoading',
                        )}
                    </option>
                  )}
                  {availableWorks.map((work) => (
                    <option key={work.id} value={work.id}>
                      {work.title} — {work.source.name}
                    </option>
                  ))}
                </select>
              )}
            />
            {currentWorks === undefined && (
              <p role="status" className="text-sm text-ink-secondary">
                {t('academicWorksLoading')}
              </p>
            )}
            {currentWorks?.status === 'error' && (
              <div className="grid justify-items-start gap-2">
                <FormMessage>{t('draftAcademicSourceLoadingError')}</FormMessage>
                <button
                  type="button"
                  className="button"
                  disabled={busy}
                  onClick={() => setWorksAttempt((attempt) => attempt + 1)}
                >
                  {t('tryAgain')}
                </button>
              </div>
            )}
            {currentSelectedWork?.status === 'error' && !selectedWorkFromPage && (
              <FormMessage>{t('draftAcademicSourceSelectedError')}</FormMessage>
            )}
            {currentWorks?.status === 'success' && (
              <nav
                aria-label={t('academicWorksPagination')}
                className="flex flex-wrap items-center gap-3 text-sm"
              >
                {worksPage > 1 && (
                  <button
                    type="button"
                    className="button"
                    disabled={busy}
                    onClick={() => setWorksPage((page) => page - 1)}
                  >
                    {t('feedPrevious')}
                  </button>
                )}
                <span aria-current="page">
                  {t('academicWorksPage', {
                    page: new Intl.NumberFormat(i18n.resolvedLanguage).format(worksPage),
                  })}
                </span>
                {currentWorks.data.hasNextPage && (
                  <button
                    type="button"
                    className="button"
                    disabled={busy}
                    onClick={() => setWorksPage((page) => page + 1)}
                  >
                    {t('feedNext')}
                  </button>
                )}
              </nav>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button className="button" type="submit" disabled={busy}>
              {busy ? t('savingDraft') : t('saveDraft')}
            </button>
            {id && (
              <button
                className="button button--primary"
                type="button"
                disabled={busy}
                onClick={handleSubmit(submitForReview)}
              >
                {busy ? t('submittingDraft') : t('submitDraft')}
              </button>
            )}
          </div>
          {id && <p className="text-sm text-ink-secondary">{t('submitDraftDescription')}</p>}
        </form>
      )}
    </section>
  );
}
