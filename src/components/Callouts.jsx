import { useState, useEffect } from 'react';
import {
  Plus, X, Phone, MapPin, Truck, User, ChevronDown, ChevronUp,
  Calendar, CheckCircle, Clock, Loader, ClipboardList, Wrench, AlertTriangle,
  Camera, ImagePlus, ZoomIn, Search, History, Hash, Users, FileText,
} from 'lucide-react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import {
  saveCallout, deleteCallout, getNextWoNumber, nextId, fmtDate, fmtDateShort,
} from '../store';

const DEFAULT_EMPLOYEES = ['Jake Torres', 'Maria Reyes', 'Devon Hall', 'Sandra Kim', 'Unassigned'];

async function persistEmployees(list) {
  await setDoc(doc(db, 'config', 'employees'), { list });
}

const STATUSES   = ['Scheduled', 'In Progress', 'Completed', 'Cancelled'];
const PRIORITIES = ['High', 'Medium', 'Low'];
const TRUCK_TYPES = ['Semi – 18-Wheeler', 'Box Truck', 'Flatbed', 'Tanker', 'Dump Truck', 'Tow Truck', 'Pickup / Light Duty', 'Other'];

const STATUS_STYLE = {
  'Scheduled':   { bg: 'bg-blue-100',  text: 'text-blue-700',  icon: <Clock className="w-3.5 h-3.5" />,       dot: 'bg-blue-500' },
  'In Progress': { bg: 'bg-amber-100', text: 'text-amber-700', icon: <Loader className="w-3.5 h-3.5" />,      dot: 'bg-amber-400' },
  'Completed':   { bg: 'bg-green-100', text: 'text-green-700', icon: <CheckCircle className="w-3.5 h-3.5" />, dot: 'bg-green-500' },
  'Cancelled':   { bg: 'bg-gray-100',  text: 'text-gray-500',  icon: <X className="w-3.5 h-3.5" />,           dot: 'bg-gray-400' },
};

const PRIORITY_STYLE = {
  High:   'bg-red-100 text-red-700',
  Medium: 'bg-amber-100 text-amber-700',
  Low:    'bg-green-100 text-green-700',
};

const SERVICES = [
  { label: '— Select a service —', value: '' },
  { label: 'Tire Change / Flat Repair', value: 'Tire Change / Flat Repair' },
  { label: 'Towing – Standard', value: 'Towing – Standard' },
  { label: 'Rollover / Recovery Tow', value: 'Rollover / Recovery Tow' },
  { label: 'Jump Start / Battery Service', value: 'Jump Start / Battery Service' },
  { label: 'Fuel Delivery', value: 'Fuel Delivery' },
  { label: 'Brake Repair / Adjustment', value: 'Brake Repair / Adjustment' },
  { label: 'Brake Line Repair', value: 'Brake Line Repair' },
  { label: 'Engine Overheating / Coolant', value: 'Engine Overheating / Coolant' },
  { label: 'Oil & Filter Change', value: 'Oil & Filter Change' },
  { label: 'Belt / Hose Replacement', value: 'Belt / Hose Replacement' },
  { label: 'Electrical Diagnosis', value: 'Electrical Diagnosis' },
  { label: 'Air System / Compressor Repair', value: 'Air System / Compressor Repair' },
  { label: 'DEF / Emissions Issue', value: 'DEF / Emissions Issue' },
  { label: 'Trailer Repair', value: 'Trailer Repair' },
  { label: 'Lockout Service', value: 'Lockout Service' },
  { label: 'Pre-Trip Inspection', value: 'Pre-Trip Inspection' },
  { label: 'Roadside Assessment', value: 'Roadside Assessment' },
  { label: 'Other', value: 'Other' },
];

const EMPTY_ISSUE = { serviceType: '', serviceNeeded: '', servicePerformed: '', serviceDeclined: '' };
const EMPTY = {
  customerName: '', phone: '', truckType: TRUCK_TYPES[0],
  location: '', status: 'Scheduled', priority: 'Medium',
  assignedTo: 'Unassigned', scheduledAt: '',
  laborHours: '', milesDriven: '', depositFee: '',
  issues: [{ ...EMPTY_ISSUE }],
  images: [],
};

function matches(c, q) {
  if (!q) return true;
  const lower = q.toLowerCase();
  return [
    c.woNumber, c.customerName, c.phone, c.location,
    c.assignedTo, c.truckType, c.status,
    ...(c.issues || []).flatMap(i => [i.serviceType, i.serviceNeeded, i.servicePerformed, i.serviceDeclined]),
    ...(c.statusHistory || []).map(h => h.note),
  ].some(v => v && v.toLowerCase().includes(lower));
}

async function compressImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const MAX = 1024;
      const scale = Math.min(1, MAX / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width  = Math.round(img.width  * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.75));
    };
    img.onerror = reject;
    img.src = url;
  });
}

