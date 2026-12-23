import type { Book, Chapter, Shelf } from '../types/library';

export const DEMO_SHELVES: Shelf[] = [
  {
    id: 'demo-shelf-long',
    name: 'Truyện dài',
    order: 1,
    createdAt: new Date('2026-01-12T08:00:00Z'),
  },
  {
    id: 'demo-shelf-short',
    name: 'Truyện ngắn',
    order: 2,
    createdAt: new Date('2026-01-20T08:00:00Z'),
  },
];

export const DEMO_CHAPTERS: Record<string, Chapter[]> = {
  'demo-book-1': [
    {
      id: 'demo-ch-1-1',
      title: 'Căn phòng có mùi gỗ và giấy cũ',
      order: 1,
      status: 'published',
      createdAt: new Date('2026-02-02T09:30:00Z'),
      footnotes: [
        {
          id: 'fn-demo-1',
          number: 1,
          content:
            'Khái niệm "tsundoku" (積ん読) trong tiếng Nhật chỉ thói quen mua sách và xếp chồng lên nhau mà chưa đọc ngay — nhưng chính sự hiện diện của chúng tạo nên chân trời tri thức luôn chờ mở ra.',
        },
        {
          id: 'fn-demo-2',
          number: 2,
          content:
            'Jorge Luis Borges từng viết trong truyện ngắn "Thư viện Babel" (1941) rằng vũ trụ cũng giống như một thư viện vô tận của những hành lang hình lục giác.',
        },
      ],
      content: `
        <p>Có những buổi tối mưa rơi rất khẽ ngoài hiên, mọi âm thanh của thành phố dường như lùi lại phía sau một lớp màn sương mỏng. Khi ấy, người ta chỉ muốn kéo một cuốn sách khỏi kệ gỗ, nghe tiếng gáy sách khẽ cựa mình và để thời gian trôi đi theo nhịp lật trang. Người Nhật có một từ rất đẹp gọi thói quen giữ những cuốn sách chưa đọc quanh mình là tsundoku<sup data-footnote-ref="true" data-footnote-id="fn-demo-1" data-footnote-number="1">[1]</sup>.</p>
        <p>Đọc một cuốn sách hay không phải là cuộc chạy đua để kết thúc thật nhanh. Đó giống như một cuộc trò chuyện trầm lắng — <em>a quiet dialogue</em> — giữa người viết ở một thời đại khác và người đọc đang ngồi dưới ngọn đèn bàn hôm nay. Đôi khi chỉ một từ ngữ lạ như <em>serendipity</em> hay <em>melancholy</em> cũng đủ khiến ta dừng lại vài phút để suy ngẫm.</p>
        <blockquote>“Tôi luôn hình dung thiên đường nhất định phải là một kiểu thư viện nào đó.” — Jorge Luis Borges<sup data-footnote-ref="true" data-footnote-id="fn-demo-2" data-footnote-number="2">[2]</sup></blockquote>
      `,
    },
    {
      id: 'demo-ch-1-2',
      title: 'Nghệ thuật của sự chậm rãi',
      order: 2,
      status: 'published',
      createdAt: new Date('2026-02-03T09:30:00Z'),
      footnotes: [
        {
          id: 'fn-demo-3',
          number: 1,
          content:
            'Ánh sáng vàng ấm ở khoảng 2700K–3000K giúp mắt giảm căng thẳng khi đọc sách vào buổi tối so với ánh sáng xanh lạnh.',
        },
      ],
      content: `
        <p>Trên mặt giấy màu vàng kem dịu mắt<sup data-footnote-ref="true" data-footnote-id="fn-demo-3" data-footnote-number="1">[1]</sup>, từng hàng chữ xếp ngay ngắn như những bước chân đi qua khu vườn mùa thu. Mỗi dấu phẩy là một nhịp thở. Mỗi chương sách là một cánh cửa gỗ khép hờ dẫn tới thế giới khác.</p>
        <p>Trong thế giới của những dòng tin trôi qua chỉ trong vài giây, việc dành ra hai mươi phút trọn vẹn cho một trang sách trở thành một hành động gần như mang tính phản kháng dịu dàng. Khi ta chậm lại, những chi tiết nhỏ bé bỗng hiện lên sắc nét.</p>
        <p>Bạn có thể thử bôi đen một từ đơn bất kỳ trong trang sách này — chẳng hạn <strong>solitude</strong>, <strong>ephemeral</strong> hoặc từ tiếng Việt như <strong>tĩnh</strong> hay <strong>ký</strong> — để mở công cụ tra từ điển nhanh ngay trên mặt giấy.</p>
      `,
    },
    {
      id: 'demo-ch-1-3',
      title: 'Tấm bản đồ của những kệ gỗ',
      order: 3,
      status: 'published',
      createdAt: new Date('2026-02-04T09:30:00Z'),
      footnotes: [],
      content: `
        <p>Một thư viện cá nhân thực chất là tấm bản đồ tâm hồn của chủ nhân nó. Có những cuốn sách ta đọc năm hai mươi tuổi và nghĩ mình đã hiểu hết, để rồi mười năm sau mở lại mới thấy những dòng chữ năm xưa đã âm thầm lớn lên cùng mình tự bao giờ.</p>
        <p>Giữa vô vàn lựa chọn của ngày thường, đôi khi hạnh phúc đơn giản chỉ là một tách trà nóng, một kệ sách bằng gỗ sồi sáng, và vài trang giấy mở ra trước mắt khi đêm xuống.</p>
      `,
    },
  ],
  'demo-book-2': [
    {
      id: 'demo-ch-2-1',
      title: 'Bức thư thứ nhất — Giờ xanh',
      order: 1,
      status: 'published',
      createdAt: new Date('2026-02-05T14:00:00Z'),
      footnotes: [
        {
          id: 'fn-north-1',
          number: 1,
          content:
            'Hiện tượng "blue hour" (giờ xanh) kéo dài đặc biệt lâu vào mùa đông ở các vĩ độ cao gần vòng Bắc Cực.',
        },
      ],
      content: `
        <p>Tuyết bắt đầu rơi từ lúc ba giờ chiều, khi bầu trời đã chuyển sang sắc xanh thẫm của giờ xanh<sup data-footnote-ref="true" data-footnote-id="fn-north-1" data-footnote-number="1">[1]</sup>. Qua khung cửa kính đóng băng, những ngọn đèn đường tỏa ra quầng sáng vàng như hạt hổ phách treo lơ lửng giữa không trung.</p>
        <p>Ở đây, sự yên tĩnh có trọng lượng riêng của nó — một vẻ đẹp vừa <em>luminous</em> vừa cô độc. Tôi viết những dòng này bằng cây bút máy mực xanh đen, lắng nghe tiếng củi khô nổ lách tách trong lò sưởi.</p>
      `,
    },
    {
      id: 'demo-ch-2-2',
      title: 'Bức thư thứ hai — Hơi ấm nhỏ bé',
      order: 2,
      status: 'published',
      createdAt: new Date('2026-02-06T14:00:00Z'),
      footnotes: [],
      content: `
        <p>Người ta thường nghĩ mùa đông chỉ có sự khắc nghiệt, nhưng chính trong cái lạnh ấy, mọi thứ ấm áp dù nhỏ bé nhất đều trở nên đáng quý gấp bội phần: một chiếc khăn len, một bản nhạc piano chơi chậm, hay vài dòng chữ viết vội gửi về phương xa.</p>
      `,
    },
  ],
};

