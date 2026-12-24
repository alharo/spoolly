export type NavTab =
  | 'composer'
  | 'queue'
  | 'calendar'
  | 'automation'
  | 'analytics'
  | 'inbox'
  | 'approvals'
  | 'settings';

export type PlatformId = 'threads' | 'instagram' | 'x' | 'linkedin' | 'bluesky';

export type PostStatus =
  | 'draft'
  | 'pending_approval'
  | 'revision_requested'
  | 'scheduled'
  | 'published';

export interface MediaItem {
  id: string;
  type: 'IMAGE' | 'VIDEO';
  url: string;
  altText: string;
  name?: string;
}

export interface ThreadChunk {
  id: string;
  text: string;
  topicTag: string; // Max 1 topic tag per post on Threads
  media: MediaItem[];
}

export interface AutoPlugConfig {
  enabled: boolean;
  text: string;
  trigger: 'immediate' | 'likes_threshold';
  likesThreshold: number;
}

export interface EvergreenConfig {
  enabled: boolean;
  intervalDays: number;
  minLikesToRecycle: number;
  recycleCount: number;
}

export interface ScheduledThread {
  id: string;
  title: string;
  chunks: ThreadChunk[];
  platforms: PlatformId[];
  crossPostNotes?: Partial<Record<PlatformId, string>>;
  status: PostStatus;
  scheduledAt: string; // ISO string
  publishedAt?: string;
  author: string;
  reviewerNote?: string;
  autoPlug: AutoPlugConfig;
  evergreen: EvergreenConfig;
  publishMode?: 'live' | 'bridge' | 'sandbox';
  remotePostId?: string;
  metrics?: {
    views: number;
    likes: number;
    replies: number;
    reposts: number;
    quotes: number;
  };
}

export interface QueueSlot {
  id: string;
  time: string; // HH:mm
  days: number[]; // 0=Sun .. 6=Sat
  enabled: boolean;
}

export interface InboxMessage {
  id: string;
  platform: PlatformId;
  authorName: string;
  authorHandle: string;
  avatarInitials: string;
  postPreview: string;
  message: string;
  createdAt: string;
  unread: boolean;
  resolved: boolean;
  replyToId: string;
  postUrl?: string;
  replies: Array<{
    id: string;
    sender: string;
    text: string;
    sentAt: string;
    mode?: 'live' | 'bridge' | 'sandbox';
  }>;
}

export interface ThreadsApiConfig {
  connectionMode: 'bridge' | 'official';
  bridgeUrl: string;
  bridgeSecret: string;
  bridgeConnected: boolean;
  appId: string;
  userId: string;
  username: string;
  displayName: string;
  accessToken: string;
  connectedAt?: string;
  expiresIn?: number;
}

export interface DailyMetricPoint {
  date: string;
  label: string;
  views: number;
  likes: number;
  replies: number;
  reposts: number;
  quotes: number;
  followers: number;
}
