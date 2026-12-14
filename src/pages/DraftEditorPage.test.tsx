import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AcademicWork } from '@/models/academic-work.model';
import { DraftEditorPage } from '@/pages/DraftEditorPage';
import { AcademicWorkService } from '@/services/academic-work.service';
import { PostService } from '@/services/post.service';

const academicWork: AcademicWork = {
  id: '019abcde-f000-7000-8000-000000000003',
  doi: '10.1234/example',
  title: 'Pesquisa original',
  authors: ['Ada Lovelace'],
  abstract: 'Resumo da pesquisa.',
  publicationDate: '2026-09',
  journal: 'Revista científica',
  url: 'https://example.org/article',
  source: {
    id: '019abcde-f000-7000-8000-000000000004',
    name: 'Revista científica',
    issn: '12345678',
  },
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

beforeEach(() => {
  vi.spyOn(AcademicWorkService.prototype, 'list').mockResolvedValue({
    data: { items: [], page: 1, perPage: 20, hasNextPage: false },
  } as never);
  vi.spyOn(AcademicWorkService.prototype, 'get').mockRejectedValue(new Error('Não encontrado'));
});

function renderEditor(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Link to="/drafts/new">Novo formulário</Link>
      <Link to="/drafts/another-id/edit">Outro rascunho</Link>
      <Routes>
        <Route path="/drafts/new" element={<DraftEditorPage />} />
        <Route path="/drafts/:id/edit" element={<DraftEditorPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('editor de rascunhos', () => {
  it('limpa o formulário ao navegar da edição para um novo rascunho', async () => {
    vi.spyOn(PostService.prototype, 'getDraft').mockResolvedValue({
      data: { title: 'Anterior', content: 'Texto' },
    } as never);
    renderEditor('/drafts/draft-id/edit');
    expect(await screen.findByDisplayValue('Anterior')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Novo formulário' }));
    await waitFor(() => expect(screen.getByLabelText('Título')).toHaveValue(''));
    expect(screen.getByLabelText('Corpo do post')).toHaveValue('');
  });

  it('permite carregar outro rascunho depois de uma falha', async () => {
    vi.spyOn(PostService.prototype, 'getDraft')
      .mockRejectedValueOnce(new Error('Falha'))
      .mockResolvedValueOnce({ data: { title: 'Outro', content: 'Texto' } } as never);
    renderEditor('/drafts/draft-id/edit');
    expect(await screen.findByText('Falha')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Outro rascunho' }));
    expect(await screen.findByDisplayValue('Outro')).toBeInTheDocument();
    expect(screen.queryByText('Falha')).not.toBeInTheDocument();
  });
  it('rejeita campos vazios e cria um rascunho com título e conteúdo', async () => {
    const create = vi
      .spyOn(PostService.prototype, 'createDraft')
      .mockResolvedValue({ data: { id: 'draft-id' } } as never);
    vi.spyOn(PostService.prototype, 'getDraft').mockResolvedValue({
      data: { title: 'Título', content: 'Corpo' },
    } as never);
    renderEditor('/drafts/new');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    expect(await screen.findByText('Informe o título do post.')).toBeInTheDocument();
    expect(screen.getByText('Informe o corpo do post.')).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Título' } });
    fireEvent.change(screen.getByLabelText('Corpo do post'), { target: { value: 'Corpo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    await waitFor(() =>
      expect(create).toHaveBeenCalledWith({
        title: 'Título',
        content: 'Corpo',
        externalWorkId: null,
      }),
    );
  });

  it('associa um trabalho acadêmico ao criar um rascunho', async () => {
    const list = vi.spyOn(AcademicWorkService.prototype, 'list').mockResolvedValue({
      data: { items: [academicWork], page: 1, perPage: 10, hasNextPage: false },
    } as never);
    const create = vi
      .spyOn(PostService.prototype, 'createDraft')
      .mockResolvedValue({ data: { id: 'draft-id' } } as never);

    renderEditor('/drafts/new');

    const search = screen.getByRole('combobox', { name: 'Fonte acadêmica original' });
    fireEvent.change(search, { target: { value: 'Pesquisa' } });
    expect(await screen.findByRole('option', { name: /Pesquisa original/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: /Pesquisa original/ }));
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Título' } });
    fireEvent.change(screen.getByLabelText('Corpo do post'), { target: { value: 'Corpo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith({
        title: 'Título',
        content: 'Corpo',
        externalWorkId: academicWork.id,
      }),
    );
    expect(list).toHaveBeenCalledWith(1, 10, expect.any(AbortSignal), 'Pesquisa');
  });

  it('pesquisa pelo autor e mostra mais resultados sem carregar toda a lista', async () => {
    const laterWork = { ...academicWork, id: '019abcde-f000-7000-8000-000000000005' };
    const list = vi.spyOn(AcademicWorkService.prototype, 'list').mockImplementation((page) =>
      Promise.resolve({
        data: {
          items: [page === 1 ? academicWork : laterWork],
          page,
          perPage: 10,
          hasNextPage: page === 1,
        },
      } as never),
    );
    const create = vi
      .spyOn(PostService.prototype, 'createDraft')
      .mockResolvedValue({ data: { id: 'draft-id' } } as never);

    renderEditor('/drafts/new');

    fireEvent.change(screen.getByRole('combobox', { name: 'Fonte acadêmica original' }), {
      target: { value: 'Ada' },
    });
    expect(await screen.findByRole('option', { name: /Pesquisa original/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar mais resultados' }));
    expect(await screen.findByRole('option', { name: /Pesquisa original/ })).toBeInTheDocument();
    await waitFor(() => expect(list).toHaveBeenCalledWith(2, 10, expect.any(AbortSignal), 'Ada'));
    fireEvent.click(screen.getAllByRole('option', { name: /Pesquisa original/ })[1]);
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Título' } });
    fireEvent.change(screen.getByLabelText('Corpo do post'), { target: { value: 'Corpo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith({
        title: 'Título',
        content: 'Corpo',
        externalWorkId: laterWork.id,
      }),
    );
  });

  it('seleciona uma fonte usando as setas e Enter', async () => {
    vi.spyOn(AcademicWorkService.prototype, 'list').mockResolvedValue({
      data: { items: [academicWork], page: 1, perPage: 10, hasNextPage: false },
    } as never);
    const create = vi
      .spyOn(PostService.prototype, 'createDraft')
      .mockResolvedValue({ data: { id: 'draft-id' } } as never);

    renderEditor('/drafts/new');

    const search = screen.getByRole('combobox', { name: 'Fonte acadêmica original' });
    fireEvent.change(search, { target: { value: 'Ada' } });
    await screen.findByRole('option', { name: /Pesquisa original/ });
    fireEvent.keyDown(search, { key: 'ArrowDown' });
    fireEvent.keyDown(search, { key: 'Enter' });
    expect(screen.getByText('Fonte selecionada')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Título' } });
    fireEvent.change(screen.getByLabelText('Corpo do post'), { target: { value: 'Corpo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith({
        title: 'Título',
        content: 'Corpo',
        externalWorkId: academicWork.id,
      }),
    );
  });

  it('mantém o vínculo do trabalho acadêmico ao enviar o rascunho para revisão', async () => {
    vi.spyOn(PostService.prototype, 'getDraft').mockResolvedValue({
      data: {
        title: 'Título',
        content: 'Corpo',
        externalWorkId: academicWork.id,
      },
    } as never);
    vi.spyOn(AcademicWorkService.prototype, 'get').mockResolvedValue({
      data: academicWork,
    } as never);
    const update = vi.spyOn(PostService.prototype, 'updateDraft').mockResolvedValue({
      data: { title: 'Título', content: 'Corpo', externalWorkId: academicWork.id },
    } as never);
    const submit = vi.spyOn(PostService.prototype, 'submitDraft').mockResolvedValue();

    renderEditor('/drafts/draft-id/edit');

    expect(await screen.findByText('Pesquisa original')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Enviar para revisão' }));

    await waitFor(() =>
      expect(update).toHaveBeenCalledWith('draft-id', {
        title: 'Título',
        content: 'Corpo',
        externalWorkId: academicWork.id,
      }),
    );
    expect(submit).toHaveBeenCalledWith('draft-id');
  });

  it('permite remover o vínculo acadêmico de um rascunho existente', async () => {
    vi.spyOn(PostService.prototype, 'getDraft').mockResolvedValue({
      data: {
        title: 'Título',
        content: 'Corpo',
        externalWorkId: academicWork.id,
      },
    } as never);
    vi.spyOn(AcademicWorkService.prototype, 'get').mockResolvedValue({
      data: academicWork,
    } as never);
    const update = vi.spyOn(PostService.prototype, 'updateDraft').mockResolvedValue({
      data: { title: 'Título', content: 'Corpo', externalWorkId: null },
    } as never);

    renderEditor('/drafts/draft-id/edit');
    expect(await screen.findByText('Pesquisa original')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remover' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));

    await waitFor(() =>
      expect(update).toHaveBeenCalledWith('draft-id', {
        title: 'Título',
        content: 'Corpo',
        externalWorkId: null,
      }),
    );
  });

  it('carrega e salva um rascunho existente', async () => {
    vi.spyOn(PostService.prototype, 'getDraft').mockResolvedValue({
      data: { title: 'Anterior', content: 'Texto' },
    } as never);
    const update = vi
      .spyOn(PostService.prototype, 'updateDraft')
      .mockResolvedValue({ data: { title: 'Atualizado', content: 'Texto' } } as never);
    renderEditor('/drafts/draft-id/edit');
    expect(await screen.findByDisplayValue('Anterior')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Atualizado' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith('draft-id', {
        title: 'Atualizado',
        content: 'Texto',
        externalWorkId: null,
      }),
    );
    expect(await screen.findByText('Rascunho salvo.')).toBeInTheDocument();
  });

  it('não permite edição quando o rascunho não pode ser carregado', async () => {
    vi.spyOn(PostService.prototype, 'getDraft').mockRejectedValue(new Error('Falha'));
    renderEditor('/drafts/draft-id/edit');
    expect(await screen.findByText('Falha')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Salvar rascunho' })).not.toBeInTheDocument();
  });

  it('pré-vincula a fonte acadêmica via query mantendo título e conteúdo vazios e permite consultar resumo auxiliar somente leitura', async () => {
    vi.spyOn(AcademicWorkService.prototype, 'get').mockResolvedValue({
      data: academicWork,
    } as never);
    const generateSummary = vi
      .spyOn(AcademicWorkService.prototype, 'generateSummary')
      .mockResolvedValue({
        data: {
          externalWorkId: academicWork.id,
          summary: 'Resumo de apoio para o colaborador.',
          keyPoints: ['Ponto-chave de apoio'],
        },
      } as never);

    renderEditor(`/drafts/new?externalWorkId=${academicWork.id}`);

    expect(await screen.findByText('Pesquisa original')).toBeInTheDocument();
    expect(screen.getByLabelText('Título')).toHaveValue('');
    expect(screen.getByLabelText('Corpo do post')).toHaveValue('');

    fireEvent.click(screen.getByRole('button', { name: 'Gerar resumo auxiliar com IA' }));

    expect(await screen.findByText('Resumo de apoio para o colaborador.')).toBeInTheDocument();
    expect(screen.getByText('Ponto-chave de apoio')).toBeInTheDocument();
    expect(generateSummary).toHaveBeenCalledWith(academicWork.id, expect.any(AbortSignal));
    expect(screen.getByLabelText('Título')).toHaveValue('');
    expect(screen.getByLabelText('Corpo do post')).toHaveValue('');
  });
});
