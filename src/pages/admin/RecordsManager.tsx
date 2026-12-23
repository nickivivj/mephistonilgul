import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CloudRain,
  Disc3,
  Loader2,
  Music,
  Pencil,
  Plus,
  Radio,
  Save,
  Trash2,
} from 'lucide-react';
import { useShopAudio } from '../../contexts/ShopAudioContext';
import { isFirebaseConfigured } from '../../lib/firebase';
import {
  createRecord,
  deleteRecord,
  fetchAmbienceSettings,
  fetchRecords,
  fetchVinylBgm,
  saveAmbienceSettings,
  saveVinylBgm,
  updateRecord,
} from '../../services/firestore';
import type { MusicRecord } from '../../types/library';
import {
  extractYouTubeVideoId,
  parseAudioSource,
  type ParsedAudioSource,
} from '../../utils/audioEmbed';

interface RecordsManagerProps {
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

const SLEEVE_SWATCHES = ['#5B4C3B', '#3B4845', '#6E4937', '#4A4352', '#6B3338', '#3F4B58'];

function safeParseAudio(url?: string | null): ParsedAudioSource {
  try {
    return parseAudioSource(url ?? '');
  } catch {
    return { kind: 'none' };
  }
}

export function RecordsManager({ onNotify }: RecordsManagerProps) {
  const { refreshAudioSettings } = useShopAudio();
  const [subTab, setSubTab] = useState<'records' | 'bgm'>('records');
  const [records, setRecords] = useState<MusicRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editingRecord, setEditingRecord] = useState<MusicRecord | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Record form state (always initialized to safe strings)
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [sleeveColor, setSleeveColor] = useState('#5B4C3B');
  const [lyricsOriginal, setLyricsOriginal] = useState('');
  const [lyricsTranslated, setLyricsTranslated] = useState('');
  const [savingRecord, setSavingRecord] = useState(false);

  // Vinyl BGM state (settings/vinyl_bgm)
  const [bgmTitle, setBgmTitle] = useState('');
  const [bgmArtist, setBgmArtist] = useState('');
  const [bgmAudioUrl, setBgmAudioUrl] = useState('');
  const [savingBgm, setSavingBgm] = useState(false);

  // London Ambience state (settings/ambience)
  const [ambienceTitle, setAmbienceTitle] = useState('Mưa London');
  const [ambienceYoutubeUrl, setAmbienceYoutubeUrl] = useState('');
  const [savingAmbience, setSavingAmbience] = useState(false);

