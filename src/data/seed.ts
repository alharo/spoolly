import type {
  DailyMetricPoint,
  InboxMessage,
  QueueSlot,
  ScheduledThread,
} from '../types';

const now = new Date();
const addHours = (h: number) => new Date(now.getTime() + h * 3600_000).toISOString();
const addDaysAt = (d: number, hour: number, minute = 0) => {
  const dt = new Date(now);
  dt.setDate(dt.getDate() + d);
  dt.setHours(hour, minute, 0, 0);
  return dt.toISOString();
};

export const INITIAL_SLOTS: QueueSlot[] = [
  { id: 'slot-1', time: '08:00', days: [1, 2, 3, 4, 5, 6, 0], enabled: true },
  { id: 'slot-2', time: '12:00', days: [1, 2, 3, 4, 5], enabled: true },
  { id: 'slot-3', time: '19:00', days: [1, 2, 3, 4, 5, 6, 0], enabled: true },
];

export const INITIAL_THREADS: ScheduledThread[] = [
  {
    id: 'th-101',
    title: 'Framework 3-Langkah Menulis Utas Threads yang Dibaca Sampai Habis',
    status: 'scheduled',
    scheduledAt: addDaysAt(0, 19, 0),
    author: 'Raka Pratama',
    platforms: ['threads', 'x', 'linkedin'],
    chunks: [
      {
        id: 'c-101-1',
        topicTag: 'ContentStrategy',
        text: 'Kebanyakan utas di Threads berhenti dibaca di kalimat kedua — bukan karena materinya jelek, tapi karena pembukanya terlalu umum.\n\nIni framework 3-langkah yang kami pakai untuk menaikkan completion rate 2,4x 🧵👇',
        media: [],
      },
      {
        id: 'c-101-2',
        topicTag: '',
        text: '1/ Mulai dengan kontras spesifik.\n\nHindari "Tips menulis di Threads". Ganti dengan angka nyata atau kesalahan yang sering tidak disadari audiensmu.',
        media: [],
      },
      {
        id: 'c-101-3',
        topicTag: '',
        text: '2/ Satu ide = satu post (maks 350-450 karakter).\n\nBeri ruang napas antar paragraf supaya nyaman dibaca di layar HP. Akhiri dengan pertanyaan terbuka agar algoritma membaca sinyal diskusi.',
        media: [],
      },
    ],
    autoPlug: {
      enabled: true,
      text: 'Mau template kalender konten Threads 30 hari gratis? Balas "MAU" di bawah atau cek link bio 🔗',
      trigger: 'immediate',
      likesThreshold: 50,
    },
    evergreen: {
      enabled: true,
      intervalDays: 30,
      minLikesToRecycle: 80,
      recycleCount: 1,
    },
  },
  {
    id: 'th-102',
    title: 'Studi Kasus: Jam Tayang Optimal di Threads Indonesia (Q4 2026)',
    status: 'scheduled',
    scheduledAt: addDaysAt(1, 8, 0),
    author: 'Raka Pratama',
    platforms: ['threads', 'instagram'],
    chunks: [
      {
        id: 'c-102-1',
        topicTag: 'ThreadsIndonesia',
        text: 'Kami menganalisis 1.200 postingan Threads selama 90 hari terakhir.\n\nPola jam tayang terbaik di WIB ternyata bergeser:\n• Pagi: 07.30 – 08.30 (commute)\n• Siang: 12.00 – 12.45 (istirahat)\n• Malam: 19.00 – 20.30 (prime diskusi)\n\nDi jam berapa biasanya kamu paling aktif buka Threads?',
        media: [],
      },
    ],
    autoPlug: {
      enabled: true,
      text: 'Tips: aktifkan fitur Queue Slot di Spoolly biar kamu nggak perlu pasang alarm tiap hari ✨',
      trigger: 'likes_threshold',
      likesThreshold: 40,
    },
    evergreen: {
      enabled: false,
      intervalDays: 45,
      minLikesToRecycle: 60,
      recycleCount: 0,
    },
  },
  {
    id: 'th-103',
    title: 'Carousel Breakdown: Checklist Launch Produk SaaS di Threads',
    status: 'scheduled',
    scheduledAt: addDaysAt(2, 12, 0),
    author: 'Nadia Kusuma',
    platforms: ['threads', 'bluesky'],
    chunks: [
      {
        id: 'c-103-1',
        topicTag: 'BuildInPublic',
        text: 'Checklist launch produk kecil-kecilan minggu ini tanpa budget iklan:\n\n✅ 5 teaser harian di Threads\n✅ 1 utas behind-the-scenes lengkap dengan screenshot\n✅ Auto-plug tautan waitlist di komentar pertama\n✅ Balas semua reply di 60 menit pertama\n\nSimpan buat launch kamu berikutnya!',
        media: [],
      },
    ],
    autoPlug: {
      enabled: false,
      text: '',
      trigger: 'immediate',
      likesThreshold: 50,
    },
    evergreen: {
      enabled: true,
      intervalDays: 21,
      minLikesToRecycle: 50,
      recycleCount: 2,
    },
  },
  {
    id: 'th-104',
    title: 'Kampanye Klien: Promo Akhir Tahun Kopi Nusantara',
    status: 'pending_approval',
    scheduledAt: addDaysAt(3, 19, 0),
    author: 'Dina (Copywriter)',
    platforms: ['threads', 'instagram', 'x'],
    chunks: [
      {
        id: 'c-104-1',
        topicTag: 'KopiLokal',
        text: 'Akhir tahun enaknya ngopi sambil refleksi resolusi 2027 ☕\n\nMinggu ini Kopi Nusantara merilis edisi terbatas Gayo Honey Process — stok cuma 200 kaleng. Siapa yang tim kopi hitam tanpa gula di sini?',
        media: [],
      },
      {
        id: 'c-104-2',
        topicTag: '',
        text: 'Untuk 50 pemesan pertama lewat link di reply, gratis ongkir seluruh Jawa + kartu ucapan custom untuk teman ngopimu.',
        media: [],
      },
    ],
    autoPlug: {
      enabled: true,
      text: 'Pesan langsung di sini sebelum habis 👉 kopinusantara.id/gayo-2027',
      trigger: 'immediate',
      likesThreshold: 30,
    },
    evergreen: {
      enabled: false,
      intervalDays: 30,
      minLikesToRecycle: 100,
      recycleCount: 0,
    },
  },
  {
    id: 'th-105',
    title: 'Edukasi Produk: Kenapa Alt Text Penting untuk SEO Threads',
    status: 'revision_requested',
    scheduledAt: addDaysAt(4, 8, 0),
    author: 'Dina (Copywriter)',
    reviewerNote: 'Tambahkan contoh penulisan alt text yang baik vs buruk di post ke-2 ya.',
    platforms: ['threads', 'linkedin'],
    chunks: [
      {
        id: 'c-105-1',
        topicTag: 'DigitalMarketing',
        text: 'Banyak kreator lupa mengisi Alt Text saat upload foto di Threads.\n\nPadahal selain membantu aksesibilitas screen reader, deskripsi gambar yang jelas bikin kontenmu lebih mudah ditemukan di pencarian topik.',
        media: [],
      },
    ],
    autoPlug: {
      enabled: false,
      text: '',
      trigger: 'immediate',
      likesThreshold: 50,
    },
    evergreen: {
      enabled: true,
      intervalDays: 60,
      minLikesToRecycle: 50,
      recycleCount: 0,
    },
  },
  {
    id: 'th-106',
    title: 'Kenapa Konsistensi 1 Post/Hari Mengalahkan 10 Post Sekaligus',
    status: 'published',
    scheduledAt: addHours(-26),
    publishedAt: addHours(-26),
    publishMode: 'sandbox',
    remotePostId: 'th_180492819201',
    author: 'Raka Pratama',
    platforms: ['threads', 'x'],
    chunks: [
      {
        id: 'c-106-1',
        topicTag: 'CreatorEconomy',
        text: 'Algoritma Threads menyukai percakapan yang konsisten, bukan ledakan postingan sekali seminggu lalu menghilang.\n\n1 utas bernilai setiap hari + 15 menit membalas komentar jauh lebih efektif daripada 10 post sekaligus di hari Senin.',
        media: [],
      },
    ],
    autoPlug: {
      enabled: true,
      text: 'Follow @alharo.studio untuk riset mingguan seputar pertumbuhan organik Threads.',
      trigger: 'immediate',
      likesThreshold: 50,
    },
    evergreen: {
      enabled: true,
      intervalDays: 30,
      minLikesToRecycle: 100,
      recycleCount: 3,
    },
    metrics: {
      views: 18420,
      likes: 642,
      replies: 94,
      reposts: 128,
      quotes: 37,
    },
  },
  {
    id: 'th-107',
    title: '5 Kesalahan Umum Saat Cross-Posting dari X ke Threads',
    status: 'published',
    scheduledAt: addHours(-52),
    publishedAt: addHours(-52),
    publishMode: 'sandbox',
    remotePostId: 'th_180492114890',
    author: 'Raka Pratama',
    platforms: ['threads', 'bluesky'],
    chunks: [
      {
        id: 'c-107-1',
        topicTag: 'SocialMediaTips',
        text: 'Jangan asal copy-paste tweet ke Threads:\n\n1. Hashtag berlebihan terlihat spammy (Threads cukup 1 Topic Tag)\n2. Nada bicara di Threads lebih hangat & kasual\n3. Manfaatkan ruang 500 karakter untuk konteks yang utuh\n4. Taruh tautan promosi di Auto-Plug / komentar pertama',
        media: [],
      },
    ],
    autoPlug: {
      enabled: false,
      text: '',
      trigger: 'likes_threshold',
      likesThreshold: 50,
    },
    evergreen: {
      enabled: true,
      intervalDays: 21,
      minLikesToRecycle: 80,
      recycleCount: 2,
    },
    metrics: {
      views: 24910,
      likes: 891,
      replies: 132,
      reposts: 204,
      quotes: 51,
    },
  },
];

