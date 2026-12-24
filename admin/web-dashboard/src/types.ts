export interface AdminMatch {
  id: string;
  title: string;
  teamAName: string;
  teamBName: string;
  teamACode: string;
  teamBCode: string;
  teamACountryCode?: string | null;
  teamBCountryCode?: string | null;
  venue: string;
  startsAt: string;
  status: 'UPCOMING' | 'LIVE' | 'COMPLETED' | 'CANCELLED';
  _count?: { players: number; contests: number };
}

export interface AdminPlayer {
  id: string;
  matchId: string;
  realTeamCode: string;
  countryCode?: string | null;
  name: string;
  role: 'WK' | 'BAT' | 'AR' | 'BOWL';
  credits: number;
  isAvailable: boolean;
  imageUrl?: string | null;
}

export interface AdminContest {
  id: string;
  matchId: string;
  groupId?: string | null;
  name: string;
  category: 'FREE' | 'MEGA' | 'H2H';
  entryPoints: number;
  maxParticipants: number;
  joinedCount: number;
  prizeLabel: string;
  status: 'OPEN' | 'LOCKED' | 'COMPLETED';
  scoringRuleVersion: string;
  match?: { teamACode: string; teamBCode: string; title: string };
}

export interface ContestParticipantRow {
  id: string;
  userName: string;
  userEmail: string;
  teamName: string;
  points: number;
  rank: number | null;
  joinedAt: string;
}

export interface PlayerPerformanceRow {
  id: string;
  matchId: string;
  playerId: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  wickets: number;
  catches: number;
  stumpings: number;
  runOuts: number;
  sourceEventId: string | null;
  updatedAt: string;
}

export interface ScoringRulesConfig {
  run: number;
  fourBonus: number;
  sixBonus: number;
  wicket: number;
  catch: number;
  stumping: number;
  runOut: number;
  captainMultiplier: number;
  viceCaptainMultiplier: number;
}

export interface ScoringRuleSetRow {
  id: string;
  version: string;
  isActive: boolean;
  rulesJson: ScoringRulesConfig;
  createdAt: string;
}

export interface AdminGroupRow {
  id: string;
  name: string;
  description: string | null;
  inviteCode: string;
  maxMembers: number;
  createdAt: string;
  owner: { name: string; email: string };
  _count: { members: number; contests: number };
}

export interface AdminPaymentRow {
  id: string;
  razorpayOrderId: string;
  razorpayPaymentId: string | null;
  amountPaise: number;
  currency: string;
  creditsAwarded: number;
  status: 'CREATED' | 'PAID' | 'FAILED' | 'REFUNDED';
  createdAt: string;
  user: { name: string; email: string };
}

export interface ImageKitAuthPayload {
  token: string;
  expire: number;
  signature: string;
  publicKey: string;
  urlEndpoint: string;
  folder: string;
}

export interface OverviewResponse {
  totalUsers: number;
  matchesByStatus: { status: string; _count: { id: number } }[];
  activeContests: number;
  recentLogs: {
    id: string;
    action: string;
    target: string;
    createdAt: string;
    adminUser?: { name: string; email: string };
  }[];
}

export interface SeedDemoResponse {
  seeded: boolean;
  alreadyExists: boolean;
  matchesCreated: number;
  playersCreated: number;
  contestsCreated: number;
  message: string;
}

export interface AuthProvidersResponse {
  emailPasswordEnabled: boolean;
  googleEnabled: boolean;
  hasAdmin: boolean;
}
