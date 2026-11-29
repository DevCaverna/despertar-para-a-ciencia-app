import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, useParams } from 'react-router';

import { FormMessage } from '@/components/FormMessage';
import { LoadingState } from '@/components/LoadingState';
import { AcademicWorkAutocomplete } from '@/components/posts/AcademicWorkAutocomplete';
import { useApi } from '@/hooks/useApi';
import { draftSchema, type DraftValues } from '@/schemas/post.schemas';
import { PostService } from '@/services/post.service';
import { extractAxiosErrorMessage } from '@/utils/extract-axios-error-message.util';
import { translateValidationMessage } from '@/utils/validation-message';

export function DraftEditorPage() {
  const { id } = useParams();
  return <DraftEditorForm key={id ?? 'new'} id={id} />;
}

function DraftEditorForm({ id }: { id: string | undefined }) {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const api = useApi();
  const posts = useMemo(() => new PostService(api), [api]);
  const generatedFromWork = Boolean(
    (location.state as { generatedFromWork?: unknown } | null)?.generatedFromWork,
  );
  const [loading, setLoading] = useState(Boolean(id));
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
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
      {!submitted && generatedFromWork && !success && !error && !loadFailed && (
        <FormMessage kind="success">{t('draftGeneratedNotice')}</FormMessage>
      )}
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
            <span className="text-sm font-semibold text-ink-secondary">
              {t('draftAcademicSourceLabel')}
            </span>
            <Controller
              name="externalWorkId"
              control={control}
              render={({ field }) => (
                <AcademicWorkAutocomplete
                  value={field.value ?? null}
                  disabled={busy}
                  onChange={field.onChange}
                />
              )}
            />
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
