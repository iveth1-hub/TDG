import React, { useState } from 'react';
import { useAppContext } from '../context/AppContext';
import { Folder, FolderOpen, Film, Plus, Trash2 } from 'lucide-react';
import NewFolderModal from './modals/NewFolderModal';

const Sidebar: React.FC = () => {
  const { 
    folders, 
    currentFolderId, 
    currentVideoId, 
    setCurrentFolderId, 
    setCurrentVideoId,
    deleteFolder
  } = useAppContext();
  
  const [isNewFolderModalOpen, setIsNewFolderModalOpen] = useState(false);

  return (
    <div className="w-64 h-full bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 flex flex-col">
      <div className="p-4 border-b border-gray-200 dark:border-gray-700">
        <h2 className="text-lg font-semibold text-gray-800 dark:text-white">
          Language Learning
        </h2>
      </div>
      
      <div className="p-3 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
        <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300">
          My Folders
        </h3>
        <button
          onClick={() => setIsNewFolderModalOpen(true)}
          className="p-1 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400"
          aria-label="Create new folder"
        >
          <Plus size={18} />
        </button>
      </div>
      
      <div className="flex-1 overflow-y-auto py-2">
        {folders.length === 0 ? (
          <div className="px-4 py-8 text-center text-gray-500 dark:text-gray-400">
            <p>No folders yet</p>
            <p className="text-sm mt-1">Create a folder to start learning</p>
          </div>
        ) : (
          <ul className="space-y-1">
            {folders.map(folder => (
              <li key={folder.id}>
                <button
                  onClick={() => {
                    setCurrentFolderId(folder.id);
                    setCurrentVideoId(null);
                  }}
                  className={`w-full flex items-center px-3 py-2 text-left rounded-md group ${
                    currentFolderId === folder.id
                      ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400'
                      : 'hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300'
                  }`}
                >
                  {currentFolderId === folder.id ? (
                    <FolderOpen size={18} className="mr-2 flex-shrink-0" />
                  ) : (
                    <Folder size={18} className="mr-2 flex-shrink-0" />
                  )}
                  <span className="flex-1 truncate">{folder.name}</span>
                  <span className="text-xs text-gray-500 dark:text-gray-400 opacity-0 group-hover:opacity-100">
                    {folder.videos.length}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm('Delete this folder and all its contents?')) {
                        deleteFolder(folder.id);
                      }
                    }}
                    className="ml-2 p-1 opacity-0 group-hover:opacity-100 rounded-full hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-500 dark:text-gray-400"
                    aria-label="Delete folder"
                  >
                    <Trash2 size={14} />
                  </button>
                </button>
                
                {/* Videos in folder */}
                {currentFolderId === folder.id && folder.videos.length > 0 && (
                  <ul className="ml-6 mt-1 space-y-1">
                    {folder.videos.map(video => (
                      <li key={video.id}>
                        <button
                          onClick={() => setCurrentVideoId(video.id)}
                          className={`w-full flex items-center px-3 py-1.5 text-left rounded-md text-sm ${
                            currentVideoId === video.id
                              ? 'bg-gray-100 dark:bg-gray-700 text-blue-600 dark:text-blue-400'
                              : 'hover:bg-gray-50 dark:hover:bg-gray-700/50 text-gray-700 dark:text-gray-300'
                          }`}
                        >
                          <Film size={14} className="mr-2 flex-shrink-0" />
                          <span className="truncate">{video.name}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      
      <NewFolderModal 
        isOpen={isNewFolderModalOpen} 
        onClose={() => setIsNewFolderModalOpen(false)} 
      />
    </div>
  );
};

export default Sidebar;