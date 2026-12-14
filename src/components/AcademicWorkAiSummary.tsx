import { isAxiosError } from 'axios';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormMessage } from '@/components/FormMessage';
import { useApi } from '@/hooks/useApi';
import type { AcademicWorkSummary } from '@/models/academic-work.model';
import { AcademicWorkService } from '@/services/academic-work.service';
import { extractAxiosErrorMessage } from '@/utils/extract-axios-error-message.util';

interface SummaryErrorState {
  workId: string;
  message: string;
}

export function AcademicWorkAiSummary({
  workId,
  hasAbstract,
  summary,
  onSummaryGenerated,
}: {
  workId: string;
  hasAbstract?: boolean;
  summary: AcademicWorkSummary | null;
  onSummaryGenerated: (summary: AcademicWorkSummary) => void;
}) {
  const { t } = useTranslation();
  const api = useApi();
  const headingId = useId();
  const [generatingForWorkId, setGeneratingForWorkId] = useState<string | null>(null);
  const [errorState, setErrorState] = useState<SummaryErrorState | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
    };
  }, []);

  const activeSummary = summary && summary.externalWorkId === workId ? summary : null;
  const uniqueKeyPoints = activeSummary ? [...new Set(activeSummary.keyPoints)] : [];
  const generating = generatingForWorkId === workId;
  const error = errorState?.workId === workId ? errorState.message : '';

  async function handleGenerate() {
    if (generating || hasAbstract === false) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setGeneratingForWorkId(workId);
    setErrorState(null);

    try {
      const { data } = await new AcademicWorkService(api).generateSummary(
        workId,
        controller.signal,
      );
      if (!controller.signal.aborted) {
        onSummaryGenerated(data);
      }
    } catch (reason: unknown) {
      if (controller.signal.aborted) return;
      if (isAxiosError(reason)) {
        const apiMessage = (reason.response?.data as { message?: unknown } | undefined)?.message;
        if (typeof apiMessage === 'string' && apiMessage.trim()) {
          setErrorState({ workId, message: extractAxiosErrorMessage(reason) });
        } else if (reason.response?.status === 422) {
          setErrorState({ workId, message: t('academicWorkSummaryRequiresAbstract') });
        } else {
          setErrorState({ workId, message: t('academicWorkSummaryError') });
        }
      } else {
        setErrorState({ workId, message: extractAxiosErrorMessage(reason) });
      }
    } finally {
      if (!controller.signal.aborted) {
        setGeneratingForWorkId((current) => (current === workId ? null : current));
      }
    }
  }

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-xl border border-line bg-surface p-5 sm:p-6"
    >
      <h2 id={headingId} className="text-xl">
        {t('academicWorkSummaryTitle')}
      </h2>
      <p className="mt-2 text-sm text-ink-secondary">
        {hasAbstract === false
          ? t('academicWorkSummaryRequiresAbstract')
          : t('academicWorkSummaryIntro')}
      </p>
      {hasAbstract !== false && (
        <>
          <p className="mt-2 text-sm text-ink-secondary">{t('academicWorkSummaryNote')}</p>
          {error && (
            <div className="mt-4">
              <FormMessage>{error}</FormMessage>
            </div>
          )}
          <button
            type="button"
            className="button button--secondary mt-5"
            disabled={generating}
            onClick={() => void handleGenerate()}
          >
            {generating
              ? t('academicWorkSummaryGenerating')
              : activeSummary
                ? t('academicWorkSummaryRegenerateAction')
                : t('academicWorkSummaryAction')}
          </button>
        </>
      )}
      {activeSummary && (
        <div className="mt-6 border-t border-line pt-5">
          <h3 className="text-base font-semibold text-ink">{t('academicWorkSummaryHeading')}</h3>
          <p className="mt-2 leading-relaxed wrap-anywhere whitespace-pre-wrap text-ink-secondary">
            {activeSummary.summary}
          </p>
          {uniqueKeyPoints.length > 0 && (
            <div className="mt-4">
              <h4 className="text-sm font-semibold text-ink">
                {t('academicWorkSummaryKeyPoints')}
              </h4>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-ink-secondary">
                {uniqueKeyPoints.map((point) => (
                  <li key={point} className="wrap-anywhere">
                    {point}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