export const INITIAL_INBOX: InboxMessage[] = [
  {
    id: 'msg-1',
    platform: 'threads',
    authorName: 'Bima Wijaya',
    authorHandle: '@bimawijaya',
    avatarInitials: 'BW',
    postPreview: 'Kenapa Konsistensi 1 Post/Hari Mengalahkan 10 Post Sekaligus',
    message: 'Setuju banget! Baru kerasa bedanya sejak rutin pakai slot pagi & malam. Btw pakai tools apa buat auto-plug reply?',
    createdAt: addHours(-1.5),
    unread: true,
    resolved: false,
    replyToId: 'th_180492819201',
    replies: [],
  },
  {
    id: 'msg-2',
    platform: 'threads',
    authorName: 'Siti Rahma',
    authorHandle: '@sitirahma.design',
    avatarInitials: 'SR',
    postPreview: '5 Kesalahan Umum Saat Cross-Posting dari X ke Threads',
    message: 'Poin soal 1 Topic Tag ini baru tahu! Pantas selama ini aku kasih 5 hashtag malah sepi reach-nya 😅',
    createdAt: addHours(-4),
    unread: true,
    resolved: false,
    replyToId: 'th_180492114890',
    replies: [],
  },
  {
    id: 'msg-3',
    platform: 'instagram',
    authorName: 'Andi Saputra',
    authorHandle: '@andisaputra.id',
    avatarInitials: 'AS',
    postPreview: 'Studi Kasus: Jam Tayang Optimal di Threads Indonesia',
    message: 'Boleh share data lengkapnya dalam format PDF untuk tim sosmed kami?',
    createdAt: addHours(-9),
    unread: false,
    resolved: false,
    replyToId: 'ig_9920182',
    replies: [
      {
        id: 'rep-3-1',
        sender: 'Anda',
        text: 'Halo Andi! Siap, laporannya bisa langsung diekspor dari tab Analitik ya.',
        sentAt: addHours(-8),
        mode: 'sandbox',
      },
    ],
  },
  {
    id: 'msg-4',
    platform: 'x',
    authorName: 'Kevin Tan',
    authorHandle: '@kevintan_dev',
    avatarInitials: 'KT',
    postPreview: 'Framework 3-Langkah Menulis Utas Threads',
    message: 'Nice breakdown! Apakah support bulk schedule pakai CSV juga?',
    createdAt: addHours(-14),
    unread: false,
    resolved: true,
    replyToId: 'x_1928371',
    replies: [],
  },
];

