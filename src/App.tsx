import React from 'react';
import { GameStoreProvider, useGameStore } from './store/useGameStore';
import { WelcomeHub } from './components/welcome/WelcomeHub';
import { AppShell } from './components/layout/AppShell';
import { CockpitView } from './components/cockpit/CockpitView';
import { ProductsView } from './components/products/ProductsView';
import { SupplyChainView } from './components/supply/SupplyChainView';
import { HrView } from './components/hr/HrView';
import { MarketingView } from './components/marketing/MarketingView';
import { SalesCrmView } from './components/sales/SalesCrmView';
import { CompetitionView } from './components/competition/CompetitionView';
import { FinanceView } from './components/finance/FinanceView';
import { EventsView } from './components/events/EventsView';
import { ReportsView } from './components/reports/ReportsView';
import { BusinessLabView } from './components/lab/BusinessLabView';
import { AcademyView } from './components/academy/AcademyView';
import { SavesView } from './components/saves/SavesView';
import { FormulaInspectorModal } from './components/common/FormulaInspectorModal';
import { SettlementModal } from './components/common/SettlementModal';

const AppRouter: React.FC = () => {
  const { screen, activeTab } = useGameStore();

  if (screen === 'welcome' || screen === 'wizard') {
    return (
      <>
        <WelcomeHub />
        <FormulaInspectorModal />
      </>
    );
  }

  return (
    <>
      <AppShell>
        {activeTab === 'cockpit' && <CockpitView />}
        {activeTab === 'products' && <ProductsView />}
        {activeTab === 'supply' && <SupplyChainView />}
        {activeTab === 'hr' && <HrView />}
        {activeTab === 'marketing' && <MarketingView />}
        {activeTab === 'sales' && <SalesCrmView />}
        {activeTab === 'competition' && <CompetitionView />}
        {activeTab === 'finance' && <FinanceView />}
        {activeTab === 'events' && <EventsView />}
        {activeTab === 'reports' && <ReportsView />}
        {activeTab === 'lab' && <BusinessLabView />}
        {activeTab === 'academy' && <AcademyView />}
        {activeTab === 'saves' && <SavesView />}
      </AppShell>
      <FormulaInspectorModal />
      <SettlementModal />
    </>
  );
};

export const App: React.FC = () => {
  return (
    <GameStoreProvider>
      <AppRouter />
    </GameStoreProvider>
  );
};

export default App;
