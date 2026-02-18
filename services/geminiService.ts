
import { GoogleGenAI, Type } from "@google/genai";
// Import BOOKS metadata to resolve testament (Old Testament vs New Testament)
import { BOOKS } from "../constants";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const CACHE_KEY = "logosmind_cache_v3";
const getCache = () => {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || "{}");
  } catch {
    return {};
  }
};
const setCache = (key: string, value: any) => {
  const cache = getCache();
  cache[key] = value;
  localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
};

let quotaResetTime = 0;

const checkQuota = () => {
  if (Date.now() < quotaResetTime) {
    throw new Error("QUOTA_EXHAUSTED_COOLDOWN");
  }
};

const handleApiError = (err: any) => {
  if (err?.message?.includes("429") || err?.status === "RESOURCE_EXHAUSTED") {
    quotaResetTime = Date.now() + 60000;
    throw new Error("QUOTA_EXHAUSTED");
  }
  throw err;
};

// Ranges where Aramaic is used instead of Hebrew in the Old Testament
const isAramaicPassage = (book: string, chapter: number) => {
  const b = book.toLowerCase();
  if (b === 'ezra' && ((chapter >= 4 && chapter <= 6) || chapter === 7)) return true;
  if (b === 'daniel' && (chapter >= 2 && chapter <= 7)) return true;
  if (b === 'jeremiah' && chapter === 10) return true;
  return false;
};

export const fetchBibleText = async (book: string, chapter: number, version: string) => {
  const cacheKey = `txt-${book}-${chapter}-${version}`;
  const cache = getCache();
  if (cache[cacheKey]) return cache[cacheKey];

  const versionMap: Record<string, string> = { 'KJV': 'kjv', 'WEB': 'web', 'BBE': 'bbe' };
  const apiVersion = versionMap[version];

  if (apiVersion) {
    try {
      const response = await fetch(`https://bible-api.com/${book}+${chapter}?translation=${apiVersion}`);
      if (response.ok) {
        const data = await response.json();
        const formatted = {
          verses: data.verses.map((v: any) => ({
            number: v.verse,
            text: v.text.trim(),
            originalText: "",
            transliteration: "",
            translationId: version
          }))
        };
        setCache(cacheKey, formatted);
        return formatted;
      }
    } catch (e) {
      console.warn("Public API failed");
    }
  }

  checkQuota();
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Return JSON for ${book} ${chapter} (${version}). Include the correct source language for first 2 verses (Greek for NT, Hebrew/Aramaic for OT based on scholarly consensus).`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            verses: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  number: { type: Type.INTEGER },
                  text: { type: Type.STRING },
                  originalText: { type: Type.STRING },
                  originalLanguage: { type: Type.STRING },
                  transliteration: { type: Type.STRING }
                },
                required: ["number", "text"]
              }
            }
          },
          required: ["verses"]
        }
      }
    });
    const data = JSON.parse(response.text?.trim() || '{"verses":[]}');
    const enriched = { verses: data.verses.map((v: any) => ({ ...v, translationId: version })) };
    setCache(cacheKey, enriched);
    return enriched;
  } catch (err) {
    return handleApiError(err);
  }
};

export const fetchChapterInsights = async (book: string, chapter: number) => {
  const cacheKey = `insights-${book}-${chapter}`;
  const cache = getCache();
  if (cache[cacheKey]) return cache[cacheKey];

  checkQuota();
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Scholarly Analysis of ${book} ${chapter}. JSON: 
      1. dakeNotes (verseNumber, note, crossRefs)
      2. characters (id, name, role, description)
      3. narrativeThreads (theme, description)
      4. theologicalLenses (viewpoint, interpretation)`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            dakeNotes: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { verseNumber: { type: Type.INTEGER }, note: { type: Type.STRING }, crossReferences: { type: Type.ARRAY, items: { type: Type.STRING } } } } },
            characters: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { id: { type: Type.STRING }, name: { type: Type.STRING }, role: { type: Type.STRING }, description: { type: Type.STRING } } } },
            narrativeThreads: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { theme: { type: Type.STRING }, description: { type: Type.STRING } } } },
            theologicalLenses: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { viewpoint: { type: Type.STRING }, interpretation: { type: Type.STRING } } } }
          }
        }
      }
    });
    const data = JSON.parse(response.text?.trim() || '{"dakeNotes":[], "characters":[], "narrativeThreads":[], "theologicalLenses":[]}');
    setCache(cacheKey, data);
    return data;
  } catch (err) {
    return handleApiError(err);
  }
};

export const fetchArgumentMap = async (book: string, chapter: number, passage: string) => {
  const cacheKey = `argmap-${book}-${chapter}`;
  const cache = getCache();
  if (cache[cacheKey]) return cache[cacheKey];

  checkQuota();
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Visualize theological logic flow for ${book} ${chapter}. Text: ${passage}. JSON tree with Conclusion at top.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            type: { type: Type.STRING },
            text: { type: Type.STRING },
            relationship: { type: Type.STRING },
            children: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { id: { type: Type.STRING }, type: { type: Type.STRING }, text: { type: Type.STRING }, relationship: { type: Type.STRING } } } }
          }
        }
      }
    });
    const data = JSON.parse(response.text?.trim() || '{}');
    setCache(cacheKey, data);
    return data;
  } catch (err) {
    return handleApiError(err);
  }
};

export const enrichVerse = async (book: string, chapter: number, verseNumber: number) => {
  checkQuota();
  // Fix: Look up the book in the BOOKS array to check its testament property
  const bookData = BOOKS.find(b => b.name === book);
  const langPrompt = isAramaicPassage(book, chapter) ? "Aramaic" : (bookData?.testament === 'NT' ? "Greek" : "Hebrew");
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Identify source language (likely ${langPrompt}) and provide original text + transliteration for ${book} ${chapter}:${verseNumber}. Include brief morphology. JSON.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            originalText: { type: Type.STRING },
            originalLanguage: { type: Type.STRING },
            transliteration: { type: Type.STRING },
            morphology: { type: Type.STRING }
          }
        }
      }
    });
    return JSON.parse(response.text?.trim() || '{}');
  } catch (err) {
    return handleApiError(err);
  }
};

export const getAIResearch = async (prompt: string, context: string, depth: number = 50) => {
  checkQuota();
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview",
      contents: `Biblical Research (Lvl: ${depth}/100). Context: ${context}. Query: ${prompt}`,
      config: {
        systemInstruction: "You are a PhD theologian. Concise, scholarly analysis. Use Greek/Hebrew where appropriate.",
        thinkingConfig: { thinkingBudget: 1200 }
      }
    });
    return response.text;
  } catch (err) {
    return handleApiError(err);
  }
};
