import { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Spin, Flex } from 'antd';

const AppLayout = lazy(() => import('@/diplomat/presentation/layout'));
const LandingPage = lazy(() => import('@/diplomat/presentation/pages/Landing'));
const NewsletterPage = lazy(() => import('@/diplomat/presentation/pages/Newsletter'));
const AdminLoginPage = lazy(() => import('@/diplomat/presentation/pages/AdminLogin'));
const AdminPage = lazy(() => import('@/diplomat/presentation/pages/Admin'));

const Loading = () => (
  <Flex justify="center" align="center" style={{ height: '100vh' }}>
    <Spin size="large" />
  </Flex>
);

export default function AppRouter() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<LandingPage />} />
          <Route path="channel/:channelId" element={<NewsletterPage />} />
          <Route path="admin/login" element={<AdminLoginPage />} />
          <Route path="admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
