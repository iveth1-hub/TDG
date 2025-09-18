import React, { useState, useCallback, useEffect, useRef } from 'react';

import { useAppContext } from '../context/AppContext';
import { SubtitleItem } from '../types';
import ProgressStats from './ProgressStats';

import { BookmarkPlus, DownloadCloud, BarChart4, Languages, Copy, Volume2, Loader2, X, CheckCircle, AlertCircle, Clock } from 'lucide-react';

// Definiciones de tipos para evitar errores
interface SavedTranslationData {
  id: string;
  word: string;
  fullText: string;
  subtitle: SubtitleItem;
  translation: string;
  timestamp: number;
  isKnow?: boolean;
}

interface Notification {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

const TranslationPanel: React.FC = () => {
  const { 
    currentFolderId, 
    currentVideoId, 
    getCurrentFolder,
    getCurrentVideo,
    selectedWordInfo, 
    clearSelectedWord,
    isTranslating,
    savePhrase,
    markWordAsKnown,
    markWordAsUnknown,
    exportSavedPhrases,
  } = useAppContext();
  
  const [showStats, setShowStats] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  
  const [translationHistory, setTranslationHistory] = useState<SavedTranslationData[]>([]);
  
  const notificationTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const folder = getCurrentFolder();
  const currentVideo = getCurrentVideo();
  
  const addNotification = useCallback((type: Notification['type'], message: string) => {
    const id = Date.now().toString();
    setNotifications(prev => [...prev.slice(-2), { id, type, message }]);
    
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 4000);
  }, []);

  const handleSavePhrase = useCallback(async () => {
    if (
      !currentFolderId || 
      !currentVideoId || 
      !selectedWordInfo || 
      isSaving ||
      !selectedWordInfo.translation // 🆕 MEJORA: No permitir guardar si no hay traducción
    ) return;
    
    setIsSaving(true);
    
    try {
      await savePhrase(
        currentFolderId,
        currentVideoId,
        selectedWordInfo.subtitle,
        selectedWordInfo.translation
      );
      
      // 🆕 Actualizar el historial después de un guardado exitoso
      const newSavedPhrase: SavedTranslationData = {
        id: selectedWordInfo.subtitle.id,
        word: selectedWordInfo.word,
        fullText: selectedWordInfo.context,
        subtitle: selectedWordInfo.subtitle,
        translation: selectedWordInfo.translation,
        timestamp: Date.now()
      };
      // Aquí podrías agregar la frase a un estado global para mantener la persistencia
      // setTranslationHistory(prev => [newSavedPhrase, ...prev.slice(0, 9)]);
      
      addNotification('success', `"${selectedWordInfo.word}" saved successfully!`);
      
    } catch (error) {
      console.error('Save error:', error);
      addNotification('error', 'Failed to save phrase. Please try again.');
    } finally {
      setIsSaving(false);
    }
  }, [currentFolderId, currentVideoId, selectedWordInfo, isSaving, savePhrase, addNotification]);
  
