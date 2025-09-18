import React from 'react';
import { AppProvider } from './context/AppContext';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import VideoPlayer from './components/VideoPlayer';
import TranslationPanel from './components/TranslationPanel';
import EmptyState from './components/EmptyState';
import { useAppContext } from './context/AppContext';

// App content component to use context
const AppContent: React.FC = () => {
  const { folders, currentFolderId } = useAppContext();
  
  // Show empty state if no folders exist
  if (folders.length === 0) {
    return <EmptyState />;
  }
  
  // Show main UI if we have folders
  return (
    <div className="flex flex-1 overflow-hidden">
      <Sidebar />
      
      {currentFolderId ? (
        <>
          <VideoPlayer />
          <TranslationPanel />
        </>
      ) : (
        <div className="flex-1 flex items-center justify-center bg-gray-50 dark:bg-gray-900">
          <div className="text-center p-8">
            <h3 className="text-xl font-medium text-gray-700 dark:text-gray-300 mb-2">
              Select a folder
            </h3>
            <p className="text-gray-500 dark:text-gray-400 max-w-md">
              Choose a folder from the sidebar to start learning
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

function App() {
  return (
    <AppProvider>
      <div className="flex flex-col h-screen dark:bg-gray-900">
        <Header />
        <AppContent />
      </div>
    </AppProvider>
  );
}

export default App;