import { useRef, useState } from 'react';
import { ALL_COUNTRIES, resolveCountry } from '../data/countries';
import { AdminMatch, AdminPlayer } from '../types';

interface Props {
  matches: AdminMatch[];
  selectedMatchId: string;
  onSelectMatch: (id: string) => void;
  players: AdminPlayer[];
  onAddPlayers: (players: { realTeamCode: string; countryCode?: string; name: string; role: AdminPlayer['role']; credits: number; imageUrl?: string }[]) => Promise<void>;
  onUpdatePlayer: (playerId: string, patch: Partial<Pick<AdminPlayer, 'isAvailable' | 'credits' | 'role' | 'imageUrl' | 'countryCode'>>) => Promise<void>;
  onUploadImageToImageKit: (file: File, playerName: string) => Promise<string>;
}

export function PlayerManager({
  matches,
  selectedMatchId,
  onSelectMatch,
  players,
  onAddPlayers,
  onUpdatePlayer,
  onUploadImageToImageKit,
}: Props) {
  const [name, setName] = useState('');
  const [teamCode, setTeamCode] = useState('');
  const [countryCode, setCountryCode] = useState('');
  const [role, setRole] = useState<AdminPlayer['role']>('BAT');
  const [credits, setCredits] = useState('9.0');
  const [imageUrl, setImageUrl] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [targetPlayerForUpload, setTargetPlayerForUpload] = useState<AdminPlayer | null>(null);

  const selectedMatch = matches.find((m) => m.id === selectedMatchId);

  async function submitSingle(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !teamCode.trim()) return;
    await onAddPlayers([{
      realTeamCode: teamCode.trim().toUpperCase(),
      ...(countryCode ? { countryCode } : {}),
      name: name.trim(),
      role,
      credits: Number(credits),
      ...(imageUrl.trim() ? { imageUrl: imageUrl.trim() } : {}),
    }]);
    setName('');
    setImageUrl('');
  }

  async function submitBulk(e: React.FormEvent) {
    e.preventDefault();
    const lines = bulkText.split('\n').map((l) => l.trim()).filter(Boolean);
    const parsed = lines.map((line) => {
      const [pName, pTeam, pRole, pCredits, pCountry] = line.split(',').map((s) => s.trim());
      return {
        name: pName,
        realTeamCode: (pTeam ?? '').toUpperCase(),
        role: (['WK', 'BAT', 'AR', 'BOWL'].includes((pRole ?? '').toUpperCase()) ? pRole.toUpperCase() : 'BAT') as AdminPlayer['role'],
        credits: Number(pCredits || 8.5),
        ...(pCountry ? { countryCode: pCountry.toUpperCase() } : {}),
      };
    }).filter((p) => p.name && p.realTeamCode);

    if (parsed.length === 0) return;
    await onAddPlayers(parsed);
    setBulkText('');
    setBulkMode(false);
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !targetPlayerForUpload) return;

    setUploadingId(targetPlayerForUpload.id);
    try {
      const cdnUrl = await onUploadImageToImageKit(file, targetPlayerForUpload.name);
      await onUpdatePlayer(targetPlayerForUpload.id, { imageUrl: cdnUrl });
    } finally {
      setUploadingId(null);
      setTargetPlayerForUpload(null);
    }
  }

  const visiblePlayers = players.filter((p) => {
    const matchRole = roleFilter === 'ALL' || p.role === roleFilter;
    const matchSearch = !search.trim() || p.name.toLowerCase().includes(search.toLowerCase()) || p.realTeamCode.toLowerCase().includes(search.toLowerCase());
    return matchRole && matchSearch;
  });

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => void handleFileSelected(e)}
      />

      <div className="panel" style={{ display: 'flex', gap: 12, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className="field-label">Match</span>
          <select className="select" style={{ width: 280 }} value={selectedMatchId} onChange={(e) => onSelectMatch(e.target.value)}>
            {matches.map((m) => (
              <option key={m.id} value={m.id}>{m.teamACode} vs {m.teamBCode} ({m.status})</option>
            ))}
          </select>
          <select className="select" style={{ width: 130 }} value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
            <option value="ALL">All Roles</option>
            <option value="WK">WK</option>
            <option value="BAT">BAT</option>
            <option value="AR">AR</option>
            <option value="BOWL">BOWL</option>
          </select>
          <input className="input" style={{ width: 200 }} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search player or team..." />
        </div>
        <button className="btn" onClick={() => setBulkMode((v) => !v)}>
          {bulkMode ? 'Single Entry' : 'Bulk Import CSV'}
        </button>
      </div>

      {!bulkMode ? (
        <form className="panel" onSubmit={submitSingle} style={{ display: 'grid', gap: 12 }}>
          <h3 style={{ margin: 0, fontSize: 15 }}>
            Add Player {selectedMatch ? `to ${selectedMatch.teamACode} vs ${selectedMatch.teamBCode}` : ''}
          </h3>
          <div className="form-grid">
            <label className="field">
              <span className="field-label">Player Name</span>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Player name" required />
            </label>
            <label className="field">
              <span className="field-label">Real Team Code</span>
              <input
                className="input"
                value={teamCode}
                onChange={(e) => setTeamCode(e.target.value.toUpperCase())}
                placeholder={selectedMatch ? `${selectedMatch.teamACode} or ${selectedMatch.teamBCode}` : 'Team code'}
                required
              />
            </label>
            <label className="field">
              <span className="field-label">Country Flag</span>
              <select className="select" value={countryCode} onChange={(e) => setCountryCode(e.target.value)}>
                <option value="">Auto from team or select...</option>
                {ALL_COUNTRIES.map((c) => (
                  <option key={c.iso} value={c.iso}>{c.flag} {c.name}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Role</span>
              <select className="select" value={role} onChange={(e) => setRole(e.target.value as AdminPlayer['role'])}>
                <option value="WK">WK</option>
                <option value="BAT">BAT</option>
                <option value="AR">AR</option>
                <option value="BOWL">BOWL</option>
              </select>
            </label>
            <label className="field">
              <span className="field-label">Credits (5.0 - 15.0)</span>
              <input className="input" type="number" step="0.5" min="5" max="15" value={credits} onChange={(e) => setCredits(e.target.value)} required />
            </label>
            <label className="field">
              <span className="field-label">ImageKit URL (optional)</span>
              <input className="input" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://ik.imagekit.io/.../dream11/players/Image/..." />
            </label>
          </div>
          <div>
            <button className="btn btn-primary" type="submit">+ Add Player</button>
          </div>
        </form>
      ) : (
        <form className="panel" onSubmit={submitBulk} style={{ display: 'grid', gap: 12 }}>
          <h3 style={{ margin: 0, fontSize: 15 }}>Bulk Add Players (CSV lines: Name, TeamCode, Role, Credits, CountryISO)</h3>
          <textarea
            className="textarea"
            rows={4}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder="Name, TeamCode, WK|BAT|AR|BOWL, 9.0, IN"
          />
          <div>
            <button className="btn btn-primary" type="submit">Import Squad Lines</button>
          </div>
        </form>
      )}

      <div className="panel table-wrap">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 style={{ margin: 0, fontSize: 15 }}>Match Squad ({visiblePlayers.length})</h3>
          <span style={{ fontSize: 12, color: 'var(--muted)' }}>Photos upload via ImageKit to <code>/dream11/players/Image</code></span>
        </div>
        {visiblePlayers.length === 0 ? (
          <div style={{ padding: 20, textAlign: 'center', color: 'var(--muted)' }}>No players match this filter.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Player</th>
                <th>Country</th>
                <th>Role</th>
                <th>Credits</th>
                <th>Availability</th>
                <th>Photo</th>
              </tr>
            </thead>
            <tbody>
              {visiblePlayers.map((p) => {
                const country = resolveCountry(p.countryCode ?? p.realTeamCode);
                return (
                  <tr key={p.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        {p.imageUrl ? (
                          <img
                            src={p.imageUrl}
                            alt={p.name}
                            style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover', border: '1px solid var(--border)' }}
                          />
                        ) : (
                          <div
                            style={{
                              width: 34,
                              height: 34,
                              borderRadius: '50%',
                              background: 'var(--surface-2)',
                              display: 'grid',
                              placeItems: 'center',
                              fontWeight: 700,
                              fontSize: 12,
                            }}
                          >
                            {p.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <strong>{p.name}</strong>
                          <div style={{ fontSize: 11, color: 'var(--muted)' }}>{p.realTeamCode}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span>{country ? `${country.flag} ${country.name}` : p.realTeamCode}</span>
                    </td>
                    <td>{p.role}</td>
                    <td className="tabular" style={{ color: 'var(--gold)', fontWeight: 700 }}>{p.credits.toFixed(1)}</td>
                    <td>
                      <button
                        className={`pill ${p.isAvailable ? 'pill-green' : 'pill-danger'}`}
                        style={{ border: 'none', cursor: 'pointer' }}
                        onClick={() => void onUpdatePlayer(p.id, { isAvailable: !p.isAvailable })}
                      >
                        {p.isAvailable ? 'Available' : 'Unavailable'}
                      </button>
                    </td>
                    <td>
                      <button
                        className="btn"
                        disabled={uploadingId === p.id}
                        onClick={() => {
                          setTargetPlayerForUpload(p);
                          fileInputRef.current?.click();
                        }}
                      >
                        {uploadingId === p.id ? 'Uploading...' : p.imageUrl ? 'Replace Photo' : 'Upload Photo'}
                      </button>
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
