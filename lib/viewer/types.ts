export type Person = { id: string; full_name: string; profile_image: string | null };
export type Genre = { id: string; name: string; is_active?: boolean };

export type Film = {
  id: string;
  title: string;
  description: string | null;
  price: string;
  duration: number;
  genre: string | null;
  director: string | null;
  cast: string | null;
  actors: Person[];
  director_profile_data: Person | null;
  genre_profiles_data: Genre[];
  rating: string | null;
  language: string | null;
  release_date: string;
  poster_image: string | null;
  wide_image: string | null;
  trailer_url: string | null;
  copies_sold: number;
  /** False until the published version carries the forensic watermark. */
  watchable_on_web: boolean;
};

export type Ownership = { id: string; movie: string; purchase_date: string };
export type Playlist = { id: string; name: string; movie_ids: string[] };
export type Library = { saved_movie_ids: string[]; playlists: Playlist[] };

export type Profile = {
  first_name: string | null;
  last_name: string | null;
  full_name: string | null;
  user_name: string | null;
  phone_number: string | null;
  email: string | null;
  profile_picture: string | null;
  date_of_birth: string | null;
  preferred_genres_data: Genre[];
  wallet_id: string | null;
  signup_method: "email" | "phone" | null;
  two_factor_enabled: boolean;
};

export type Wallet = { user: string; wallet_id: string; balance: string };
export type Transaction = {
  transaction_id: string;
  from_wallet: string | null;
  to_wallet: string | null;
  amount: string;
  description: string | null;
  transaction_type: "credit" | "debit" | "transfer";
  direction: "in" | "out";
  created_at: string;
};
export type Recipient = {
  user_id: string;
  display_name: string;
  wallet_id: string;
  profile_picture: string | null;
  is_friend: boolean;
};
export type PendingTransfer = {
  id: number;
  recipient_wallet_id: string;
  sender_wallet_id: string;
  amount: string;
  description: string | null;
  status: "pending" | "completed" | "rejected";
  created_at: string;
};
export type Friend = {
  id: number;
  friend: string;
  friend_user_name: string | null;
  friend_full_name: string | null;
  friend_profile_picture: string | null;
  friend_wallet_id: string | null;
};
export type FriendRequest = {
  id: number;
  from_user: string;
  from_user_name: string | null;
  from_user_full_name: string | null;
  to_user: string;
  to_user_name: string | null;
  to_user_full_name: string | null;
  status: "pending" | "accepted" | "rejected";
};
export type FriendSearchResult = {
  user_id: string;
  user_name: string | null;
  display_name: string;
  wallet_id: string | null;
  relationship_status: "none" | "friends" | "outgoing_pending" | "incoming_pending";
  can_send_request: boolean;
};

export type AppNotification = {
  id: string;
  title: string;
  message: string;
  details: Record<string, unknown>;
  is_read: boolean;
  created_at: string;
};

export type Page<T> = { count: number; next: string | null; results: T[] };
export type Author = {
  id: string;
  display_name: string;
  avatar: string | null;
  industry: { role: string; verified: true } | null;
};
export type Post = {
  source?: SourcePreview | null;
  is_repost?: boolean;
  id: string;
  author: Author;
  film: { id: string; title: string; poster_image: string | null };
  title: string | null;
  body: string | null;
  spoiler: boolean;
  concealed: boolean;
  featured: boolean;
  created_at: string;
  reaction_count: number;
  reply_count: number;
  liked: boolean;
};
export type Comment = {
  id: string;
  author: Author;
  film: string;
  post: string | null;
  parent: string | null;
  body: string | null;
  spoiler: boolean;
  concealed: boolean;
  depth: number;
  created_at: string;
  reaction_count: number;
  reply_count: number;
  liked: boolean;
};
export type CommunityProfile = Author & {
  bio: string;
  follower_count: number;
  following_count: number;
  following: boolean;
};
export type CommunityNotification = {
  id: string;
  actor: Author;
  kind: "reply" | "industry_reply" | "follow" | "post_reaction" | "followed_post" | "tracked_notable";
  post: string | null;
  comment: string | null;
  film: string | null;
  created_at: string;
  read_at: string | null;
};
export type Report = {
  id: string;
  target_type: ReportTarget["kind"];
  reason: string;
  details: string;
  resolved: boolean;
  outcome: "no_violation" | "action_taken" | null;
  created_at: string;
};
export type VerificationRequest = {
  id: string;
  role: string;
  professional_name: string;
  status: "pending" | "approved" | "rejected";
  decision_reason: string;
  created_at: string;
};
export type Guidelines = { protected: string[]; prohibited: string[]; principles: string[] };
export type Target = { kind: "post" | "comment"; id: string };
/** Besides a post or comment, a person or a film's whole community can be reported. */
export type ReportTarget = Target | { kind: "person" | "film"; id: string };

export type PlaybackSession = {
  session_id: string;
  manifest_url: string;
  expires_at: string;
  heartbeat_every_seconds: number;
  resume_position_seconds: number;
};

export type RepostSource =
  | { kind: "film"; id: string }
  | {
      kind: "post" | "comment";
      id: string;
      author: Author;
      title?: string | null;
      body: string | null;
      spoiler: boolean;
      concealed: boolean;
      post?: string | null;
    };

export type SourcePreview = RepostSource | { unavailable: true };
export type RepostStatus = { reposted: boolean; count: number };
