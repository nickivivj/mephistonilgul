export type RoomZoneId =
  | 'overview'
  | 'bookshelf'
  | 'vinyl'
  | 'regulars'
  | 'queue'
  | 'mailbox'
  | 'notices';

export interface RoomZoneConfig {
  id: RoomZoneId;
  label: string;
  subtitle: string;
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
}

/**
 * 221B Baker Street Victorian Study & Parlor camera framing.
 * Every camera sits STRICTLY INSIDE the enclosed 4-wall room
 * (x in [-3.1, 3.1], y in [0.75, 3.5], z in [-3.4, 3.4]).
 * Zoomed-in targets offset gently right so the 3D object frames on the LEFT
 * while the bespoke Victorian panel opens cleanly on the RIGHT.
 */
export const ROOM_ZONES: RoomZoneConfig[] = [
  {
    id: 'overview',
    label: 'Cửa tiệm',
    subtitle: 'Phòng khách & Thư phòng Victorian 221B',
    cameraPosition: [2.75, 2.08, 3.05],
    cameraTarget: [-0.35, 1.38, -1.15],
  },
  {
    id: 'bookshelf',
    label: 'Kệ sách',
    subtitle: 'Tủ sách gỗ óc chó kịch trần · Truyện dài & Truyện ngắn',
    cameraPosition: [-0.35, 1.72, -1.92],
    cameraTarget: [-3.28, 1.68, -2.25],
  },
  {
    id: 'vinyl',
    label: 'Kệ đĩa',
    subtitle: 'Máy hát loa kèn đồng Gramophone & Kho đĩa kèm Lyrics',
    cameraPosition: [-1.45, 1.48, -1.3],
    cameraTarget: [-1.52, 0.96, -3.35],
  },
  {
    id: 'regulars',
    label: 'Khách quen',
    subtitle: 'Bảng hồ sơ điều tra & ảnh đồng cổ các OC',
    cameraPosition: [-0.88, 1.95, 1.05],
    cameraTarget: [-3.54, 1.92, 0.72],
  },
  {
    id: 'queue',
    label: 'Hàng đợi',
    subtitle: 'Bàn làm việc bên cửa sổ & đèn Banker xanh ngọc',
    cameraPosition: [0.35, 1.88, 1.65],
    cameraTarget: [2.25, 0.92, 0.55],
  },
  {
    id: 'mailbox',
    label: 'Hòm thư',
    subtitle: 'Hộp thư gỗ viền đồng & khay sáp đỏ cạnh lò sưởi',
    cameraPosition: [2.28, 1.45, -1.42],
    cameraTarget: [2.35, 1.02, -3.35],
  },
  {
    id: 'notices',
    label: 'Nhắn nhủ',
    subtitle: 'Tờ giấy da đóng khung đồng cổ treo cạnh cửa sổ',
    cameraPosition: [2.22, 2.08, -1.55],
    cameraTarget: [2.52, 2.06, -3.65],
  },
];

export function getRoomZone(id: RoomZoneId): RoomZoneConfig {
  return ROOM_ZONES.find((z) => z.id === id) ?? ROOM_ZONES[0];
}
