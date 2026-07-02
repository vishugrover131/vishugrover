import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useSocket } from '../context/SocketContext';
import PersonCard from '../components/PersonCard';

export default function Nearby() {
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [matchToast, setMatchToast] = useState(null);
  const { socket } = useSocket();
  const navigate = useNavigate();

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { people } = await api.getNearby();
      setPeople(people);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!socket) return;
    const handler = (payload) => {
      setMatchToast(payload.user.name);
      setTimeout(() => setMatchToast(null), 5000);
    };
    socket.on('match:new', handler);
    return () => socket.off('match:new', handler);
  }, [socket]);

  async function handleLike(userId) {
    setPeople((p) => p.filter((person) => person.id !== userId));
    try {
      const res = await api.like(userId);
      if (res.matched) {
        setMatchToast('It’s a match!');
      }
    } catch (err) {
      setError(err.message);
    }
  }

  async function handlePass(userId) {
    setPeople((p) => p.filter((person) => person.id !== userId));
    try {
      await api.pass(userId);
    } catch {
      // best-effort
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1>Nearby & available now</h1>
        <button className="btn-ghost" onClick={load}>
          Refresh
        </button>
      </div>

      {matchToast && (
        <div className="banner success" onClick={() => navigate('/matches')}>
          🎉 {matchToast} — tap to view your matches
        </div>
      )}

      {error && <div className="error">{error}</div>}
      {loading && <p>Loading nearby people...</p>}

      {!loading && people.length === 0 && !error && (
        <p className="muted">
          No one is available nearby right now. Check back soon, or make sure your location and
          availability are set on your profile.
        </p>
      )}

      <div className="person-grid">
        {people.map((person) => (
          <PersonCard key={person.id} person={person} onLike={handleLike} onPass={handlePass} />
        ))}
      </div>
    </div>
  );
}
