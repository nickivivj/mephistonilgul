import type {
  AmbienceSettings,
  CharacterOC,
  DraftProject,
  MusicRecord,
  NoteDocument,
  VinylBgmSettings,
} from '../types/library';

export const DEFAULT_SITE_NOTES: NoteDocument[] = [
  {
    id: 'note-1',
    title: 'Đôi lời mở cửa',
    content: `
      <p>Chào bạn đã ghé qua <strong>mephistonilgul</strong> — một tiệm tạp hóa nhỏ nép mình ở góc phố lúc chiều tà, nơi lưu giữ những câu chuyện dài kỳ, tản văn ngắn, vài chiếc đĩa than cũ và hồ sơ của những vị khách quen.</p>
      <blockquote>“Không có câu hỏi nào là quá nhỏ bé để gửi qua khe cửa cuốn, và cũng không có câu chuyện nào đáng bị đọc trong sự vội vàng.”</blockquote>
      <p>Khi bước vào tiệm, bạn có thể bấm vào máy phát đĩa than để bật một khúc nhạc nền dịu nhẹ, rồi từ từ dạo qua kệ sách gỗ sồi, bảng ảnh Polaroid hay góc bàn làm việc có ánh đèn vàng.</p>
    `,
  },
  {
    id: 'note-2',
    title: 'Nội quy & Bản quyền',
    content: `
      <p>Để giữ trọn vẹn bầu không khí yên tĩnh và tôn trọng công sức sáng tác, tiệm xin gửi vài lưu ý nhỏ:</p>
      <ul>
        <li>Toàn bộ truyện ngắn, tiểu thuyết nhiều chương, bản dịch lời bài hát và hồ sơ nhân vật (OC) tại đây đều thuộc quyền sở hữu cá nhân của chủ tiệm.</li>
        <li>Vui lòng <strong>không sao chép, chuyển ver hoặc đăng lại</strong> ở nền tảng khác khi chưa có sự đồng ý bằng văn bản.</li>
        <li>Nếu muốn chia sẻ cảm nhận hoặc trò chuyện ẩn danh, hãy thả vài dòng vào <em>Hòm thư</em> trên cánh cửa kéo sắt.</li>
      </ul>
    `,
  },
  {
    id: 'note-3',
    title: 'Hướng dẫn đọc sách',
    content: `
      <p>Trang đọc sách của tiệm được thiết kế mô phỏng trải nghiệm giấy đọc E-ink:</p>
      <ul>
        <li><strong>Đổi giao diện đọc:</strong> Bấm nút <code>Aa</code> ở góc trên phải để chọn 3 màu giấy (Trắng tinh, Vàng kem E-ink, Tối ban đêm), cỡ chữ và kiểu chữ.</li>
        <li><strong>Đọc chú thích tại chỗ:</strong> Bấm vào các ký hiệu <code>[1]</code>, <code>[2]</code> trong đoạn văn để mở thẻ giải thích ngay tại chỗ mà không bị nhảy trang.</li>
        <li><strong>Tra từ điển nhanh:</strong> Bôi đen bất kỳ từ đơn tiếng Anh hoặc tiếng Việt nào để hiện nút <em>Tra từ</em> ngay phía trên mặt giấy.</li>
      </ul>
    `,
  },
];

export const DEFAULT_VINYL_BGM: VinylBgmSettings = {
  title: 'Evening Rain at Namiya Store',
  artist: 'mephistonilgul · Vinyl Ambient',
  audioUrl: '',
};

export const DEFAULT_AMBIENCE_SETTINGS: AmbienceSettings = {
  title: 'Mưa London',
  youtubeUrl: 'https://www.youtube.com/watch?v=mPZkdNFkNps',
  videoId: 'mPZkdNFkNps',
};

