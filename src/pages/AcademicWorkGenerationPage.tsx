import { isAxiosError } from 'axios';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';

import { FormMessage } from '@/components/FormMessage';
import { useApi } from '@/hooks/useApi';
import type { AcademicWork } from '@/models/academic-work.model';
import type { DraftPost } from '@/models/post.model';
import { AcademicWorkService } from '@/services/academic-work.service';
import { PostService } from '@/services/post.service';
import { extractAxiosErrorMessage } from '@/utils/extract-axios-error-message.util';

const uuidV7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function AcademicWorkGenerationPage() {
  const { id } = useParams();
  return <AcademicWorkGenerationContent key={id ?? 'invalid'} id={id} />;
}

function AcademicWorkGenerationContent({ id }: { id: string | undefined }) {
  const { t } = useTranslation();
  const api = useApi();
  const validId = id && uuidV7.test(id) ? id : null;
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<{
    attempt: number;
    work?: AcademicWork;
    error?: 'unavailable' | 'error';
  }>();
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState('');
  const [generatedDraft, setGeneratedDraft] = useState<DraftPost | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const current = settled?.attempt === attempt ? settled : undefined;

  useEffect(() => {
    if (!validId) return;
    const controller = new AbortController();
    void new AcademicWorkService(api).get(validId, controller.signal).then(
      ({ data }) => {
        if (!controller.signal.aborted) setSettled({ attempt, work: data });
      },
      (reason: unknown) => {
        if (!controller.signal.aborted) {
          setSettled({
            attempt,
            error:
              isAxiosError(reason) && reason.response?.status === 404 ? 'unavailable' : 'error',
          });
        }
      },
    );
    return () => controller.abort();
  }, [api, attempt, validId]);

  const work = current?.work;
  const status = !validId ? 'unavailable' : (current?.error ?? (work ? 'success' : 'loading'));
  const title = work?.title ?? t('academicWorkSelectedTitle');

  useEffect(() => {
    const previous = document.title;
    document.title = `${title} — ${t('appName')}`;
    return () => {
      document.title = previous;
    };
  }, [t, title]);

  useEffect(() => {
    if (status !== 'loading') heading.current?.focus();
  }, [status]);

  async function handleGenerate() {
    if (generating || !work) return;
    setGenerating(true);
    setGenerateError('');
    try {
      const { data } = await new PostService(api).generateDraftFromWork(work.id);
      setGeneratedDraft(data);
    } catch (reason: unknown) {
      if (isAxiosError(reason)) {
        const apiMessage = (reason.response?.data as { message?: unknown } | undefined)?.message;
        if (typeof apiMessage === 'string' && apiMessage.trim()) {
          setGenerateError(extractAxiosErrorMessage(reason));
        } else if (reason.response?.status === 409) {
          setGenerateError(t('academicWorkAlreadyHasPost'));
        } else if (reason.response?.status === 422) {
          setGenerateError(t('academicWorkSelectionRequiresAbstract'));
        } else {
          setGenerateError(t('academicWorkGenerateError'));
        }
      } else {
        setGenerateError(extractAxiosErrorMessage(reason));
      }
    } finally {
      setGenerating(false);
    }
  }

  const hasAbstract = Boolean(work?.abstract?.trim());

  return (
    <div className="mx-auto max-w-[75ch] px-4 pt-5 pb-10 sm:px-6 sm:pt-8 md:pb-16">
      <Link
        to={validId ? `/academic-works/${validId}` : '/academic-works'}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand hover:underline"
      >
        <span aria-hidden="true">←</span>
        {t('academicWorkBackToDetail')}
      </Link>
      {status === 'loading' && (
        <p role="status" className="mt-7 text-ink-secondary">
          {t('academicWorkLoading')}
        </p>
      )}
      {status === 'unavailable' && (
        <div className="mt-7 sm:mt-10">
          <h1 ref={heading} tabIndex={-1} className="text-3xl sm:text-4xl">
            {t('academicWorkUnavailable')}
          </h1>
          <p className="mt-4 text-ink-secondary">{t('academicWorkUnavailableMessage')}</p>
        </div>
      )}
      {status === 'error' && (
        <div className="mt-7 sm:mt-10">
          <h1 ref={heading} tabIndex={-1} className="text-3xl sm:text-4xl">
            {t('academicWorkError')}
          </h1>
          <button
            type="button"
            className="button button--secondary mt-5"
            onClick={() => setAttempt((value) => value + 1)}
          >
            {t('tryAgain')}
          </button>
        </div>
      )}
      {work && (
        <section className="mt-7 sm:mt-10">
          <p className="mb-3 text-xs font-bold tracking-[0.12em] text-brand uppercase">
            {t('academicWorksEyebrow')}
          </p>
          <h1 ref={heading} tabIndex={-1} className="text-[clamp(2rem,6vw,3.75rem)]">
            {t('academicWorkSelectedTitle')}
          </h1>
          <p className="mt-4 text-ink-secondary">{t('academicWorkSelectedIntro')}</p>
          <div className="mt-7 rounded-xl border border-line bg-surface p-5 sm:p-6">
            <h2 className="wrap-anywhere text-xl">{work.title}</h2>
            <p className="mt-2 text-sm text-ink-secondary">{work.source.name}</p>
            <p className="mt-4 text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap text-ink-secondary">
              {work.abstract || t('academicWorkNoAbstract')}
            </p>
          </div>
          {!hasAbstract && (
            <p className="mt-6 text-sm text-ink-secondary">
              {t('academicWorkSelectionRequiresAbstract')}
            </p>
          )}
          {hasAbstract && !generatedDraft && (
            <div className="mt-6">
              <p className="text-sm text-ink-secondary">{t('academicWorkGenerateNote')}</p>
              {generateError && (
                <div className="mt-4">
                  <FormMessage>{generateError}</FormMessage>
                </div>
              )}
              <button
                type="button"
                className="button button--primary mt-5"
                disabled={generating}
                onClick={() => void handleGenerate()}
              >
                {generating ? t('academicWorkGenerating') : t('academicWorkGenerateAction')}
              </button>
            </div>
          )}
          {generatedDraft && (
            <div className="mt-6 grid gap-5">
              <FormMessage kind="success">{t('academicWorkGenerateSuccessTitle')}</FormMessage>
              <div className="rounded-xl border border-line bg-surface p-5 sm:p-6">
                <p className="text-sm text-ink-secondary">
                  {t('academicWorkGenerateSuccessIntro')}
                </p>
                <h2 className="mt-4 wrap-anywhere text-2xl">{generatedDraft.title}</h2>
                <p className="mt-3 leading-relaxed wrap-anywhere whitespace-pre-wrap text-ink-secondary">
                  {generatedDraft.content}
                </p>
                <Link
                  className="button button--primary mt-5"
                  to={`/drafts/${encodeURIComponent(generatedDraft.id)}/edit`}
                >
                  {t('academicWorkOpenDraftEditor')}
                </Link>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
