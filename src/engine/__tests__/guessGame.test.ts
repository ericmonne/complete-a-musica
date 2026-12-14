import { describe, expect, it } from 'vitest';
import {
  calculateGuessScore,
  cleanArtistName,
  cleanSongTitle,
  formatRevealedPercentage,
  getAcceptedTitleVariants,
  isSongTitleMatch,
} from '../guessGame';

describe('calculateGuessScore', () => {
  it('awards maximum score (1000) at 0% revealed and minimum score (100) at 100% revealed', () => {
    const zeroPct = calculateGuessScore(0, 100, false);
    expect(zeroPct.score).toBe(1000);
    expect(zeroPct.revealedPercentage).toBe(0);
    expect(zeroPct.hintPenaltyApplied).toBe(false);
    expect(zeroPct.rankLabel).toBe('Ouvido Absoluto');

    const halfPct = calculateGuessScore(50, 100, false);
    expect(halfPct.score).toBe(550);
    expect(halfPct.revealedPercentage).toBe(50);
    expect(halfPct.rankLabel).toBe('Bom de Memória');

    const fullPct = calculateGuessScore(100, 100, false);
    expect(fullPct.score).toBe(100);
    expect(fullPct.revealedPercentage).toBe(100);
    expect(fullPct.rankLabel).toBe('No Detalhe');
  });

  it('strictly rewards guessing with a smaller percentage of revealed lyrics', () => {
    const scores = [0, 5, 20, 45, 70, 95, 100].map(
      (revealed) => calculateGuessScore(revealed, 100, false).score
    );
    for (let i = 1; i < scores.length; i++) {
      expect(scores[i - 1]).toBeGreaterThan(scores[i]);
    }
  });

  it('applies 15% penalty when artist hint was used and maps rank tiers', () => {
    const withHint = calculateGuessScore(0, 100, true);
    expect(withHint.baseScore).toBe(1000);
    expect(withHint.score).toBe(850);
    expect(withHint.hintPenaltyApplied).toBe(true);

    expect(calculateGuessScore(20, 100, false).rankLabel).toBe('Mestre Musical');
    expect(calculateGuessScore(60, 100, false).rankLabel).toBe('Na Trave');
  });

  it('formats revealed percentages cleanly in pt-BR style', () => {
    expect(formatRevealedPercentage(0)).toBe('0%');
    expect(formatRevealedPercentage(25)).toBe('25%');
    expect(formatRevealedPercentage(12.5)).toBe('12,5%');
  });
});

