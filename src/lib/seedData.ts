import { Account, AccountSnapshot, Post, PostSnapshot, SyncJob, UsageLedgerEntry } from '../types';

export const INITIAL_ACCOUNTS: Account[] = [
  {
    id: 'a1111111-1111-1111-1111-111111111111',
    username: 'intansuarkartika',
    display_name: 'Intan Suar Kartika',
    tiktok_id: null,
    avatar_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
    status: 'active',
    last_sync_at: null,
    created_at: '2026-10-20T00:00:00Z',
    updated_at: '2026-10-20T00:00:00Z',
  },
  {
    id: 'a6666666-6666-6666-6666-666666666666',
    username: 'the.ai.x.academy',
    display_name: 'The AI X Academy',
    tiktok_id: null,
    avatar_url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200&auto=format&fit=crop&q=80',
    status: 'active',
    last_sync_at: null,
    created_at: '2026-10-20T00:00:00Z',
    updated_at: '2026-10-20T00:00:00Z',
  },
  {
    id: 'a5555555-5555-5555-5555-555555555555',
    username: 'aqara.indonesia',
    display_name: 'Aqara Indonesia',
    tiktok_id: null,
    avatar_url: 'https://images.unsplash.com/photo-1558002038-1055907df827?w=200&auto=format&fit=crop&q=80',
    status: 'active',
    last_sync_at: null,
    created_at: '2026-10-20T00:00:00Z',
    updated_at: '2026-10-20T00:00:00Z',
  },
  {
    id: 'a4444444-4444-4444-4444-444444444444',
    username: 'dinda.kemala_',
    display_name: 'Dinda Kemala',
    tiktok_id: null,
    avatar_url: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=200&auto=format&fit=crop&q=80',
    status: 'active',
    last_sync_at: null,
    created_at: '2026-10-20T00:00:00Z',
    updated_at: '2026-10-20T00:00:00Z',
  },
  {
    id: 'a8888888-8888-8888-8888-888888888888',
    username: 'pakvincent.riau',
    display_name: 'Pak Vincent',
    tiktok_id: null,
    avatar_url: '/avatars/pakvincent.jpg',
    status: 'active',
    last_sync_at: null,
    created_at: '2026-11-11T00:00:00Z',
    updated_at: '2026-11-11T00:00:00Z',
  },
  {
    id: 'a7777777-7777-7777-7777-777777777777',
    username: 'teuku.rayyan00',
    display_name: 'Bang Ray',
    tiktok_id: null,
    avatar_url: '/avatars/bangray.jpg',
    status: 'active',
    last_sync_at: null,
    created_at: '2026-11-10T00:00:00Z',
    updated_at: '2026-11-10T00:00:00Z',
  },
  {
    id: 'a9999999-9999-9999-9999-999999999999',
    username: 'legenda.srijaya',
    display_name: 'legenda.srijaya',
    tiktok_id: null,
    avatar_url: null,
    status: 'active',
    last_sync_at: null,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
  },
];

// Helpers to identify legacy dummy seed records vs live scraped records
export const isSeedSnapshot = (snapshot: AccountSnapshot): boolean => {
  if (!snapshot) return false;
  const id = snapshot.id || '';
  const jobId = snapshot.sync_job_id || '';
  return /^(snap-(intan|dinda|aqara|ai|vincent|rania|nara)-)/.test(id) ||
    /^(job-(intan|dinda|aqara|ai|vincent|rania|nara)-)/.test(jobId);
};

export const isSeedPost = (post: Post): boolean => {
  if (!post) return false;
  return /^(743289|782910|748392|755100|766100|743299|749000)([1-9]|10)$/.test(post.id || '');
};

export const isSeedPostSnapshot = (snapshot: PostSnapshot): boolean => {
  if (!snapshot) return false;
  const id = snapshot.id || '';
  const jobId = snapshot.sync_job_id || '';
  return /^ps-(743289|782910|748392|755100|766100|743299|749000)([1-9]|10)-(cur|prev)$/.test(id) ||
    /^job-(743289|782910|748392|755100|766100|743299|749000)-(cur|prev)$/.test(jobId);
};

export const isSeedJob = (job: SyncJob): boolean => {
  if (!job) return false;
  return /^(job-(intan|dinda|aqara|ai|vincent|rania|nara)-)/.test(job.id || '');
};

export const isSeedUsage = (entry: UsageLedgerEntry): boolean => {
  if (!entry) return false;
  return /^use-0[1-9]$/.test(entry.id || '') ||
    /^(job-(intan|dinda|aqara|ai|vincent|rania|nara)-)/.test(entry.sync_job_id || '');
};

// All pre-load snapshots, posts, jobs, and usage are intentionally empty (0) until live data is loaded
export const ALL_ACCOUNT_SNAPSHOTS: AccountSnapshot[] = [];
export const ALL_SEEDED_POSTS: Post[] = [];
export const ALL_SEEDED_POST_SNAPSHOTS: PostSnapshot[] = [];
export const INITIAL_JOBS: SyncJob[] = [];
export const INITIAL_USAGE: UsageLedgerEntry[] = [];
