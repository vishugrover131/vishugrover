import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';

function useCountdown(availableUntil) {
  if (!availableUntil) return null;
  const ms = new Date(availableUntil).getTime() - Date.now();
  if (ms <= 0) return null;
  const minutes = Math.ceil(ms / 60000);
  return minutes;
}

export default function Profile() {
  const { user, setUser, refreshMe } = useAuth();
  const [bio, setBio] = useState(user?.bio || '');
  const [city, setCity] = useState(user?.city || '');
  const [status, setStatus] = useState('');
  const [locating, setLocating] = useState(false);
  const [duration, setDuration] = useState(60);

  const minutesLeft = useCountdown(user?.availableUntil);

  async function saveBio() {
    setStatus('');
    try {
      const { user: updated } = await api.updateMe({ bio, city });
      setUser(updated);
      setStatus('Saved.');
    } catch (err) {
      setStatus(err.message);
    }
  }

  function captureLocation() {
    if (!navigator.geolocation) {
      setStatus('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const { user: updated } = await api.updateLocation({ latitude, longitude, city });
          setUser(updated);
          setStatus('Location updated.');
        } catch (err) {
          setStatus(err.message);
        } finally {
          setLocating(false);
        }
      },
      (err) => {
        setStatus(`Could not get location: ${err.message}`);
        setLocating(false);
      }
    );
  }

  async function toggleAvailability(next) {
    setStatus('');
    try {
      const { user: updated } = await api.updateAvailability({
        isAvailableNow: next,
        durationMinutes: next ? duration : undefined,
      });
      setUser(updated);
    } catch (err) {
      setStatus(err.message);
    }
  }

  return (
    <div className="page">
      <h1>Your profile</h1>
      {status && <div className="banner">{status}</div>}

      <section className="card">
        <h2>Availability</h2>
        <p className="muted">
          Turn this on when you're free and want to meet someone nearby right now.
        </p>
        {user?.isAvailableNow ? (
          <>
            <p className="status-on">
              You're visible to nearby people{minutesLeft ? ` for ${minutesLeft} more min` : ''}.
            </p>
            <button className="btn-ghost" onClick={() => toggleAvailability(false)}>
              Go unavailable
            </button>
          </>
        ) : (
          <div className="availability-form">
            <label>
              Available for (minutes)
              <input
                type="number"
                min={5}
                max={1440}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
              />
            </label>
            <button className="btn-primary" onClick={() => toggleAvailability(true)}>
              Go available now
            </button>
          </div>
        )}
      </section>

      <section className="card">
        <h2>Location</h2>
        <p className="muted">
          {user?.location ? 'Location set.' : 'No location set yet — required to be discovered.'}
        </p>
        <button className="btn-secondary" onClick={captureLocation} disabled={locating}>
          {locating ? 'Locating...' : 'Use my current location'}
        </button>
      </section>

      <section className="card">
        <h2>About you</h2>
        <label>
          City
          <input value={city} onChange={(e) => setCity(e.target.value)} />
        </label>
        <label>
          Bio
          <textarea maxLength={500} value={bio} onChange={(e) => setBio(e.target.value)} />
        </label>
        <button className="btn-primary" onClick={saveBio}>
          Save
        </button>
      </section>
    </div>
  );
}
