import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AcademicWork, AcademicWorkSummary } from '@/models/academic-work.model';
import { AcademicWorkDetailPage } from '@/pages/AcademicWorkDetailPage';
import { DraftEditorPage } from '@/pages/DraftEditorPage';
import { AcademicWorkService } from '@/services/academic-work.service';

const workWithAbstract: AcademicWork = {
  id: '019abcde-f000-7000-8000-000000000003',
  doi: '10.1234/example',
  title: 'A scientific article',
  authors: ['Ada Lovelace'],
  abstract: 'A study about science.',
  publicationDate: '2025-06',
  journal: 'Science Journal',
  url: 'https://example.com/article',
  source: {
    id: '019abcde-f000-7000-8000-000000000004',
    name: 'Science Journal',
    issn: '12345678',
  },
};

const auxiliarySummary: AcademicWorkSummary = {
  externalWorkId: workWithAbstract.id,
  summary: 'Resumo explicativo de apoio sobre o artigo.',
  keyPoints: ['Primeiro ponto-chave do estudo', 'Segundo ponto observado no resumo'],
};

function renderDetail(path = `/academic-works/${workWithAbstract.id}`) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/academic-works/:id" element={<AcademicWorkDetailPage />} />
        <Route path="/drafts/new" element={<DraftEditorPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('AcademicWorkDetailPage', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('gera resumo auxiliar com IA na própria página sem criar ou preencher um post', async () => {
    vi.spyOn(AcademicWorkService.prototype, 'get').mockResolvedValue({
      data: workWithAbstract,
    } as AxiosResponse<AcademicWork>);
    const generateSummary = vi
      .spyOn(AcademicWorkService.prototype, 'generateSummary')
      .mockResolvedValue({
        data: auxiliarySummary,
      } as AxiosResponse<AcademicWorkSummary>);

    renderDetail();

    const button = await screen.findByRole('button', { name: 'Gerar resumo auxiliar com IA' });
    await userEvent.click(button);

    await waitFor(() =>
      expect(generateSummary).toHaveBeenCalledWith(workWithAbstract.id, expect.any(AbortSignal)),
    );
    expect(await screen.findByText(auxiliarySummary.summary)).toBeVisible();
    expect(screen.getByText('Primeiro ponto-chave do estudo')).toBeVisible();
    expect(screen.getByText('Segundo ponto observado no resumo')).toBeVisible();
    expect(
      screen.getByText(
        'Apenas para apoio: este resumo é gerado por IA para consulta e nunca cria nem preenche uma postagem automaticamente.',
      ),
    ).toBeVisible();
    expect(screen.getByRole('heading', { level: 1, name: workWithAbstract.title })).toBeVisible();
  });

  it('abre um rascunho em branco vinculado ao trabalho e exibe o resumo auxiliar apenas para leitura', async () => {
    vi.spyOn(AcademicWorkService.prototype, 'get').mockResolvedValue({
      data: workWithAbstract,
    } as AxiosResponse<AcademicWork>);
    vi.spyOn(AcademicWorkService.prototype, 'generateSummary').mockResolvedValue({
      data: auxiliarySummary,
    } as AxiosResponse<AcademicWorkSummary>);

    renderDetail();

    await userEvent.click(
      await screen.findByRole('button', { name: 'Gerar resumo auxiliar com IA' }),
    );
    expect(await screen.findByText(auxiliarySummary.summary)).toBeVisible();

    await userEvent.click(
      screen.getByRole('link', { name: 'Escrever rascunho sobre este trabalho' }),
    );

    expect(await screen.findByRole('heading', { name: 'Criar rascunho' })).toBeVisible();
    expect(screen.getByLabelText('Título')).toHaveValue('');
    expect(screen.getByLabelText('Corpo do post')).toHaveValue('');
    expect(screen.getByText(workWithAbstract.title)).toBeVisible();
    expect(screen.getByText(auxiliarySummary.summary)).toBeVisible();
  });

  it('não permite gerar resumo auxiliar quando o trabalho não possui resumo', async () => {
    vi.spyOn(AcademicWorkService.prototype, 'get').mockResolvedValue({
      data: { ...workWithAbstract, abstract: null },
    } as AxiosResponse<AcademicWork>);
    const generateSummary = vi.spyOn(AcademicWorkService.prototype, 'generateSummary');

    renderDetail();

    expect(
      await screen.findByText(
        'É necessário um resumo (abstract) no trabalho para gerar o resumo auxiliar com IA.',
      ),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Gerar resumo auxiliar com IA' })).toBeNull();
    expect(
      screen.getByRole('link', { name: 'Escrever rascunho sobre este trabalho' }),
    ).toBeVisible();
    expect(generateSummary).not.toHaveBeenCalled();
  });

  it('exibe mensagens de erro (422 e 503) preservando o detalhe do trabalho', async () => {
    vi.spyOn(AcademicWorkService.prototype, 'get').mockResolvedValue({
      data: workWithAbstract,
    } as AxiosResponse<AcademicWork>);
    vi.spyOn(AcademicWorkService.prototype, 'generateSummary')
      .mockRejectedValueOnce(
        new AxiosError('Unprocessable Entity', undefined, undefined, undefined, {
          status: 422,
          statusText: 'Unprocessable Entity',
          headers: {},
          config: { headers: new AxiosHeaders() },
          data: {},
        }),
      )
      .mockRejectedValueOnce(
        new AxiosError('Service Unavailable', undefined, undefined, undefined, {
          status: 503,
          statusText: 'Service Unavailable',
          headers: {},
          config: { headers: new AxiosHeaders() },
          data: {},
        }),
      );

    renderDetail();

    const button = await screen.findByRole('button', { name: 'Gerar resumo auxiliar com IA' });
    await userEvent.click(button);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'É necessário um resumo (abstract) no trabalho para gerar o resumo auxiliar com IA.',
    );

    await userEvent.click(button);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível gerar o resumo auxiliar agora. Tente novamente em instantes.',
    );
  });
});
