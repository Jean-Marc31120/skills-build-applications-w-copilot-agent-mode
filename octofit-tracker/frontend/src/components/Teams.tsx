import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type Team = {
  name: string;
  mascot?: string;
  members?: string[];
  memberNames?: string[];
};

type TeamsResponse = {
  teams: Team[];
};

export default function Teams() {
  const [teams, setTeams] = useState<Team[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getJson<TeamsResponse>('/api/teams')
      .then((data) => setTeams(data.teams))
      .catch((requestError: unknown) => {
        setError(requestError instanceof Error ? requestError.message : 'Unable to load teams');
      });
  }, []);

  return (
    <section className="card h-100">
      <div className="card-body">
        <h2 className="h4">Teams</h2>
        {error ? (
          <p role="alert">Unable to load teams: {error}</p>
        ) : teams === null ? (
          <p role="status">Loading teams...</p>
        ) : teams.length === 0 ? (
          <p>No teams</p>
        ) : (
          <ul>
            {teams.map((team, index) => {
              const memberNames = team.memberNames ?? [];
              return (
                <li key={`${team.name}-${index}`}>
                  {team.name}
                  {team.mascot ? ` - Mascot: ${team.mascot}` : ''}
                  {memberNames.length ? ` - Members: ${memberNames.join(', ')}` : ''}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