describe('isSongTitleMatch', () => {
  it('matches exact, case-insensitive, unaccented, and punctuation-stripped titles', () => {
    expect(isSongTitleMatch('evidencias', 'Evidências', 'Chitãozinho & Xororó')).toBe(true);
    expect(isSongTitleMatch("Don't Stop Me Now", "Don’t Stop Me Now", 'Queen')).toBe(true);
    expect(isSongTitleMatch('dont stop me now', "Don't Stop Me Now", 'Queen')).toBe(true);
    expect(isSongTitleMatch('anna julia', 'Anna Júlia', 'Los Hermanos')).toBe(true);
  });

  it('strips artist prefixes/suffixes, track numbers, and catalog edition noise', () => {
    expect(
      isSongTitleMatch(
        'As Long as You Love Me',
        'Backstreet Boys - Backstreet Boys - 01-03 As Long as You Love Me',
        'Backstreet Boys'
      )
    ).toBe(true);
    expect(
      isSongTitleMatch('I Want It That Way', 'Backstreet Boys-I Want It That Way', 'Backstreet Boys')
    ).toBe(true);
    expect(isSongTitleMatch('I Want You Back', '16-I WANT YOU BACK - NSYNC', '*NSYNC')).toBe(true);
    expect(
      isSongTitleMatch('Drowning', 'Backstreet Boys - Drowning (Official HD Video)', 'Backstreet Boys')
    ).toBe(true);
    expect(
      isSongTitleMatch('Já Que Você Não Me Quer Mais', 'Já Que Você Não Me Quer Mais (Ao Vivo)', 'Seu Jorge')
    ).toBe(true);
    expect(
      isSongTitleMatch('Enquanto Houver Sol', 'Enquanto Houver Sol (Remix)', 'Titãs')
    ).toBe(true);
    expect(
      isSongTitleMatch('Closer', 'The Chainsmokers - Closer  ft. Halsey', 'The Chainsmokers')
    ).toBe(true);
    expect(
      isSongTitleMatch('Evidências - Chitãozinho & Xororó', 'Evidências', 'Chitãozinho & Xororó')
    ).toBe(true);
    expect(isSongTitleMatch('Yesterday', 'Beatles - Yesterday', 'Beatles, The')).toBe(true);
    expect(isSongTitleMatch('September', 'Earth, Wind & Fire - September', 'Earth Wind')).toBe(true);
    expect(isSongTitleMatch('Sugar', 'Sugar - System Of A Down', 'System of a Down')).toBe(true);
  });

  it('cleans inverted artist names and embedded band/number prefixes while keeping real hyphens', () => {
    expect(cleanArtistName('Beatles, The')).toBe('The Beatles');
    expect(cleanArtistName('Goo Goo Dolls, The')).toBe('The Goo Goo Dolls');
    expect(cleanArtistName('Shakira, Wyclef Jean')).toBe('Shakira, Wyclef Jean');

    expect(cleanSongTitle('Beatles - Yesterday', 'Beatles, The')).toBe('Yesterday');
    expect(cleanSongTitle('Earth, Wind & Fire - September', 'Earth Wind')).toBe('September');
    expect(
      cleanSongTitle('Backstreet Boys - Backstreet Boys - 01-03 As Long as You Love Me', 'Backstreet Boys')
    ).toBe('As Long as You Love Me');
    expect(cleanSongTitle('Sugar - System Of A Down', 'System of a Down')).toBe('Sugar');
    expect(cleanSongTitle('10.000 Promises', 'Backstreet Boys')).toBe('10.000 Promises');
    expect(cleanSongTitle('Presente de um Beija-Flor', 'Natiruts')).toBe('Presente de um Beija-Flor');
    expect(cleanSongTitle('Codinome Beija-Flor', 'Cazuza')).toBe('Codinome Beija-Flor');
  });

  it('handles parenthetical subtitles appropriately without accepting overly short subtitles', () => {
    expect(isSongTitleMatch('Satisfaction', "(I Can't Get No) Satisfaction", 'The Rolling Stones')).toBe(true);
    expect(isSongTitleMatch('Trevo', 'Trevo (Tu)', 'Anavitória')).toBe(true);
    expect(isSongTitleMatch('Tu', 'Trevo (Tu)', 'Anavitória')).toBe(false);

    expect(isSongTitleMatch('Habits', 'Habits (Stay High)', 'Tove Lo')).toBe(true);
    expect(isSongTitleMatch('Stay High', 'Habits (Stay High)', 'Tove Lo')).toBe(true);
    expect(
      isSongTitleMatch("The Blower's Daughter", "É Isso Aí (The Blower's Daughter)", 'Ana Carolina')
    ).toBe(true);
    expect(getAcceptedTitleVariants('Trevo (Tu)', 'Anavitória')).not.toContain('tu');
  });

  it('allows minor typos on longer titles while keeping short titles strict and rejecting artist-only guesses', () => {
    expect(isSongTitleMatch('Bohemian Rapsody', 'Bohemian Rhapsody', 'Queen')).toBe(true);
    expect(isSongTitleMatch('Quen', 'Killer Queen', 'Queen')).toBe(false);
    expect(isSongTitleMatch('Queen', 'Bohemian Rhapsody', 'Queen')).toBe(false);
    expect(isSongTitleMatch('Bada', 'Bad', 'Michael Jackson')).toBe(false);
    expect(isSongTitleMatch('Bad', 'Bad', 'Michael Jackson')).toBe(true);
    expect(isSongTitleMatch('Madonna', 'Madonna', 'Madonna')).toBe(true);
  });
});
