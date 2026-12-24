import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext.jsx";
import { Layout } from "./components/Layout.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import MonitorDetailPage from "./pages/MonitorDetailPage.jsx";
import WelcomePage from "./pages/WelcomePage.jsx";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<WelcomePage key="login" mode="login" />} />
          <Route path="/signup" element={<WelcomePage key="signup" mode="signup" />} />
          <Route element={<Layout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/monitors/:id" element={<MonitorDetailPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
