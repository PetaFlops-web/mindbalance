import { Outlet } from 'react-router-dom';
import { ErrorBoundary } from '../../common/components/ErrorBoundary';
import { HelpFab } from '../../common/components/HelpFab';
import { SafetyGate } from '../../common/components/SafetyGate';

export function RootLayout() {
  return (
    <ErrorBoundary>
      <Outlet />
      <HelpFab />
      <SafetyGate />
    </ErrorBoundary>
  );
}