export const DEMO_BOOKS: Book[] = [
  {
    id: 'demo-book-1',
    title: 'Dưới Ánh Đèn Thư Viện',
    subtitle: 'Tiểu thuyết chậm rãi về đọc sách, ký ức và sự tĩnh lặng',
    slug: 'duoi-anh-den-thu-vien',
    shelfId: 'demo-shelf-long',
    type: 'long',
    chapterCount: 9,
    spineColor: '#5C2C32',
    spineTextColor: '#F6EFE2',
    coverImage: '',
    status: 'published',
    createdAt: new Date('2026-02-02T09:30:00Z'),
    footnotes: [],
    content: DEMO_CHAPTERS['demo-book-1'].map((c) => c.content).join('\n'),
  },
  {
    id: 'demo-book-2',
    title: 'Mùa Đông Ở Phương Bắc',
    subtitle: 'Chuỗi thư từ không gửi qua những tháng tuyết trắng',
    slug: 'mua-dong-o-phuong-bac',
    shelfId: 'demo-shelf-long',
    type: 'long',
    chapterCount: 5,
    spineColor: '#2B4158',
    spineTextColor: '#F4F3EF',
    coverImage: '',
    status: 'published',
    createdAt: new Date('2026-02-05T14:00:00Z'),
    footnotes: [],
    content: DEMO_CHAPTERS['demo-book-2'].map((c) => c.content).join('\n'),
  },
  {
    id: 'demo-book-6',
    title: 'Biên Niên Quán Trà Phía Đông',
    subtitle: 'Trường thiên 14 chương về những vị khách ghé qua mùa thu',
    slug: 'bien-nien-quan-tra-phia-dong',
    shelfId: 'demo-shelf-long',
    type: 'long',
    chapterCount: 14,
    spineColor: '#3B4E42',
    spineTextColor: '#F2EAD9',
    coverImage: '',
    status: 'published',
    createdAt: new Date('2026-02-07T09:00:00Z'),
    footnotes: [],
    content:
      '<p>Quán trà nằm lùi sâu sau hàng cây phong, nơi chiếc chuông đồng nhỏ chỉ vang lên mỗi khi ai đó thật sự muốn tìm một khoảng lặng.</p><p>Mười bốn mùa thu đi qua, những chiếc tách gốm mộc vẫn giữ nguyên vết men rạn ấm áp như ngày đầu tiên.</p>',
  },
  {
    id: 'demo-book-3',
    title: 'Nhật Ký Mưa Tháng Mười',
    subtitle: 'Oneshot về một quán cà phê nhỏ góc phố',
    slug: 'nhat-ky-mua-thang-muoi',
    shelfId: 'demo-shelf-short',
    type: 'short',
    chapterCount: 1,
    spineColor: '#7C624A',
    spineTextColor: '#FAF8F3',
    coverImage: '',
    status: 'published',
    createdAt: new Date('2026-02-08T10:15:00Z'),
    footnotes: [
      {
        id: 'fn-oct-1',
        number: 1,
        content:
          'Bản nhạc thường được bật trong những chiều mưa ở tiệm là Waltz for Debby của Bill Evans.',
      },
    ],
    content: `
      <h2>Quán nhỏ cuối hẻm</h2>
      <p>Tháng Mười mang theo những cơn mưa bất chợt lúc cuối chiều. Quán cà phê cũ nằm nép dưới tán cây xà cừ chỉ có sáu chiếc bàn gỗ nhỏ và một chiếc máy đĩa than quay đều đặn những bản jazz cổ điển<sup data-footnote-ref="true" data-footnote-id="fn-oct-1" data-footnote-number="1">[1]</sup>.</p>
      <p>Mỗi người ngồi đây đều giữ cho mình một khoảng trời riêng: người lật sổ tay phác thảo, người ngắm mưa đọng trên ô cửa kính, người lặng lẽ đọc nốt chương cuối của một cuốn tiểu thuyết cũ.</p>
      <p>Khi cơn mưa ngớt dần, mặt đường loang loáng ánh đèn vàng. Không ai vội vã đứng dậy — bởi những khoảnh khắc bình yên như thế vốn luôn hiếm hoi đến lạ thường.</p>
    `,
  },
  {
    id: 'demo-book-4',
    title: 'Bàn Về Sự Tĩnh Lặng',
    subtitle: 'Tiểu luận ngắn về chú tâm và thời gian',
    slug: 'ban-ve-su-tinh-lang',
    shelfId: 'demo-shelf-short',
    type: 'short',
    chapterCount: 1,
    spineColor: '#43413D',
    spineTextColor: '#EAE4D7',
    coverImage: '',
    status: 'published',
    createdAt: new Date('2026-02-11T16:45:00Z'),
    footnotes: [
      {
        id: 'fn-phil-1',
        number: 1,
        content:
          'Blaise Pascal (1623–1662), nhà toán học và triết gia người Pháp, viết câu này trong tác phẩm Pensées.',
      },
    ],
    content: `
      <h2>Tiếng ồn bên ngoài và bên trong</h2>
      <p>Pascal từng nhận xét rằng mọi bất hạnh của con người đều bắt nguồn từ một điều duy nhất: không biết cách ngồi yên một mình trong căn phòng<sup data-footnote-ref="true" data-footnote-id="fn-phil-1" data-footnote-number="1">[1]</sup>. Sự tĩnh lặng đích thực không chỉ là sự vắng bóng của âm thanh, mà là trạng thái <em>clarity</em> khi tâm trí không còn bị kéo giật về trăm hướng cùng lúc.</p>
      <p>Khi ta học cách lắng nghe khoảng lặng giữa hai suy nghĩ, thời gian dường như giãn nở ra. Một buổi sáng bình thường bỗng mang dáng dấp của một món quà trọn vẹn.</p>
    `,
  },
  {
    id: 'demo-book-5',
    title: 'Sổ Tay Ánh Sáng',
    subtitle: 'Ghi chép ngắn về gỗ sồi và bóng đổ mềm',
    slug: 'so-tay-anh-sang',
    shelfId: 'demo-shelf-short',
    type: 'short',
    chapterCount: 1,
    spineColor: '#B59B7B',
    spineTextColor: '#23201C',
    coverImage: '',
    status: 'published',
    createdAt: new Date('2026-02-14T11:20:00Z'),
    footnotes: [],
    content: `
      <h2>Ánh sáng như một loại vật liệu</h2>
      <p>Trong kiến trúc, gỗ, đá và vữa chỉ thực sự sống dậy khi có ánh sáng chạm vào. Một dải nắng nghiêng buổi chiều quét qua mặt tường thô có thể kể nhiều câu chuyện hơn bất kỳ họa tiết trang trí cầu kỳ nào.</p>
      <p>Không gian đọc sách lý tưởng luôn biết cách giữ lấy ánh sáng dịu nhẹ — không chói lòa, không lạnh lẽo — để bóng đổ trở thành đường viền mềm mại ôm lấy từng vật thể.</p>
    `,
  },
];
