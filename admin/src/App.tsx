import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Users from "./pages/Users";
import UserDetail from "./pages/UserDetail";
import Verifications from "./pages/Verifications";
import Reports from "./pages/Reports";
import Blocks from "./pages/Blocks";
import Coupons from "./pages/Coupons";
import Redemptions from "./pages/Redemptions";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<Dashboard />} />
            <Route path="/users" element={<Users />} />
            <Route path="/users/:id" element={<UserDetail />} />
            <Route path="/verifications" element={<Verifications />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/blocks" element={<Blocks />} />
            <Route path="/coupons" element={<Coupons />} />
            <Route path="/redemptions" element={<Redemptions />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
