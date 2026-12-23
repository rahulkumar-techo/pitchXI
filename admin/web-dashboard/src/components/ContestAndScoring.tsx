import { useEffect, useState } from 'react';
import {
  AdminContest,
  AdminMatch,
  AdminPlayer,
  ContestParticipantRow,
  PlayerPerformanceRow,
  ScoringRulesConfig,
} from '../types';

interface ContestProps {
  matches: AdminMatch[];
  contests: AdminContest[];
  onCreateContest: (matchId: string, payload: { name: string; category: 'FREE' | 'MEGA' | 'H2H'; entryPoints: number; maxParticipants: number; prizeLabel: string }) => Promise<void>;
  onToggleContestStatus: (contest: AdminContest) => Promise<void>;
  onLoadParticipants: (contestId: string) => Promise<ContestParticipantRow[]>;
}

export function ContestManager({ matches, contests, onCreateContest, onToggleContestStatus, onLoadParticipants }: ContestProps) {
  const [matchId, setMatchId] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<'FREE' | 'MEGA' | 'H2H'>('MEGA');
  const [entryPoints, setEntryPoints] = useState('0');
  const [maxParticipants, setMaxParticipants] = useState('50');
  const [prizeLabel, setPrizeLabel] = useState('');

  const [viewingContest, setViewingContest] = useState<AdminContest | null>(null);
  const [participants, setParticipants] = useState<ContestParticipantRow[]>([]);
  const [loadingParticipants, setLoadingParticipants] = useState(false);

  async function submitContest(e: React.FormEvent) {
    e.preventDefault();
    const targetMatch = matchId || matches[0]?.id;
    if (!targetMatch || !name.trim() || !prizeLabel.trim()) return;
    await onCreateContest(targetMatch, {
      name: name.trim(),
      category,
      entryPoints: Number(entryPoints),
      maxParticipants: Number(maxParticipants),
      prizeLabel: prizeLabel.trim(),
    });
    setName('');
    setPrizeLabel('');
  }

  async function openParticipants(c: AdminContest) {
    setViewingContest(c);
    setLoadingParticipants(true);
    try {
      setParticipants(await onLoadParticipants(c.id));
    } finally {
      setLoadingParticipants(false);
    }
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <form className="panel" onSubmit={submitContest} style={{ display: 'grid', gap: 12 }}>
        <h3 style={{ margin: 0, fontSize: 15 }}>Create Virtual Contest</h3>
        <div className="form-grid">
          <label className="field">
            <span className="field-label">Fixture</span>
            <select className="select" value={matchId || matches[0]?.id || ''} onChange={(e) => setMatchId(e.target.value)}>
              {matches.map((m) => (
                <option key={m.id} value={m.id}>{m.teamACode} vs {m.teamBCode}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">Contest Name</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Contest title" required />
          </label>
          <label className="field">
            <span className="field-label">Category</span>
            <select className="select" value={category} onChange={(e) => setCategory(e.target.value as 'FREE' | 'MEGA' | 'H2H')}>
              <option value="FREE">FREE</option>
              <option value="MEGA">MEGA</option>
              <option value="H2H">H2H</option>
            </select>
          </label>
          <label className="field">
            <span className="field-label">Virtual Entry Points</span>
            <input className="input" type="number" min="0" value={entryPoints} onChange={(e) => setEntryPoints(e.target.value)} required />
          </label>
          <label className="field">
            <span className="field-label">Max Participants</span>
            <input className="input" type="number" min="2" value={maxParticipants} onChange={(e) => setMaxParticipants(e.target.value)} required />
          </label>
          <label className="field">
            <span className="field-label">Virtual Prize Label</span>
            <input className="input" value={prizeLabel} onChange={(e) => setPrizeLabel(e.target.value)} placeholder="e.g. 1,000 VP Trophy" required />
          </label>
        </div>
        <div>
          <button className="btn btn-primary" type="submit">+ Create Virtual Contest</button>
        </div>
      </form>

      <div className="panel table-wrap">
        <h3 style={{ marginTop: 0, fontSize: 15 }}>Virtual Contests ({contests.length})</h3>
        {contests.length === 0 ? (
          <div style={{ padding: 20, textAlign: 'center', color: 'var(--muted)' }}>No contests created yet.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Contest</th>
                <th>Fixture</th>
                <th>Entry</th>
                <th>Capacity</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {contests.map((c) => (
                <tr key={c.id}>
                  <td>
                    <strong>{c.name}</strong>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>{c.prizeLabel} · {c.scoringRuleVersion}</div>
                  </td>
                  <td>{c.match ? `${c.match.teamACode} vs ${c.match.teamBCode}` : '-'}</td>
                  <td className="tabular">{c.entryPoints === 0 ? 'FREE' : `${c.entryPoints} VP`}</td>
                  <td className="tabular">{c.joinedCount} / {c.maxParticipants}</td>
                  <td><span className={`pill ${c.status === 'OPEN' ? 'pill-green' : 'pill-muted'}`}>{c.status}</span></td>
                  <td>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="btn" onClick={() => void openParticipants(c)}>Participants</button>
                      <button className="btn" onClick={() => void onToggleContestStatus(c)}>
                        {c.status === 'OPEN' ? 'Lock' : 'Reopen'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {viewingContest && (
        <div className="modal-backdrop" onClick={() => setViewingContest(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div>
                <h3 style={{ margin: 0 }}>{viewingContest.name} — Participants</h3>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>{viewingContest.joinedCount} / {viewingContest.maxParticipants} virtual entries</div>
              </div>
              <button className="btn" onClick={() => setViewingContest(null)}>Close</button>
            </div>
            {loadingParticipants ? (
              <div style={{ padding: 20, color: 'var(--muted)' }}>Loading participants...</div>
            ) : participants.length === 0 ? (
              <div style={{ padding: 20, color: 'var(--muted)' }}>No participants have joined this contest yet.</div>
            ) : (
              <table>
                <thead>
                  <tr><th>Rank</th><th>User</th><th>Team</th><th>Points</th><th>Joined</th></tr>
                </thead>
                <tbody>
                  {participants.map((p, idx) => (
                    <tr key={p.id}>
                      <td className="tabular"><strong>#{p.rank ?? idx + 1}</strong></td>
                      <td>
                        <div>{p.userName}</div>
                        <div style={{ fontSize: 11, color: 'var(--muted)' }}>{p.userEmail}</div>
                      </td>
                      <td>{p.teamName}</td>
                      <td className="tabular" style={{ color: 'var(--green)', fontWeight: 700 }}>{p.points.toFixed(1)}</td>
                      <td className="tabular" style={{ color: 'var(--muted)' }}>{new Date(p.joinedAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface ScoringProps {
  matches: AdminMatch[];
  selectedMatchId: string;
  onSelectMatch: (id: string) => void;
  players: AdminPlayer[];
  performances: PlayerPerformanceRow[];
  activeRules: ScoringRulesConfig | null;
  activeVersion: string;
  onSavePerformance: (payload: {
    playerId: string;
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    wickets: number;
    catches: number;
    stumpings: number;
    runOuts: number;
  }) => Promise<void>;
  onRecalculate: () => Promise<void>;
}

export function ScoringConsole({
  matches,
  selectedMatchId,
  onSelectMatch,
  players,
  performances,
  activeRules,
  activeVersion,
  onSavePerformance,
  onRecalculate,
}: ScoringProps) {
  const [playerId, setPlayerId] = useState('');
  const [runs, setRuns] = useState(0);
  const [balls, setBalls] = useState(0);
  const [fours, setFours] = useState(0);
  const [sixes, setSixes] = useState(0);
  const [wickets, setWickets] = useState(0);
  const [catches, setCatches] = useState(0);
  const [stumpings, setStumpings] = useState(0);
  const [runOuts, setRunOuts] = useState(0);

  const activePlayerId = playerId && players.some((p) => p.id === playerId) ? playerId : players[0]?.id ?? '';

  // Populate editor fields from real saved DB performance whenever player or match data changes
  useEffect(() => {
    const existing = performances.find((row) => row.playerId === activePlayerId);
    setRuns(existing?.runs ?? 0);
    setBalls(existing?.balls ?? 0);
    setFours(existing?.fours ?? 0);
    setSixes(existing?.sixes ?? 0);
    setWickets(existing?.wickets ?? 0);
    setCatches(existing?.catches ?? 0);
    setStumpings(existing?.stumpings ?? 0);
    setRunOuts(existing?.runOuts ?? 0);
  }, [activePlayerId, performances]);

  const rules = activeRules ?? {
    run: 1, fourBonus: 1, sixBonus: 2, wicket: 25, catch: 8, stumping: 12, runOut: 12, captainMultiplier: 2, viceCaptainMultiplier: 1.5,
  };
  const basePoints =
    runs * rules.run +
    fours * rules.fourBonus +
    sixes * rules.sixBonus +
    wickets * rules.wicket +
    catches * rules.catch +
    stumpings * rules.stumping +
    runOuts * rules.runOut;

  async function saveStats(e: React.FormEvent) {
    e.preventDefault();
    if (!activePlayerId) return;
    await onSavePerformance({ playerId: activePlayerId, runs, balls, fours, sixes, wickets, catches, stumpings, runOuts });
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className="field-label">Match</span>
          <select className="select" style={{ width: 280 }} value={selectedMatchId} onChange={(e) => onSelectMatch(e.target.value)}>
            {matches.map((m) => (
              <option key={m.id} value={m.id}>{m.teamACode} vs {m.teamBCode} ({m.status})</option>
            ))}
          </select>
          <span className="pill pill-green">Rule Set: {activeVersion}</span>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => {
            if (window.confirm(`Recalculate all fantasy team ledgers and contest leaderboards using rule ${activeVersion}?`)) {
              void onRecalculate();
            }
          }}
        >
          Recalculate Match Scores
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
        <form className="panel" onSubmit={saveStats} style={{ display: 'grid', gap: 14 }}>
          <h3 style={{ margin: 0, fontSize: 15 }}>Player Match Performance</h3>
          <label className="field">
            <span className="field-label">Select Squad Player</span>
            <select className="select" value={activePlayerId} onChange={(e) => setPlayerId(e.target.value)}>
              {players.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.realTeamCode} · {p.role})</option>
              ))}
            </select>
          </label>
          <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(115px, 1fr))' }}>
            <label className="field"><span className="field-label">Runs (+{rules.run})</span><input className="input tabular" type="number" min="0" value={runs} onChange={(e) => setRuns(Number(e.target.value))} /></label>
            <label className="field"><span className="field-label">Balls Faced</span><input className="input tabular" type="number" min="0" value={balls} onChange={(e) => setBalls(Number(e.target.value))} /></label>
            <label className="field"><span className="field-label">Fours (+{rules.fourBonus})</span><input className="input tabular" type="number" min="0" value={fours} onChange={(e) => setFours(Number(e.target.value))} /></label>
            <label className="field"><span className="field-label">Sixes (+{rules.sixBonus})</span><input className="input tabular" type="number" min="0" value={sixes} onChange={(e) => setSixes(Number(e.target.value))} /></label>
            <label className="field"><span className="field-label">Wickets (+{rules.wicket})</span><input className="input tabular" type="number" min="0" value={wickets} onChange={(e) => setWickets(Number(e.target.value))} /></label>
            <label className="field"><span className="field-label">Catches (+{rules.catch})</span><input className="input tabular" type="number" min="0" value={catches} onChange={(e) => setCatches(Number(e.target.value))} /></label>
            <label className="field"><span className="field-label">Stumpings (+{rules.stumping})</span><input className="input tabular" type="number" min="0" value={stumpings} onChange={(e) => setStumpings(Number(e.target.value))} /></label>
            <label className="field"><span className="field-label">Run Outs (+{rules.runOut})</span><input className="input tabular" type="number" min="0" value={runOuts} onChange={(e) => setRunOuts(Number(e.target.value))} /></label>
          </div>
          <button className="btn btn-primary" type="submit" disabled={!activePlayerId}>Save Snapshot to DB</button>
        </form>

        <div className="panel" style={{ display: 'grid', gap: 14, alignContent: 'start' }}>
          <h3 style={{ margin: 0, fontSize: 15 }}>Score Impact Preview ({activeVersion})</h3>
          <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
            <div className="kpi-card" style={{ background: 'var(--bg)' }}>
              <div className="kpi-label">Base (1.0×)</div>
              <div className="kpi-value tabular">{basePoints}</div>
            </div>
            <div className="kpi-card" style={{ background: 'var(--gold-soft)' }}>
              <div className="kpi-label" style={{ color: 'var(--gold)' }}>Captain ({rules.captainMultiplier}×)</div>
              <div className="kpi-value tabular" style={{ color: 'var(--gold)' }}>{(basePoints * rules.captainMultiplier).toFixed(1)}</div>
            </div>
            <div className="kpi-card" style={{ background: 'var(--green-soft)' }}>
              <div className="kpi-label" style={{ color: 'var(--green)' }}>VC ({rules.viceCaptainMultiplier}×)</div>
              <div className="kpi-value tabular" style={{ color: 'var(--green)' }}>{(basePoints * rules.viceCaptainMultiplier).toFixed(1)}</div>
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead><tr><th>Saved Player Stats</th><th>Runs</th><th>Wkts</th><th>Fielding</th></tr></thead>
              <tbody>
                {performances.length === 0 ? (
                  <tr><td colSpan={4} style={{ color: 'var(--muted)', textAlign: 'center' }}>No performance snapshots saved for this match yet.</td></tr>
                ) : performances.map((perf) => {
                  const player = players.find((p) => p.id === perf.playerId);
                  return (
                    <tr key={perf.id} style={{ cursor: 'pointer' }} onClick={() => setPlayerId(perf.playerId)}>
                      <td><strong>{player?.name ?? perf.playerId}</strong></td>
                      <td className="tabular">{perf.runs} ({perf.fours}×4, {perf.sixes}×6)</td>
                      <td className="tabular">{perf.wickets}</td>
                      <td className="tabular">{perf.catches + perf.stumpings + perf.runOuts}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