  const copyToClipboard = useCallback(async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      addNotification('success', `${label} copied!`);
    } catch (error) {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      textArea.style.top = '-999999px';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      addNotification('success', `${label} copied!`);
    }
  }, [addNotification]);
  
  const speakText = useCallback(async (text: string, language: string) => {
    if ('speechSynthesis' in window) {
      speechSynthesis.cancel();
      
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = language === 'es' ? 'es-ES' : 'en-US';
      utterance.rate = 0.8;
      utterance.volume = 0.7;
      
      utterance.onstart = () => addNotification('info', 'Playing audio...');
      utterance.onerror = () => addNotification('error', 'Audio playback failed');
      
      speechSynthesis.speak(utterance);
    } else {
      addNotification('error', 'Text-to-speech not supported');
    }
  }, [addNotification]);
  
  const handleExport = useCallback(async () => {
    if (!currentFolderId) return;
    
    try {
      await exportSavedPhrases(currentFolderId);
      addNotification('success', 'Phrases exported successfully!');
    } catch (error) {
      addNotification('error', 'Failed to export phrases');
    }
  }, [currentFolderId, exportSavedPhrases, addNotification]);
  
  const handleClearSelection = useCallback(() => {
    if (clearSelectedWord) {
      clearSelectedWord();
    }
  }, [clearSelectedWord]);

  // 🆕 MEJORA: Sincroniza el historial de traducciones con el estado del contexto.
  useEffect(() => {
    if (selectedWordInfo && selectedWordInfo.translation && !isTranslating) {
      const newPhrase: SavedTranslationData = {
        id: selectedWordInfo.subtitle.id,
        word: selectedWordInfo.word,
        fullText: selectedWordInfo.context,
        subtitle: selectedWordInfo.subtitle,
        translation: selectedWordInfo.translation,
        timestamp: Date.now()
      };
      
      // Añade la nueva frase solo si no es la última ya añadida.
      setTranslationHistory(prev => {
        if (prev.length > 0 && prev[0].id === newPhrase.id) {
          return prev;
        }
        return [newPhrase, ...prev.slice(0, 9)];
      });
    }
  }, [selectedWordInfo, isTranslating]);

  // Cleanup (sin cambios)
  useEffect(() => {
    return () => {
      if (notificationTimeoutRef.current) {
        clearTimeout(notificationTimeoutRef.current);
      }
    };
  }, []);
  
  if (!folder || !currentVideoId) {
    return (
      <div className="w-80 h-full bg-white dark:bg-gray-800 border-l border-gray-200 dark:border-gray-700 p-4">
        <div className="text-center py-12">
          <Languages size={56} className="mx-auto mb-4 text-gray-300 dark:text-gray-600" />
          <h3 className="text-lg font-medium text-gray-600 dark:text-gray-400 mb-2">
            No Video Selected
          </h3>
          <p className="text-sm text-gray-400 dark:text-gray-500 max-w-xs">
            Select a video from the sidebar to start translating and learning new words
          </p>
        </div>
      </div>
    );
  }
  
  return (
    <div className="w-80 h-full bg-white dark:bg-gray-800 border-l border-gray-200 dark:border-gray-700 flex flex-col relative">
      {/* Sistema de notificaciones mejorado */}
      {notifications.length > 0 && (
        <div className="absolute top-4 right-4 z-50 space-y-2 max-w-xs">
          {notifications.map((notification) => (
            <div
              key={notification.id}
              className={`flex items-start p-3 rounded-lg shadow-lg backdrop-blur-sm transition-all transform ${
                notification.type === 'success' 
                  ? 'bg-green-100/95 text-green-800 dark:bg-green-900/95 dark:text-green-200 border-l-4 border-green-500'
                  : notification.type === 'error'
                  ? 'bg-red-100/95 text-red-800 dark:bg-red-900/95 dark:text-red-200 border-l-4 border-red-500'
                  : 'bg-blue-100/95 text-blue-800 dark:bg-blue-900/95 dark:text-blue-200 border-l-4 border-blue-500'
              }`}
            >
              <div className="flex-shrink-0 mt-0.5">
                {notification.type === 'success' && <CheckCircle size={16} />}
                {notification.type === 'error' && <AlertCircle size={16} />}
                {notification.type === 'info' && <Languages size={16} />}
              </div>
              <span className="text-sm ml-2 font-medium">{notification.message}</span>
            </div>
          ))}
        </div>
      )}
      
      {/* Header mejorado */}
      <div className="p-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex justify-between items-start mb-2">
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white">
              Translation Panel
            </h3>
            <div className="flex items-center mt-1 text-xs text-gray-500 dark:text-gray-400">
              <span className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded-full">
                {folder.sourceLanguage.toUpperCase()} → {folder.targetLanguage.toUpperCase()}
              </span>
            </div>
          </div>
          <div className="flex space-x-1">
            <button
              onClick={() => setShowStats(!showStats)}
              className={`p-2 rounded-lg transition-all ${
                showStats 
                  ? 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300 shadow-sm'
                  : 'hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400'
              }`}
              title="Toggle statistics"
            >
              <BarChart4 size={18} />
            </button>
            
            <button
              onClick={handleExport}
              className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400 transition-colors"
              title="Export saved phrases"
            >
              <DownloadCloud size={18} />
            </button>
          </div>
        </div>
        
        {/* Indicador de estado actual */}
        {selectedWordInfo && (
          <div className="mt-2 p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
            <div className="flex items-center justify-between text-xs">
              <span className="text-blue-700 dark:text-blue-300 font-medium">
                Analyzing: "{selectedWordInfo.word}"
              </span>
              <div className="flex items-center text-blue-600 dark:text-blue-400">
                <Clock size={12} className="mr-1" />
                <span>Active</span>
              </div>
            </div>
          </div>
        )}
      </div>
      
      {/* Contenido principal */}
      {showStats ? (
        <ProgressStats folderId={currentFolderId} videoId={currentVideoId} />
      ) : (
        <div className="flex-1 overflow-y-auto">
          {selectedWordInfo ? (
            <div className="p-4 space-y-4">
              {/* Palabra seleccionada */}
              <div className="bg-gradient-to-r from-gray-50 to-gray-100 dark:from-gray-700 dark:to-gray-800 rounded-lg p-4 border-l-4 border-gray-400">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                    Selected Word ({folder.sourceLanguage.toUpperCase()})
                  </h4>
                  <div className="flex items-center space-x-1">
                    {selectedWordInfo.isKnown && (
                      <span className="px-2 py-1 bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300 rounded-full text-xs font-medium">
                        ✓ Known
                      </span>
                    )}
                    <button
                      onClick={() => speakText(selectedWordInfo.word, folder.sourceLanguage)}
                      className="p-1.5 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-600 dark:text-gray-400 transition-colors"
                      title="Listen to pronunciation"
                    >
                      <Volume2 size={14} />
                    </button>
                    <button
                      onClick={() => copyToClipboard(selectedWordInfo.word, 'Word')}
                      className="p-1.5 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-600 dark:text-gray-400 transition-colors"
                      title="Copy word"
                    >
                      <Copy size={14} />
                    </button>
                  </div>
                </div>
                <p className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                  "{selectedWordInfo.word}"
                </p>
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  <p className="font-medium">Context:</p>
                  <p className="italic bg-white dark:bg-gray-800 p-2 rounded mt-1">
                    {selectedWordInfo.context}
                  </p>
                </div>
              </div>
              
              {/* Traducción */}
              <div className="bg-gradient-to-r from-blue-50 to-blue-100 dark:from-blue-900/30 dark:to-blue-800/30 rounded-lg p-4 border-l-4 border-blue-500">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-semibold text-blue-700 dark:text-blue-300 uppercase tracking-wide">
                    Translation ({folder.targetLanguage.toUpperCase()})
                  </h4>
                  {selectedWordInfo.translation && (
                    <div className="flex items-center space-x-1">
                      <button
                        onClick={() => speakText(selectedWordInfo.translation, folder.targetLanguage)}
                        className="p-1.5 rounded-lg hover:bg-blue-200 dark:hover:bg-blue-800 text-blue-600 dark:text-blue-300 transition-colors"
                        title="Listen to translation"
                      >
                        <Volume2 size={14} />
                      </button>
                      <button
                        onClick={() => copyToClipboard(selectedWordInfo.translation, 'Translation')}
                        className="p-1.5 rounded-lg hover:bg-blue-200 dark:hover:bg-blue-800 text-blue-600 dark:text-blue-300 transition-colors"
                        title="Copy translation"
                      >
                        <Copy size={14} />
                      </button>
                    </div>
                  )}
                </div>
                
                {isTranslating ? (
                  <div className="flex items-center text-blue-600 dark:text-blue-400 py-4">
                    <Loader2 size={20} className="animate-spin mr-3" />
                    <span className="font-medium">Translating...</span>
                  </div>
                ) : selectedWordInfo.translation === undefined ? (
                  <div className="flex items-center text-red-600 dark:text-red-400 py-4">
                    <AlertCircle size={20} className="mr-3" />
                    <div>
                      <p className="font-medium">Translation not available</p>
                      <p className="text-sm opacity-75">Word may already be known</p>
                    </div>
                  </div>
                ) : (
                  <p className="text-xl font-bold text-blue-900 dark:text-blue-100">
                    "{selectedWordInfo.translation}"
                  </p>
                )}
              </div>
              
              {/* Ejemplos */}
              <div className="bg-gradient-to-r from-green-50 to-green-100 dark:from-green-900/30 dark:to-green-800/30 rounded-lg p-4 border-l-4 border-green-500">
                <h4 className="text-sm font-semibold text-green-700 dark:text-green-300 mb-3 uppercase tracking-wide">
                  Usage Examples
                </h4>
                <div className="flex items-center text-green-600 dark:text-green-400 py-2">
                    <AlertCircle size={16} className="mr-2" />
                    <span className="text-sm">Ejemplos no disponibles en esta versión simplificada.</span>
                </div>
              </div>
              
              {/* Acciones */}
              <div className="flex space-x-3 pt-2">
                <button
                  onClick={handleSavePhrase}
                  disabled={isSaving || isTranslating || !selectedWordInfo.translation}
                  className="flex-1 flex items-center justify-center px-4 py-3 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 disabled:from-gray-400 disabled:to-gray-500 disabled:cursor-not-allowed text-white rounded-lg font-semibold transition-all shadow-sm hover:shadow-md"
                >
                  {isSaving ? (
                    <Loader2 size={18} className="animate-spin mr-2" />
                  ) : (
                    <BookmarkPlus size={18} className="mr-2" />
                  )}
                  {isSaving ? 'Saving...' : 'Save Phrase'}
                </button>
                
                <button
                  onClick={handleClearSelection}
                  className="px-4 py-3 border-2 border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg transition-colors font-medium"
                  title="Clear selection"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
          ) : (
            <div className="p-4">
              <div className="text-center py-12">
                <Languages size={56} className="mx-auto mb-6 text-gray-300 dark:text-gray-600" />
                <h3 className="text-lg font-semibold text-gray-600 dark:text-gray-400 mb-2">
                  Ready to Translate
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-6 max-w-xs mx-auto">
                  Click on any word in the video subtitles to get instant translations and examples
                </p>
                
                {/* Instrucciones visuales */}
                <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 mb-6">
                  <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    How to use:
                  </h4>
                  <ul className="text-xs text-gray-600 dark:text-gray-400 space-y-1 text-left">
                    <li>• Click any word in video subtitles</li>
                    <li>• Get instant translations</li>
                    <li>• See usage examples</li>
                    <li>• Save useful phrases</li>
                  </ul>
                </div>
              </div>
              
              {/* Historial de traducciones mejorado */}
              {translationHistory.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                      Recent Translations
                    </h4>
                    <span className="text-xs text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded-full">
                      {translationHistory.length}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {translationHistory.slice(0, 5).map((item, index) => (
                      <button
                        key={`${item.id}-${index}`}
                        onClick={() => {
                          // TODO: Implementar la lógica para restaurar la selección si es necesario
                        }}
                        className="w-full text-left p-3 bg-gray-50 dark:bg-gray-700 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-600 transition-all shadow-sm hover:shadow-md group"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                              "{item.word}"
                            </p>
                            <p className="text-xs text-blue-600 dark:text-blue-400 truncate mt-0.5">
                              {item.translation}
                            </p>
                            <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-1">
                              {item.fullText}
                            </p>
                          </div>
                          <div className="ml-2 flex-shrink-0">
                            {/* 🆕 MEJORA: Usamos la data del item para el indicador */}
                            {item.subtitle.isKnown && (
                              <span className="inline-block w-2 h-2 bg-green-500 rounded-full" title="Known word" />
                            )}
                          </div>
                        </div>
                      </button>
                    ))}
                    
                    {translationHistory.length > 5 && (
                      <div className="text-center pt-2">
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          +{translationHistory.length - 5} more translations
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}
              
              {/* Estado sin historial */}
              {translationHistory.length === 0 && (
                <div className="mt-8 p-4 border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-lg">
                  <div className="text-center">
                    <BookmarkPlus size={32} className="mx-auto mb-2 text-gray-400" />
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      Your translation history will appear here
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default TranslationPanel;