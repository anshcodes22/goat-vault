import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { LandingPage } from './pages/LandingPage';
import { DesktopPage } from './pages/DesktopPage';
import { DashboardPage } from './pages/DashboardPage';
import { ProblemsListPage } from './pages/ProblemsListPage';
import { ProblemDetailsPage } from './pages/ProblemDetailsPage';
import { AddEditProblemPage } from './pages/AddEditProblemPage';
import { PatternsPage } from './pages/PatternsPage';
import { TricksPage } from './pages/TricksPage';
import { VaultTransferPage } from './pages/VaultTransferPage';
import { SettingsPage } from './pages/SettingsPage';

export const App = () => {
  return (
    <Routes>
      {/* Entry Landing Page (contentarchitecture.dev inspired) */}
      <Route path="/" element={<LandingPage />} />

      {/* Desktop OS Workspace (aonnoysengupta.com inspired) */}
      <Route path="/desktop" element={<DesktopPage />} />

      {/* Application Views */}
      <Route element={<Layout />}>
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="problems" element={<ProblemsListPage />} />
        <Route path="problems/new" element={<AddEditProblemPage />} />
        <Route path="problems/:id" element={<ProblemDetailsPage />} />
        <Route path="problems/:id/edit" element={<AddEditProblemPage />} />
        <Route path="tricks" element={<TricksPage />} />
        <Route path="patterns" element={<PatternsPage />} />
        <Route path="storage" element={<VaultTransferPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export default App;
