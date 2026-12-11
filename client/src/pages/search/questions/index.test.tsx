import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {fireEvent, render, screen, within} from '@testing-library/react';
import {http, HttpResponse} from 'msw';
import {setupServer} from 'msw/node';
import {MemoryRouter} from 'react-router';
import {afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import type {QuestionByQuery} from '../../../types/QuestionTypes';
import QuestionsList from './index';

const auth = vi.hoisted(() => {
  vi.stubEnv('VITE_API_URL', 'http://localhost:5000');
  return {isAuthenticated: false};
});

vi.mock('../../../context/AuthContext.tsx', () => ({
  useAuth: () => ({isAuthenticated: auth.isAuthenticated}),
}));

vi.mock('../../../components/questions/questionsGrid/QuestionsGrid.tsx', () => ({
  default: () => null,
}));

const question: QuestionByQuery = {
  _id: '1',
  posted_on: '2026-01-01',
  title: 'Question',
  problem_description: 'Description',
  solution_tried: 'Solution',
  module: 'Module',
  github_repo: '',
  status: 'open',
  author: {_id: 'author', first_name: 'Author', user_photo: ''},
  tags: [],
  answers: [],
  saved_by: [],
};

const requests: string[] = [];
const server = setupServer(
  http.get('http://localhost:5000/question', ({request}) => {
    const filter = new URL(request.url).searchParams.get('filter');
    if (filter === null) {
      return new HttpResponse(null, {status: 400});
    }

    requests.push(filter);
    if (filter === 'All') {
      return HttpResponse.json([question, {...question, _id: '2'}]);
    }
    if (['Popular', 'Oldest', 'Unanswered', 'Solved'].includes(filter)) {
      return HttpResponse.json([question]);
    }
    return new HttpResponse(null, {status: 400});
  })
);

beforeAll(() => server.listen());
beforeEach(() => {
  auth.isAuthenticated = false;
  requests.length = 0;
});
afterEach(() => server.resetHandlers());
afterAll(() => {
  server.close();
  vi.unstubAllEnvs();
});

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: {queries: {retry: false}},
  });

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <QuestionsList />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('QuestionsList', () => {
  it('displays the number of questions returned by the default request', async () => {
    renderPage();

    expect(
      await screen.findByRole('heading', {name: 'Search among 2 questions'})
    ).toBeInTheDocument();
    expect(requests).toEqual(['All']);
    expect(screen.queryByRole('link', {name: 'Ask a question'})).not.toBeInTheDocument();
  });

  it('shows the ask question link for an authenticated user', async () => {
    auth.isAuthenticated = true;
    renderPage();

    expect(
      await screen.findByRole('heading', {name: 'Search among 2 questions'})
    ).toBeInTheDocument();
    expect(screen.getByRole('link', {name: 'Ask a question'})).toHaveAttribute(
      'href',
      '/search/questions/askQuestion'
    );
  });

  it.each(['Popular', 'Oldest', 'Unanswered', 'Solved'])(
    'fetches the %s filter when its list option is clicked',
    async (filter) => {
      renderPage();
      await screen.findByRole('heading', {name: 'Search among 2 questions'});

      const list = screen.getByRole('list', {hidden: true});
      fireEvent.click(within(list).getByText(filter));

      expect(
        await screen.findByRole('heading', {name: 'Search among 1 questions'})
      ).toBeInTheDocument();
      expect(requests).toEqual(['All', filter]);
    }
  );

  it('fetches the selected filter when a select option is clicked', async () => {
    renderPage();
    await screen.findByRole('heading', {name: 'Search among 2 questions'});

    fireEvent.click(screen.getByRole('option', {name: 'Oldest'}));

    expect(
      await screen.findByRole('heading', {name: 'Search among 1 questions'})
    ).toBeInTheDocument();
    expect(requests).toEqual(['All', 'Oldest']);
  });
});
