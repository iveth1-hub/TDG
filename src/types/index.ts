export interface SubtitleItem {
  isKnown: any;
  id: string;
  start: number;
  end: number;
  text: string;
}

export interface Video {
  id: string;
  name: string;
  file: File;
  subtitles: SubtitleItem[];
  subtitlesFile?: File;
  viewedSubtitles: string[];
  dateAdded: string;
}

export interface SavedPhrase {
  id: string;
  videoId: string;
  text: string;
  translation: string;
  timestamp: number;
  dateSaved: string;
}

export interface Folder {
  id: string;
  name: string;
  sourceLanguage: string;
  targetLanguage: string;
  videos: Video[];
  savedPhrases: SavedPhrase[];
  dateCreated: string;
}

export interface ProgressStats {
  totalPhrases: number;
  viewedPhrases: number;
  savedPhrases: number;
}