export default function Callouts({ callouts, onCreateInvoice }) {
  const [filter, setFilter]         = useState('All');
  const [search, setSearch]         = useState('');
  const [showForm, setShowForm]     = useState(false);
  const [form, setForm]             = useState(EMPTY);
  const [editing, setEditing]       = useState(null);
  const [expanded, setExpanded]     = useState(null);
  const [errors, setErrors]         = useState({});
  const [lightbox, setLightbox]     = useState(null);
  const [addingPhotos, setAddingPhotos] = useState(null);
  const [employees, setEmployees]   = useState(DEFAULT_EMPLOYEES);
  const [showEmpModal, setShowEmpModal] = useState(false);
  const [newEmpName, setNewEmpName] = useState('');
  const [previewWO, setPreviewWO]   = useState(null);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'config', 'employees'), snap => {
      if (snap.exists()) setEmployees(snap.data().list);
    });
    return unsub;
  }, []);

  async function addEmployee() {
    const name = newEmpName.trim();
    if (!name || employees.includes(name)) return;
    const updated = [...employees.filter(e => e !== 'Unassigned'), name, 'Unassigned'];
    await persistEmployees(updated);
    setNewEmpName('');
  }

  async function removeEmployee(name) {
    if (name === 'Unassigned') return;
    await persistEmployees(employees.filter(e => e !== name));
  }

  const filters = ['All', ...STATUSES];

  const visible = callouts
    .filter(c => filter === 'All' || c.status === filter)
    .filter(c => matches(c, search.trim()));

  const sorted = [...visible].sort((a, b) => {
    if (search.trim()) return a.woNumber?.localeCompare(b.woNumber);
    const order = { 'In Progress': 0, Scheduled: 1, Completed: 2, Cancelled: 3 };
    return (order[a.status] ?? 9) - (order[b.status] ?? 9) || new Date(b.createdAt) - new Date(a.createdAt);
  });

  function validate(f) {
    const e = {};
    if (!f.customerName.trim()) e.customerName = 'Required';
    if (!f.phone.trim())        e.phone        = 'Required';
    if (!f.location.trim())     e.location     = 'Required';
    if (f.issues.every(i => !i.serviceNeeded.trim())) e.issues = 'At least one issue is required';
    return e;
  }

  function openAdd() {
    setForm({ ...EMPTY, issues: [{ ...EMPTY_ISSUE }], images: [] });
    setEditing(null); setErrors({}); setShowForm(true);
  }
  function openEdit(c) {
    setForm({ ...c, issues: c.issues.map(i => ({ ...EMPTY_ISSUE, ...i })), images: [...(c.images || [])] });
    setEditing(c.id); setErrors({}); setShowForm(true);
  }
  function closeForm() { setShowForm(false); }
  function field(key, value) { setForm(f => ({ ...f, [key]: value })); }
  function addIssue()  { setForm(f => ({ ...f, issues: [...f.issues, { ...EMPTY_ISSUE }] })); }
  function removeIssue(idx) { setForm(f => ({ ...f, issues: f.issues.filter((_, i) => i !== idx) })); }
  function issueField(idx, key, value) {
    setForm(f => {
      const issues = [...f.issues];
      issues[idx] = { ...issues[idx], [key]: value };
      return { ...f, issues };
    });
  }

  async function handleSave() {
    const e = validate(form);
    if (Object.keys(e).length) { setErrors(e); return; }
    const now = new Date().toISOString();
    if (editing !== null) {
      await saveCallout({ ...form, id: editing });
    } else {
      const woNumber = await getNextWoNumber();
      await saveCallout({
        ...form,
        id: nextId(callouts),
        woNumber,
        createdAt: now.slice(0, 16),
        statusHistory: [{ status: form.status, changedAt: now, note: 'Work order created' }],
      });
    }
    setShowForm(false);
  }

  async function updateStatus(id, status, note = '') {
    const now = new Date().toISOString();
    const c = callouts.find(c => c.id === id);
    await saveCallout({
      ...c,
      status,
      statusHistory: [...(c.statusHistory || []), { status, changedAt: now, note }],
    });
  }

  async function handleDelete(id) {
    await deleteCallout(id);
    if (expanded === id) setExpanded(null);
  }

  async function handleAddPhotos(calloutId, files) {
    if (!files || files.length === 0) return;
    setAddingPhotos(calloutId);
    try {
      const compressed = await Promise.all(Array.from(files).map(compressImage));
      const newImages = compressed.map(dataUrl => ({
        id: Date.now() + Math.random(), dataUrl, addedAt: new Date().toISOString(),
      }));
      const c = callouts.find(c => c.id === calloutId);
      await saveCallout({ ...c, images: [...(c.images || []), ...newImages] });
    } catch {
      alert('Could not process one or more images.');
    } finally {
      setAddingPhotos(null);
    }
  }

  async function removePhoto(calloutId, photoId) {
    const c = callouts.find(c => c.id === calloutId);
    await saveCallout({ ...c, images: (c.images || []).filter(img => img.id !== photoId) });
  }

  return (
    <div className="p-4 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-gray-900">Call Outs</h1>
        <div className="flex gap-2">
          <button
            className="flex items-center gap-1.5 bg-gray-100 text-gray-600 text-sm font-semibold px-3 py-2 rounded-xl active:bg-gray-200"
            onClick={() => setShowEmpModal(true)}
          >
            <Users className="w-4 h-4" /> Employees
          </button>
          <button
            className="flex items-center gap-1.5 bg-blue-700 text-white text-sm font-semibold px-3 py-2 rounded-xl active:bg-blue-800"
            onClick={openAdd}
          >
            <Plus className="w-4 h-4" /> New
          </button>
        </div>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          className="w-full bg-white border border-gray-200 rounded-xl pl-9 pr-3 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-blue-400"
          placeholder="Search WO#, customer, location, service…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        {search && (
          <button className="absolute right-3 top-1/2 -translate-y-1/2" onClick={() => setSearch('')}>
            <X className="w-4 h-4 text-gray-400" />
          </button>
        )}
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {filters.map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`text-xs font-semibold px-3 py-1.5 rounded-full whitespace-nowrap transition-colors ${
              filter === f ? 'bg-blue-700 text-white' : 'bg-white text-gray-600 border border-gray-200'
            }`}
          >
            {f}{f !== 'All' && ` (${callouts.filter(c => c.status === f).length})`}
          </button>
        ))}
      </div>

      {search.trim() && (
        <p className="text-xs text-gray-500">
          {sorted.length} result{sorted.length !== 1 ? 's' : ''} for "<span className="font-semibold">{search}</span>"
        </p>
      )}

      {/* Callout cards */}
      <div className="space-y-3">
        {sorted.length === 0 && (
          <p className="text-center text-gray-400 text-sm py-10">
            {search ? 'No work orders match your search.' : 'No callouts found.'}
          </p>
        )}
        {sorted.map(c => {
          const s = STATUS_STYLE[c.status] || STATUS_STYLE['Scheduled'];
          const open = expanded === c.id;
          const photos = c.images || [];
          const issueCount = c.issues?.length || 0;

          return (
            <div key={c.id} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
              {/* Card header */}
              <div className="p-3 cursor-pointer" onClick={() => setExpanded(open ? null : c.id)}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="flex items-center gap-1 text-xs font-bold text-blue-700 font-mono tracking-wide">
                    <Hash className="w-3 h-3" />{c.woNumber}
                  </span>
                  <span className="text-xs text-gray-400">{fmtDateShort(c.createdAt)}</span>
                </div>

                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${PRIORITY_STYLE[c.priority]}`}>
                        {c.priority}
                      </span>
                      <span className={`flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${s.bg} ${s.text}`}>
                        {s.icon} {c.status}
                      </span>
                      {issueCount > 1 && (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                          {issueCount} issues
                        </span>
                      )}
                      {photos.length > 0 && (
                        <span className="flex items-center gap-0.5 text-xs font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                          <Camera className="w-3 h-3" /> {photos.length}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-bold text-gray-900 mt-1 truncate">{c.customerName}</p>
                    <p className="text-xs text-gray-500 truncate">{c.issues?.[0]?.serviceNeeded || '—'}</p>
                  </div>
                  {open
                    ? <ChevronUp className="w-4 h-4 text-gray-400 shrink-0 mt-1" />
                    : <ChevronDown className="w-4 h-4 text-gray-400 shrink-0 mt-1" />}
                </div>
                <div className="flex items-center justify-between mt-2 text-xs text-gray-400">
                  <span className="flex items-center gap-1 truncate"><MapPin className="w-3 h-3 shrink-0" />{c.location}</span>
                  {c.assignedTo && c.assignedTo !== 'Unassigned' && (
                    <span className="flex items-center gap-1 shrink-0 ml-2">
                      <User className="w-3 h-3" />{c.assignedTo}
                    </span>
                  )}
                </div>
              </div>

              {/* Expanded detail */}
              {open && (
                <div className="border-t border-gray-100 px-3 pb-3 space-y-3">
                  {/* Meta */}
                  <div className="grid grid-cols-2 gap-2 pt-3">
                    <Detail icon={<Phone className="w-3.5 h-3.5" />}    label="Phone"     value={c.phone} />
                    <Detail icon={<Truck className="w-3.5 h-3.5" />}    label="Truck"     value={c.truckType} />
                    <Detail icon={<User className="w-3.5 h-3.5" />}     label="Assigned"  value={c.assignedTo} />
                    <Detail icon={<Calendar className="w-3.5 h-3.5" />} label="Scheduled" value={c.scheduledAt ? fmtDate(c.scheduledAt) : '—'} />
                  </div>

                  {/* Labor / Miles / Deposit */}
                  <div className="grid grid-cols-3 gap-2">
                    <MetricBox
                      label="Labor Hours"
                      value={c.laborHours ? `${c.laborHours} hrs` : '—'}
                      sub={c.laborHours ? `$${(Number(c.laborHours) * 285).toFixed(2)}` : '@$285/hr'}
                      color="text-blue-700"
                    />
                    <MetricBox
                      label="Miles Driven"
                      value={c.milesDriven ? `${c.milesDriven} mi` : '—'}
                      sub={c.milesDriven ? `$${(Number(c.milesDriven) * 3).toFixed(2)}` : '@$3/mi'}
                      color="text-purple-700"
                    />
                    <MetricBox label="Deposit" value={c.depositFee ? `$${Number(c.depositFee).toFixed(2)}` : '—'} color="text-green-700" />
                  </div>

                  {/* Issues */}
                  <div className="space-y-3">
                    {(c.issues || []).map((issue, idx) => (
                      <div key={idx} className="rounded-xl border border-gray-200 overflow-hidden">
                        <div className="bg-gray-50 px-3 py-1.5">
                          <span className="text-xs font-bold text-gray-600 uppercase tracking-wide">
                            {issueCount > 1 ? `Issue ${idx + 1}` : 'Issue'}
                          </span>
                        </div>
                        <div className="p-3 space-y-2">
                          {issue.serviceType && (
                            <span className="inline-block text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 mb-1">
                              {issue.serviceType}
                            </span>
                          )}
                          <div>
                            <div className="flex items-center gap-1.5 mb-1">
                              <ClipboardList className="w-3.5 h-3.5 text-amber-500" />
                              <span className="text-xs font-semibold text-amber-700">Service Needed</span>
                            </div>
                            <p className="text-xs text-gray-700 leading-relaxed whitespace-pre-wrap">
                              {issue.serviceNeeded || <span className="italic text-gray-400">—</span>}
                            </p>
                          </div>
                          <div className="border-t border-dashed border-gray-200" />
                          <div>
                            <div className="flex items-center gap-1.5 mb-1">
                              <Wrench className="w-3.5 h-3.5 text-green-600" />
                              <span className="text-xs font-semibold text-green-700">Service Performed</span>
                            </div>
                            <p className="text-xs text-gray-700 leading-relaxed whitespace-pre-wrap">
                              {issue.servicePerformed || <span className="italic text-gray-400">Not yet completed</span>}
                            </p>
                          </div>
                          {issue.serviceDeclined && (
                            <>
                              <div className="border-t border-dashed border-gray-200" />
                              <div>
                                <div className="flex items-center gap-1.5 mb-1">
                                  <AlertTriangle className="w-3.5 h-3.5 text-orange-500" />
                                  <span className="text-xs font-semibold text-orange-600">Recommended but Declined</span>
                                </div>
                                <p className="text-xs text-orange-700 leading-relaxed whitespace-pre-wrap">
                                  {issue.serviceDeclined}
                                </p>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Photos */}
                  <div className="rounded-xl border border-gray-200 overflow-hidden">
                    <div className="flex items-center justify-between bg-gray-50 px-3 py-2">
                      <div className="flex items-center gap-1.5">
                        <Camera className="w-4 h-4 text-gray-500" />
                        <span className="text-xs font-bold text-gray-600 uppercase tracking-wide">
                          Photos{photos.length > 0 ? ` (${photos.length})` : ''}
                        </span>
                      </div>
                      <label className={`flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg cursor-pointer ${addingPhotos === c.id ? 'bg-gray-100 text-gray-400' : 'bg-blue-50 text-blue-700'}`}>
                        {addingPhotos === c.id ? <Loader className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
                        {addingPhotos === c.id ? 'Adding…' : 'Add Photo'}
                        <input type="file" accept="image/*" multiple className="hidden" disabled={addingPhotos === c.id}
                          onChange={e => { handleAddPhotos(c.id, e.target.files); e.target.value = ''; }} />
                      </label>
                    </div>
                    <div className="p-3">
                      {photos.length === 0 ? (
                        <p className="text-xs text-gray-400 italic text-center py-2">No photos yet</p>
                      ) : (
                        <div className="grid grid-cols-3 gap-2">
                          {photos.map(img => (
                            <div key={img.id} className="relative aspect-square rounded-lg overflow-hidden bg-gray-100 group">
                              <img src={img.dataUrl} className="w-full h-full object-cover cursor-pointer" onClick={() => setLightbox(img.dataUrl)} alt="" />
                              <div className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/20 transition-colors cursor-pointer" onClick={() => setLightbox(img.dataUrl)}>
                                <ZoomIn className="w-5 h-5 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                              </div>
                              <button className="absolute top-1 right-1 bg-black/60 rounded-full p-0.5 z-10" onClick={e => { e.stopPropagation(); removePhoto(c.id, img.id); }}>
                                <X className="w-3 h-3 text-white" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Audit trail */}
                  <div className="rounded-xl border border-gray-200 overflow-hidden">
                    <div className="flex items-center gap-1.5 bg-gray-50 px-3 py-2">
                      <History className="w-4 h-4 text-gray-500" />
                      <span className="text-xs font-bold text-gray-600 uppercase tracking-wide">Audit Trail</span>
                    </div>
                    <div className="p-3">
                      <div className="relative">
                        <div className="absolute left-[7px] top-2 bottom-2 w-px bg-gray-200" />
                        <div className="space-y-3">
                          {(c.statusHistory || []).map((h, i) => {
                            const st = STATUS_STYLE[h.status] || STATUS_STYLE['Scheduled'];
                            const isLast = i === (c.statusHistory || []).length - 1;
                            return (
                              <div key={i} className="flex items-start gap-3 pl-1">
                                <span className={`w-3.5 h-3.5 rounded-full border-2 border-white shrink-0 mt-0.5 relative z-10 ${isLast ? st.dot : 'bg-gray-300'}`} />
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className={`text-xs font-bold ${isLast ? st.text : 'text-gray-500'}`}>{h.status}</span>
                                    <span className="text-xs text-gray-400 shrink-0">{fmtDateShort(h.changedAt)}</span>
                                  </div>
                                  {h.note && <p className="text-xs text-gray-500 mt-0.5">{h.note}</p>}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Quick status change */}
                  {c.status !== 'Completed' && c.status !== 'Cancelled' && (
                    <div className="flex gap-2 flex-wrap">
                      {c.status === 'Scheduled' && (
                        <QuickBtn color="amber" onClick={() => updateStatus(c.id, 'In Progress', 'Technician dispatched')}>
                          Mark In Progress
                        </QuickBtn>
                      )}
                      {c.status === 'In Progress' && (
                        <QuickBtn color="green" onClick={() => updateStatus(c.id, 'Completed', 'Service completed')}>
                          Mark Completed
                        </QuickBtn>
                      )}
                      <QuickBtn color="gray" onClick={() => updateStatus(c.id, 'Cancelled', '')}>Cancel</QuickBtn>
                    </div>
                  )}

                  {/* Action buttons */}
                  <div className="flex gap-2 pt-1 border-t border-gray-100 flex-wrap">
                    <button className="flex-1 text-xs font-semibold text-blue-700 py-1.5 rounded-lg bg-blue-50 whitespace-nowrap" onClick={() => openEdit(c)}>Edit</button>
                    <button className="flex-1 text-xs font-semibold text-purple-700 py-1.5 rounded-lg bg-purple-50 whitespace-nowrap" onClick={() => setPreviewWO(c)}>Preview WO</button>
                    {onCreateInvoice && (
                      <button className="flex-1 text-xs font-semibold text-green-700 py-1.5 rounded-lg bg-green-50 whitespace-nowrap" onClick={() => onCreateInvoice(c)}>
                        Create Invoice
                      </button>
                    )}
                    <button className="flex-1 text-xs font-semibold text-red-600 py-1.5 rounded-lg bg-red-50 whitespace-nowrap" onClick={() => handleDelete(c.id)}>Delete</button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Work Order Form modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-end" onClick={closeForm}>
          <div className="bg-white w-full rounded-t-2xl max-h-[92vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b border-gray-100 sticky top-0 bg-white z-10">
              <div>
                <h2 className="text-base font-bold text-gray-900">{editing ? 'Edit Work Order' : 'New Work Order'}</h2>
                {editing && <p className="text-xs text-blue-700 font-mono font-bold">{form.woNumber}</p>}
              </div>
              <button onClick={closeForm}><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <div className="p-4 space-y-4">
              <FormField label="Customer Name *" error={errors.customerName}>
                <input className={inp(errors.customerName)} value={form.customerName} onChange={e => field('customerName', e.target.value)} placeholder="Company or person name" />
              </FormField>
              <FormField label="Phone *" error={errors.phone}>
                <input className={inp(errors.phone)} value={form.phone} onChange={e => field('phone', e.target.value)} placeholder="(555) 000-0000" type="tel" />
              </FormField>
              <FormField label="Truck Type">
                <select className={inp()} value={form.truckType} onChange={e => field('truckType', e.target.value)}>
                  {TRUCK_TYPES.map(t => <option key={t}>{t}</option>)}
                </select>
              </FormField>
              <FormField label="Location / Mile Marker *" error={errors.location}>
                <input className={inp(errors.location)} value={form.location} onChange={e => field('location', e.target.value)} placeholder="Address, highway, MM..." />
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Priority">
                  <select className={inp()} value={form.priority} onChange={e => field('priority', e.target.value)}>
                    {PRIORITIES.map(p => <option key={p}>{p}</option>)}
                  </select>
                </FormField>
                <FormField label="Status">
                  <select className={inp()} value={form.status} onChange={e => field('status', e.target.value)}>
                    {STATUSES.map(s => <option key={s}>{s}</option>)}
                  </select>
                </FormField>
              </div>
              <FormField label="Assign Employee">
                <select className={inp()} value={form.assignedTo} onChange={e => field('assignedTo', e.target.value)}>
                  {employees.map(t => <option key={t}>{t}</option>)}
                </select>
              </FormField>
              <FormField label="Scheduled Date / Time">
                <input className={inp()} type="datetime-local" value={form.scheduledAt} onChange={e => field('scheduledAt', e.target.value)} />
              </FormField>

              <div className="grid grid-cols-3 gap-3">
                <FormField label="Labor Hours">
                  <input className={inp()} type="number" min="0" step="0.1" placeholder="0.0" value={form.laborHours} onChange={e => field('laborHours', e.target.value)} />
                  {form.laborHours > 0 && (
                    <p className="text-xs text-blue-700 font-semibold mt-1 text-right">
                      = ${(Number(form.laborHours) * 285).toFixed(2)}
                    </p>
                  )}
                </FormField>
                <FormField label="Miles Driven">
                  <input className={inp()} type="number" min="0" step="1" placeholder="0" value={form.milesDriven} onChange={e => field('milesDriven', e.target.value)} />
                  {form.milesDriven > 0 && (
                    <p className="text-xs text-purple-700 font-semibold mt-1 text-right">
                      = ${(Number(form.milesDriven) * 3).toFixed(2)}
                    </p>
                  )}
                </FormField>
                <FormField label="Deposit ($)">
                  <input className={inp()} type="number" min="0" step="0.01" placeholder="0.00" value={form.depositFee} onChange={e => field('depositFee', e.target.value)} />
                </FormField>
              </div>

              {/* Issues */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-gray-700 uppercase tracking-wide">Issues</span>
                  <button type="button" className="flex items-center gap-1 text-xs font-semibold text-blue-700 bg-blue-50 px-2.5 py-1.5 rounded-lg" onClick={addIssue}>
                    <Plus className="w-3.5 h-3.5" /> Add Issue
                  </button>
                </div>
                {errors.issues && <p className="text-xs text-red-500 mb-2">{errors.issues}</p>}
                <div className="space-y-3">
                  {form.issues.map((issue, idx) => (
                    <div key={idx} className="border border-gray-200 rounded-xl overflow-hidden">
                      <div className="flex items-center justify-between bg-gray-50 px-3 py-2">
                        <span className="text-xs font-bold text-gray-600">{form.issues.length > 1 ? `Issue ${idx + 1}` : 'Issue'}</span>
                        {form.issues.length > 1 && (
                          <button type="button" onClick={() => removeIssue(idx)} className="text-red-400"><X className="w-4 h-4" /></button>
                        )}
                      </div>
                      <div className="p-3 space-y-3">
                        <div>
                          <label className="text-xs font-semibold text-gray-600 mb-1.5 block">Service Type</label>
                          <select className={inp()} value={issue.serviceType || ''} onChange={e => {
                            const val = e.target.value;
                            issueField(idx, 'serviceType', val);
                            if (val && !form.issues[idx].serviceNeeded.trim()) issueField(idx, 'serviceNeeded', val);
                          }}>
                            {SERVICES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                          </select>
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 mb-1.5">
                            <ClipboardList className="w-3.5 h-3.5 text-amber-500" />
                            <label className="text-xs font-semibold text-amber-700">Service Needed</label>
                          </div>
                          <textarea className={`${inp()} resize-none`} rows={2} placeholder="Describe the problem or service required..." value={issue.serviceNeeded} onChange={e => issueField(idx, 'serviceNeeded', e.target.value)} />
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 mb-1.5">
                            <Wrench className="w-3.5 h-3.5 text-green-600" />
                            <label className="text-xs font-semibold text-green-700">Service Performed</label>
                          </div>
                          <textarea className={`${inp()} resize-none`} rows={2} placeholder="Describe what was done..." value={issue.servicePerformed} onChange={e => issueField(idx, 'servicePerformed', e.target.value)} />
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 mb-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-orange-500" />
                            <label className="text-xs font-semibold text-orange-600">Recommended but Declined</label>
                          </div>
                          <textarea className={`${inp()} resize-none`} rows={2} placeholder="Services recommended to the customer that were declined..." value={issue.serviceDeclined || ''} onChange={e => issueField(idx, 'serviceDeclined', e.target.value)} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <button className="w-full bg-blue-700 text-white font-bold py-3 rounded-xl" onClick={handleSave}>
                {editing ? 'Save Changes' : 'Create Work Order'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WO Preview modal */}
      {previewWO && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-end" onClick={() => setPreviewWO(null)}>
          <div className="bg-white w-full rounded-t-2xl max-h-[92vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b border-gray-100 sticky top-0 bg-white z-10">
              <div>
                <p className="text-xs font-bold text-blue-700 font-mono tracking-wide">WO# {previewWO.woNumber}</p>
                <h2 className="text-base font-bold text-gray-900">{previewWO.customerName}</h2>
              </div>
              <button onClick={() => setPreviewWO(null)}><X className="w-5 h-5 text-gray-500" /></button>
            </div>

            <div className="p-4 space-y-4">
              {/* Status & priority */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ${STATUS_STYLE[previewWO.status]?.bg} ${STATUS_STYLE[previewWO.status]?.text}`}>
                  {STATUS_STYLE[previewWO.status]?.icon} {previewWO.status}
                </span>
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${PRIORITY_STYLE[previewWO.priority]}`}>
                  {previewWO.priority} Priority
                </span>
                <span className="text-xs text-gray-400 ml-auto">{fmtDate(previewWO.createdAt)}</span>
              </div>

              {/* Customer info */}
              <div className="bg-gray-50 rounded-xl p-3 space-y-2.5">
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Customer & Job Info</p>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                  <Detail icon={<Phone className="w-3.5 h-3.5" />}    label="Phone"      value={previewWO.phone} />
                  <Detail icon={<Truck className="w-3.5 h-3.5" />}    label="Truck"      value={previewWO.truckType} />
                  <Detail icon={<MapPin className="w-3.5 h-3.5" />}   label="Location"   value={previewWO.location} />
                  <Detail icon={<User className="w-3.5 h-3.5" />}     label="Technician" value={previewWO.assignedTo} />
                  {previewWO.scheduledAt && (
                    <Detail icon={<Calendar className="w-3.5 h-3.5" />} label="Scheduled" value={fmtDate(previewWO.scheduledAt)} />
                  )}
                </div>
              </div>

              {/* Metrics */}
              <div className="grid grid-cols-3 gap-2">
                <MetricBox
                  label="Labor"
                  value={previewWO.laborHours ? `${previewWO.laborHours} hrs` : '—'}
                  sub={previewWO.laborHours ? `$${(Number(previewWO.laborHours) * 285).toFixed(2)}` : '@$285/hr'}
                  color="text-blue-700"
                />
                <MetricBox
                  label="Mileage"
                  value={previewWO.milesDriven ? `${previewWO.milesDriven} mi` : '—'}
                  sub={previewWO.milesDriven ? `$${(Number(previewWO.milesDriven) * 3).toFixed(2)}` : '@$3/mi'}
                  color="text-purple-700"
                />
                <MetricBox
                  label="Deposit"
                  value={previewWO.depositFee ? `$${Number(previewWO.depositFee).toFixed(2)}` : '—'}
                  color="text-green-700"
                />
              </div>

              {/* Services */}
              <div>
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Services</p>
                <div className="space-y-3">
                  {(previewWO.issues || []).map((issue, idx) => (
                    <div key={idx} className="border border-gray-200 rounded-xl overflow-hidden">
                      <div className="bg-gray-50 px-3 py-1.5 flex items-center gap-2">
                        {issue.serviceType
                          ? <span className="text-xs font-bold text-blue-700">{issue.serviceType}</span>
                          : <span className="text-xs font-bold text-gray-500">Issue {idx + 1}</span>
                        }
                      </div>
                      <div className="p-3 space-y-2.5">
                        {issue.serviceNeeded && (
                          <div>
                            <div className="flex items-center gap-1.5 mb-1">
                              <ClipboardList className="w-3.5 h-3.5 text-amber-500" />
                              <span className="text-xs font-semibold text-amber-700">Service Needed</span>
                            </div>
                            <p className="text-xs text-gray-700 leading-relaxed">{issue.serviceNeeded}</p>
                          </div>
                        )}
                        {issue.servicePerformed && (
                          <div>
                            <div className="flex items-center gap-1.5 mb-1">
                              <Wrench className="w-3.5 h-3.5 text-green-600" />
                              <span className="text-xs font-semibold text-green-700">Service Performed</span>
                            </div>
                            <p className="text-xs text-gray-700 leading-relaxed">{issue.servicePerformed}</p>
                          </div>
                        )}
                        {issue.serviceDeclined && (
                          <div>
                            <div className="flex items-center gap-1.5 mb-1">
                              <AlertTriangle className="w-3.5 h-3.5 text-orange-500" />
                              <span className="text-xs font-semibold text-orange-600">Recommended but Declined</span>
                            </div>
                            <p className="text-xs text-orange-700 leading-relaxed">{issue.serviceDeclined}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Status history */}
              <div className="rounded-xl border border-gray-200 overflow-hidden">
                <div className="flex items-center gap-1.5 bg-gray-50 px-3 py-2">
                  <History className="w-4 h-4 text-gray-500" />
                  <span className="text-xs font-bold text-gray-600 uppercase tracking-wide">Status History</span>
                </div>
                <div className="p-3">
                  <div className="relative">
                    <div className="absolute left-[7px] top-2 bottom-2 w-px bg-gray-200" />
                    <div className="space-y-3">
                      {(previewWO.statusHistory || []).map((h, i) => {
                        const st = STATUS_STYLE[h.status] || STATUS_STYLE['Scheduled'];
                        const isLast = i === (previewWO.statusHistory || []).length - 1;
                        return (
                          <div key={i} className="flex items-start gap-3 pl-1">
                            <span className={`w-3.5 h-3.5 rounded-full border-2 border-white shrink-0 mt-0.5 relative z-10 ${isLast ? st.dot : 'bg-gray-300'}`} />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <span className={`text-xs font-bold ${isLast ? st.text : 'text-gray-500'}`}>{h.status}</span>
                                <span className="text-xs text-gray-400 shrink-0">{fmtDateShort(h.changedAt)}</span>
                              </div>
                              {h.note && <p className="text-xs text-gray-500 mt-0.5">{h.note}</p>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Create Invoice from preview */}
              {onCreateInvoice && (
                <button
                  className="w-full bg-green-600 text-white font-bold py-3 rounded-xl text-sm flex items-center justify-center gap-2 active:bg-green-700"
                  onClick={() => { onCreateInvoice(previewWO); setPreviewWO(null); }}
                >
                  <FileText className="w-4 h-4" /> Create Invoice from this Work Order
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Employees modal */}
      {showEmpModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-end" onClick={() => setShowEmpModal(false)}>
          <div className="bg-white w-full rounded-t-2xl max-h-[70vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b border-gray-100 sticky top-0 bg-white">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-700" />
                <h2 className="text-base font-bold text-gray-900">Manage Employees</h2>
              </div>
              <button onClick={() => setShowEmpModal(false)}><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <div className="p-4 space-y-3">
              <div className="flex gap-2">
                <input
                  className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm bg-gray-50 focus:outline-none focus:border-blue-400"
                  placeholder="Employee name"
                  value={newEmpName}
                  onChange={e => setNewEmpName(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addEmployee()}
                />
                <button className="bg-blue-700 text-white text-sm font-semibold px-4 py-2 rounded-lg" onClick={addEmployee}>
                  Add
                </button>
              </div>
              <div className="space-y-2">
                {employees.map(emp => (
                  <div key={emp} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <User className="w-4 h-4 text-gray-400" />
                      <span className="text-sm font-medium text-gray-800">{emp}</span>
                    </div>
                    {emp !== 'Unassigned' && (
                      <button className="text-red-400 hover:text-red-600" onClick={() => removeEmployee(emp)}>
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox */}
      {lightbox && (
        <div className="fixed inset-0 bg-black/90 z-[60] flex items-center justify-center p-4" onClick={() => setLightbox(null)}>
          <button className="absolute top-4 right-4 bg-white/20 rounded-full p-1.5" onClick={() => setLightbox(null)}>
            <X className="w-5 h-5 text-white" />
          </button>
          <img src={lightbox} className="max-w-full max-h-full rounded-xl object-contain shadow-2xl" onClick={e => e.stopPropagation()} alt="" />
        </div>
      )}
    </div>
  );
}

function MetricBox({ label, value, sub, color }) {
  return (
    <div className="bg-gray-50 rounded-xl p-2.5 text-center border border-gray-200">
      <p className={`text-sm font-bold ${color}`}>{value}</p>
      {sub && <p className="text-xs text-gray-500 font-medium">{sub}</p>}
      <p className="text-xs text-gray-400 mt-0.5">{label}</p>
    </div>
  );
}

function Detail({ icon, label, value }) {
  return (
    <div className="flex items-start gap-1.5">
      <span className="text-gray-400 mt-0.5 shrink-0">{icon}</span>
      <div>
        <p className="text-xs text-gray-400">{label}</p>
        <p className="text-xs font-semibold text-gray-700">{value || '—'}</p>
      </div>
    </div>
  );
}

function QuickBtn({ color, onClick, children }) {
  const colors = { amber: 'bg-amber-50 text-amber-700', green: 'bg-green-50 text-green-700', gray: 'bg-gray-100 text-gray-600' };
  return <button className={`text-xs font-semibold px-3 py-1.5 rounded-lg ${colors[color]}`} onClick={onClick}>{children}</button>;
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
