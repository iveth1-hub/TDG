import { SubtitleItem } from '../types';

// Function to parse SRT content
export const parseSRT = (content: string): SubtitleItem[] => {
  // Split by double newline to get each subtitle block
  const blocks = content.trim().split(/\r?\n\r?\n/);
  
  return blocks.map((block, index) => {
    const lines = block.split(/\r?\n/);
    
    // Skip index line (first line)
    const timeLine = lines[1];
    const textLines = lines.slice(2);
    
    // Parse the time line
    const timeMatch = timeLine.match(/(\d{2}):(\d{2}):(\d{2}),(\d{3}) --> (\d{2}):(\d{2}):(\d{2}),(\d{3})/);
    
    if (!timeMatch) {
      console.error('Invalid time format in subtitle:', timeLine);
      return {
        id: `sub-${index}`,
        start: 0,
        end: 0,
        text: textLines.join(' ')
      };
    }
    
    // Calculate start and end times in seconds
    const [_, h1, m1, s1, ms1, h2, m2, s2, ms2] = timeMatch;
    
    const start = 
      parseInt(h1) * 3600 + 
      parseInt(m1) * 60 + 
      parseInt(s1) + 
      parseInt(ms1) / 1000;
      
    const end = 
      parseInt(h2) * 3600 + 
      parseInt(m2) * 60 + 
      parseInt(s2) + 
      parseInt(ms2) / 1000;
    
    return {
      id: `sub-${index}`,
      start,
      end,
      text: textLines.join(' ')
    };
  });
};

// Function to format time in SRT format
export const formatTime = (seconds: number): string => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 1000);
  
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')},${ms.toString().padStart(3, '0')}`;
};

// Function to generate SRT content from subtitles
export const generateSRT = (subtitles: SubtitleItem[]): string => {
  return subtitles.map((subtitle, index) => {
    const number = index + 1;
    const timeRange = `${formatTime(subtitle.start)} --> ${formatTime(subtitle.end)}`;
    
    return `${number}\n${timeRange}\n${subtitle.text}\n`;
  }).join('\n');
};