export const DEFAULT_RECORDS: MusicRecord[] = [
  {
    id: 'rec-1',
    title: 'Lemon',
    artist: 'Kenshi Yonezu',
    coverImage: '',
    audioUrl: 'https://open.spotify.com/track/5NGtFXVpXSvwunEIGeviY3',
    sleeveColor: '#5B4C3B',
    lyricsOriginal: `Yume naraba dore hodo yokatta deshou
Imada ni anata no koto wo yume ni miru
Wasureta mono wo tori ni kaeru you ni
Furubita omoide no hokori wo harau

Modoranai shiawase ga aru koto wo
Saigo ni anata ga oshiete kureta
Iezu ni kakushiteta kurai kako mo
Anata ga inakya eien ni kurai mama

Kitto mou kore ijou kizutsuku koto nado
Ari wa shinai to wakatte iru`,
    lyricsTranslated: `Nếu tất cả chỉ là một giấc mơ thì tốt biết bao nhiêu
Đến tận hôm nay, tôi vẫn thấy bóng dáng người trong mộng
Như thể quay về nhặt lại món đồ từng bỏ quên
Phủi đi lớp bụi phủ trên những ký ức đã úa màu

Có những hạnh phúc một đi sẽ chẳng bao giờ trở lại
Vào khoảnh khắc sau cùng, chính người đã dạy cho tôi điều ấy
Cả quá khứ u tối tôi luôn giấu kín chẳng thể thành lời
Nếu không có người, có lẽ sẽ mãi chìm trong bóng đêm

Tôi biết rõ từ nay về sau
Chẳng còn nỗi đau nào có thể làm mình tổn thương hơn thế nữa`,
  },
  {
    id: 'rec-2',
    title: 'Merry Christmas Mr. Lawrence',
    artist: 'Ryuichi Sakamoto',
    coverImage: '',
    audioUrl: 'https://open.spotify.com/track/4V3y6L25f7T5V1aY9d8F1O',
    sleeveColor: '#3B4845',
    lyricsOriginal: `(Instrumental · Piano & Strings)

[Ghi chú đĩa than]
Phát hành năm 1983.
Giai điệu ngũ cung pha hòa âm phương Tây, mang cảm giác lạnh lẽo nhưng dịu dàng như ánh đèn vàng hắt ra từ khung cửa gỗ giữa mùa đông.`,
    lyricsTranslated: `(Hòa tấu Piano)

[Lời nhắn của chủ tiệm]
Đây là chiếc đĩa tôi hay đặt lên mâm xoay nhất mỗi khi ngồi viết chương mới sau 11 giờ đêm.
Nghe ở âm lượng nhỏ, để tiếng dương cầm trôi chậm trong căn phòng yên tĩnh.`,
  },
  {
    id: 'rec-3',
    title: 'Waltz for Debby',
    artist: 'Bill Evans Trio',
    coverImage: '',
    audioUrl: 'https://open.spotify.com/track/7t2bFkiLnQ2074uA6d6jE5',
    sleeveColor: '#6E4937',
    lyricsOriginal: `In her own sweet world
Populated by dolls and clowns
And a prince and a big purple bear
Lives my favorite girl
Unaware of the worried frowns
That we weary grown-ups all wear`,
    lyricsTranslated: `Trong thế giới ngọt ngào của riêng em
Đầy ắp những cô búp bê và chú hề nhỏ
Cùng chàng hoàng tử và chú gấu tím to tròn
Cô bé tôi thương sống ở nơi ấy
Chẳng hề hay biết đến những nét chau mày lo âu
Mà người lớn mệt mỏi chúng ta vẫn luôn mang trên mặt`,
  },
];

