import React, { useState, useEffect } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { WonderlandNavbar } from './components/WonderlandNavbar';
import { PayPeriodPlanner } from './components/PayPeriodPlanner';
import { RecipeFinder } from './components/RecipeFinder';
import { PantryTracker } from './components/PantryTracker';
import { ShoppingList } from './components/ShoppingList';
import { RecipeDetailModal } from './components/RecipeDetailModal';
import { PayPeriodSettingsModal } from './components/PayPeriodSettingsModal';
import { UpdateBannerModal } from './components/UpdateBannerModal';
import { checkForGithubUpdate, isVersionDismissed } from './services/githubUpdater';
import { GitHubReleaseInfo } from './types';

const MainAppContent: React.FC = () => {
  const { activeTab, setActiveTab, setSelectedMealType, isPhoneShopperMode } = useApp();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [availableUpdate, setAvailableUpdate] = useState<GitHubReleaseInfo | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);

  // Silent startup check for newer GitHub Release APK
  useEffect(() => {
    let active = true;
    checkForGithubUpdate(false).then((info) => {
      if (active && info?.hasUpdate) {
        setAvailableUpdate(info);
        if (!isVersionDismissed(info.latestVersion)) {
          setShowUpdateModal(true);
        }
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans antialiased flex flex-col">
      <WonderlandNavbar
        onOpenSettings={() => setIsSettingsOpen(true)}
        hasAvailableUpdate={Boolean(availableUpdate?.hasUpdate)}
        onOpenUpdate={() => setShowUpdateModal(true)}
      />

      <main className={`flex-1 ${isPhoneShopperMode ? 'pb-24' : 'pb-12'}`}>
        {activeTab === 'planner' && (
          <PayPeriodPlanner
            onOpenRecipeDiscovery={(mealType = 'dinner') => {
              setSelectedMealType(mealType);
              setActiveTab('recipes');
            }}
          />
        )}
        {activeTab === 'recipes' && <RecipeFinder />}
        {activeTab === 'pantry' && <PantryTracker />}
        {activeTab === 'shopping' && <ShoppingList />}
      </main>

      {/* Persistent Modals */}
      <RecipeDetailModal />
      <PayPeriodSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        availableUpdate={availableUpdate}
        onUpdateFound={(info) => {
          setAvailableUpdate(info);
          if (info.hasUpdate) setShowUpdateModal(true);
        }}
      />
      <UpdateBannerModal
        isOpen={showUpdateModal}
        release={availableUpdate}
        onClose={() => setShowUpdateModal(false)}
      />
    </div>
  );
};

export function App() {
  return (
    <AppProvider>
      <MainAppContent />
    </AppProvider>
  );
}

export default App;
