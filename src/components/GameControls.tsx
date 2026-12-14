import { FormEvent, RefObject, useEffect, useState } from 'react';
import { GameMode, GameStatus } from '../types/game';

interface GameControlsProps {
  inputValue: string;
  inputRef: RefObject<HTMLInputElement>;
  gameMode: GameMode;
  gameStatus: GameStatus;
  revealedCount: number;
  totalCount: number;
  lastMatchCount: number;
  currentGuessScore: number;
  titleGuessValue: string;
  titleGuessFeedback: string | null;
  onInputChange: (value: string) => void;
  onTitleGuessChange: (value: string) => void;
  onTitleGuessSubmit: () => void;
  onGiveUp: () => void;
}

export function GameControls({
  inputValue,
  inputRef,
  gameMode,
  gameStatus,
  revealedCount,
  totalCount,
  lastMatchCount,
  currentGuessScore,
  titleGuessValue,
  titleGuessFeedback,
  onInputChange,
  onTitleGuessChange,
  onTitleGuessSubmit,
  onGiveUp,
}: GameControlsProps) {
  const [confirmingGiveUp, setConfirmingGiveUp] = useState(false);

  useEffect(() => {
    setConfirmingGiveUp(false);
  }, [gameStatus]);

  useEffect(() => {
    if (!confirmingGiveUp) return;
    const timer = setTimeout(() => {
      setConfirmingGiveUp(false);
    }, 4000);
    return () => clearTimeout(timer);
  }, [confirmingGiveUp]);

  const progressPct = totalCount > 0 ? Math.round((revealedCount / totalCount) * 100) : 0;
  const isPlaying = gameStatus === 'playing';
  const isGuessMode = gameMode === 'guess';

  const handleTitleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!isPlaying || !titleGuessValue.trim()) return;
    onTitleGuessSubmit();
  };

  return (
    <section className="controls-sticky" aria-label="Controles do jogo">
      <div className="controls-row">
        <div className="input-wrapper">
          <label htmlFor="word-guess-input" className="sr-only">
            Digite uma palavra da música
          </label>
          <input
            id="word-guess-input"
            ref={inputRef}
            type="text"
            className="word-input"
            value={inputValue}
            onChange={(e) => onInputChange(e.target.value)}
            placeholder={
              isPlaying
                ? 'Digite uma palavra da música...'
                : 'Aguarde ou sorteie uma nova música'
            }
            disabled={!isPlaying}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
          />
          {lastMatchCount > 0 && isPlaying && (
            <span key={`${revealedCount}-${lastMatchCount}`} className="match-badge" aria-live="polite">
              +{lastMatchCount}
            </span>
          )}
        </div>

        <div className="progress-box">
          <div className="progress-text">
            <span>
              <strong>{revealedCount}</strong> / {totalCount} palavras
            </span>
            <span className="progress-pct">{progressPct}%</span>
          </div>
          <div
            className="progress-track"
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
          {isGuessMode && isPlaying && (
            <span className="live-score-pill" aria-live="polite">
              Pontuação atual: <strong>{currentGuessScore}</strong> pts
            </span>
          )}
        </div>

        {isPlaying && (
          <div className="give-up-box">
            {!confirmingGiveUp ? (
              <button
                type="button"
                className="btn btn-danger-outline"
                onClick={() => setConfirmingGiveUp(true)}
              >
                Desistir
              </button>
            ) : (
              <div className="give-up-confirm">
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => {
                    setConfirmingGiveUp(false);
                    onGiveUp();
                  }}
                >
                  Confirmar desistência?
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setConfirmingGiveUp(false)}
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {isGuessMode && isPlaying && (
        <div className="title-guess-section">
          <form className="title-guess-form" onSubmit={handleTitleSubmit}>
            <label htmlFor="title-guess-input" className="title-guess-label">
              Adivinhe o nome da música
            </label>
            <div className="title-guess-controls">
              <input
                id="title-guess-input"
                type="text"
                className="title-guess-input"
                value={titleGuessValue}
                onChange={(e) => onTitleGuessChange(e.target.value)}
                placeholder="Já sabe qual é? Digite o nome da música..."
                autoComplete="off"
                spellCheck={false}
              />
              <button
                type="submit"
                className="btn btn-guess"
                disabled={!titleGuessValue.trim()}
              >
                Adivinhar Música
              </button>
            </div>
          </form>
          {titleGuessFeedback && (
            <p className="title-guess-feedback" role="status" aria-live="polite">
              {titleGuessFeedback}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
