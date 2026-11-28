import { useTranslation } from 'react-i18next';

import type { ReviewExternalWork } from '@/models/post.model';

function originalUrl(value: string | null): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export function ReviewAcademicWork({ work }: { work: ReviewExternalWork | null }) {
  const { t, i18n } = useTranslation();
  const linkClass = 'font-medium text-brand underline underline-offset-4';
  const url = work && originalUrl(work.url);
  const doiUrl = work && `https://doi.org/${work.doi.split('/').map(encodeURIComponent).join('/')}`;

  return (
    <section
      aria-labelledby="review-academic-work"
      className="min-w-0 rounded-xl border border-line bg-surface p-5 wrap-anywhere sm:p-7"
    >
      <h3 id="review-academic-work" className="text-xl">
        {t('reviewSourceHeading')}
      </h3>
      {work ? (
        <>
          <p className="mt-4 text-base font-semibold">{work.title}</p>
          <dl className="mt-3 grid gap-x-3 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
            {work.authors.length > 0 && (
              <>
                <dt className="text-ink-secondary">{t('reviewSourceAuthors')}</dt>
                <dd>{new Intl.ListFormat(i18n.resolvedLanguage).format(work.authors)}</dd>
              </>
            )}
            {work.journal && (
              <>
                <dt className="text-ink-secondary">{t('reviewSourceJournal')}</dt>
                <dd>{work.journal}</dd>
              </>
            )}
            {work.publicationDate && (
              <>
                <dt className="text-ink-secondary">{t('reviewSourceDate')}</dt>
                <dd>{work.publicationDate}</dd>
              </>
            )}
            <dt className="text-ink-secondary">{t('reviewSourceDoi')}</dt>
            <dd>
              <a className={linkClass} href={doiUrl ?? undefined} target="_blank" rel="noreferrer">
                {work.doi}
              </a>
            </dd>
          </dl>
          {url && url !== doiUrl && (
            <a
              className={`mt-3 inline-block text-sm ${linkClass}`}
              href={url}
              target="_blank"
              rel="noreferrer"
            >
              {t('reviewSourceOriginalLink')}
            </a>
          )}
          <h4 className="mt-5 text-base font-semibold">{t('reviewSourceAbstract')}</h4>
          <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap text-ink-secondary">
            {work.abstract || t('reviewSourceNoAbstract')}
          </p>
        </>
      ) : (
        <p className="mt-3 text-sm text-ink-secondary">{t('reviewSourceMissing')}</p>
      )}
    </section>
  );
}
