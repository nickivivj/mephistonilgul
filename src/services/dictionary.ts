export interface DictionaryMeaning {
  partOfSpeech: string;
  definitions: string[];
  example?: string;
}

export interface DictionaryResult {
  word: string;
  language: 'en' | 'vi';
  phonetic?: string;
  audioUrl?: string;
  meanings: DictionaryMeaning[];
  source: string;
}

const lookupCache = new Map<string, DictionaryResult | null>();

const VIETNAMESE_CHAR_REGEX =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

export function sanitizeSingleWord(raw: string): string | null {
  const cleaned = raw
    .trim()
    .replace(/^[^\p{L}\p{N}'-]+|[^\p{L}\p{N}'-]+$/gu, '');
  if (!cleaned || cleaned.length > 36) return null;
  if (/\s/.test(cleaned)) return null;
  return cleaned;
}

async function lookupEnglishDictionary(
  word: string
): Promise<DictionaryResult | null> {
  const res = await fetch(
    `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word.toLowerCase())}`
  );
  if (!res.ok) return null;

  const data = (await res.json()) as Array<{
    word?: string;
    phonetic?: string;
    phonetics?: Array<{ text?: string; audio?: string }>;
    meanings?: Array<{
      partOfSpeech?: string;
      definitions?: Array<{ definition?: string; example?: string }>;
    }>;
  }>;

  const entry = data?.[0];
  if (!entry || !Array.isArray(entry.meanings)) return null;

  const phonetic =
    entry.phonetic ||
    entry.phonetics?.find((p) => p.text?.trim())?.text ||
    undefined;
  const audioUrl =
    entry.phonetics?.find((p) => p.audio?.trim())?.audio || undefined;

  const meanings: DictionaryMeaning[] = entry.meanings
    .slice(0, 3)
    .map((m) => ({
      partOfSpeech: m.partOfSpeech || 'từ loại',
      definitions: (m.definitions ?? [])
        .map((d) => d.definition?.trim() || '')
        .filter(Boolean)
        .slice(0, 2),
      example: m.definitions?.find((d) => d.example?.trim())?.example?.trim(),
    }))
    .filter((m) => m.definitions.length > 0);

  if (meanings.length === 0) return null;

  return {
    word: entry.word || word,
    language: 'en',
    phonetic,
    audioUrl,
    meanings,
    source: 'Free Dictionary API',
  };
}

function parseVietnameseWiktionaryExtract(
  word: string,
  extract: string
): DictionaryResult | null {
  if (!extract.trim()) return null;

  // Prefer the "== Tiếng Việt ==" section if present
  let section = extract;
  const viStart = extract.search(/==\s*Tiếng Việt\s*==/i);
  if (viStart !== -1) {
    const afterStart = extract.slice(viStart + 15);
    const nextLang = afterStart.search(/\n==[^=]/);
    section = nextLang !== -1 ? afterStart.slice(0, nextLang) : afterStart;
  }

  // Extract phonetic IPA if present (e.g., /.../)
  const ipaMatch = section.match(/\/[^/\n]{2,40}\//);
  const phonetic = ipaMatch ? ipaMatch[0] : undefined;

  const lines = section
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const POS_KEYWORDS = [
    'Danh từ',
    'Động từ',
    'Tính từ',
    'Phó từ',
    'Đại từ',
    'Giới từ',
    'Liên từ',
    'Thán từ',
    'Số từ',
    'Trợ từ',
    'Thành ngữ',
    'Từ láy',
    'Yếu tố',
  ];

  const meanings: DictionaryMeaning[] = [];
  let currentPos: string | null = null;
  let currentDefs: string[] = [];

  const flushPos = () => {
    if (currentPos && currentDefs.length > 0) {
      meanings.push({
        partOfSpeech: currentPos,
        definitions: currentDefs.slice(0, 2),
      });
    }
    currentDefs = [];
  };

  for (const line of lines) {
    const headingMatch = line.match(/^={2,4}\s*(.+?)\s*={2,4}$/);
    if (headingMatch) {
      const heading = headingMatch[1].trim();
      const matchedPos = POS_KEYWORDS.find((k) =>
        heading.toLowerCase().includes(k.toLowerCase())
      );
      if (matchedPos) {
        flushPos();
        currentPos = heading;
      } else if (
        /tham khảo|từ nguyên|phát âm|đồng nghĩa|trái nghĩa|dịch|xem thêm/i.test(
          heading
        )
      ) {
        flushPos();
        currentPos = null;
      }
      continue;
    }

    if (currentPos) {
      // Skip bare headword echo lines or metadata lines
      if (
        line.toLowerCase() === word.toLowerCase() ||
        line.startsWith('IPA') ||
        line.length < 4
      ) {
        continue;
      }
      const cleanedLine = line.replace(/^[\d•\-*.)]+\s*/, '').trim();
      if (cleanedLine.length >= 4 && currentDefs.length < 2) {
        currentDefs.push(cleanedLine);
      }
    }
  }
  flushPos();

  // Fallback: take first meaningful sentences if headings didn't match standard POS
  if (meanings.length === 0) {
    const fallbackDefs = lines
      .filter(
        (l) =>
          !l.startsWith('=') &&
          l.toLowerCase() !== word.toLowerCase() &&
          l.length > 10
      )
      .slice(0, 2);
    if (fallbackDefs.length === 0) return null;
    meanings.push({
      partOfSpeech: 'Định nghĩa',
      definitions: fallbackDefs,
    });
  }

  return {
    word,
    language: 'vi',
    phonetic,
    meanings: meanings.slice(0, 3),
    source: 'Wiktionary Tiếng Việt',
  };
}

async function lookupVietnameseWiktionary(
  word: string
): Promise<DictionaryResult | null> {
  const candidates = Array.from(new Set([word.toLowerCase(), word]));

  for (const candidate of candidates) {
    const url = `https://vi.wiktionary.org/w/api.php?action=query&titles=${encodeURIComponent(
      candidate
    )}&prop=extracts&explaintext=1&redirects=1&format=json&origin=*`;
    const res = await fetch(url);
    if (!res.ok) continue;
    const data = (await res.json()) as {
      query?: {
        pages?: Record<string, { pageid?: number; title?: string; extract?: string }>;
      };
    };
    const pages = data.query?.pages;
    if (!pages) continue;
    const firstPage = Object.values(pages)[0];
    if (firstPage && firstPage.extract) {
      const parsed = parseVietnameseWiktionaryExtract(
        firstPage.title || word,
        firstPage.extract
      );
      if (parsed) return parsed;
    }
  }

  return null;
}

export async function lookupWord(rawWord: string): Promise<DictionaryResult | null> {
  const word = sanitizeSingleWord(rawWord);
  if (!word) return null;

  const cacheKey = word.toLowerCase();
  if (lookupCache.has(cacheKey)) {
    return lookupCache.get(cacheKey) ?? null;
  }

  const isVietnamese = VIETNAMESE_CHAR_REGEX.test(word);
  let result: DictionaryResult | null = null;

  try {
    if (isVietnamese) {
      result = await lookupVietnameseWiktionary(word);
    } else {
      result = await lookupEnglishDictionary(word);
      if (!result) {
        result = await lookupVietnameseWiktionary(word);
      }
    }
  } catch {
    result = null;
  }

  lookupCache.set(cacheKey, result);
  return result;
}
