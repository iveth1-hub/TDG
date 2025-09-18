import React, { forwardRef, useState } from 'react';
import { SubtitleItem } from '../types';
import { useAppContext } from '../context/AppContext';
import { Languages, Copy, Volume2 } from 'lucide-react';

interface SubtitlesProps {
  subtitles: SubtitleItem[];
  currentSubtitle: SubtitleItem | null;
  onSubtitleClick: (subtitle: SubtitleItem) => void;
  autoScrollEnabled: boolean;
  translationMode: boolean;
  currentSubtitleRef: React.RefObject<HTMLDivElement>;
}

/**
 * Enhanced subtitles component with translation mode, auto-scroll, and word-level interaction
 */
const Subtitles = forwardRef<HTMLDivElement, SubtitlesProps>(({
  subtitles,
  currentSubtitle,
  onSubtitleClick,
  autoScrollEnabled,
  translationMode,
  currentSubtitleRef
}, ref) => {
  const { knownWords, handleWordClick } = useAppContext();
  const [translatedTexts, setTranslatedTexts] = useState<Record<string, string>>({});
  const [loadingTranslations, setLoadingTranslations] = useState<Set<string>>(new Set());

  // Function to split subtitle text into clickable words
  const renderSubtitleWords = (subtitle: SubtitleItem, isTranslationMode = false) => {
    const text = isTranslationMode && translatedTexts[subtitle.id] 
      ? translatedTexts[subtitle.id] 
      : subtitle.text;
    
    // In translation mode, don't make words clickable for translated text
    if (isTranslationMode && translatedTexts[subtitle.id]) {
      return <span className="text-gray-700 dark:text-gray-300">{text}</span>;
    }

    // Split by spaces and punctuation, but keep punctuation
    const words = text.split(/(\s+|[.,!?;:()"-])/);
    
    return (
      <span>
        {words.map((word, index) => {
          // Skip empty strings, spaces, and punctuation
          if (!word.trim() || /^[\s.,!?;:()"-]+$/.test(word)) {
            return <span key={index}>{word}</span>;
          }
          
          // Clean word for checking (remove punctuation, lowercase)
          const cleanWord = word.toLowerCase().replace(/[^\w]/g, '');
          const isKnown = knownWords.has(cleanWord);
          
          return (
            <span
              key={index}
              className={`cursor-pointer hover:bg-yellow-200 dark:hover:bg-yellow-700 px-1 rounded transition-colors ${
                isKnown 
                  ? 'text-gray-900 dark:text-gray-100' // Known words
                  : 'text-blue-600 dark:text-blue-400 font-medium' // Unknown words
              }`}
              onClick={(e) => {
                e.stopPropagation(); // Prevent subtitle click
                handleWordClick(word, subtitle.text, subtitle);
              }}
              title={isKnown ? 'Known word' : 'Click to translate'}
            >
              {word}
            </span>
          );
        })}
      </span>
    );
  };

  // Mock translation function - replace with actual translation service
  const translateSubtitle = async (subtitle: SubtitleItem) => {
    if (translatedTexts[subtitle.id] || loadingTranslations.has(subtitle.id)) {
      return;
    }

    setLoadingTranslations(prev => new Set(prev).add(subtitle.id));
    
    try {
      // Simulate API call - replace with actual translation service
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Mock translation - replace with actual translation
      const mockTranslation = `[Traducido] ${subtitle.text}`;
      
      setTranslatedTexts(prev => ({
        ...prev,
        [subtitle.id]: mockTranslation
      }));
    } catch (error) {
      console.error('Translation error:', error);
    } finally {
      setLoadingTranslations(prev => {
        const newSet = new Set(prev);
        newSet.delete(subtitle.id);
        return newSet;
      });
    }
  };

  const copySubtitleText = (subtitle: SubtitleItem) => {
    const textToCopy = translationMode && translatedTexts[subtitle.id] 
      ? `${subtitle.text}\n${translatedTexts[subtitle.id]}`
      : subtitle.text;
    
    navigator.clipboard.writeText(textToCopy).catch(console.error);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (subtitles.length === 0) {
    return (
      <div 
        ref={ref}
        className="flex-1 flex items-center justify-center bg-gray-50 dark:bg-gray-900 p-8"
      >
        <div className="text-center">
          <Languages className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300 mb-2">
            No subtitles available
          </h3>
          <p className="text-gray-500 dark:text-gray-400 max-w-md">
            This video doesn't have subtitles, or they couldn't be loaded.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className="h-full overflow-y-auto bg-white dark:bg-gray-800"
      aria-label="Subtitles list"
      style={{ minHeight: 0 }} // Important for flex children
    >
      <div className="p-4">
        <div className="space-y-3">
          {subtitles.map(subtitle => {
            const isActive = currentSubtitle?.id === subtitle.id;
            const isTranslating = loadingTranslations.has(subtitle.id);
            const hasTranslation = translatedTexts[subtitle.id];
            
            return (
              <div
                key={subtitle.id}
                ref={isActive ? currentSubtitleRef : undefined}
                className={`group relative rounded-lg border transition-all duration-200 ${
                  isActive
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 shadow-md'
                    : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                }`}
              >
                {/* Time indicator */}
                <div className={`px-3 py-2 border-b ${
                  isActive 
                    ? 'border-blue-200 dark:border-blue-800' 
                    : 'border-gray-200 dark:border-gray-700'
                }`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-mono ${
                      isActive 
                        ? 'text-blue-600 dark:text-blue-400' 
                        : 'text-gray-500 dark:text-gray-400'
                    }`}>
                      {formatTime(subtitle.start)} - {formatTime(subtitle.end)}
                    </span>
                    
                    {/* Action buttons */}
                    <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {translationMode && !hasTranslation && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            translateSubtitle(subtitle);
                          }}
                          disabled={isTranslating}
                          className="p-1 rounded text-gray-400 hover:text-blue-500 transition-colors"
                          title="Translate subtitle"
                        >
                          <Languages size={14} className={isTranslating ? 'animate-spin' : ''} />
                        </button>
                      )}
                      
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          copySubtitleText(subtitle);
                        }}
                        className="p-1 rounded text-gray-400 hover:text-green-500 transition-colors"
                        title="Copy subtitle"
                      >
                        <Copy size={14} />
                      </button>
                      
                      <button
                        onClick={() => onSubtitleClick(subtitle)}
                        className="p-1 rounded text-gray-400 hover:text-purple-500 transition-colors"
                        title="Play from this subtitle"
                      >
                        <Volume2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Subtitle content */}
                <div
                  className="p-3 cursor-pointer"
                  onClick={() => onSubtitleClick(subtitle)}
                >
                  {/* Original text */}
                  <div className={`text-sm leading-relaxed mb-2 ${
                    isActive 
                      ? 'text-gray-900 dark:text-gray-100' 
                      : 'text-gray-700 dark:text-gray-300'
                  }`}>
                    {renderSubtitleWords(subtitle)}
                  </div>

                  {/* Translation */}
                  {translationMode && (
                    <div className="mt-2 pt-2 border-t border-gray-200 dark:border-gray-700">
                      {isTranslating ? (
                        <div className="flex items-center space-x-2 text-sm text-gray-500">
                          <Languages size={16} className="animate-spin" />
                          <span>Translating...</span>
                        </div>
                      ) : hasTranslation ? (
                        <div className="text-sm text-gray-600 dark:text-gray-400 italic">
                          {translatedTexts[subtitle.id]}
                        </div>
                      ) : (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            translateSubtitle(subtitle);
                          }}
                          className="text-sm text-blue-500 hover:text-blue-600 dark:text-blue-400 dark:hover:text-blue-300 transition-colors"
                        >
                          Click to translate
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Active indicator */}
                {isActive && (
                  <div className="absolute left-0 top-0 bottom-0 w-1 bg-blue-500 rounded-l-lg" />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});

Subtitles.displayName = 'Subtitles';

export default Subtitles;