import { AdminGroupRow, AdminPaymentRow } from '../types';

export function GroupsPanel({ groups }: { groups: AdminGroupRow[] }) {
  return (
    <div className="panel table-wrap">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h3 style={{ margin: 0, fontSize: 15 }}>Fantasy Groups ({groups.length})</h3>
        <span style={{ fontSize: 12, color: 'var(--muted)' }}>Private invite-code rooms and group contests</span>
      </div>
      {groups.length === 0 ? (
        <div style={{ padding: 20, textAlign: 'center', color: 'var(--muted)' }}>No fantasy groups created yet.</div>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Group</th>
              <th>Invite Code</th>
              <th>Owner</th>
              <th>Members</th>
              <th>Private Contests</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <tr key={g.id}>
                <td>
                  <strong>{g.name}</strong>
                  {g.description && <div style={{ fontSize: 12, color: 'var(--muted)' }}>{g.description}</div>}
                </td>
                <td><span className="pill pill-gold tabular">{g.inviteCode}</span></td>
                <td>{g.owner.name} <span style={{ color: 'var(--muted)', fontSize: 12 }}>({g.owner.email})</span></td>
                <td className="tabular">{g._count.members} / {g.maxMembers}</td>
                <td className="tabular">{g._count.contests}</td>
                <td className="tabular" style={{ color: 'var(--muted)' }}>{new Date(g.createdAt).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export function PaymentsPanel({ payments }: { payments: AdminPaymentRow[] }) {
  return (
    <div className="panel table-wrap">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h3 style={{ margin: 0, fontSize: 15 }}>Razorpay Transactions ({payments.length})</h3>
        <span style={{ fontSize: 12, color: 'var(--muted)' }}>Server-verified orders and wallet credits</span>
      </div>
      {payments.length === 0 ? (
        <div style={{ padding: 20, textAlign: 'center', color: 'var(--muted)' }}>No Razorpay transactions recorded yet.</div>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Payment ID</th>
              <th>User</th>
              <th>Amount</th>
              <th>Credits</th>
              <th>Status</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {payments.map((tx) => (
              <tr key={tx.id}>
                <td className="tabular"><strong>{tx.razorpayOrderId}</strong></td>
                <td className="tabular" style={{ color: 'var(--muted)' }}>{tx.razorpayPaymentId ?? '-'}</td>
                <td>{tx.user.name} <span style={{ color: 'var(--muted)', fontSize: 12 }}>({tx.user.email})</span></td>
                <td className="tabular">₹{(tx.amountPaise / 100).toFixed(2)}</td>
                <td className="tabular" style={{ color: 'var(--green)', fontWeight: 700 }}>+{tx.creditsAwarded}</td>
                <td>
                  <span className={`pill ${tx.status === 'PAID' ? 'pill-green' : tx.status === 'FAILED' ? 'pill-danger' : 'pill-gold'}`}>
                    {tx.status}
                  </span>
                </td>
                <td className="tabular" style={{ color: 'var(--muted)' }}>{new Date(tx.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
