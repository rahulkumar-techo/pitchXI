import { useCallback, useEffect, useState } from 'react';
import { api } from './api/client';
import { ContestManager, ScoringConsole } from './components/ContestAndScoring';
import { GroupsPanel, PaymentsPanel } from './components/GroupsAndPayments';
import { MatchManager } from './components/MatchManager';
import { PlayerManager } from './components/PlayerManager';
import {
  AdminContest,
  AdminGroupRow,
  AdminMatch,
  AdminPaymentRow,
  AdminPlayer,
  AuthProvidersResponse,
  ContestParticipantRow,
  ImageKitAuthPayload,
  OverviewResponse,
  PlayerPerformanceRow,
  ScoringRuleSetRow,
  SeedDemoResponse,
} from './types';

type Tab = 'overview' | 'matches' | 'players' | 'contests' | 'scoring' | 'groups' | 'payments';

export default function App() {
  const [authed, setAuthed] = useState(api.hasToken());
  const [theme, setTheme] = useState<'dark' | 'light'>('light');
  const [tab, setTab] = useState<Tab>('overview');
  const [setupMode, setSetupMode] = useState(false);
  const [hasAdmin, setHasAdmin] = useState<boolean | null>(null);
  const [setupName, setSetupName] = useState('PitchXI Admin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [matches, setMatches] = useState<AdminMatch[]>([]);
  const [selectedMatchId, setSelectedMatchId] = useState('');
  const [players, setPlayers] = useState<AdminPlayer[]>([]);
  const [performances, setPerformances] = useState<PlayerPerformanceRow[]>([]);
  const [contests, setContests] = useState<AdminContest[]>([]);
  const [groups, setGroups] = useState<AdminGroupRow[]>([]);
  const [payments, setPayments] = useState<AdminPaymentRow[]>([]);
  const [ruleSets, setRuleSets] = useState<ScoringRuleSetRow[]>([]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const loadMatchContext = useCallback(async (matchId: string) => {
    if (!matchId) return;
    const [playerList, perfList] = await Promise.all([
      api.request<AdminPlayer[]>(`/matches/${matchId}/players`),
      api.request<PlayerPerformanceRow[]>(`/admin/matches/${matchId}/performance`),
    ]);
    setPlayers(playerList);
    setPerformances(perfList);
  }, []);

  const refreshAll = useCallback(async () => {
    setRefreshing(true);
    try {
      setError('');
      const [ov, matchList, contestList, rules, groupList, paymentList] = await Promise.all([
        api.request<OverviewResponse>('/admin/overview'),
        api.request<AdminMatch[]>('/admin/matches'),
        api.request<AdminContest[]>('/admin/contests'),
        api.request<ScoringRuleSetRow[]>('/admin/scoring-rules'),
        api.request<AdminGroupRow[]>('/admin/groups'),
        api.request<AdminPaymentRow[]>('/admin/payments'),
      ]);
      setOverview(ov);
      setMatches(matchList);
      setContests(contestList);
      setRuleSets(rules);
      setGroups(groupList);
      setPayments(paymentList);

      const targetId = selectedMatchId && matchList.some((m) => m.id === selectedMatchId)
        ? selectedMatchId
        : matchList[0]?.id ?? '';
      setSelectedMatchId(targetId);
      if (targetId) {
        await loadMatchContext(targetId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin console data.');
    } finally {
      setRefreshing(false);
    }
  }, [loadMatchContext, selectedMatchId]);

  useEffect(() => {
    if (authed) {
      void refreshAll();
      return;
    }
    let active = true;
    api
      .request<AuthProvidersResponse>('/auth/providers')
      .then((res) => {
        if (!active) return;
        setHasAdmin(res.hasAdmin);
        setSetupMode(!res.hasAdmin);
      })
      .catch(() => {
        if (active) setHasAdmin(true);
      });
    return () => {
      active = false;
    };
  }, [authed, refreshAll]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setSigningIn(true);
    setError('');
    try {
      const endpoint = setupMode ? '/auth/setup-admin' : '/auth/login';
      const payload = setupMode
        ? { name: setupName.trim(), email: email.trim(), password }
        : { email: email.trim(), password };
      const res = await api.request<{ accessToken: string; user: { role: string } }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (res.user.role !== 'ADMIN' && res.user.role !== 'SUPER_ADMIN') {
        throw new Error('Administrator privileges are required.');
      }
      api.setToken(res.accessToken);
      setAuthed(true);
      setHasAdmin(true);
      setSetupMode(false);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSigningIn(false);
    }
  }

  async function handleSeedDemoData() {
    setSeeding(true);
    setError('');
    try {
      const res = await api.request<SeedDemoResponse>('/admin/seed', { method: 'POST' });
      setNotice(res.message);
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to seed demo data.');
    } finally {
      setSeeding(false);
    }
  }

  async function uploadPlayerImage(file: File, playerName: string): Promise<string> {
    const auth = await api.request<ImageKitAuthPayload>('/admin/media/imagekit-auth');
    const cleanName = playerName.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'player';
    const ext = file.name.split('.').pop() || 'jpg';

    const formData = new FormData();
    formData.append('file', file);
    formData.append('fileName', `${cleanName}_${Date.now()}.${ext}`);
    formData.append('folder', auth.folder); // /dream11/players/Image
    formData.append('publicKey', auth.publicKey);
    formData.append('signature', auth.signature);
    formData.append('expire', String(auth.expire));
    formData.append('token', auth.token);

    const res = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
      method: 'POST',
      body: formData,
    });
    const body = (await res.json()) as { url?: string; message?: string };
    if (!res.ok || !body.url) {
      throw new Error(body.message ?? 'ImageKit upload failed.');
    }
    setNotice(`Uploaded player photo to ${auth.folder}.`);
    return body.url;
  }

  const activeRuleSet = ruleSets.find((r) => r.isActive) ?? ruleSets[0] ?? null;

  if (!authed) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
        <form className="panel" onSubmit={handleLogin} style={{ width: '100%', maxWidth: 420, display: 'grid', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <img src="/pitchxi_icon.svg" alt="PitchXI Logo" className="brand-icon" />
            <div>
              <h1 style={{ margin: 0, fontSize: 20 }}>PitchXI Operations</h1>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                {setupMode ? 'Initial Administrator Setup (Empty Database)' : 'Administrator Sign In'}
              </div>
            </div>
          </div>

          {error && <div className="toast pill-danger">{error}</div>}

          {setupMode && (
            <label className="field">
              <span className="field-label">Admin Full Name</span>
              <input
                className="input"
                value={setupName}
                onChange={(e) => setSetupName(e.target.value)}
                placeholder="PitchXI Admin"
                minLength={2}
                required
              />
            </label>
          )}
          <label className="field">
            <span className="field-label">Admin Email</span>
            <input
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@pitchxi.app"
              autoComplete="email"
              required
            />
          </label>
          <label className="field">
            <span className="field-label">Password</span>
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={setupMode ? 'Choose strong password (min 8 chars)' : 'Enter administrator password'}
              minLength={setupMode ? 8 : 1}
              autoComplete={setupMode ? 'new-password' : 'current-password'}
              required
            />
          </label>
          <button className="btn btn-primary" style={{ height: 44 }} type="submit" disabled={signingIn}>
            {signingIn
              ? (setupMode ? 'Creating Admin...' : 'Signing in...')
              : (setupMode ? 'Create First Administrator' : 'Sign In')}
          </button>
          {hasAdmin === false && (
            <button
              type="button"
              className="btn"
              onClick={() => { setSetupMode(!setupMode); setError(''); }}
            >
              {setupMode ? 'Already have an admin account? Sign In' : 'Need initial setup? Create First Admin'}
            </button>
          )}
        </form>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-row">
          <img src="/pitchxi_icon.svg" alt="PitchXI" className="brand-icon" />
          <div>
            <div style={{ fontSize: 16, fontWeight: 800 }}>Pitch<span style={{ color: 'var(--green)' }}>XI</span></div>
            <div style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 600 }}>ADMIN CONSOLE</div>
          </div>
        </div>

        <nav className="nav-stack">
          {([
            ['overview', 'Overview & Audit'],
            ['matches', 'Match Management'],
            ['players', 'Squad & Photos'],
            ['contests', 'Contests'],
            ['scoring', 'Scoring Engine'],
            ['groups', 'Fantasy Groups'],
            ['payments', 'Razorpay Orders'],
          ] as [Tab, string][]).map(([key, label]) => (
            <button key={key} className={`nav-item ${tab === key ? 'active' : ''}`} onClick={() => setTab(key)}>
              {label}
            </button>
          ))}
        </nav>

        <div style={{ marginTop: 'auto', display: 'grid', gap: 8 }}>
          <button className="btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark' ? 'Light Theme' : 'Dark Theme'}
          </button>
          <button className="btn btn-danger" onClick={() => { api.setToken(null); setAuthed(false); }}>
            Sign Out
          </button>
        </div>
      </aside>

      <div className="content-area">
        <header className="topbar">
          <div style={{ fontWeight: 700, fontSize: 15 }}>
            {tab === 'overview' && 'Overview'}
            {tab === 'matches' && 'Match Management'}
            {tab === 'players' && 'Squad & ImageKit Photos'}
            {tab === 'contests' && 'Contests'}
            {tab === 'scoring' && 'Performance & Scoring Engine'}
            {tab === 'groups' && 'Fantasy Groups'}
            {tab === 'payments' && 'Razorpay Payments'}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="pill pill-green">Rule {activeRuleSet?.version ?? 'active'}</span>
            <button className="btn" onClick={() => void refreshAll()} disabled={refreshing}>
              {refreshing ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </header>

        <main className="main-inner">
          {notice && (
            <div className="toast pill-green">
              <span>{notice}</span>
              <button className="btn" style={{ height: 28 }} onClick={() => setNotice('')}>Dismiss</button>
            </div>
          )}
          {error && (
            <div className="toast pill-danger">
              <span>{error}</span>
              <button className="btn" style={{ height: 28 }} onClick={() => setError('')}>Dismiss</button>
            </div>
          )}

          {tab === 'overview' && overview && (
            <>
              <div className="kpi-grid">
                <div className="kpi-card">
                  <div className="kpi-label">Registered Users</div>
                  <div className="kpi-value tabular">{overview.totalUsers}</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Scheduled Fixtures</div>
                  <div className="kpi-value tabular" style={{ color: 'var(--green)' }}>{matches.length}</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Open Contests</div>
                  <div className="kpi-value tabular" style={{ color: 'var(--gold)' }}>{overview.activeContests}</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Fantasy Groups</div>
                  <div className="kpi-value tabular">{groups.length}</div>
                </div>
              </div>

              <div className="panel" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>Database Seed & Demo Fixtures</div>
                  <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 2 }}>
                    Populate initial v1.0 scoring rules, 3 fixtures (IND vs AUS, MI vs CSK, ENG vs SA), 16 squad players, and 2 contests. Safe to click multiple times — skips existing fixtures.
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={seeding}
                  onClick={() => void handleSeedDemoData()}
                >
                  {seeding ? 'Seeding Database...' : (matches.length === 0 ? 'Seed Demo Data' : 'Re-run Safe Seed')}
                </button>
              </div>

              <div className="panel table-wrap">
                <h3 style={{ marginTop: 0, fontSize: 15 }}>Admin Audit Trail</h3>
                {overview.recentLogs.length === 0 ? (
                  <div style={{ padding: 20, color: 'var(--muted)' }}>No audit activity recorded yet.</div>
                ) : (
                  <table>
                    <thead><tr><th>Action</th><th>Target</th><th>Administrator</th><th>Timestamp</th></tr></thead>
                    <tbody>
                      {overview.recentLogs.map((l) => (
                        <tr key={l.id}>
                          <td><span className="pill pill-green">{l.action}</span></td>
                          <td>{l.target}</td>
                          <td>{l.adminUser?.email ?? '-'}</td>
                          <td className="tabular" style={{ color: 'var(--muted)' }}>{new Date(l.createdAt).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}

          {tab === 'matches' && (
            <MatchManager
              matches={matches}
              onCreate={async (payload) => {
                await api.request('/admin/matches', { method: 'POST', body: JSON.stringify(payload) });
                setNotice('Match created.');
                await refreshAll();
              }}
              onUpdateStatus={async (id, status) => {
                await api.request(`/admin/matches/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
                setNotice(`Match transitioned to ${status}.`);
                await refreshAll();
              }}
            />
          )}

          {tab === 'players' && (
            <PlayerManager
              matches={matches}
              selectedMatchId={selectedMatchId}
              onSelectMatch={(id) => { setSelectedMatchId(id); void loadMatchContext(id); }}
              players={players}
              onAddPlayers={async (batch) => {
                await api.request(`/admin/matches/${selectedMatchId}/players`, { method: 'POST', body: JSON.stringify({ players: batch }) });
                setNotice(`Added ${batch.length} player(s).`);
                await loadMatchContext(selectedMatchId);
              }}
              onUpdatePlayer={async (id, patch) => {
                await api.request(`/admin/players/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
                await loadMatchContext(selectedMatchId);
              }}
              onUploadImageToImageKit={uploadPlayerImage}
            />
          )}

          {tab === 'contests' && (
            <ContestManager
              matches={matches}
              contests={contests}
              onCreateContest={async (mId, payload) => {
                await api.request(`/admin/matches/${mId}/contests`, { method: 'POST', body: JSON.stringify(payload) });
                setNotice('Contest created.');
                await refreshAll();
              }}
              onToggleContestStatus={async (c) => {
                const status = c.status === 'OPEN' ? 'LOCKED' : 'OPEN';
                await api.request(`/admin/contests/${c.id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
                setNotice(`Contest "${c.name}" is now ${status}.`);
                await refreshAll();
              }}
              onLoadParticipants={(contestId) => api.request<ContestParticipantRow[]>(`/admin/contests/${contestId}/participants`)}
            />
          )}

          {tab === 'scoring' && (
            <ScoringConsole
              matches={matches}
              selectedMatchId={selectedMatchId}
              onSelectMatch={(id) => { setSelectedMatchId(id); void loadMatchContext(id); }}
              players={players}
              performances={performances}
              activeRules={activeRuleSet?.rulesJson ?? null}
              activeVersion={activeRuleSet?.version ?? 'v1.0'}
              onSavePerformance={async (payload) => {
                await api.request(`/admin/matches/${selectedMatchId}/performance`, { method: 'POST', body: JSON.stringify(payload) });
                setNotice('Performance snapshot saved to PostgreSQL.');
                await loadMatchContext(selectedMatchId);
              }}
              onRecalculate={async () => {
                const res = await api.request<{ teamsProcessed: number; contestsUpdated: number }>(`/admin/matches/${selectedMatchId}/recalculate`, { method: 'POST' });
                setNotice(`Recalculated ${res.teamsProcessed} teams across ${res.contestsUpdated} contests.`);
                await refreshAll();
              }}
            />
          )}

          {tab === 'groups' && <GroupsPanel groups={groups} />}
          {tab === 'payments' && <PaymentsPanel payments={payments} />}
        </main>
      </div>
    </div>
  );
}
