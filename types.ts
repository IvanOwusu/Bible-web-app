
export type BibleVersion = 'KJV' | 'ESV' | 'NASB' | 'NIV' | 'BHS' | 'NA28' | 'WEB';

export interface Verse {
  id: string;
  number: number;
  text: string;
  originalText?: string;
  originalLanguage?: 'Hebrew' | 'Greek' | 'Aramaic';
  transliteration?: string;
  strongs?: string[];
  morphology?: string;
  translationId?: string;
}

export interface DakeNote {
  verseNumber: number;
  note: string;
  crossReferences: string[];
}

export interface Chapter {
  book: string;
  chapter: number;
  verses: Verse[];
}

export interface Book {
  name: string;
  chapters: number;
  testament: 'OT' | 'NT';
}

export type StudyMode = 'Academic' | 'Devotional' | 'Research' | 'Memorization';

export type ToolType = 'AI_ASSISTANT' | 'COMMENTARY' | 'ARGUMENT_MAP' | 'HISTORICAL' | 'WORKSPACE' | 'CHARACTERS' | 'DAKE_INSIGHTS';

export interface Note {
  id: string;
  verseId: string;
  content: string;
  timestamp: number;
  tags: string[];
}

export interface ArgumentNode {
  id: string;
  type: 'CONCLUSION' | 'PROPOSITION' | 'SUPPORT' | 'CONTRAST' | 'CONDITION';
  text: string;
  relationship: string;
  verseRef?: string;
  children?: ArgumentNode[];
}

export interface Character {
  id: string;
  name: string;
  role: string;
  description: string;
  keyPassages: string[];
  relationships: { target: string; type: string }[];
}

export type ThemePalette = 'sanctuary' | 'parchment' | 'midnight' | 'deepsea';