  const loadData = useCallback(async () => {
    if (!isFirebaseConfigured) {
      setRecords([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError(null);
    try {
      const [recsResult, bgmResult, ambienceResult] = await Promise.allSettled([
        fetchRecords(),
        fetchVinylBgm(),
        fetchAmbienceSettings(),
      ]);

      if (recsResult.status === 'fulfilled') {
        setRecords(Array.isArray(recsResult.value) ? recsResult.value : []);
      } else {
        setRecords([]);
        setLoadError(
          recsResult.reason instanceof Error
            ? recsResult.reason.message
            : 'Không thể tải danh sách đĩa nhạc từ Firestore.'
        );
      }

      if (bgmResult.status === 'fulfilled' && bgmResult.value) {
        setBgmTitle(bgmResult.value?.title ?? '');
        setBgmArtist(bgmResult.value?.artist ?? '');
        setBgmAudioUrl(bgmResult.value?.audioUrl ?? '');
      }

      if (ambienceResult.status === 'fulfilled' && ambienceResult.value) {
        setAmbienceTitle(ambienceResult.value?.title || 'Mưa London');
        setAmbienceYoutubeUrl(
          ambienceResult.value?.youtubeUrl ||
            ambienceResult.value?.videoId ||
            ''
        );
      }
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Không thể tải dữ liệu Kệ đĩa & Nhạc nền.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    if (!isFirebaseConfigured) {
      setLoading(false);
      return;
    }
    void (async () => {
      if (active) {
        await loadData();
      }
    })();
    return () => {
      active = false;
    };
  }, [loadData]);

  const safeRecords = Array.isArray(records) ? records : [];

  const openNewRecord = () => {
    setEditingRecord(null);
    setIsCreating(true);
    setTitle('');
    setArtist('');
    setCoverImage('');
    setAudioUrl('');
    setSleeveColor('#5B4C3B');
    setLyricsOriginal('');
    setLyricsTranslated('');
  };

  const openEditRecord = (rec: MusicRecord) => {
    setEditingRecord(rec);
    setIsCreating(false);
    setTitle(rec?.title ?? '');
    setArtist(rec?.artist ?? '');
    setCoverImage(rec?.coverImage ?? '');
    setAudioUrl(rec?.audioUrl ?? '');
    setSleeveColor(rec?.sleeveColor || '#5B4C3B');
    setLyricsOriginal(rec?.lyricsOriginal ?? '');
    setLyricsTranslated(rec?.lyricsTranslated ?? '');
  };

  const closeEditor = () => {
    setEditingRecord(null);
    setIsCreating(false);
  };

  const handleSaveRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = (title ?? '').trim();
    if (!trimmedTitle) {
      onNotify('Vui lòng nhập tên bài hát.', 'error');
      return;
    }

    setSavingRecord(true);
    try {
      const payload = {
        title: trimmedTitle,
        artist: artist ?? '',
        coverImage: coverImage ?? '',
        audioUrl: audioUrl ?? '',
        sleeveColor: sleeveColor || '#5B4C3B',
        lyricsOriginal: lyricsOriginal ?? '',
        lyricsTranslated: lyricsTranslated ?? '',
      };
      if (editingRecord?.id) {
        await updateRecord(editingRecord.id, payload);
        onNotify(`Đã cập nhật đĩa "${trimmedTitle}".`);
      } else {
        await createRecord(payload);
        onNotify(`Đã thêm đĩa "${trimmedTitle}" vào Kệ đĩa.`);
      }
      closeEditor();
      await loadData();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Không thể lưu đĩa nhạc.',
        'error'
      );
    } finally {
      setSavingRecord(false);
    }
  };

  const handleDeleteRecord = async (rec: MusicRecord) => {
    const recTitle = rec?.title || 'đĩa nhạc này';
    if (!rec?.id) return;
    if (!window.confirm(`Xóa đĩa nhạc "${recTitle}" khỏi kệ?`)) return;
    try {
      await deleteRecord(rec.id);
      setRecords((prev) => prev.filter((item) => item.id !== rec.id));
      onNotify(`Đã xóa "${recTitle}".`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Không thể xóa đĩa nhạc.',
        'error'
      );
    }
  };

  const handleSaveBgm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBgm(true);
    try {
      await saveVinylBgm({
        title: (bgmTitle ?? '').trim() || 'Nhạc nền Tiệm tạp hóa',
        artist: bgmArtist ?? '',
        audioUrl: bgmAudioUrl ?? '',
      });
      await refreshAudioSettings();
      onNotify('Đã lưu cài đặt Nhạc nền Vinyl (settings/vinyl_bgm).');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Không thể lưu nhạc nền Vinyl.',
        'error'
      );
    } finally {
      setSavingBgm(false);
    }
  };

  const handleSaveAmbience = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawInput = (ambienceYoutubeUrl ?? '').trim();
    const extractedId = extractYouTubeVideoId(rawInput);

    if (rawInput && !extractedId) {
      onNotify(
        'Link YouTube không hợp lệ. Hãy dán URL YouTube đầy đủ hoặc Video ID 11 ký tự.',
        'error'
      );
      return;
    }

