import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { FormMessage } from '@/components/FormMessage';
import { useApi } from '@/hooks/useApi';
import type { AcademicWork } from '@/models/academic-work.model';
import { AcademicWorkService } from '@/services/academic-work.service';

const MIN_SEARCH_LENGTH = 2;
const RESULTS_PER_PAGE = 10;

type SelectedWork =
  | { id: string; status: 'error' }
  | { id: string; status: 'success'; work: AcademicWork };

export function AcademicWorkAutocomplete({
  value,
  disabled,
  onChange,
}: {
  value: string | null;
  disabled: boolean;
  onChange: (id: string | null) => void;
}) {
  const { t } = useTranslation();
  const api = useApi();
  const listboxId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const selectedWorkCache = useRef(new Map<string, AcademicWork>());
  const [query, setQuery] = useState('');
  const [request, setRequest] = useState({ page: 1, search: '', retry: 0 });
  const [selectedWork, setSelectedWork] = useState<SelectedWork>();
  const [items, setItems] = useState<AcademicWork[]>([]);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const debounceTimer = useRef<number | undefined>(undefined);
  const { search } = request;
  const hasSearchTerm = search.length >= MIN_SEARCH_LENGTH;
  const selected = selectedWork?.id === value ? selectedWork : undefined;
  const showResults = open && hasSearchTerm;

  useEffect(() => () => window.clearTimeout(debounceTimer.current), []);

  useEffect(() => {
    if (!value || selectedWorkCache.current.has(value)) return;
    const controller = new AbortController();
    void new AcademicWorkService(api).get(value, controller.signal).then(
      ({ data }) => {
        if (!controller.signal.aborted) {
          selectedWorkCache.current.set(value, data);
          setSelectedWork({ id: value, status: 'success', work: data });
        }
      },
      () => {
        if (!controller.signal.aborted) setSelectedWork({ id: value, status: 'error' });
      },
    );
    return () => controller.abort();
  }, [api, value]);

  useEffect(() => {
    if (request.search.length < MIN_SEARCH_LENGTH) return;
    const controller = new AbortController();
    void new AcademicWorkService(api)
      .list(request.page, RESULTS_PER_PAGE, controller.signal, request.search)
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setItems((current) => (request.page === 1 ? data.items : [...current, ...data.items]));
        setHasNextPage(data.hasNextPage);
        setActiveIndex(-1);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [api, request]);

  function choose(work: AcademicWork) {
    selectedWorkCache.current.set(work.id, work);
    setSelectedWork({ id: work.id, status: 'success', work });
    onChange(work.id);
    setQuery('');
    window.clearTimeout(debounceTimer.current);
    setRequest((current) => ({ ...current, page: 1, search: '' }));
    setItems([]);
    setOpen(false);
    setActiveIndex(-1);
  }

  function clearSelection() {
    onChange(null);
    setSelectedWork(undefined);
    setQuery('');
    window.clearTimeout(debounceTimer.current);
    setRequest((current) => ({ ...current, page: 1, search: '' }));
    setOpen(false);
    inputRef.current?.focus();
  }

  function updateQuery(nextQuery: string) {
    setQuery(nextQuery);
    window.clearTimeout(debounceTimer.current);
    debounceTimer.current = window.setTimeout(() => {
      const nextSearch = nextQuery.trim();
      if (nextSearch === search) return;
      setRequest((current) => ({ ...current, page: 1, search: nextSearch }));
      setItems([]);
      setHasNextPage(false);
      setError(false);
      setLoading(nextSearch.length >= MIN_SEARCH_LENGTH);
      setActiveIndex(-1);
    }, 250);
  }

  function loadMore() {
    setLoading(true);
    setError(false);
    setRequest((current) => ({ ...current, page: current.page + 1 }));
  }

  function retrySearch() {
    setLoading(true);
    setError(false);
    setRequest((current) => ({ ...current, retry: current.retry + 1 }));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => Math.min(index + 1, items.length - 1));
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
      return;
    }
    if (event.key === 'Enter' && open && activeIndex >= 0 && items[activeIndex]) {
      event.preventDefault();
      choose(items[activeIndex]);
    }
  }

  const activeOptionId =
    showResults && activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined;

  return (
    <div className="grid gap-3">
      {value && (
        <div className="flex items-start justify-between gap-3 rounded-lg border border-line bg-canvas-alt p-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-ink-secondary">
              {t('draftAcademicSourceSelected')}
            </p>
            <p className="mt-1 wrap-anywhere text-sm font-medium">
              {selected?.status === 'success'
                ? selected.work.title
                : t(
                    selected?.status === 'error'
                      ? 'academicWorkUnavailable'
                      : 'academicWorkLoading',
                  )}
            </p>
            {selected?.status === 'success' && (
              <p className="mt-1 wrap-anywhere text-xs text-ink-secondary">
                {selected.work.authors.join(', ')}
                {selected.work.journal ? ` · ${selected.work.journal}` : ''}
                {` · DOI: ${selected.work.doi}`}
              </p>
            )}
          </div>
          <button
            type="button"
            className="button button--text shrink-0"
            disabled={disabled}
            onClick={clearSelection}
          >
            {t('draftAcademicSourceRemove')}
          </button>
        </div>
      )}
      <div className="relative">
        <input
          ref={inputRef}
          id="draft-academic-source"
          type="search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showResults}
          aria-controls={listboxId}
          aria-activedescendant={activeOptionId}
          aria-label={t('draftAcademicSourceLabel')}
          autoComplete="off"
          placeholder={t('draftAcademicSourcePlaceholder')}
          value={query}
          disabled={disabled}
          className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-ink focus:border-brand focus:outline-brand"
          onFocus={() => setOpen(true)}
          onBlur={() => {
            window.setTimeout(() => {
              if (!inputRef.current?.contains(document.activeElement)) setOpen(false);
            }, 0);
          }}
          onChange={(event) => {
            updateQuery(event.target.value);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
        />
        {showResults && (
          <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-line bg-surface shadow-lg">
            <ul id={listboxId} role="listbox" className="max-h-80 overflow-y-auto py-1">
              {items.map((work, index) => (
                <li
                  id={`${listboxId}-option-${index}`}
                  key={work.id}
                  role="option"
                  aria-selected={work.id === value}
                  className={`cursor-pointer px-3 py-2.5 text-sm wrap-anywhere ${
                    index === activeIndex ? 'bg-canvas-alt' : 'hover:bg-canvas-alt'
                  }`}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(work)}
                >
                  <span className="block font-medium text-ink">{work.title}</span>
                  <span className="mt-1 block text-xs text-ink-secondary">
                    {[work.authors.slice(0, 3).join(', '), work.journal, `DOI: ${work.doi}`]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </li>
              ))}
            </ul>
            {loading && (
              <p role="status" className="px-3 py-3 text-sm text-ink-secondary">
                {t('draftAcademicSourceSearching')}
              </p>
            )}
            {!loading && !error && items.length === 0 && (
              <p role="status" className="px-3 py-3 text-sm text-ink-secondary">
                {t('draftAcademicSourceNoResults')}
              </p>
            )}
            {error && (
              <div className="grid gap-2 p-3">
                <FormMessage>{t('draftAcademicSourceSearchError')}</FormMessage>
                <button type="button" className="button justify-self-start" onClick={retrySearch}>
                  {t('tryAgain')}
                </button>
              </div>
            )}
            {hasNextPage && !error && (
              <button
                type="button"
                className="w-full border-t border-line px-3 py-2.5 text-left text-sm font-semibold text-brand hover:bg-canvas-alt"
                disabled={loading}
                onMouseDown={(event) => event.preventDefault()}
                onClick={loadMore}
              >
                {t(loading ? 'draftAcademicSourceSearching' : 'draftAcademicSourceMoreResults')}
              </button>
            )}
          </div>
        )}
      </div>
      <p className="text-xs text-ink-secondary">
        {t('draftAcademicSourceHint', { count: MIN_SEARCH_LENGTH })}
      </p>
    </div>
  );
}
