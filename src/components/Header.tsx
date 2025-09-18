import React, { useRef, useState } from 'react';
import { useAppContext } from '../context/AppContext';
import { Upload, Sun, Moon, Video, Plus } from 'lucide-react';

const Header: React.FC = () => {
  const { 
    theme, 
    toggleTheme, 
    currentFolderId, 
    addVideoToFolder
  } = useAppContext();
  
  const videoInputRef = useRef<HTMLInputElement>(null);
  const subtitleInputRef = useRef<HTMLInputElement>(null);
  const [selectedVideoFile, setSelectedVideoFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  
  const handleVideoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files?.length || !currentFolderId) {
      resetInputs();
      return;
    }
    
    const videoFile = event.target.files[0];
    setSelectedVideoFile(videoFile);
    
    setTimeout(() => {
      subtitleInputRef.current?.click();
    }, 100);
  };
  
  const handleSubtitleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!selectedVideoFile || !currentFolderId) {
      resetInputs();
      return;
    }
    
    setIsUploading(true);
    
    try {
      const subtitleFile = event.target.files?.[0];
      
      if (subtitleFile) {
        await addVideoToFolder(currentFolderId, selectedVideoFile, subtitleFile);
      } else {
        // Add video without subtitles
        await addVideoToFolder(currentFolderId, selectedVideoFile);
      }
      
      console.log('Video uploaded successfully');
    } catch (error) {
      console.error('Error uploading video:', error);
    } finally {
      setIsUploading(false);
      resetInputs();
    }
  };
  
  const resetInputs = () => {
    if (videoInputRef.current) videoInputRef.current.value = '';
    if (subtitleInputRef.current) subtitleInputRef.current.value = '';
    setSelectedVideoFile(null);
  };
  
  return (
    <header className="h-14 px-4 flex items-center justify-between bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
      <div className="flex items-center">
        <Video className="text-blue-600 dark:text-blue-400 mr-2" size={24} />
        <h1 className="text-xl font-semibold text-gray-900 dark:text-white">
          LinguaPlay
        </h1>
      </div>
      
      <div className="flex items-center space-x-2">
        {currentFolderId && (
          <>
            <button
              onClick={() => videoInputRef.current?.click()}
              disabled={isUploading}
              className="flex items-center px-3 py-1.5 text-sm bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-md hover:bg-blue-100 dark:hover:bg-blue-900/30 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isUploading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-blue-600 border-t-transparent mr-1.5"></div>
                  Uploading...
                </>
              ) : (
                <>
                  <Upload size={16} className="mr-1.5" />
                  Add Video
                </>
              )}
            </button>
            
            <input
              ref={videoInputRef}
              type="file"
              accept="video/*"
              className="hidden"
              onChange={handleVideoUpload}
              disabled={isUploading}
            />
            
            <input
              ref={subtitleInputRef}
              type="file"
              accept=".srt,.vtt,.ass"
              className="hidden"
              onChange={handleSubtitleUpload}
              disabled={isUploading}
            />
          </>
        )}
        
        <button
          onClick={toggleTheme}
          className="p-2 rounded-full text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700"
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
        </button>
      </div>
    </header>
  );
};

export default Header;