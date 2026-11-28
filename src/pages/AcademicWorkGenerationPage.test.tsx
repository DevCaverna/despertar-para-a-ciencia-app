import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AcademicWork } from '@/models/academic-work.model';
import type { DraftPost } from '@/models/post.model';
import { AcademicWorkGenerationPage } from '@/pages/AcademicWorkGenerationPage';
import { AcademicWorkService } from '@/services/academic-work.service';
import { PostService } from '@/services/post.service';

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

const generatedDraft: DraftPost = {
  id: '019abcde-f000-7000-8000-000000000010',
  authorId: '019abcde-f000-7000-8000-000000000001',
  externalWorkId: workWithAbstract.id,
  title: 'Descobertas sobre ciência',
  content: 'Texto inicial do rascunho gerado.',
  status: 'DRAFT',
  rejectionReason: null,
  publishedAt: null,
  createdAt: '2026-11-28T14:00:00.000Z',
  updatedAt: '2026-11-28T14:00:00.000Z',
};

function renderGeneration(path = `/academic-works/${workWithAbstract.id}/generate`) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/academic-works/:id/generate" element={<AcademicWorkGenerationPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('AcademicWorkGenerationPage', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('gera rascunho em DRAFT a partir do trabalho e exibe link para edição', async () => {
    vi.spyOn(AcademicWorkService.prototype, 'get').mockResolvedValue({
      data: workWithAbstract,
    } as AxiosResponse<AcademicWork>);
    const generate = vi.spyOn(PostService.prototype, 'generateDraftFromWork').mockResolvedValue({
      data: generatedDraft,
    } as AxiosResponse<DraftPost>);

    renderGeneration();

    const button = await screen.findByRole('button', { name: 'Gerar rascunho' });
    await userEvent.click(button);

    await waitFor(() => expect(generate).toHaveBeenCalledWith(workWithAbstract.id));
    expect(await screen.findByRole('status')).toHaveTextContent('Rascunho gerado');
    expect(screen.getByRole('heading', { name: generatedDraft.title })).toBeVisible();
    expect(screen.getByText(generatedDraft.content)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Abrir no editor de rascunhos' })).toHaveAttribute(
      'href',
      `/drafts/${generatedDraft.id}/edit`,
    );
  });

  it('não permite iniciar geração quando o trabalho não possui resumo', async () => {
    vi.spyOn(AcademicWorkService.prototype, 'get').mockResolvedValue({
      data: { ...workWithAbstract, abstract: null },
    } as AxiosResponse<AcademicWork>);
    const generate = vi.spyOn(PostService.prototype, 'generateDraftFromWork');

    renderGeneration();

    expect(
      await screen.findByText('É necessário um resumo para iniciar a geração assistida.'),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Gerar rascunho' })).not.toBeInTheDocument();
    expect(generate).not.toHaveBeenCalled();
  });

  it('exibe mensagens de conflito (409) e indisponibilidade (503) preservando a tentativa', async () => {
    vi.spyOn(AcademicWorkService.prototype, 'get').mockResolvedValue({
      data: workWithAbstract,
    } as AxiosResponse<AcademicWork>);
    vi.spyOn(PostService.prototype, 'generateDraftFromWork')
      .mockRejectedValueOnce(
        new AxiosError('Conflict', undefined, undefined, undefined, {
          status: 409,
          statusText: 'Conflict',
          headers: new AxiosHeaders(),
          config: { headers: new AxiosHeaders() },
          data: {},
        }),
      )
      .mockRejectedValueOnce(
        new AxiosError('Service Unavailable', undefined, undefined, undefined, {
          status: 503,
          statusText: 'Service Unavailable',
          headers: new AxiosHeaders(),
          config: { headers: new AxiosHeaders() },
          data: {},
        }),
      );

    renderGeneration();

    await userEvent.click(await screen.findByRole('button', { name: 'Gerar rascunho' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Já existe um post vinculado a este trabalho acadêmico.',
    );

    await userEvent.click(screen.getByRole('button', { name: 'Gerar rascunho' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível gerar o rascunho agora. Tente novamente em instantes.',
    );
  });

  it('exibe estado de indisponível quando o trabalho retorna 404', async () => {
    vi.spyOn(AcademicWorkService.prototype, 'get').mockRejectedValue(
      new AxiosError('Not Found', undefined, undefined, undefined, {
        status: 404,
        statusText: 'Not Found',
        headers: new AxiosHeaders(),
        config: { headers: new AxiosHeaders() },
        data: {},
      }),
    );

    renderGeneration();

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Trabalho não encontrado' }),
    ).toBeVisible();
  });
});

