import React, { useMemo } from 'react';
import { useAppContext } from '../context/AppContext';
import { ProgressStats as ProgressStatsType } from '../types';

interface ProgressStatsProps {
  folderId: string;
  videoId: string;
}

const ProgressStats: React.FC<ProgressStatsProps> = ({ folderId, videoId }) => {
  const { folders } = useAppContext();
  
  const stats = useMemo(() => {
    const folder = folders.find(f => f.id === folderId);
    if (!folder) return null;
    
    if (videoId) {
      // Stats for a specific video
      const video = folder.videos.find(v => v.id === videoId);
      if (!video) return null;
      
      const totalPhrases = video.subtitles.length;
      const viewedPhrases = video.viewedSubtitles.length;
      const savedPhrases = folder.savedPhrases.filter(p => p.videoId === videoId).length;
      
      return {
        totalPhrases,
        viewedPhrases,
        savedPhrases
      };
    } else {
      // Stats for the entire folder
      const totalPhrases = folder.videos.reduce((sum, video) => sum + video.subtitles.length, 0);
      const viewedPhrases = folder.videos.reduce((sum, video) => sum + video.viewedSubtitles.length, 0);
      const savedPhrases = folder.savedPhrases.length;
      
      return {
        totalPhrases,
        viewedPhrases,
        savedPhrases
      };
    }
  }, [folders, folderId, videoId]);
  
  if (!stats) {
    return (
      <div className="p-4 text-center text-gray-500 dark:text-gray-400">
        No statistics available
      </div>
    );
  }
  
  const viewedPercentage = stats.totalPhrases > 0 
    ? Math.round((stats.viewedPhrases / stats.totalPhrases) * 100) 
    : 0;
  
  return (
    <div className="p-4 space-y-4">
      <h3 className="text-lg font-medium text-gray-800 dark:text-white">
        Learning Progress
      </h3>
      
      <div className="space-y-3">
        <div>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-gray-600 dark:text-gray-400">Total Phrases</span>
            <span className="font-medium text-gray-900 dark:text-white">{stats.totalPhrases}</span>
          </div>
        </div>
        
        <div>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-gray-600 dark:text-gray-400">Phrases Viewed</span>
            <span className="font-medium text-gray-900 dark:text-white">{stats.viewedPhrases}</span>
          </div>
          <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5">
            <div 
              className="bg-blue-600 h-2.5 rounded-full" 
              style={{ width: `${viewedPercentage}%` }}
            ></div>
          </div>
          <p className="text-xs text-right mt-1 text-gray-500 dark:text-gray-400">
            {viewedPercentage}% complete
          </p>
        </div>
        
        <div>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-gray-600 dark:text-gray-400">Phrases Saved</span>
            <span className="font-medium text-gray-900 dark:text-white">{stats.savedPhrases}</span>
          </div>
        </div>
      </div>
      
      {stats.savedPhrases > 0 && (
        <div className="mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
          <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Recently Saved Phrases
          </h4>
          {/* We would show some recent saved phrases here */}
          <p className="text-sm text-gray-500 dark:text-gray-400">
            You've saved {stats.savedPhrases} phrases for review
          </p>
        </div>
      )}
    </div>
  );
};

export default ProgressStats;