export const DEFAULT_CHARACTERS: CharacterOC[] = [
  {
    id: 'oc-1',
    name: 'Mephisto',
    epithet: 'Chủ tiệm giữ chìa khóa',
    avatarUrl: '',
    shortSummary:
      'Người bày biện kệ gỗ và chép lại những câu chuyện rời rạc vào sổ tay vải bố.',
    age: '27',
    role: 'Chủ tiệm tạp hóa',
    quote:
      '“Mỗi cuốn sách cũ đều giữ lại một phần nhiệt độ bàn tay của người từng đọc nó.”',
    order: 1,
    profileHtml: `
      <h2>Về Mephisto</h2>
      <p>Mephisto tiếp quản căn tiệm gỗ nhỏ ở cuối con dốc vào một mùa thu nhiều sương. Không ai rõ trước đó anh từng sống ở thành phố nào — chỉ biết trong hành lý chỉ có hai thùng sách đóng bìa vải và một hộp mực xanh đen đã vơi quá nửa.</p>
      <h3>Thói quen thường nhật</h3>
      <ul>
        <li>Mở cửa kéo sắt đúng 17:00 mỗi buổi chiều và bật đèn thả trần khi nắng vừa tắt.</li>
        <li>Luôn pha một ấm hồng trà không đường đặt ở góc bàn viết.</li>
        <li>Giữ mọi lá thư gửi qua khe cửa trong chiếc hộp gỗ có khóa đồng nhỏ.</li>
      </ul>
      <blockquote>“Đừng vội tìm câu trả lời ngay trong đêm nay; đôi khi chỉ cần viết nó ra giấy là lòng đã nhẹ đi một nửa.”</blockquote>
    `,
  },
  {
    id: 'oc-2',
    name: 'Nilgul',
    epithet: 'Người sưu tầm đĩa cũ',
    avatarUrl: '',
    shortSummary:
      'Ghé tiệm mỗi chiều thứ Năm cùng túi vải đựng vài chiếc đĩa vinyl tìm được ở chợ đồ cũ.',
    age: '24',
    role: 'Người chọn nhạc của tiệm',
    quote:
      '“Tiếng kim chạm lên mặt đĩa vinyl trước nốt nhạc đầu tiên luôn là khoảnh khắc đẹp nhất.”',
    order: 2,
    profileHtml: `
      <h2>Về Nilgul</h2>
      <p>Nilgul có thói quen lắng nghe âm thanh của các căn phòng trước khi nói chuyện với người ở trong đó. Anh phụ trách chiếc máy hát đĩa than cổ đặt ở góc tủ gỗ và thường dịch lời những bản nhạc cũ vào cuốn sổ bìa kraft.</p>
      <p>Dù có vẻ ngoài trầm lặng, Nilgul nhớ rất rõ giai điệu nào hợp với ngày mưa tháng Chín, và bản piano nào nên mở khi tiệm chỉ còn một vị khách ngồi đọc sách muộn.</p>
    `,
  },
  {
    id: 'oc-3',
    name: 'Sora',
    epithet: 'Khách quen hay mượn bút mực',
    avatarUrl: '',
    shortSummary:
      'Thường ngồi bên bàn gỗ phác thảo nhân vật và để lại vài dòng nhắn ngắn trong hòm thư.',
    age: '21',
    role: 'Sinh viên kiến trúc & người viết nháp',
    quote:
      '“Đừng gấp gáp kết thúc một chương truyện khi ngoài kia trời vẫn còn mưa.”',
    order: 3,
    profileHtml: `
      <h2>Về Sora</h2>
      <p>Sora là vị khách quen hay mang theo hộp bút chì gỗ và xấp giấy kẻ ô vuông. Cậu luôn chọn chỗ ngồi gần ngọn đèn bàn nhỏ, nơi có thể nhìn thấy những hạt bụi nắng trôi chậm trong không khí.</p>
      <p>Phần lớn những tấm ảnh Polaroid ghim trên bảng gỗ trong tiệm đều do chiếc máy ảnh phim cũ của Sora chụp lại vào lúc chạng vạng.</p>
    `,
  },
  {
    id: 'oc-4',
    name: 'Kael',
    epithet: 'Người đi dạo lúc chạng vạng',
    avatarUrl: '',
    shortSummary:
      'Xuất hiện đúng lúc nắng cuối ngày nghiêng qua khung cửa gỗ, chỉ đọc những tản văn ngắn.',
    age: '29',
    role: 'Thợ đóng sách thủ công',
    quote:
      '“Một căn phòng yên tĩnh đôi khi giá trị hơn cả một chuyến đi xa.”',
    order: 4,
    profileHtml: `
      <h2>Về Kael</h2>
      <p>Kael làm việc tại một xưởng đóng sách thủ công cách tiệm ba con phố. Anh thường giúp Mephisto khâu lại gáy cho những cuốn sách cũ bị bung chỉ và chọn giấy bìa màu rêu, đỏ đô hay nâu da bò cho các ấn phẩm mới.</p>
    `,
  },
];

