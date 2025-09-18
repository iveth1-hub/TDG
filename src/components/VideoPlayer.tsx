import React, { useRef, useState, useEffect, useMemo } from 'react';
import { useAppContext } from '../context/AppContext';
import { SubtitleItem } from '../types';
import { parseSync } from 'subtitle';
import { Play, Pause, Volume2, VolumeX, Loader2, Copy } from 'lucide-react';

// Función de throttle para guardar el tiempo del video sin sobrecargar
function throttle(func: (...args: any[]) => void, limit: number) {
  let inThrottle = false;
  return function (this: any, ...args: any[]) {
    if (!inThrottle) {
      func.apply(this, args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
}

interface CurrentVideoData {
  video: File;
  subtitles: SubtitleItem[];
  subtitlesFile?: File;
  id: string;
}

const VideoPlayer: React.FC = () => {
  const {
    currentFolderId,
    currentVideoId,
    markSubtitleAsViewed,
    getCurrentVideo,
    isLoading,
    knownWords,
    handleWordClick,
    selectedWord,
    selectedSubtitle,
    clearSelectedWord,
  } = useAppContext();

  const videoRef = useRef<HTMLVideoElement>(null);
  
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [subtitles, setSubtitles] = useState<SubtitleItem[]>([]);
  const [currentTime, setCurrentTime] = useState(0);
  const [videoDuration, setVideoDuration] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentSubtitle, setCurrentSubtitle] = useState<SubtitleItem | null>(null);
  const [videoError, setVideoError] = useState(false);
  const [videoLoading, setVideoLoading] = useState(false);
  const [currentVideoData, setCurrentVideoData] = useState<CurrentVideoData | null>(null);
  
  const markTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Load current video data
  useEffect(() => {
    let isCancelled = false;
    const loadCurrentVideo = async () => {
      if (!currentVideoId || !currentFolderId) {
        if (!isCancelled) {
          setCurrentVideoData(null);
          setVideoUrl(null);
          setSubtitles([]);
          clearSelectedWord();
        }
        return;
      }
      if (!isCancelled) {
        setVideoLoading(true);
        setVideoError(false);
      }
      try {
        const videoData = await getCurrentVideo();
        if (!isCancelled) {
          if (videoData && videoData.video instanceof File) {
            setCurrentVideoData(videoData);
          } else {
            setCurrentVideoData(null);
            setVideoError(true);
          }
        }
      } catch (error) {
        console.error('Error loading video:', error);
        if (!isCancelled) {
          setVideoError(true);
          setCurrentVideoData(null);
        }
      } finally {
        if (!isCancelled) {
          setVideoLoading(false);
        }
      }
    };
    const timeoutId = setTimeout(loadCurrentVideo, 100);
    return () => {
      isCancelled = true;
      clearTimeout(timeoutId);
    };
  }, [currentVideoId, currentFolderId, getCurrentVideo, clearSelectedWord]);

  // Load video URL and restore playback time
  useEffect(() => {
    let objectUrl: string | null = null;
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
      setVideoUrl(null);
    }
    if (currentVideoData?.video instanceof File) {
      try {
        objectUrl = URL.createObjectURL(currentVideoData.video);
        setVideoUrl(objectUrl);
        setVideoError(false);
      } catch (error) {
        console.error('Error creating object URL:', error);
        setVideoError(true);
      }
    } else {
      setVideoUrl(null);
    }
    if (currentVideoId && objectUrl) {
      const savedTime = localStorage.getItem(`video-${currentVideoId}-time`);
      if (savedTime && videoRef.current) {
        const time = parseFloat(savedTime);
        const handleLoadedMetadata = () => {
          if (videoRef.current && !isNaN(time)) {
            videoRef.current.currentTime = Math.max(0, time);
            videoRef.current.removeEventListener('loadedmetadata', handleLoadedMetadata);
          }
        };
        videoRef.current.addEventListener('loadedmetadata', handleLoadedMetadata);
      }
    }
    return () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [currentVideoData, currentVideoId]);

  // Corregido el parsing de subtítulos
  useEffect(() => {
    if (!currentVideoData) {
      setSubtitles([]);
      return;
    }
    if (currentVideoData.subtitles && Array.isArray(currentVideoData.subtitles) && currentVideoData.subtitles.length > 0) {
      setSubtitles(currentVideoData.subtitles);
      return;
    }
    if (currentVideoData.subtitlesFile instanceof File) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        if (!content) {
          setSubtitles([]);
          return;
        }
        try {
          const parsedTree = parseSync(content);
          const formatted: SubtitleItem[] = parsedTree
            .filter((item) => item.type === 'cue')
            .map((item, index) => ({
              id: `sub-${index}`,
              start: (item.data.start || 0) / 1000,
              end: (item.data.end || 0) / 1000,
              text: item.data.text || '',
            }))
            .filter(sub => sub.text.trim() !== '');
          setSubtitles(formatted);
        } catch (err) {
          console.error('Failed to parse subtitles:', err);
          setSubtitles([]);
        }
      };
      reader.onerror = (err) => {
        console.error('FileReader error:', err);
        setSubtitles([]);
      };
      reader.readAsText(currentVideoData.subtitlesFile);
    } else {
      setSubtitles([]);
    }
  }, [currentVideoData]);

  const saveTimeThrottled = useRef(
    throttle((time: number) => {
      if (currentVideoId && !isNaN(time) && time >= 0) {
        localStorage.setItem(`video-${currentVideoId}-time`, time.toString());
      }
    }, 1000)
  ).current;

  useEffect(() => {
    const handleTimeUpdate = () => {
      if (!videoRef.current) return;
      const time = videoRef.current.currentTime;
      if (isNaN(time)) return;
      setCurrentTime(time);
      saveTimeThrottled(time);
      const current = subtitles.find(sub => time >= sub.start && time <= sub.end);
      if (current?.id !== currentSubtitle?.id) {
        setCurrentSubtitle(current || null);
        if (markTimeoutRef.current) {
          clearTimeout(markTimeoutRef.current);
          markTimeoutRef.current = null;
        }
        if (current && currentFolderId && currentVideoId) {
          markTimeoutRef.current = setTimeout(() => {
            markSubtitleAsViewed(currentFolderId, currentVideoId, current.id);
            markTimeoutRef.current = null;
          }, 2000);
        }
      }
    };
    const video = videoRef.current;
    if (video) {
      video.addEventListener('timeupdate', handleTimeUpdate);
    }
    return () => {
      if (video) video.removeEventListener('timeupdate', handleTimeUpdate);
      if (markTimeoutRef.current) {
        clearTimeout(markTimeoutRef.current);
        markTimeoutRef.current = null;
      }
    };
  }, [subtitles, currentSubtitle?.id, currentFolderId, currentVideoId, markSubtitleAsViewed, saveTimeThrottled]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleLoadedMetadata = () => {
      if (video) setVideoDuration(video.duration || 0);
    };
    const handleError = (e: Event) => {
      console.error('Video error:', e);
      setVideoError(true);
    };
    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('error', handleError);
    return () => {
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('error', handleError);
    };
  }, [videoUrl]);

  // Modificación de la función para renderizar palabras
  const renderSubtitleWords = (subtitle: SubtitleItem) => {
    const words = subtitle.text.split(/(\s+|[.,!?;:()"-])/);
    return (
      <span>
        {words.map((word, index) => {
          if (!word.trim() || /^[\s.,!?;:()"-]+$/.test(word)) {
            return <span key={index}>{word}</span>;
          }
          
          const cleanWord = word.toLowerCase().replace(/[^\w]/g, '');
          const isKnown = knownWords.has(cleanWord);
          const isSelected = selectedWord?.word.toLowerCase().replace(/[^\w]/g, '') === cleanWord;
          
          return (
            <span
              key={index}
              className={`cursor-pointer transition-all duration-200 px-1 py-0.5 rounded-md ${
                isKnown 
                  ? 'text-white hover:bg-white/20' 
                  : 'text-yellow-300 bg-yellow-500/20 font-semibold hover:bg-yellow-400/30 shadow-sm'
              } ${isSelected ? 'bg-blue-500/50 text-blue-200' : ''}`}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleWordClick(word, subtitle.text, subtitle);
                if (videoRef.current && isPlaying) {
                    videoRef.current.pause();
                }
              }}
              title={isKnown ? 'Known word - click for details' : 'Unknown word - click to translate'}
            >
              {word}
            </span>
          );
        })}
      </span>
    );
  };
  
  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play().catch(console.error);
      }
    }
  };

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !videoRef.current.muted;
      setIsMuted(videoRef.current.muted);
    }
  };
  
  // Lógica de visualización de subtítulos, ahora simplificada
  const showSubtitles = useMemo(() => {
    const folder = currentFolderId ? { id: currentFolderId, name: 'Carpeta', viewOptions: { showOverlaySubtitles: true } } : null; // Simulación
    const video = currentVideoId ? { id: currentVideoId, name: 'Video', viewOptions: { showOverlaySubtitles: true } } : null; // Simulación
    return video?.viewOptions?.showOverlaySubtitles || folder?.viewOptions?.showOverlaySubtitles;
  }, [currentFolderId, currentVideoId]);

  const copySubtitleText = (subtitle: SubtitleItem) => {
    navigator.clipboard.writeText(subtitle.text)
      .then(() => {
        console.log('Texto copiado al portapapeles');
      })
      .catch(err => {
        console.error('Error al copiar:', err);
        const textArea = document.createElement('textarea');
        textArea.value = subtitle.text;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      });
  };

  if (videoLoading || isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="text-center p-8">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-blue-500" />
          <h3 className="text-xl font-medium text-gray-700 dark:text-gray-300 mb-2">
            Cargando video...
          </h3>
          <p className="text-gray-500 dark:text-gray-400">
            Por favor espera mientras cargamos tu video
          </p>
        </div>
      </div>
    );
  }

  if (videoError) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="text-center p-8">
          <h3 className="text-xl font-medium text-red-600 dark:text-red-400 mb-2">
            Error al cargar el video
          </h3>
          <p className="text-gray-500 dark:text-gray-400 max-w-md">
            Hubo un error cargando el video. Intenta seleccionar otro video o actualiza la página.
          </p>
        </div>
      </div>
    );
  }

  if (!currentVideoData || !videoUrl) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="text-center p-8">
          <h3 className="text-xl font-medium text-gray-700 dark:text-gray-300 mb-2">
            Ningún video seleccionado
          </h3>
          <p className="text-gray-500 dark:text-gray-400 max-w-md">
            Selecciona o sube un video desde la barra lateral para empezar a aprender
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-gray-50 dark:bg-gray-900">
      <div className="relative bg-black w-full" style={{ aspectRatio: '16/9' }}>
        <video
          ref={videoRef}
          className="w-full h-full"
          src={videoUrl}
          controls={false}
          preload="metadata"
          aria-label="Reproductor de video"
        />

        {showSubtitles && currentSubtitle && (
          <div className="absolute bottom-16 left-1/2 transform -translate-x-1/2 w-[90%] max-w-4xl pointer-events-none">
            <div className="bg-black/85 backdrop-blur-sm rounded-lg px-4 py-3 mb-2 shadow-lg pointer-events-auto">
              <div className="text-center text-white text-lg leading-relaxed">
                {renderSubtitleWords(currentSubtitle)}
              </div>
            </div>
          </div>
        )}

        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-3">
          <div className="flex items-center space-x-3">
            <button
              onClick={togglePlay}
              className="text-white hover:text-blue-400 transition-colors p-2 hover:bg-white/10 rounded-full"
              aria-label={isPlaying ? 'Pausar video' : 'Reproducir video'}
            >
              {isPlaying ? <Pause size={20} /> : <Play size={20} />}
            </button>
            <button
              onClick={toggleMute}
              className="text-white hover:text-blue-400 transition-colors p-2 hover:bg-white/10 rounded-full"
              aria-label={isMuted ? 'Activar sonido' : 'Silenciar video'}
            >
              {isMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
            </button>
            <div className="flex-1 mx-3">
              <div 
                className="relative group cursor-pointer"
                onClick={(e) => {
                  if (!videoRef.current || !videoDuration) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = e.clientX - rect.left;
                  const clickedTime = (x / rect.width) * videoDuration;
                  videoRef.current.currentTime = clickedTime;
                }}
              >
                <div className="w-full h-1 bg-gray-600 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-blue-500 rounded-full transition-all duration-200"
                    style={{ width: `${videoDuration ? (currentTime / videoDuration) * 100 : 0}%` }}
                  />
                </div>
              </div>
            </div>
            <div className="text-white text-xs tabular-nums min-w-[80px] text-right">
              {Math.floor(currentTime / 60)}:{Math.floor(currentTime % 60).toString().padStart(2, '0')}
              {videoDuration > 0 && (
                <span className="text-gray-400">
                  /{Math.floor(videoDuration / 60)}:{Math.floor(videoDuration % 60).toString().padStart(2, '0')}
                </span>
              )}
            </div>
            {currentSubtitle && (
                <button
                onClick={() => copySubtitleText(currentSubtitle)}
                className="text-white hover:text-blue-400 transition-colors p-2 hover:bg-white/10 rounded-full"
                title="Copiar subtítulo actual"
              >
                <Copy size={16} />
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex-1 min-w-0">
            <h3 className="font-medium text-gray-900 dark:text-gray-100 truncate">
              {currentVideoData.video.name}
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {subtitles.length} subtítulos • {currentFolderId ? `Carpeta` : 'Carpeta desconocida'}
              {currentSubtitle && (
                <span className="ml-2 text-blue-600 dark:text-blue-400">
                  • Subtítulo actual: {subtitles.findIndex(s => s.id === currentSubtitle.id) + 1}
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center space-x-2 ml-4">
            <span className={`px-2 py-1 rounded text-xs font-medium ${
              showSubtitles
                ? 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300'
                : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400'
            }`}>
              SUB: {showSubtitles ? 'ON' : 'OFF'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VideoPlayer;