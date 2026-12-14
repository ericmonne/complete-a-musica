import { formatRevealedPercentage } from '../engine/guessGame';
import {
  GameMode,
  GameStatus,
  GuessScoreResult,
  SongData,
  WinReason,
} from '../types/game';

interface CompletionBannerProps {
  gameMode: GameMode;
  gameStatus: GameStatus;
  winReason: WinReason | null;
  song: SongData | null;
  playerFoundCount: number;
  totalCount: number;
  hintUsed: boolean;
  guessScore: GuessScoreResult | null;
  onNewSong: () => void;
}

export function CompletionBanner({
  gameMode,
  gameStatus,
  winReason,
  song,
  playerFoundCount,
  totalCount,
  hintUsed,
  guessScore,
  onNewSong,
}: CompletionBannerProps) {
  if (!song || (gameStatus !== 'won' && gameStatus !== 'gave_up')) {
    return null;
  }

  const isWon = gameStatus === 'won';
  const showGuessScoring =
    isWon && (gameMode === 'guess' || winReason === 'guessed_title') && guessScore !== null;
  const isGuessedTitle = winReason === 'guessed_title';
  const pctLabel = formatRevealedPercentage(guessScore?.revealedPercentage ?? 0);

  return (
    <section
      className={`result-banner ${isWon ? 'result-won' : 'result-gave-up'}`}
      role="status"
      aria-live="polite"
    >
      <div className="result-content">
        <span className="result-tag">
          {isWon
            ? isGuessedTitle
              ? '🎯 Música Adivinhada!'
              : '🎉 Concluído!'
            : 'Fim de Jogo'}
        </span>
        <h2 className="result-title">
          {isWon
            ? isGuessedTitle
              ? 'Parabéns! Você acertou o nome da música!'
              : 'Concluído! Você completou a letra toda!'
            : 'Você desistiu desta rodada'}
        </h2>
        <p className="result-song">
          <strong>{song.title}</strong> — {song.artist}
        </p>
        {showGuessScoring ? (
          <>
            <div className="result-score-box">
              <span className="result-score-value">{guessScore.score} pontos</span>
              <span className="result-score-rank">{guessScore.rankLabel}</span>
            </div>
            <p className="result-stats">
              Você acertou revelando {pctLabel} da letra ({playerFoundCount} de{' '}
              {totalCount} palavras) •{' '}
              {hintUsed ? 'Com dica do artista (-15%)' : 'Sem usar dica'}
            </p>
          </>
        ) : (
          <p className="result-stats">
            {isWon
              ? `${totalCount} de ${totalCount} palavras descobertas • ${
                  hintUsed ? 'Com dica do artista' : 'Sem usar dica'
                }`
              : gameMode === 'guess'
                ? `Você acertou ${playerFoundCount} de ${totalCount} palavras (${pctLabel} da letra) • 0 pontos. As palavras destacadas em vermelho/coral abaixo eram as que faltavam.`
                : `Você acertou ${playerFoundCount} de ${totalCount} palavras. As palavras destacadas em vermelho/coral abaixo eram as que faltavam.`}
          </p>
        )}
      </div>

      <button type="button" className="btn btn-primary" onClick={onNewSong}>
        Jogar Nova Música
      </button>
    </section>
  );
}
