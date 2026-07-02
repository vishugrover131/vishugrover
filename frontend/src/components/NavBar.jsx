import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function NavBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  return (
    <nav className="navbar">
      <span className="brand">Nearby</span>
      <div className="nav-links">
        <NavLink to="/nearby" className={({ isActive }) => (isActive ? 'active' : '')}>
          Nearby
        </NavLink>
        <NavLink to="/matches" className={({ isActive }) => (isActive ? 'active' : '')}>
          Matches
        </NavLink>
        <NavLink to="/profile" className={({ isActive }) => (isActive ? 'active' : '')}>
          Profile
        </NavLink>
      </div>
      <button
        className="btn-ghost"
        onClick={() => {
          logout();
          navigate('/login');
        }}
      >
        Log out
      </button>
    </nav>
  );
}
