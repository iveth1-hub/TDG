import React, { useState } from 'react';
import { Folder, Film, Languages } from 'lucide-react';
import NewFolderModal from './modals/NewFolderModal';

const EmptyState: React.FC = () => {
  const [isNewFolderModalOpen, setIsNewFolderModalOpen] = useState(false);
  
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8 bg-gray-50 dark:bg-gray-900">
      <div className="max-w-md w-full text-center">
        <div className="mx-auto w-16 h-16 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mb-4">
          <Languages className="text-blue-600 dark:text-blue-400" size={28} />
        </div>
        
        <h2 className="text-2xl font-bold text-gray-800 dark:text-white mb-2">
          Welcome to SubFlicks 
        </h2>
        
        <p className="text-gray-600 dark:text-gray-300 mb-8">
          Learn languages naturally by watching videos with interactive subtitles and AI-powered translations
        </p>
        
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 mb-8">
          <h3 className="text-lg font-medium text-gray-800 dark:text-white mb-4">
            How it works
          </h3>
          
          <div className="space-y-4">
            <div className="flex items-start">
              <div className="flex-shrink-0 bg-blue-50 dark:bg-blue-900/20 p-2 rounded-full mr-3">
                <Folder className="text-blue-600 dark:text-blue-400" size={20} />
              </div>
              <div className="text-left">
                <p className="text-gray-800 dark:text-gray-200 font-medium">Create a learning folder</p>
                <p className="text-gray-500 dark:text-gray-400 text-sm">
                  Organize your videos by series, language or topic
                </p>
              </div>
            </div>
            
            <div className="flex items-start">
              <div className="flex-shrink-0 bg-blue-50 dark:bg-blue-900/20 p-2 rounded-full mr-3">
                <Film className="text-blue-600 dark:text-blue-400" size={20} />
              </div>
              <div className="text-left">
                <p className="text-gray-800 dark:text-gray-200 font-medium">Upload videos and subtitles</p>
                <p className="text-gray-500 dark:text-gray-400 text-sm">
                  Add your favorite content with .srt subtitle files
                </p>
              </div>
            </div>
            
            <div className="flex items-start">
              <div className="flex-shrink-0 bg-blue-50 dark:bg-blue-900/20 p-2 rounded-full mr-3">
                <Languages className="text-blue-600 dark:text-blue-400" size={20} />
              </div>
              <div className="text-left">
                <p className="text-gray-800 dark:text-gray-200 font-medium">Interactive learning</p>
                <p className="text-gray-500 dark:text-gray-400 text-sm">
                  Click on subtitles to see translations and usage examples
                </p>
              </div>
            </div>
          </div>
        </div>
        
        <button
          onClick={() => setIsNewFolderModalOpen(true)}
          className="px-5 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-md font-medium transition-colors"
        >
          Create Your First Folder
        </button>
      </div>
      
      <NewFolderModal 
        isOpen={isNewFolderModalOpen} 
        onClose={() => setIsNewFolderModalOpen(false)} 
      />
    </div>
  );
};

export default EmptyState;