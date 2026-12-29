import { formationLines, positionLabel } from './formations.js';

// Writes a first draft of an announcement from what is on the website now.
// The admin can edit every word before sending.
export const ANNOUNCE_KINDS = [
  ['results', 'Results and stats'], ['fixtures', 'New fixtures'], ['totw', 'Team of the Week'],
  ['transfers', 'Transfers'], ['news', 'News'], ['update', 'League update'],
];

// Discord shows <t:...> in each reader's own time zone.
const when = (iso) => `<t:${Math.floor(new Date(iso).getTime() / 1000)}:f>`;
const lines = (list) => list.filter(Boolean).join('\n').slice(0, 1500);

export function buildDraft(kind, league) {
  const { data, teamById, playerById, resultByFixture, recent, upcoming, standings, playerStats, publishedNews } = league;
  const team = (id) => teamById.get(id)?.name ?? 'Unknown team';

  if (kind === 'results') {
    const done = recent.filter((f) => f.status === 'completed' && !f.competition_id && resultByFixture.has(f.id));
    const matchday = Math.max(0, ...done.map((f) => f.matchday));
    const scores = done.filter((f) => f.matchday === matchday).map((f) => {
      const r = resultByFixture.get(f.id);
      return `${team(f.home_team_id)} **${r.home_score} - ${r.away_score}** ${team(f.away_team_id)}`;
    });
    const [leader] = standings;
    const [scorer] = [...playerStats].sort((a, b) => b[1].goals - a[1].goals);
    return {
      title: matchday ? `Matchday ${matchday} results are in` : 'Stats updated',
      path: '/table',
      message: lines([
        ...scores,
        scores.length && ' ',
        leader?.played && `Top of the table: **${leader.team.name}**, ${leader.points} points`,
        scorer?.[1].goals && `Top scorer: **${playerById.get(scorer[0])?.name}**, ${scorer[1].goals} goals`,
      ]) || 'The table and player stats have been updated.',
    };
  }
  if (kind === 'fixtures') {
    const next = upcoming.filter((f) => f.status === 'scheduled').slice(0, 6);
    return {
      title: 'New fixtures are up',
      path: '/fixtures',
      message: lines(next.map((f) => `**${team(f.home_team_id)}** v **${team(f.away_team_id)}**, ${when(f.kickoff)}`))
        || 'Check the fixture list for the latest matches.',
    };
  }
  if (kind === 'totw') {
    const week = data.team_of_week.filter((t) => t.published && t.season === data.settings.current_season).at(-1);
    return {
      title: week ? `Team of the Week: ${week.title}` : 'Team of the Week',
      path: '/stats',
      message: lines((week ? formationLines(week.formation).flat() : []).map(({ index, position }) => {
        const player = playerById.get(week.picks[index]);
        const rating = week.details?.[index]?.rating;
        return player && `${positionLabel(week.details?.[index], position)}  **${player.name}** (${teamById.get(player.team_id)?.short_name ?? 'Free'})${rating != null ? `, ${Number(rating).toFixed(1)}` : ''}`;
      })) || 'The new Team of the Week is on the website.',
    };
  }
  if (kind === 'transfers') {
    const latest = [...data.transfers].sort((a, b) => new Date(b.transfer_date) - new Date(a.transfer_date)).slice(0, 5);
    return {
      title: 'Latest transfers',
      path: '/transfers',
      message: lines(latest.map((t) => `**${playerById.get(t.player_id)?.name}**: ${t.from_team_id ? team(t.from_team_id) : 'Free agent'} to ${t.to_team_id ? team(t.to_team_id) : 'Free agent'}`))
        || 'There are new transfers on the website.',
    };
  }
  if (kind === 'news') {
    const [item] = [...publishedNews].sort((a, b) => new Date(b.published_at ?? b.created_at) - new Date(a.published_at ?? a.created_at));
    if (item) {
      const body = item.body ?? '';
      return { title: item.title.slice(0, 100), path: `/news/${item.id}`, message: body.length > 300 ? `${body.slice(0, 297)}...` : body || item.title };
    }
    return { title: 'League news', path: '/news', message: 'There is news on the website.' };
  }
  return { title: 'League update', path: '/', message: '' };
}
