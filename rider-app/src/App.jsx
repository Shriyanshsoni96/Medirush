import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { RiderLayout } from './components/layout/RiderLayout.jsx';
import { RouteError } from './routes/RouteError.jsx';
import { LoginPage, RegisterPage } from './pages/AuthPages.jsx';
import HomePage from './pages/HomePage.jsx';
import { EarningsPage, HistoryPage, ProfilePage } from './pages/OtherPages.jsx';

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage />, errorElement: <RouteError /> },
  { path: '/register', element: <RegisterPage />, errorElement: <RouteError /> },
  {
    // Requires login AND an approved rider (otherwise shows the approval screen).
    element: <RiderLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'history', element: <HistoryPage /> },
      { path: 'earnings', element: <EarningsPage /> },
      { path: 'profile', element: <ProfilePage /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </ToastProvider>
  );
}
