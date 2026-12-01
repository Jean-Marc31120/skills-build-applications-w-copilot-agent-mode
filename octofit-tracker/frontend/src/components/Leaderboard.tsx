import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type LeaderboardEntry = {
  teamName: string;
  totalPoints: number;
  rank: number;
};

type LeaderboardResponse = {
  leaderboard: LeaderboardEntry[];
};

export default function Leaderboard() {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getJson<LeaderboardResponse>('/api/leaderboard')
      .then((data) => setLeaderboard(data.leaderboard))
      .catch((requestError: unknown) => {
        setError(requestError instanceof Error ? requestError.message : 'Unable to load leaderboard');
      });
  }, []);

  return (
    <section className="card h-100">
      <div className="card-body">
        <h2 className="h4">Leaderboard</h2>
        {error ? (
          <p role="alert">Unable to load leaderboard: {error}</p>
        ) : leaderboard === null ? (
          <p role="status">Loading leaderboard...</p>
        ) : leaderboard.length === 0 ? (
          <p>No leaderboard rankings or scores</p>
        ) : (
          <ol>
            {leaderboard.map((entry) => (
              <li key={`${entry.teamName}-${entry.rank}`}>
                <strong>{entry.teamName}</strong> - {entry.totalPoints} points - Rank {entry.rank}
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