export const DEFAULT_DRAFTS: DraftProject[] = [
  {
    id: 'draft-1',
    title: 'Biên niên mùa mưa tháng Chín',
    genre: 'Truyện dài · Đời thường & Hoài niệm',
    progress: 65,
    stage: 'Đang viết',
    contentHtml: `
      <h2>Tóm tắt cốt truyện</h2>
      <p>Câu chuyện diễn ra trong 30 ngày mưa kéo dài ở một thị trấn ven đường ray cũ. Nhân vật chính tình cờ tìm thấy tập thư không ghi địa chỉ kẹp giữa hai trang sách mượn từ tiệm tạp hóa.</p>
      <h3>Trích đoạn nháp (Chương IV)</h3>
      <blockquote>“Chiếc tàu chuyến cuối chạy ngang qua con dốc lúc mười một giờ mười lăm, mang theo tiếng sắt nghiến đều đều rồi tan hẳn vào màn mưa. Trên bàn gỗ, tách trà đã nguội nhưng nét mực xanh vẫn còn hơi ẩm.”</blockquote>
      <p><strong>Ghi chú biên tập:</strong> Cần mở rộng đoạn đối thoại giữa Mephisto và Sora ở đầu chương IV, bổ sung thêm 2 chú thích về kiến trúc ga tàu cũ.</p>
    `,
  },
  {
    id: 'draft-2',
    title: 'Ghi chép về những căn phòng trống',
    genre: 'Tản văn · Kiến trúc & Ký ức',
    progress: 85,
    stage: 'Đang biên tập',
    contentHtml: `
      <h2>Ý tưởng chính</h2>
      <p>Tuyển tập 5 tản văn ngắn viết về ánh sáng chiều, mùi gỗ tuyết tùng và cảm giác bình yên kỳ lạ khi bước vào một căn phòng không có tiếng đồng hồ tích tắc.</p>
      <ul>
        <li>Phần 1: Hành lang có cửa sổ gỗ</li>
        <li>Phần 2: Mặt bàn bị mòn ở góc trái</li>
        <li>Phần 3: Bóng đổ của một chiếc cốc gốm</li>
      </ul>
    `,
  },
  {
    id: 'draft-3',
    title: 'Thư gửi từ nhà ga cuối tuyến',
    genre: 'Truyện ngắn OC',
    progress: 25,
    stage: 'Lên ý tưởng',
    contentHtml: `
      <h2>Phác thảo ban đầu</h2>
      <p>Bối cảnh mùa đông giữa Nilgul và Sora. Một chuyến tàu bị hoãn vì tuyết rơi dày tạo thành cuộc trò chuyện xuyên đêm về chiếc đĩa than thất lạc năm 1983.</p>
    `,
  },
];

// Palette helper for Polaroid illustrations when an OC has no external avatarUrl
export const OC_FALLBACK_PALETTES = [
  { bg: '#E6E1D6', accent: '#5C4B3B', hair: '#252321' },
  { bg: '#DFE3DE', accent: '#4A5D52', hair: '#3A322C' },
  { bg: '#E9E2D8', accent: '#8F6A4E', hair: '#5C4332' },
  { bg: '#E1E3E6', accent: '#525C68', hair: '#2E3238' },
];
