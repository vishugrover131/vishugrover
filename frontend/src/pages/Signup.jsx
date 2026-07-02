import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const GENDERS = ['man', 'woman', 'nonbinary', 'other'];

export default function Signup() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    dateOfBirth: '',
    gender: 'woman',
    interestedIn: ['man'],
  });

  // Bounce already-authenticated users who land here directly; runs once on
  // mount so it can't race with the navigate() this form triggers on submit.
  useEffect(() => {
    if (user) navigate('/nearby', { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function toggleInterest(g) {
    setForm((f) => ({
      ...f,
      interestedIn: f.interestedIn.includes(g)
        ? f.interestedIn.filter((x) => x !== g)
        : [...f.interestedIn, g],
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register(form);
      navigate('/profile');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <h1>Create your account</h1>
        {error && <div className="error">{error}</div>}
        <label>
          Name
          <input value={form.name} onChange={(e) => update('name', e.target.value)} required />
        </label>
        <label>
          Email
          <input
            type="email"
            value={form.email}
            onChange={(e) => update('email', e.target.value)}
            required
          />
        </label>
        <label>
          Password
          <input
            type="password"
            minLength={8}
            value={form.password}
            onChange={(e) => update('password', e.target.value)}
            required
          />
        </label>
        <label>
          Date of birth
          <input
            type="date"
            value={form.dateOfBirth}
            onChange={(e) => update('dateOfBirth', e.target.value)}
            required
          />
        </label>
        <label>
          I am a
          <select value={form.gender} onChange={(e) => update('gender', e.target.value)}>
            {GENDERS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </label>
        <fieldset>
          <legend>Interested in</legend>
          {GENDERS.map((g) => (
            <label key={g} className="checkbox">
              <input
                type="checkbox"
                checked={form.interestedIn.includes(g)}
                onChange={() => toggleInterest(g)}
              />
              {g}
            </label>
          ))}
        </fieldset>
        <button className="btn-primary" type="submit" disabled={submitting}>
          {submitting ? 'Creating account...' : 'Sign up'}
        </button>
        <p className="muted">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </div>
  );
}
