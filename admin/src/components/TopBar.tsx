import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function TopBar() {
  const { session, adminRole, signOut } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await signOut();
    navigate("/login", { replace: true });
  }

  return (
    <header className="topbar">
      <div />
      <div className="topbar-account">
        <div className="topbar-account-info">
          <span className="topbar-email">{session?.user.email}</span>
          {adminRole && <span className="topbar-role">{adminRole}</span>}
        </div>
        <button className="btn btn-outline" onClick={handleLogout}>
          Log out
        </button>
      </div>
    </header>
  );
}