export function generateMetricSeries(days: number): DailyMetricPoint[] {
  const result: DailyMetricPoint[] = [];
  let followers = 4280;
  for (let i = days - 1; i >= 0; i--) {
    const dt = new Date(now);
    dt.setDate(dt.getDate() - i);
    const wave = Math.sin(i * 0.65) * 0.25 + 1;
    const views = Math.round((4200 + ((days - i) * 145)) * wave);
    const likes = Math.round(views * 0.036);
    const replies = Math.round(likes * 0.16);
    const reposts = Math.round(likes * 0.22);
    const quotes = Math.round(likes * 0.06);
    followers += Math.round(14 * wave + (i % 3 === 0 ? 9 : 4));
    result.push({
      date: dt.toISOString().slice(0, 10),
      label: dt.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' }),
      views,
      likes,
      replies,
      reposts,
      quotes,
      followers,
    });
  }
  return result;
}

export const HEATMAP_DAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
export const HEATMAP_HOURS = [6, 8, 10, 12, 14, 16, 18, 19, 20, 22];

// Engagement score 0-100 for Best Time to Post heatmap
export const BEST_TIME_MATRIX: number[][] = [
  [35, 84, 52, 78, 48, 56, 72, 91, 86, 44], // Sen
  [30, 88, 58, 82, 50, 60, 74, 94, 83, 40], // Sel
  [32, 86, 61, 85, 53, 62, 78, 96, 88, 46], // Rab
  [34, 83, 55, 80, 49, 59, 76, 92, 85, 42], // Kam
  [28, 79, 51, 76, 45, 64, 80, 89, 82, 55], // Jum
  [22, 65, 74, 72, 68, 70, 75, 84, 79, 58], // Sab
  [20, 62, 76, 75, 71, 73, 81, 87, 80, 48], // Min
];
