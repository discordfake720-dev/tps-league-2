import { useEffect, useRef, useState } from 'react';
import { POSITIONS } from '../lib/format';
import { useLeague } from '../lib/LeagueContext';
import { CARD_HEIGHT, CARD_WIDTH, drawPlayerCard } from '../lib/playerCard';
import { NO_STATS } from '../lib/standings';

export default function PlayerCard({ player }) {
  const { data, teamById, playerStats } = useLeague();
  const canvas = useRef(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const team = teamById.get(player.team_id);
  const s = playerStats.get(player.id) ?? NO_STATS;
  const keeper = player.position === 'GK' || player.position === 'DF';
  const stats = [
    ['Matches', s.appearances],
    ['Goals', s.goals],
    ['Assists', s.assists],
    keeper ? ['Clean sheets', s.cleanSheets] : null,
    ['MOTM', s.motm],
  ].filter(Boolean);
  const { league_name: league, season_label: season } = data.settings;
  const signature = JSON.stringify([player, team, stats, league, season]);

  useEffect(() => {
    let active = true;
    setReady(false);
    const buffer = document.createElement('canvas');
    buffer.width = CARD_WIDTH;
    buffer.height = CARD_HEIGHT;
    drawPlayerCard(buffer, { player, team, position: POSITIONS[player.position], stats, league, season }).then(() => {
      if (!active) return;
      canvas.current.getContext('2d').drawImage(buffer, 0, 0);
      setReady(true);
    });
    return () => {
      active = false;
    };
    // `signature` covers everything drawn on the card.
  }, [signature]);

  const download = () => {
    setError('');
    try {
      canvas.current.toBlob((blob) => {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `${player.name.replace(/[^\p{L}\p{N}]+/gu, '-')}-card.png`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      });
    } catch {
      setError('This card could not be saved because the picture host blocked it.');
    }
  };

  return (
    <div className="player-card">
      <canvas
        ref={canvas}
        width={CARD_WIDTH}
        height={CARD_HEIGHT}
        role="img"
        aria-label={`Player card for ${player.name}: ${stats.map(([l, v]) => `${l} ${v}`).join(', ')}`}
      />
      <button type="button" className="button" onClick={download} disabled={!ready}>Download card</button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