    setSavingAmbience(true);
    try {
      await saveAmbienceSettings({
        title: (ambienceTitle ?? '').trim() || 'Mưa London',
        youtubeUrl: rawInput,
        videoId: extractedId,
      });
      await refreshAudioSettings();
      onNotify(
        extractedId
          ? `Đã lưu Ambience (Video ID: ${extractedId}) vào settings/ambience.`
          : 'Đã đặt lại Ambience về âm thanh Mưa London mặc định.'
      );
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'Không thể lưu cài đặt Ambience.',
        'error'
      );
    } finally {
      setSavingAmbience(false);
    }
  };

  // Full-page Record Editor View (when creating or editing a record)
  if (isCreating || editingRecord) {
    const parsedPreview = safeParseAudio(audioUrl);
    return (
      <div className="min-h-[calc(100vh-5rem)] rounded-xl border border-slate-200 bg-white text-slate-900 shadow-sm">
        <form onSubmit={handleSaveRecord}>
          <div className="sticky top-14 z-10 flex items-center justify-between rounded-t-xl border-b border-slate-200 bg-white/95 px-5 py-3 backdrop-blur">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={closeEditor}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                <ArrowLeft className="h-4 w-4" />
                Danh sách đĩa
              </button>
              <h2 className="text-sm font-semibold text-slate-900">
                {editingRecord
                  ? `Sửa đĩa: ${editingRecord?.title || 'Chưa đặt tên'}`
                  : 'Thêm đĩa nhạc mới'}
              </h2>
            </div>

            <button
              type="submit"
              disabled={savingRecord}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2271b1] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#135e96] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{savingRecord ? 'Đang lưu...' : 'Lưu đĩa nhạc'}</span>
            </button>
          </div>

          <div className="mx-auto max-w-5xl space-y-8 px-6 py-8">
            {/* Metadata Grid */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
              <div className="space-y-4 md:col-span-8">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700">
                      Tên bài hát <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="VD: Lemon"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2271b1] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700">
                      Nghệ sĩ
                    </label>
                    <input
                      type="text"
                      value={artist}
                      onChange={(e) => setArtist(e.target.value)}
                      placeholder="VD: Kenshi Yonezu"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2271b1] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    Link Audio hoặc Embed (YouTube / Spotify / MP3)
                  </label>
                  <input
                    type="url"
                    value={audioUrl}
                    onChange={(e) => setAudioUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=... hoặc https://open.spotify.com/track/... hoặc .mp3"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2271b1] focus:outline-none"
                  />
                  {parsedPreview.kind !== 'none' && (
                    <p className="mt-1 text-[11px] text-emerald-700">
                      Đã nhận diện nguồn phát:{' '}
                      <strong className="uppercase">{parsedPreview.kind}</strong>
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    Link ảnh bìa đĩa (URL)
                  </label>
                  <input
                    type="url"
                    value={coverImage}
                    onChange={(e) => setCoverImage(e.target.value)}
                    placeholder="https://example.com/album-cover.jpg"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2271b1] focus:outline-none"
                  />
                </div>
              </div>

              {/* Sleeve Preview & Color */}
              <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-4 md:col-span-4">
                <div
                  style={{ backgroundColor: sleeveColor || '#5B4C3B' }}
                  className="relative flex h-32 w-32 items-center justify-center overflow-hidden rounded border border-black/15 shadow-md"
                >
                  {(coverImage ?? '').trim() ? (
                    <img
                      src={coverImage}
                      alt={title || 'Ảnh bìa đĩa'}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Disc3 className="h-10 w-10 text-white/70" />
                  )}
                </div>
                <div className="mt-3 flex items-center gap-1.5">
                  {SLEEVE_SWATCHES.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setSleeveColor(col)}
                      style={{ backgroundColor: col }}
                      className={`h-5 w-5 rounded-full border ${
                        sleeveColor === col
                          ? 'ring-2 ring-slate-900 ring-offset-1'
                          : 'border-black/15'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* 2-Column Bilingual Lyrics Editor */}
            <div className="border-t border-slate-200 pt-6">
              <h3 className="mb-1 text-sm font-semibold text-slate-900">
                Lyrics song ngữ (Lời gốc & Bản dịch tiếng Việt)
              </h3>
              <p className="mb-4 text-xs text-slate-500">
                Khách sẽ đọc song song 2 cột (hoặc cuộn mượt) trong khi nghe bản
                nhạc này tại Kệ đĩa.
              </p>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Lời gốc (Original Lyrics)
                  </label>
                  <textarea
                    rows={14}
                    value={lyricsOriginal}
                    onChange={(e) => setLyricsOriginal(e.target.value)}
                    placeholder="Dán lời bài hát gốc theo từng khổ..."
                    className="w-full rounded-lg border border-slate-300 bg-slate-50/40 p-3.5 font-serif text-[15px] leading-relaxed text-slate-800 focus:border-[#2271b1] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Bản dịch tiếng Việt
                  </label>
                  <textarea
                    rows={14}
                    value={lyricsTranslated}
                    onChange={(e) => setLyricsTranslated(e.target.value)}
                    placeholder="Nhập bản dịch tiếng Việt tương ứng..."
                    className="w-full rounded-lg border border-slate-300 bg-slate-50/40 p-3.5 font-serif text-[15px] leading-relaxed text-slate-800 focus:border-[#2271b1] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Kệ đĩa & Nhạc nền Vinyl
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Quản lý bộ sưu tập đĩa nhạc kèm lời dịch (<code>records</code>) và
            nhạc nền BGM toàn tiệm (<code>settings/vinyl_bgm</code>).
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setSubTab('records')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition ${
              subTab === 'records'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Music className="h-3.5 w-3.5" />
            Danh sách Đĩa ({safeRecords.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('bgm')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition ${
              subTab === 'bgm'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            Nhạc nền & Ambience
          </button>
        </div>
      </div>

      {loadError && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Thông báo tải dữ liệu Kệ đĩa</p>
            <p className="mt-0.5">{loadError}</p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Đang tải danh sách đĩa nhạc...</span>
        </div>
      ) : subTab === 'records' ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openNewRecord}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#2271b1] px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-[#135e96]"
            >
              <Plus className="h-4 w-4" />
              Thêm đĩa nhạc mới
            </button>
          </div>

          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
            {safeRecords.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                <Disc3 className="mb-3 h-8 w-8 text-slate-300" />
                <p className="text-sm font-medium text-slate-700">
                  Kệ đĩa chưa có bản nhạc nào trên Firestore
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Bấm &ldquo;Thêm đĩa nhạc mới&rdquo; để đăng bài hát kèm bản
                  dịch Lyrics của bạn.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {safeRecords.map((rec, idx) => (
                  <div
                    key={rec?.id || `record-${idx}`}
                    className="flex items-center justify-between gap-4 px-5 py-3.5 transition hover:bg-slate-50"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div
                        style={{ backgroundColor: rec?.sleeveColor || '#5B4C3B' }}
                        className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded border border-black/10"
                      >
                        {rec?.coverImage ? (
                          <img
                            src={rec.coverImage}
                            alt={rec?.title || 'Đĩa nhạc'}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Disc3 className="h-5 w-5 text-white/75" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => openEditRecord(rec)}
                          className="truncate text-left text-sm font-semibold text-[#2271b1] hover:underline"
                        >
                          {rec?.title || 'Chưa đặt tên bài hát'}
                        </button>
                        <p className="truncate text-xs text-slate-500">
                          {rec?.artist || 'Chưa rõ nghệ sĩ'}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditRecord(rec)}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-[#2271b1]"
                        title="Sửa đĩa"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteRecord(rec)}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="Xóa đĩa"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Nhạc nền Vinyl BGM + Âm thanh không gian London Rain Ambience */
        <div className="space-y-6">
          <form
            onSubmit={handleSaveBgm}
            className="max-w-2xl space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                <Disc3 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Cài đặt Nhạc nền Máy phát đĩa than (BGM toàn tiệm)
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Bản nhạc này sẽ phát xuyên suốt khi khách bấm bật máy phát đĩa
                  than / Gramophone trong phòng 3D (<code>settings/vinyl_bgm</code>).
                  Khuyến nghị dùng link trực tiếp <code>.mp3</code> hoặc link YouTube.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Tên bản nhạc nền
                </label>
                <input
                  type="text"
                  value={bgmTitle}
                  onChange={(e) => setBgmTitle(e.target.value)}
                  placeholder="VD: Evening Rain Piano (Vinyl)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2271b1] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Nghệ sĩ / Ghi chú
                </label>
                <input
                  type="text"
                  value={bgmArtist}
                  onChange={(e) => setBgmArtist(e.target.value)}
                  placeholder="VD: Ryuichi Sakamoto"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2271b1] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Link file MP3 / Audio hoặc YouTube URL
              </label>
              <input
                type="url"
                value={bgmAudioUrl}
                onChange={(e) => setBgmAudioUrl(e.target.value)}
                placeholder="https://example.com/bgm-vinyl.mp3 hoặc https://www.youtube.com/watch?v=..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2271b1] focus:outline-none"
              />
              <p className="mt-1.5 text-[11px] text-slate-400">
                Nếu để trống, máy đĩa than sẽ tự phát giai điệu piano nhẹ dịu tích
                hợp sẵn.
              </p>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={savingBgm}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2271b1] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#135e96] disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{savingBgm ? 'Đang lưu...' : 'Lưu cài đặt nhạc nền'}</span>
              </button>
            </div>
          </form>

          {/* London Rain & Carriage Ambience (YouTube Background Audio -> settings/ambience) */}
          <form
            onSubmit={handleSaveAmbience}
            className="max-w-2xl space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
                <CloudRain className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Âm thanh nền không gian — Mưa London & Xe ngựa (Ambience)
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Phát ngầm từ YouTube (tự lặp lại, âm lượng mặc định 35%, tách
                  riêng hoàn toàn với máy hát Gramophone). Lưu tại{' '}
                  <code>settings/ambience</code>.
                </p>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Nhãn hiển thị ở nút điều khiển
              </label>
              <input
                type="text"
                value={ambienceTitle}
                onChange={(e) => setAmbienceTitle(e.target.value)}
                placeholder="VD: Mưa London"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2271b1] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Link YouTube Ambience (Mưa London / Xe ngựa)
              </label>
              <input
                type="text"
                value={ambienceYoutubeUrl}
                onChange={(e) => setAmbienceYoutubeUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=mPZkdNFkNps hoặc dán Video ID"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2271b1] focus:outline-none"
              />
              {(() => {
                const detectedId = extractYouTubeVideoId(ambienceYoutubeUrl);
                if (detectedId) {
                  return (
                    <p className="mt-1.5 text-[11px] text-emerald-700">
                      Đã tự động tách YouTube Video ID:{' '}
                      <code className="rounded bg-emerald-50 px-1.5 py-0.5 font-semibold">
                        {detectedId}
                      </code>
                    </p>
                  );
                }
                if (ambienceYoutubeUrl.trim()) {
                  return (
                    <p className="mt-1.5 text-[11px] text-amber-700">
                      Chưa nhận diện được Video ID từ đường dẫn này.
                    </p>
                  );
                }
                return (
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    Để trống sẽ dùng Video ID tiếng mưa mặc định (
                    <code>mPZkdNFkNps</code>).
                  </p>
                );
              })()}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={savingAmbience}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2271b1] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#135e96] disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                <span>
                  {savingAmbience ? 'Đang lưu...' : 'Lưu Ambience YouTube'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
