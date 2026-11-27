import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { CartProvider } from './context/CartContext.jsx';
import { ConfigProvider } from './context/ConfigContext.jsx';
import { LocationProvider } from './context/LocationContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { AppLayout } from './components/layout/AppLayout.jsx';
import { ProtectedRoute } from './routes/ProtectedRoute.jsx';
import { RouteError } from './routes/RouteError.jsx';
import HomePage from './pages/HomePage.jsx';
import SearchPage from './pages/SearchPage.jsx';
import MedicineDetailPage from './pages/MedicineDetailPage.jsx';
import CartPage from './pages/CartPage.jsx';
import CheckoutPage from './pages/CheckoutPage.jsx';
import { CollectionDetailPage, CollectionsPage } from './pages/CollectionsPages.jsx';
import { DemoPaymentPage, OrderConfirmationPage } from './pages/PaymentPages.jsx';
import { OrderDetailPage, OrdersPage } from './pages/OrdersPages.jsx';
import { AddressesPage, NotFoundPage, NotificationsPage, ProfilePage } from './pages/AccountPages.jsx';
import { LoginPage, RegisterPage } from './pages/auth/AuthPages.jsx';

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegisterPage /> },
  {
    element: <AppLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'search', element: <SearchPage /> },
      { path: 'category/:slug', element: <SearchPage /> },
      { path: 'medicine/:slug', element: <MedicineDetailPage /> },
      { path: 'collections', element: <CollectionsPage /> },
      { path: 'collections/:slug', element: <CollectionDetailPage /> },
      { path: 'cart', element: <CartPage /> },
      {
        element: <ProtectedRoute />,
        children: [
          { path: 'checkout', element: <CheckoutPage /> },
          { path: 'orders', element: <OrdersPage /> },
          { path: 'orders/:id', element: <OrderDetailPage /> },
          { path: 'orders/:id/pay', element: <DemoPaymentPage /> },
          { path: 'orders/:id/confirmation', element: <OrderConfirmationPage /> },
          { path: 'account', element: <ProfilePage /> },
          { path: 'account/addresses', element: <AddressesPage /> },
          { path: 'notifications', element: <NotificationsPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

export default function App() {
  return (
    <ConfigProvider>
      <ToastProvider>
        <AuthProvider>
          <LocationProvider>
            <CartProvider>
              <RouterProvider router={router} />
            </CartProvider>
          </LocationProvider>
        </AuthProvider>
      </ToastProvider>
    </ConfigProvider>
  );
}
