import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';

export default function Matches() {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getMatches()
      .then(({ matches }) => setMatches(matches))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="page">
      <h1>Your matches</h1>
      {error && <div className="error">{error}</div>}
      {loading && <p>Loading matches...</p>}
      {!loading && matches.length === 0 && (
        <p className="muted">No matches yet. Go like someone nearby!</p>
      )}
      <ul className="match-list">
        {matches.map((m) => (
          <li key={m.matchId}>
            <Link to={`/matches/${m.matchId}`} className="match-row">
              <div className="photo-placeholder small">{m.user?.name?.[0] ?? '?'}</div>
              <div>
                <strong>{m.user?.name}</strong>
                <p className="muted">
                  {m.user?.isAvailableNow ? 'Available now' : 'Not currently available'}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
