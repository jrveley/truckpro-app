import { Truck, Wrench, Package, DollarSign, AlertTriangle, Clock, CheckCircle, ChevronRight, LogOut } from 'lucide-react';
import { fmtCurrency } from '../store';

const STATUS_COLOR = {
  'Scheduled':   'bg-blue-100 text-blue-700',
  'In Progress': 'bg-amber-100 text-amber-700',
  'Completed':   'bg-green-100 text-green-700',
  'Cancelled':   'bg-gray-100 text-gray-500',
};

const PRIORITY_DOT = {
  High:   'bg-red-500',
  Medium: 'bg-amber-400',
  Low:    'bg-green-500',
};

export default function Dashboard({ callouts, inventory, payments, onNav, onLogout, userProfile }) {
  const active     = callouts.filter(c => c.status !== 'Completed' && c.status !== 'Cancelled');
  const lowStock   = inventory.filter(i => i.quantity <= i.minStock);
  const pending    = payments.filter(p => p.status === 'Pending');
  const totalRevenue = payments
    .filter(p => p.status === 'Paid')
    .reduce((sum, p) => sum + p.lineItems.reduce((s, l) => s + l.amount, 0), 0);

  const recentCallouts = [...callouts]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 4);

  return (
    <div className="p-4 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-700 rounded-xl flex items-center justify-center">
            <Truck className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 leading-tight">TruckPro Dispatch</h1>
            <p className="text-xs text-gray-500">
              {userProfile
                ? `${userProfile.displayName || userProfile.email} · ${userProfile.role === 'admin' ? 'Admin' : 'Technician'}`
                : 'Mobile Repair & Towing'}
            </p>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="flex flex-col items-center gap-0.5 text-gray-400 active:text-gray-600 p-1"
        >
          <LogOut className="w-5 h-5" />
          <span className="text-[10px] font-semibold">Logout</span>
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3">
        <StatCard
          icon={<Wrench className="w-5 h-5 text-amber-600" />}
          bg="bg-amber-50"
          label="Active Jobs"
          value={active.length}
          sub={`${callouts.filter(c => c.status === 'Completed').length} completed`}
          onClick={() => onNav('callouts')}
        />
        <StatCard
          icon={<Package className="w-5 h-5 text-purple-600" />}
          bg="bg-purple-50"
          label="Low Stock"
          value={lowStock.length}
          sub={`of ${inventory.length} parts tracked`}
          alert={lowStock.length > 0}
          onClick={() => onNav('inventory')}
        />
        <StatCard
          icon={<DollarSign className="w-5 h-5 text-green-600" />}
          bg="bg-green-50"
          label="Revenue (Paid)"
          value={fmtCurrency(totalRevenue)}
          sub={`${pending.length} invoice${pending.length !== 1 ? 's' : ''} pending`}
          onClick={() => onNav('payments')}
        />
        <StatCard
          icon={<Clock className="w-5 h-5 text-blue-600" />}
          bg="bg-blue-50"
          label="Scheduled"
          value={callouts.filter(c => c.status === 'Scheduled').length}
          sub="upcoming callouts"
          onClick={() => onNav('callouts')}
        />
      </div>

      {/* Low stock alert */}
      {lowStock.length > 0 && (
        <div
          className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl p-3 cursor-pointer"
          onClick={() => onNav('inventory')}
        >
          <AlertTriangle className="w-5 h-5 text-red-500 mt-0.5 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-red-700">Low Stock Alert</p>
            <p className="text-xs text-red-600 mt-0.5">
              {lowStock.map(p => p.partName).join(', ')}
            </p>
          </div>
          <ChevronRight className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
        </div>
      )}

      {/* Recent callouts */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-semibold text-gray-700">Recent Callouts</h2>
          <button className="text-xs text-blue-600 font-medium" onClick={() => onNav('callouts')}>
            View all
          </button>
        </div>
        <div className="space-y-2">
          {recentCallouts.map(c => (
            <div
              key={c.id}
              className="bg-white rounded-xl p-3 flex items-start gap-3 shadow-sm border border-gray-100 cursor-pointer active:bg-gray-50"
              onClick={() => onNav('callouts')}
            >
              <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${PRIORITY_DOT[c.priority] || 'bg-gray-400'}`} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{c.customerName}</p>
                <p className="text-xs text-gray-500 truncate">{c.issues?.[0]?.serviceNeeded || '—'}</p>
                <p className="text-xs text-gray-400 mt-0.5">{c.location}</p>
              </div>
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full shrink-0 ${STATUS_COLOR[c.status] || 'bg-gray-100 text-gray-600'}`}>
                {c.status}
              </span>
            </div>
          ))}
          {recentCallouts.length === 0 && (
            <p className="text-center text-gray-400 text-sm py-6">No callouts yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, bg, label, value, sub, alert, onClick }) {
  return (
    <button
      className="bg-white rounded-xl p-3 shadow-sm border border-gray-100 text-left active:bg-gray-50 w-full"
      onClick={onClick}
    >
      <div className={`w-9 h-9 ${bg} rounded-lg flex items-center justify-center mb-2`}>
        {icon}
      </div>
      <div className="flex items-baseline gap-1">
        <span className="text-xl font-bold text-gray-900 leading-none">{value}</span>
        {alert && <span className="w-2 h-2 bg-red-500 rounded-full mb-1" />}
      </div>
      <p className="text-xs text-gray-500 font-medium mt-0.5">{label}</p>
      <p className="text-xs text-gray-400 mt-0.5 leading-tight">{sub}</p>
    </button>
  );
}
