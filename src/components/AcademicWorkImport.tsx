import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { FormMessage } from '@/components/FormMessage';
import { useApi } from '@/hooks/useApi';
import type { AcademicWorkSyncRequest, AcademicWorkSyncResult } from '@/models/academic-work.model';
import { AcademicWorkService } from '@/services/academic-work.service';

const JOURNALS = [
  { issn: '1932-6203', name: 'PLOS ONE' },
  { issn: '0028-0836', name: 'Nature' },
];

type JournalImport =
  | { result: AcademicWorkSyncResult; nextRequest?: AcademicWorkSyncRequest }
  | { result?: undefined; nextRequest: AcademicWorkSyncRequest };

function readText(form: FormData, field: string): string {
  const value = form.get(field);
  return typeof value === 'string' ? value.trim() : '';
}

function formatLocalDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function AcademicWorkImport({ onImported }: { onImported: () => void }) {
  const { t } = useTranslation();
  const api = useApi();
  const pending = useRef<AbortController | null>(null);
  const [loading, setLoading] = useState(false);
  const [invalidDates, setInvalidDates] = useState(false);
  const [imports, setImports] = useState<Partial<Record<string, JournalImport>>>({});

  useEffect(() => () => pending.current?.abort(), []);

  async function sync(requests: AcademicWorkSyncRequest[]) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    const service = new AcademicWorkService(api);
    let succeeded = false;
    try {
      for (const request of requests) {
        let update: JournalImport;
        try {
          // Each sync can make several Crossref requests; keep journal batches sequential.
          // oxlint-disable-next-line eslint/no-await-in-loop
          const { data } = await service.sync(request, controller.signal);
          succeeded = true;
          update = {
            result: data,
            nextRequest: data.nextCursor ? { ...request, cursor: data.nextCursor } : undefined,
          };
        } catch {
          update = { nextRequest: request };
        }
        if (controller.signal.aborted) return;
        setImports((current) => ({ ...current, [request.issn]: update }));
      }
      if (succeeded) onImported();
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    const form = new FormData(event.currentTarget);
    const submitter = event.nativeEvent.submitter;
    let fromDate = readText(form, 'fromDate');
    let untilDate = readText(form, 'untilDate');
    if (submitter instanceof HTMLButtonElement && submitter.value === 'week') {
      const today = new Date();
      untilDate = formatLocalDate(today);
      today.setDate(today.getDate() - 6);
      fromDate = formatLocalDate(today);
    }
    if (!fromDate || !untilDate || fromDate > untilDate) {
      setInvalidDates(true);
      return;
    }
    setInvalidDates(false);
    setImports({});
    void sync(
      JOURNALS.map((journal) => ({
        ...journal,
        fromDate,
        untilDate,
        requireAbstract: form.has('requireAbstract'),
      })),
    );
  }

  const nextRequests = JOURNALS.flatMap(({ issn }) => {
    const nextRequest = imports[issn]?.nextRequest;
    return nextRequest ? [nextRequest] : [];
  });
  const canContinue = Object.values(imports).some((entry) => entry?.result?.nextCursor);

  return (
    <section
      aria-labelledby="academic-work-import-heading"
      className="mt-6 grid gap-4 rounded-xl border border-line bg-surface p-5 sm:p-6"
    >
      <h2 id="academic-work-import-heading" className="text-2xl">
        {t('academicImportTitle')}
      </h2>
      <p className="text-sm text-ink-secondary">
        {t('academicImportJournals', { journals: JOURNALS.map(({ name }) => name).join(', ') })}
      </p>
      <form
        onSubmit={submit}
        onChange={() => {
          setInvalidDates(false);
        }}
      >
        <fieldset disabled={loading} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="form-field">
              <label htmlFor="import-from-date">{t('academicImportFromDate')}</label>
              <input id="import-from-date" name="fromDate" type="date" />
            </div>
            <div className="form-field">
              <label htmlFor="import-until-date">{t('academicImportUntilDate')}</label>
              <input id="import-until-date" name="untilDate" type="date" />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input name="requireAbstract" type="checkbox" />
            {t('academicImportRequireAbstract')}
          </label>
          <div className="flex flex-wrap gap-3">
            <button type="submit" value="week" formNoValidate className="button button--primary">
              {t('academicImportWeek')}
            </button>
            <button type="submit" className="button">
              {t('academicImportRange')}
            </button>
            {nextRequests.length > 0 && (
              <button
                type="button"
                className="button"
                onClick={() => {
                  setInvalidDates(false);
                  void sync(nextRequests);
                }}
              >
                {t(canContinue ? 'academicImportContinue' : 'tryAgain')}
              </button>
            )}
          </div>
        </fieldset>
      </form>
      {loading && <p role="status">{t('academicImportLoading')}</p>}
      {invalidDates && <FormMessage>{t('academicImportInvalidDates')}</FormMessage>}
      {JOURNALS.map(({ issn, name }) => {
        const entry = imports[issn];
        if (!entry) return null;
        const { result } = entry;
        return result ? (
          <FormMessage key={issn} kind="success">
            {t('academicImportResult', {
              journal: name,
              found: result.found,
              imported: result.imported,
              ignored: result.ignored,
            })}
          </FormMessage>
        ) : (
          <FormMessage key={issn}>{t('academicImportError', { journal: name })}</FormMessage>
        );
      })}
    </section>
  );
}
