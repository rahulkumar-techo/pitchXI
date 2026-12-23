import { useState } from 'react';
import { ALL_COUNTRIES, resolveCountry } from '../data/countries';
import { AdminMatch } from '../types';

interface Props {
  matches: AdminMatch[];
  onCreate: (payload: {
    title: string;
    teamAName: string;
    teamBName: string;
    teamACode: string;
    teamBCode: string;
    teamACountryCode?: string;
    teamBCountryCode?: string;
    venue: string;
    startsAt: string;
  }) => Promise<void>;
  onUpdateStatus: (id: string, status: AdminMatch['status']) => Promise<void>;
}

function defaultDateTimeLocal(): string {
  const d = new Date(Date.now() + 2 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function MatchManager({ matches, onCreate, onUpdateStatus }: Props) {
  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [title, setTitle] = useState('');
  const [teamAName, setTeamAName] = useState('');
  const [teamBName, setTeamBName] = useState('');
  const [teamACode, setTeamACode] = useState('');
  const [teamBCode, setTeamBCode] = useState('');
  const [teamACountryCode, setTeamACountryCode] = useState('');
  const [teamBCountryCode, setTeamBCountryCode] = useState('');
  const [venue, setVenue] = useState('');
  const [startsAtLocal, setStartsAtLocal] = useState(defaultDateTimeLocal);

  function pickCountryA(iso: string) {
    setTeamACountryCode(iso);
    const found = ALL_COUNTRIES.find((c) => c.iso === iso);
    if (found) {
      if (!teamAName) setTeamAName(found.name);
      if (!teamACode) setTeamACode(found.cricketCode);
    }
  }

  function pickCountryB(iso: string) {
    setTeamBCountryCode(iso);
    const found = ALL_COUNTRIES.find((c) => c.iso === iso);
    if (found) {
      if (!teamBName) setTeamBName(found.name);
      if (!teamBCode) setTeamBCode(found.cricketCode);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onCreate({
        title: title.trim(),
        teamAName: teamAName.trim(),
        teamBName: teamBName.trim(),
        teamACode: teamACode.trim().toUpperCase(),
        teamBCode: teamBCode.trim().toUpperCase(),
        ...(teamACountryCode ? { teamACountryCode } : {}),
        ...(teamBCountryCode ? { teamBCountryCode } : {}),
        venue: venue.trim(),
        startsAt: new Date(startsAtLocal).toISOString(),
      });
      setTitle('');
      setTeamAName('');
      setTeamBName('');
      setTeamACode('');
      setTeamBCode('');
      setTeamACountryCode('');
      setTeamBCountryCode('');
      setVenue('');
      setShowCreate(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18 }}>Match Schedule</h2>
          <div style={{ fontSize: 12, color: 'var(--muted)' }}>Schedule fixtures with country flags and manage match lock transitions</div>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate((v) => !v)}>
          {showCreate ? 'Close Form' : '+ Schedule Match'}
        </button>
      </div>

      {showCreate && (
        <form className="panel" onSubmit={handleSubmit} style={{ display: 'grid', gap: 14 }}>
          <div className="form-grid">
            <label className="field">
              <span className="field-label">Match Title</span>
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Series or tournament fixture" required />
            </label>
            <label className="field">
              <span className="field-label">Venue</span>
              <input className="input" value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="Stadium, City" required />
            </label>
            <label className="field">
              <span className="field-label">Kickoff (Local Time)</span>
              <input className="input" type="datetime-local" value={startsAtLocal} onChange={(e) => setStartsAtLocal(e.target.value)} required />
            </label>
            <label className="field">
              <span className="field-label">Team A Country</span>
              <select className="select" value={teamACountryCode} onChange={(e) => pickCountryA(e.target.value)}>
                <option value="">Select country flag...</option>
                {ALL_COUNTRIES.map((c) => (
                  <option key={c.iso} value={c.iso}>{c.flag} {c.name} ({c.cricketCode})</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Team A Name</span>
              <input className="input" value={teamAName} onChange={(e) => setTeamAName(e.target.value)} placeholder="Side A Name" required />
            </label>
            <label className="field">
              <span className="field-label">Team A Code</span>
              <input className="input" maxLength={6} value={teamACode} onChange={(e) => setTeamACode(e.target.value.toUpperCase())} placeholder="Code" required />
            </label>
            <label className="field">
              <span className="field-label">Team B Country</span>
              <select className="select" value={teamBCountryCode} onChange={(e) => pickCountryB(e.target.value)}>
                <option value="">Select country flag...</option>
                {ALL_COUNTRIES.map((c) => (
                  <option key={c.iso} value={c.iso}>{c.flag} {c.name} ({c.cricketCode})</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Team B Name</span>
              <input className="input" value={teamBName} onChange={(e) => setTeamBName(e.target.value)} placeholder="Side B Name" required />
            </label>
            <label className="field">
              <span className="field-label">Team B Code</span>
              <input className="input" maxLength={6} value={teamBCode} onChange={(e) => setTeamBCode(e.target.value.toUpperCase())} placeholder="Code" required />
            </label>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn" onClick={() => setShowCreate(false)}>Cancel</button>
            <button className="btn btn-primary" type="submit" disabled={submitting}>
              {submitting ? 'Saving...' : 'Create Match'}
            </button>
          </div>
        </form>
      )}

      <div className="panel table-wrap">
        {matches.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--muted)' }}>No matches scheduled yet.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Fixture</th>
                <th>Venue</th>
                <th>Starts At</th>
                <th>Squad / Contests</th>
                <th>Status</th>
                <th>Lifecycle Action</th>
              </tr>
            </thead>
            <tbody>
              {matches.map((m) => {
                const cA = resolveCountry(m.teamACountryCode ?? m.teamACode);
                const cB = resolveCountry(m.teamBCountryCode ?? m.teamBCode);
                return (
                  <tr key={m.id}>
                    <td>
                      <strong>
                        {cA?.flag ?? ''} {m.teamACode} vs {cB?.flag ?? ''} {m.teamBCode}
                      </strong>
                      <div style={{ color: 'var(--muted)', fontSize: 12 }}>
                        {cA?.name ?? m.teamAName} vs {cB?.name ?? m.teamBName} · {m.title}
                      </div>
                    </td>
                    <td>{m.venue}</td>
                    <td className="tabular">{new Date(m.startsAt).toLocaleString()}</td>
                    <td className="tabular">{m._count?.players ?? 0} players · {m._count?.contests ?? 0} contests</td>
                    <td>
                      <span className={`pill ${m.status === 'LIVE' ? 'pill-danger' : m.status === 'UPCOMING' ? 'pill-green' : 'pill-muted'}`}>
                        {m.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 8 }}>
                        {m.status === 'UPCOMING' && (
                          <button
                            className="btn"
                            onClick={() => {
                              if (window.confirm(`Set ${m.teamACode} vs ${m.teamBCode} to LIVE? This locks all fantasy team creation and edits.`)) {
                                void onUpdateStatus(m.id, 'LIVE');
                              }
                            }}
                          >
                            Go Live (Lock)
                          </button>
                        )}
                        {m.status === 'LIVE' && (
                          <button
                            className="btn btn-primary"
                            onClick={() => {
                              if (window.confirm(`Mark ${m.teamACode} vs ${m.teamBCode} COMPLETED?`)) {
                                void onUpdateStatus(m.id, 'COMPLETED');
                              }
                            }}
                          >
                            Complete Match
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
