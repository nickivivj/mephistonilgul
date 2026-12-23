export type ParsedAudioSource =
  | { kind: 'direct'; url: string }
  | { kind: 'youtube'; videoId: string; embedUrl: string }
  | { kind: 'spotify'; embedUrl: string }
  | { kind: 'iframe'; embedUrl: string }
  | { kind: 'none' };

export function extractYouTubeVideoId(rawInput?: string | null): string {
  const input = (rawInput ?? '').trim();
  if (!input) return '';

  // Already a raw 11-char YouTube Video ID
  if (/^[A-Za-z0-9_-]{11}$/.test(input)) {
    return input;
  }

  // Handle watch?v=, youtu.be/, embed/, shorts/, live/, and mobile/music subdomains
  const match = input.match(
    /(?:(?:www\.|m\.|music\.)?youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i
  );
  return match ? match[1] : '';
}

export function parseAudioSource(rawUrl?: string | null): ParsedAudioSource {
  const url = (rawUrl ?? '').trim();
  if (!url) return { kind: 'none' };

  // YouTube watch / short / embed links
  const videoId = extractYouTubeVideoId(url);
  if (videoId && /youtu\.?be/i.test(url)) {
    return {
      kind: 'youtube',
      videoId,
      embedUrl: `https://www.youtube.com/embed/${videoId}?rel=0`,
    };
  }

  // Spotify track / album / playlist links
  const spMatch = url.match(
    /open\.spotify\.com\/(?:embed\/)?(track|album|playlist)\/([A-Za-z0-9]+)/i
  );
  if (spMatch) {
    return {
      kind: 'spotify',
      embedUrl: `https://open.spotify.com/embed/${spMatch[1]}/${spMatch[2]}?utm_source=generator&theme=0`,
    };
  }

  // Direct audio file or stream
  if (/\.(mp3|wav|ogg|m4a|aac|flac)(\?.*)?$/i.test(url)) {
    return { kind: 'direct', url };
  }

  // Generic embed URL
  if (/embed/i.test(url)) {
    return { kind: 'iframe', embedUrl: url };
  }

  // Default: try direct HTML5 audio stream
  return { kind: 'direct', url };
}
