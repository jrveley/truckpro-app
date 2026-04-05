import { useState } from 'react';
import { Plus, X, Search, Package, AlertTriangle, TrendingUp } from 'lucide-react';
import { saveInventoryItem, deleteInventoryItem, nextId, fmtCurrency } from '../store';

const CATEGORIES = ['All', 'Tires', 'Brakes', 'Engine', 'Filters', 'Fluids', 'Electrical', 'Other'];

const EMPTY = {
  partName: '', partNumber: '', category: 'Engine',
  quantity: 0, minStock: 2, unitCost: 0, supplier: '',
};

export default function Inventory({ inventory }) {
  const [search, setSearch]     = useState('');
  const [category, setCategory] = useState('All');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm]         = useState(EMPTY);
  const [editing, setEditing]   = useState(null);
  const [errors, setErrors]     = useState({});
  const [adjustId, setAdjustId] = useState(null);
  const [adjustQty, setAdjustQty] = useState('');

  const visible = inventory.filter(i => {
    const matchCat = category === 'All' || i.category === category;
    const matchSearch = !search
      || i.partName.toLowerCase().includes(search.toLowerCase())
      || i.partNumber.toLowerCase().includes(search.toLowerCase())
      || i.supplier.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  const lowStock   = inventory.filter(i => i.quantity <= i.minStock);
  const totalValue = inventory.reduce((s, i) => s + i.quantity * i.unitCost, 0);

  function validate(f) {
    const e = {};
    if (!f.partName.trim())   e.partName   = 'Required';
    if (!f.partNumber.trim()) e.partNumber = 'Required';
    if (f.quantity < 0)       e.quantity   = 'Must be ≥ 0';
    if (f.unitCost < 0)       e.unitCost   = 'Must be ≥ 0';
    return e;
  }

  function openAdd()       { setForm(EMPTY); setEditing(null); setErrors({}); setShowForm(true); }
  function openEdit(item)  { setForm({ ...item }); setEditing(item.id); setErrors({}); setShowForm(true); }

  async function handleSave() {
    const e = validate(form);
    if (Object.keys(e).length) { setErrors(e); return; }
    const num = { ...form, quantity: Number(form.quantity), minStock: Number(form.minStock), unitCost: Number(form.unitCost) };
    if (editing !== null) {
      await saveInventoryItem({ ...num, id: editing });
    } else {
      await saveInventoryItem({ ...num, id: nextId(inventory) });
    }
    setShowForm(false);
  }

  async function handleDelete(id) { await deleteInventoryItem(id); }

  async function handleAdjust(id) {
    const delta = parseInt(adjustQty);
    if (isNaN(delta)) return;
    const item = inventory.find(i => i.id === id);
    await saveInventoryItem({ ...item, quantity: Math.max(0, item.quantity + delta) });
    setAdjustId(null);
    setAdjustQty('');
  }

  function field(key, value) { setForm(f => ({ ...f, [key]: value })); }

  return (
    <div className="p-4 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-gray-900">Parts Inventory</h1>
        <button
          className="flex items-center gap-1.5 bg-blue-700 text-white text-sm font-semibold px-3 py-2 rounded-xl"
          onClick={openAdd}
        >
          <Plus className="w-4 h-4" /> Add Part
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-2">
        <SummaryCard label="Total Parts"  value={inventory.length}          icon={<Package className="w-4 h-4 text-blue-600" />}  bg="bg-blue-50" />
        <SummaryCard label="Low Stock"    value={lowStock.length}            icon={<AlertTriangle className="w-4 h-4 text-red-500" />}   bg="bg-red-50"   alert={lowStock.length > 0} />
        <SummaryCard label="Stock Value"  value={fmtCurrency(totalValue)}    icon={<TrendingUp className="w-4 h-4 text-green-600" />} bg="bg-green-50" small />
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          className="w-full bg-white border border-gray-200 rounded-xl pl-9 pr-3 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-blue-400"
          placeholder="Search parts, numbers, suppliers..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {/* Category filter */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {CATEGORIES.map(c => (
          <button
            key={c}
            onClick={() => setCategory(c)}
            className={`text-xs font-semibold px-3 py-1.5 rounded-full whitespace-nowrap ${
              category === c ? 'bg-blue-700 text-white' : 'bg-white text-gray-600 border border-gray-200'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Parts list */}
      <div className="space-y-2">
        {visible.length === 0 && (
          <p className="text-center text-gray-400 text-sm py-10">No parts found.</p>
        )}
        {visible.map(item => {
          const isLow       = item.quantity <= item.minStock;
          const isAdjusting = adjustId === item.id;
          return (
            <div key={item.id} className={`bg-white rounded-xl shadow-sm border overflow-hidden ${isLow ? 'border-red-200' : 'border-gray-100'}`}>
              <div className="p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-sm font-bold text-gray-900">{item.partName}</p>
                      {isLow && <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0" />}
                    </div>
                    <p className="text-xs text-gray-400 font-mono">{item.partNumber}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{item.supplier}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className={`text-lg font-bold ${isLow ? 'text-red-600' : 'text-gray-900'}`}>
                      {item.quantity}
                    </span>
                    <p className="text-xs text-gray-400">in stock</p>
                  </div>
                </div>

                <div className="flex items-center justify-between mt-2">
                  <div className="flex gap-3 text-xs text-gray-500">
                    <span>Min: <b>{item.minStock}</b></span>
                    <span>Unit: <b>{fmtCurrency(item.unitCost)}</b></span>
                    <span className="text-xs font-semibold px-1.5 py-0.5 bg-gray-100 text-gray-600 rounded">{item.category}</span>
                  </div>
                </div>

                {isAdjusting ? (
                  <div className="flex items-center gap-2 mt-2 pt-2 border-t border-gray-100">
                    <span className="text-xs text-gray-500 shrink-0">Adjust qty:</span>
                    <input
                      className="flex-1 border border-gray-200 rounded-lg px-2 py-1 text-sm text-center"
                      type="number"
                      placeholder="+2 or -1"
                      value={adjustQty}
                      onChange={e => setAdjustQty(e.target.value)}
                      autoFocus
                    />
                    <button className="text-xs font-semibold text-green-700 bg-green-50 px-3 py-1.5 rounded-lg" onClick={() => handleAdjust(item.id)}>
                      Apply
                    </button>
                    <button className="text-xs text-gray-500" onClick={() => setAdjustId(null)}>
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2 mt-2 pt-2 border-t border-gray-100">
                    <button className="flex-1 text-xs font-semibold text-blue-700 py-1.5 rounded-lg bg-blue-50"
                      onClick={() => { setAdjustId(item.id); setAdjustQty(''); }}>
                      Adjust Qty
                    </button>
                    <button className="flex-1 text-xs font-semibold text-gray-600 py-1.5 rounded-lg bg-gray-100"
                      onClick={() => openEdit(item)}>
                      Edit
                    </button>
                    <button className="flex-1 text-xs font-semibold text-red-600 py-1.5 rounded-lg bg-red-50"
                      onClick={() => handleDelete(item.id)}>
                      Delete
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal form */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-end" onClick={() => setShowForm(false)}>
          <div className="bg-white w-full rounded-t-2xl max-h-[92vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b border-gray-100 sticky top-0 bg-white">
              <h2 className="text-base font-bold text-gray-900">{editing ? 'Edit Part' : 'Add Part'}</h2>
              <button onClick={() => setShowForm(false)}><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <div className="p-4 space-y-3">
              <FormField label="Part Name *" error={errors.partName}>
                <input className={inp(errors.partName)} value={form.partName} onChange={e => field('partName', e.target.value)} placeholder="e.g. Semi Truck Tire 11R22.5" />
              </FormField>
              <FormField label="Part Number *" error={errors.partNumber}>
                <input className={inp(errors.partNumber)} value={form.partNumber} onChange={e => field('partNumber', e.target.value)} placeholder="e.g. TRE-1122" />
              </FormField>
              <FormField label="Category">
                <select className={inp()} value={form.category} onChange={e => field('category', e.target.value)}>
                  {CATEGORIES.filter(c => c !== 'All').map(c => <option key={c}>{c}</option>)}
                </select>
              </FormField>
              <div className="grid grid-cols-3 gap-3">
                <FormField label="Qty *" error={errors.quantity}>
                  <input className={inp(errors.quantity)} type="number" min="0" value={form.quantity} onChange={e => field('quantity', e.target.value)} />
                </FormField>
                <FormField label="Min Stock">
                  <input className={inp()} type="number" min="0" value={form.minStock} onChange={e => field('minStock', e.target.value)} />
                </FormField>
                <FormField label="Unit Cost $" error={errors.unitCost}>
                  <input className={inp(errors.unitCost)} type="number" min="0" step="0.01" value={form.unitCost} onChange={e => field('unitCost', e.target.value)} />
                </FormField>
              </div>
              <FormField label="Supplier">
                <input className={inp()} value={form.supplier} onChange={e => field('supplier', e.target.value)} placeholder="Supplier name" />
              </FormField>
              <button className="w-full bg-blue-700 text-white font-bold py-3 rounded-xl mt-2" onClick={handleSave}>
                {editing ? 'Save Changes' : 'Add Part'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({ label, value, icon, bg, alert, small }) {
  return (
    <div className={`bg-white rounded-xl p-2.5 shadow-sm border ${alert ? 'border-red-200' : 'border-gray-100'}`}>
      <div className={`w-7 h-7 ${bg} rounded-lg flex items-center justify-center mb-1.5`}>{icon}</div>
      <p className={`font-bold text-gray-900 leading-none ${small ? 'text-xs' : 'text-lg'}`}>{value}</p>
      <p className="text-xs text-gray-400 mt-0.5">{label}</p>
    </div>
  );
}

function FormField({ label, children, error }) {
  return (
    <div>
      <label className="text-xs font-semibold text-gray-600 mb-1 block">{label}</label>
      {children}
      {error && <p className="text-xs text-red-500 mt-0.5">{error}</p>}
    </div>
  );
}

function inp(error) {
  return `w-full border ${error ? 'border-red-400' : 'border-gray-200'} rounded-lg px-3 py-2 text-sm text-gray-900 bg-gray-50 focus:outline-none focus:border-blue-400`;
}
