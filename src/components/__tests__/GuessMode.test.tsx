import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';

const MOCK_LYRICS = [
  'One two three four five',
  'Six seven eight nine ten',
  'Eleven twelve thirteen fourteen fifteen',
  'Sixteen seventeen eighteen nineteen twenty',
  'Twentyone twentytwo twentythree twentyfour twentyfive.',
].join('\n');

const MOCK_LRCLIB_RESPONSE = [
  {
    id: 888001,
    trackName: 'Bohemian Rhapsody',
    artistName: 'Queen',
    instrumental: false,
    plainLyrics: MOCK_LYRICS,
  },
];

function mockFetchSuccess() {
  return vi.fn().mockResolvedValue({
    ok: true,
    json: async () => MOCK_LRCLIB_RESPONSE,
  });
}

describe('Adivinhe a Música Game Mode', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    vi.stubGlobal('fetch', mockFetchSuccess());
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('switches to Adivinhe a Música mode, shows title guess form and live score, and reduces score as words are revealed', async () => {
    const user = userEvent.setup();
    render(<App />);

    const wordInput = await screen.findByLabelText(/Digite uma palavra da música/i);
    expect(screen.queryByLabelText(/Adivinhe o nome da música/i)).not.toBeInTheDocument();

    const guessModeBtn = screen.getByRole('button', { name: 'Adivinhe a Música' });
    await user.click(guessModeBtn);
    expect(guessModeBtn).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByLabelText(/Adivinhe o nome da música/i)).toBeEnabled();
    expect(screen.getByText(/Pontuação atual:/i).textContent).toContain('1000');

    // Reveal 1 word out of 25 (4%) -> score drops from 1000 to 964
    await user.type(wordInput, 'one');
    expect(screen.getByText(/Pontuação atual:/i).textContent).toContain('964');
  });

  it('shows feedback on wrong title guess and keeps round active', async () => {
    const user = userEvent.setup();
    render(<App />);

    await screen.findByLabelText(/Digite uma palavra da música/i);
    await user.click(screen.getByRole('button', { name: 'Adivinhe a Música' }));

    const titleInput = screen.getByLabelText(/Adivinhe o nome da música/i);
    await user.type(titleInput, 'We Will Rock You');
    await user.click(screen.getByRole('button', { name: 'Adivinhar Música' }));

    expect(screen.getByText(/não é o nome desta música/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Digite uma palavra da música/i)).toBeEnabled();
  });

  it('wins immediately when guessing the song title with partial lyrics, showing score and neutral remaining words', async () => {
    const user = userEvent.setup();
    render(<App />);

    const wordInput = await screen.findByLabelText(/Digite uma palavra da música/i);
    await user.click(screen.getByRole('button', { name: 'Adivinhe a Música' }));

    // Reveal 2 out of 25 words (8%)
    await user.type(wordInput, 'one');
    await user.type(wordInput, 'two');

    const titleInput = screen.getByLabelText(/Adivinhe o nome da música/i);
    await user.type(titleInput, 'bohemian rhapsody');
    await user.click(screen.getByRole('button', { name: 'Adivinhar Música' }));

    await waitFor(() => {
      expect(screen.getByText(/Parabéns! Você acertou o nome da música!/i)).toBeInTheDocument();
    });

    expect(screen.getByText('928 pontos')).toBeInTheDocument();
    expect(screen.getByText(/revelando 8% da letra \(2 de 25 palavras\)/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Bohemian Rhapsody/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Queen/).length).toBeGreaterThan(0);

    const board = screen.getByLabelText('Letra da música');
    expect(board.textContent).toContain('twentyfive');
    expect(board.querySelectorAll('.revealed-player').length).toBe(2);
    expect(board.querySelectorAll('.revealed-remaining').length).toBe(23);
    expect(board.querySelectorAll('.revealed-missed').length).toBe(0);
  });

  it('gives a higher score when guessing with fewer revealed words and applies 15% hint penalty', async () => {
    const user = userEvent.setup();
    localStorage.setItem('complete-musica-mode', 'guess');

    // Run 1: guess with 0 words revealed + artist hint -> 1000 * 0.85 = 850
    const { unmount } = render(<App />);
    await screen.findByLabelText(/Digite uma palavra da música/i);

    await user.click(screen.getByRole('button', { name: /Pedir Dica — Revelar Artista/i }));
    await user.type(screen.getByLabelText(/Adivinhe o nome da música/i), 'Bohemian Rhapsody');
    await user.click(screen.getByRole('button', { name: 'Adivinhar Música' }));

    expect(screen.getByText('850 pontos')).toBeInTheDocument();
    expect(screen.getByText(/Com dica do artista \(-15%\)/i)).toBeInTheDocument();
    unmount();

    // Run 2: guess with 5 out of 25 words revealed (20%), no hint -> 820
    render(<App />);
    const wordInput2 = await screen.findByLabelText(/Digite uma palavra da música/i);
    for (const w of ['one', 'two', 'three', 'four', 'five']) {
      await user.type(wordInput2, w);
    }
    await user.type(screen.getByLabelText(/Adivinhe o nome da música/i), 'Bohemian Rhapsody');
    await user.click(screen.getByRole('button', { name: 'Adivinhar Música' }));

    expect(screen.getByText('820 pontos')).toBeInTheDocument();
  });

  it('sanitizes LRCLIB title and inverted artist so user wins by typing strictly the song title', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          {
            id: 888002,
            trackName: 'Beatles - Yesterday',
            artistName: 'Beatles, The',
            instrumental: false,
            plainLyrics: MOCK_LYRICS,
          },
        ],
      })
    );

    localStorage.setItem('complete-musica-mode', 'guess');
    render(<App />);

    await screen.findByLabelText(/Digite uma palavra da música/i);
    await user.type(screen.getByLabelText(/Adivinhe o nome da música/i), 'Yesterday');
    await user.click(screen.getByRole('button', { name: 'Adivinhar Música' }));

    await waitFor(() => {
      expect(screen.getByText(/Parabéns! Você acertou o nome da música!/i)).toBeInTheDocument();
    });

    expect(screen.getByText('1000 pontos')).toBeInTheDocument();
    expect(screen.getAllByText('Yesterday').length).toBeGreaterThan(0);
    expect(screen.getAllByText('The Beatles').length).toBeGreaterThan(0);
    expect(screen.queryByText('Beatles - Yesterday')).not.toBeInTheDocument();
  });
});
