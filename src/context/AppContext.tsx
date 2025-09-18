import React, { createContext, useContext, useState, useEffect } from 'react';
import { SubtitleItem, Folder, SavedPhrase } from '../types';
import { parseSRT } from '../utils/subtitleParser';

interface SelectedWord {
  word: string;
  context: string;
  subtitle: SubtitleItem;
  translation?: string;
}

interface AppContextType {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  folders: Folder[];
  currentFolderId: string | null;
  currentVideoId: string | null;
  setCurrentFolderId: (id: string | null) => void;
  setCurrentVideoId: (id: string | null) => void;
  createFolder: (name: string, sourceLanguage: string, targetLanguage: string) => void;
  deleteFolder: (id: string) => void;
  addVideoToFolder: (folderId: string, video: File, subtitles?: File) => Promise<void>;
  removeVideoFromFolder: (folderId: string, videoId: string) => void;
  markSubtitleAsViewed: (folderId: string, videoId: string, subtitleId: string) => void;
  savePhrase: (folderId: string, videoId: string, subtitle: SubtitleItem, translation: string) => void;
  removeSavedPhrase: (folderId: string, phraseId: string) => void;
  exportSavedPhrases: (folderId: string) => void;
  getCurrentFolder: () => Folder | null;
  getCurrentVideo: () => Promise<{video: File, subtitles: SubtitleItem[], id: string, subtitlesFile?: File} | null>;
  isLoading: boolean;
  knownWords: Set<string>;
  selectedWord: SelectedWord | null;
  handleWordClick: (word: string, context: string, subtitle: SubtitleItem) => Promise<void>;
  markWordAsKnown: (word: string) => void;
  markWordAsUnknown: (word: string) => void;
  clearSelectedWord: () => void;
  isTranslating: boolean;
  selectedSubtitle: SubtitleItem | null;
  setSelectedWord: (word: string | null) => void;
  setSelectedSubtitle: (subtitle: SubtitleItem | null) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const translateText = async (text: string, sourceLang: string, targetLang: string): Promise<string> => {
  try {
    const response = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${sourceLang}|${targetLang}`);
    const data = await response.json();
    
    if (data.responseStatus === 200) {
      return data.responseData.translatedText;
    } else {
      throw new Error('Translation failed');
    }
  } catch (error) {
    console.error('Translation error:', error);
    return `[Translation of: ${text}]`;
  }
};

const saveKnownWords = (words: Set<string>) => {
  localStorage.setItem('linguaplayKnownWords', JSON.stringify([...words]));
};

const loadKnownWords = (): Set<string> => {
  const saved = localStorage.getItem('linguaplayKnownWords');
  if (!saved) return new Set();
  
  try {
    const wordsArray = JSON.parse(saved);
    return new Set(wordsArray);
  } catch (error) {
    console.error('Error loading known words:', error);
    return new Set();
  }
};

class FileStorage {
  private dbName = 'LinguaPlayDB';
  private version = 1;
  private db: IDBDatabase | null = null;

  async init(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };
      
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('files')) {
          db.createObjectStore('files', { keyPath: 'id' });
        }
      };
    });
  }

  async storeFiles(videoId: string, videoFile: File, subtitlesFile?: File): Promise<void> {
    if (!this.db) await this.init();
    
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['files'], 'readwrite');
      const store = transaction.objectStore('files');
      
      const data = {
        id: videoId,
        video: videoFile,
        subtitles: subtitlesFile || null,
        timestamp: Date.now()
      };
      
      const request = store.put(data);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async getFiles(videoId: string): Promise<{video: File, subtitles?: File} | null> {
    if (!this.db) await this.init();
    
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['files'], 'readonly');
      const store = transaction.objectStore('files');
      const request = store.get(videoId);
      
      request.onsuccess = () => {
        const result = request.result;
        if (result) {
          resolve({
            video: result.video,
            subtitles: result.subtitles || undefined
          });
        } else {
          resolve(null);
        }
      };
      request.onerror = () => reject(request.error);
    });
  }

  async deleteFiles(videoId: string): Promise<void> {
    if (!this.db) await this.init();
    
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['files'], 'readwrite');
      const store = transaction.objectStore('files');
      const request = store.delete(videoId);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }
}

const isValidVideoFile = (file: File): boolean => {
  const supportedTypes = [
    'video/mp4',
    'video/webm',
    'video/ogg',
    'video/avi',
    'video/mov',
    'video/wmv',
    'video/flv',
    'video/mkv',
    'video/m4v',
    'video/3gp'
  ];
  
  if (supportedTypes.includes(file.type)) return true;
  
  const extension = file.name.toLowerCase().split('.').pop();
  const supportedExtensions = ['mp4', 'webm', 'ogg', 'ogv', 'avi', 'mov', 'wmv', 'flv', 'mkv', 'm4v', '3gp'];
  
  return supportedExtensions.includes(extension || '');
};

const isValidSubtitleFile = (file: File): boolean => {
  return file.type === 'text/plain' || 
          file.name.toLowerCase().endsWith('.srt') ||
          file.type === 'application/x-subrip';
};

const saveFoldersToStorage = (folders: Folder[]) => {
  const foldersToSave = folders.map(folder => ({
    ...folder,
    videos: folder.videos.map(video => ({
      ...video,
      file: undefined,
      subtitlesFile: undefined
    }))
  }));
  localStorage.setItem('linguaplayFolders', JSON.stringify(foldersToSave));
};

const loadFoldersFromStorage = (): Folder[] => {
  const savedFolders = localStorage.getItem('linguaplayFolders');
  if (!savedFolders) return [];
  
  try {
    return JSON.parse(savedFolders);
  } catch (error) {
    console.error('Error parsing saved folders:', error);
    return [];
  }
};

export const AppProvider: React.FC<{children: React.ReactNode}> = ({ children }) => {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const savedTheme = localStorage.getItem('theme');
    return savedTheme === 'dark' ? 'dark' : 'light';
  });
  
  const [folders, setFolders] = useState<Folder[]>(() => {
    return loadFoldersFromStorage();
  });
  
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(() => {
    return localStorage.getItem('linguaplayCurrentFolderId') || null;
  });

  const [currentVideoId, setCurrentVideoId] = useState<string | null>(() => {
    return localStorage.getItem('linguaplayCurrentVideoId') || null;
  });

  const [isLoading, setIsLoading] = useState(false);
  const [fileStorage] = useState(() => new FileStorage());

  const [knownWords, setKnownWords] = useState<Set<string>>(() => loadKnownWords());
  const [selectedWord, setSelectedWordState] = useState<SelectedWord | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);

  const [selectedSubtitle, setSelectedSubtitleState] = useState<SubtitleItem | null>(null);

  useEffect(() => {
    fileStorage.init().catch(console.error);
  }, [fileStorage]);

  useEffect(() => {
    localStorage.setItem('theme', theme);
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);
  
  useEffect(() => {
    saveFoldersToStorage(folders);
  }, [folders]);

  useEffect(() => {
    if (currentVideoId === null) {
      localStorage.removeItem('linguaplayCurrentVideoId');
    } else {
      localStorage.setItem('linguaplayCurrentVideoId', currentVideoId);
    }
  }, [currentVideoId]);

  useEffect(() => {
    if (currentFolderId === null) {
      localStorage.removeItem('linguaplayCurrentFolderId');
    } else {
      localStorage.setItem('linguaplayCurrentFolderId', currentFolderId);
    }
  }, [currentFolderId]);

  useEffect(() => {
    saveKnownWords(knownWords);
  }, [knownWords]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  const handleWordClick = async (word: string, context: string, subtitle: SubtitleItem) => {
    const folder = getCurrentFolder();
    if (!folder) return;

    setIsTranslating(true);
    
    const selectedWordObj = {
      word,
      context,
      subtitle
    };
    
    setSelectedWordState(selectedWordObj);
    setSelectedSubtitleState(subtitle);

    try {
      const translation = await translateText(word, folder.sourceLanguage, folder.targetLanguage);
      setSelectedWordState(prev => prev ? { ...prev, translation } : null);
    } catch (error) {
      console.error('Translation failed:', error);
      setSelectedWordState(prev => prev ? { ...prev, translation: `Error translating: ${word}` } : null);
    } finally {
      setIsTranslating(false);
    }
  };

  const markWordAsKnown = (word: string) => {
    setKnownWords(prev => new Set([...prev, word.toLowerCase().replace(/[^\w]/g, '')]));
  };

  const markWordAsUnknown = (word: string) => {
    setKnownWords(prev => {
      const newSet = new Set(prev);
      newSet.delete(word.toLowerCase().replace(/[^\w]/g, ''));
      return newSet;
    });
  };

  const clearSelectedWord = () => {
    setSelectedWordState(null);
    setSelectedSubtitleState(null);
  };

  const setSelectedWord = (word: string | null) => {
    if (word === null) {
      setSelectedWordState(null);
      setSelectedSubtitleState(null);
    }
  };

  const setSelectedSubtitle = (subtitle: SubtitleItem | null) => {
    setSelectedSubtitleState(subtitle);
  };
  
  const createFolder = (name: string, sourceLanguage: string, targetLanguage: string) => {
    const newFolder: Folder = {
      id: Date.now().toString(),
      name,
      sourceLanguage,
      targetLanguage,
      videos: [],
      savedPhrases: [],
      dateCreated: new Date().toISOString()
    };
    
    setFolders(prev => [...prev, newFolder]);
    setCurrentFolderId(newFolder.id);
  };
  
  const deleteFolder = async (id: string) => {
    setFolders(prev => prev.filter(folder => folder.id !== id));
    
    const folderToDelete = folders.find(f => f.id === id);
    if (folderToDelete) {
      for (const video of folderToDelete.videos) {
        try {
          await fileStorage.deleteFiles(video.id);
        } catch (error) {
          console.error(`Failed to delete files for video ${video.id}:`, error);
        }
      }
    }
    
    if (currentFolderId === id) {
      setCurrentFolderId(null);
      setCurrentVideoId(null);
    }
  };
  
  const addVideoToFolder = async (folderId: string, video: File, subtitles?: File): Promise<void> => {
    setIsLoading(true);
    
    try {
      if (!isValidVideoFile(video)) {
        throw new Error(`Formato de video no soportado: ${video.type || 'tipo desconocido'}. 
                         Formatos soportados: MP4, WebM, OGG, AVI, MOV, WMV, FLV, MKV, M4V, 3GP`);
      }

      if (subtitles && !isValidSubtitleFile(subtitles)) {
        throw new Error('El archivo de subtítulos debe ser un archivo .srt válido');
      }

      const videoId = Date.now().toString();
      let parsedSubtitles: SubtitleItem[] = [];
      
      if (subtitles) {
        try {
          const content = await subtitles.text();
          parsedSubtitles = parseSRT(content);
          console.log(`Parsed ${parsedSubtitles.length} subtitles`);
        } catch (err) {
          console.error("Failed to parse subtitles:", err);
          throw new Error('Error al procesar el archivo de subtítulos. Verifica que sea un archivo .srt válido');
        }
      }
      
      await fileStorage.storeFiles(videoId, video, subtitles);
      console.log(`Stored files for video ${videoId} in IndexedDB`);
      
      setFolders(prev => 
        prev.map(folder => {
          if (folder.id === folderId) {
            return {
              ...folder,
              videos: [...folder.videos, {
                id: videoId,
                name: video.name,
                file: new File([], 'placeholder'),
                subtitles: parsedSubtitles,
                subtitlesFile: subtitles ? new File([], 'placeholder') : undefined,
                viewedSubtitles: [],
                dateAdded: new Date().toISOString()
              }]
            };
          }
          return folder;
        })
      );
      
      setCurrentVideoId(videoId);
      
    } catch (error) {
      console.error('Error adding video:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };
  
  const removeVideoFromFolder = async (folderId: string, videoId: string) => {
    try {
      await fileStorage.deleteFiles(videoId);
    } catch (error) {
      console.error(`Failed to delete files for video ${videoId}:`, error);
    }
    
    setFolders(prev => 
      prev.map(folder => {
        if (folder.id === folderId) {
          return {
            ...folder,
            videos: folder.videos.filter(video => video.id !== videoId)
          };
        }
        return folder;
      })
    );
    
    if (currentVideoId === videoId) {
      setCurrentVideoId(null);
    }
  };
  
  const markSubtitleAsViewed = (folderId: string, videoId: string, subtitleId: string) => {
    setFolders(prev => 
      prev.map(folder => {
        if (folder.id === folderId) {
          return {
            ...folder,
            videos: folder.videos.map(video => {
              if (video.id === videoId) {
                return {
                  ...video,
                  viewedSubtitles: [...new Set([...video.viewedSubtitles, subtitleId])]
                };
              }
              return video;
            })
          };
        }
        return folder;
      })
    );
  };
  
  const savePhrase = (
    folderId: string, 
    videoId: string, 
    subtitle: SubtitleItem, 
    translation: string
  ) => {
    const savedPhrase: SavedPhrase = {
      id: Date.now().toString(),
      videoId,
      text: subtitle.text,
      translation,
      timestamp: subtitle.start,
      dateSaved: new Date().toISOString()
    };
    
    setFolders(prev => 
      prev.map(folder => {
        if (folder.id === folderId) {
          return {
            ...folder,
            savedPhrases: [...folder.savedPhrases, savedPhrase]
          };
        }
        return folder;
      })
    );
  };
  
  const removeSavedPhrase = (folderId: string, phraseId: string) => {
    setFolders(prev => 
      prev.map(folder => {
        if (folder.id === folderId) {
          return {
            ...folder,
            savedPhrases: folder.savedPhrases.filter(phrase => phrase.id !== phraseId)
          };
        }
        return folder;
      })
    );
  };
  
  const exportSavedPhrases = (folderId: string) => {
    const folder = folders.find(f => f.id === folderId);
    if (!folder) return;
    
    const content = folder.savedPhrases
      .map(phrase => `"${phrase.text}","${phrase.translation}"`)
      .join('\n');
      
    const blob = new Blob([content], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${folder.name}-phrases.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  
  const getCurrentFolder = () => {
    return folders.find(folder => folder.id === currentFolderId) || null;
  };
  
  const getCurrentVideo = async () => {
    const folder = getCurrentFolder();
    if (!folder || !currentVideoId) return null;
    
    const video = folder.videos.find(v => v.id === currentVideoId);
    if (!video) return null;
    
    try {
      const storedFiles = await fileStorage.getFiles(currentVideoId);
      if (!storedFiles) {
        console.warn(`No files found in IndexedDB for video ${currentVideoId}`);
        return null;
      }
      
      return {
        video: storedFiles.video,
        subtitles: video.subtitles,
        subtitlesFile: storedFiles.subtitles,
        id: video.id
      };
    } catch (error) {
      console.error(`Error retrieving video ${currentVideoId}:`, error);
      return null;
    }
  };
  
  return (
    <AppContext.Provider
      value={{
        theme,
        toggleTheme,
        folders,
        currentFolderId,
        currentVideoId,
        setCurrentFolderId,
        setCurrentVideoId,
        createFolder,
        deleteFolder,
        addVideoToFolder,
        removeVideoFromFolder,
        markSubtitleAsViewed,
        savePhrase,
        removeSavedPhrase,
        exportSavedPhrases,
        getCurrentFolder,
        getCurrentVideo,
        isLoading,
        knownWords,
        selectedWord,
        handleWordClick,
        markWordAsKnown,
        markWordAsUnknown,
        clearSelectedWord,
        isTranslating,
        selectedSubtitle,
        setSelectedWord,
        setSelectedSubtitle
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return context;
};