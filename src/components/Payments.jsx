import { useState } from 'react';
import {
  Plus, X, CheckCircle, Clock, ChevronDown, ChevronUp,
  Mail, Send, Copy, ExternalLink, MessageSquare,
} from 'lucide-react';
import { savePayment, deletePayment, publishInvoice, nextId, fmtCurrency, fmtDate } from '../store';

const METHODS = ['Credit Card', 'Debit Card', 'Check', 'Cash', 'ACH / Bank Transfer', 'Net-30'];

const STATUS_STYLE = {
  Paid:    { bg: 'bg-green-100', text: 'text-green-700', icon: <CheckCircle className="w-3.5 h-3.5" /> },
  Pending: { bg: 'bg-amber-100', text: 'text-amber-700', icon: <Clock className="w-3.5 h-3.5" /> },
  Overdue: { bg: 'bg-red-100',   text: 'text-red-700',   icon: <Clock className="w-3.5 h-3.5" /> },
  Void:    { bg: 'bg-gray-100',  text: 'text-gray-500',  icon: <X className="w-3.5 h-3.5" /> },
};

const EMPTY_LINE = { description: '', amount: '' };
const EMPTY_FORM = {
  customerName: '',
  customerEmail: '',
  customerPhone: '',
  paymentLink: '',
  calloutId: '',
  lineItems: [{ ...EMPTY_LINE }],
  status: 'Pending',
  method: '',
};

function lineTotal(p) { return p.lineItems.reduce((s, l) => s + Number(l.amount), 0); }

function buildMailto(p) {
  const total = lineTotal(p);
  const lines = p.lineItems
    .map(l => `  - ${l.description}: ${fmtCurrency(l.amount)}`)
    .join('\n');
  const body = encodeURIComponent(
    `Hello ${p.customerName},\n\nPlease find your invoice details below.\n\nInvoice #: ${p.invoiceNum}\nDate: ${fmtDate(p.issuedAt)}\n\nLINE ITEMS:\n${lines}\n\nTOTAL DUE: ${fmtCurrency(total)}\n\n${p.status === 'Paid' ? `Payment received ${fmtDate(p.paidAt)} via ${p.method}. Thank you!` : 'Payment is due upon receipt. Thank you for your business!'}\n\n— TruckPro Dispatch`
  );
  const subject = encodeURIComponent(`Invoice ${p.invoiceNum} – TruckPro Dispatch`);
  return `mailto:${p.customerEmail || ''}?subject=${subject}&body=${body}`;
}

export default function Payments({ payments, callouts }) {
  const [filter, setFilter]       = useState('All');
  const [showForm, setShowForm]   = useState(false);
  const [form, setForm]           = useState(EMPTY_FORM);
  const [editing, setEditing]     = useState(null);
  const [expanded, setExpanded]   = useState(null);
  const [errors, setErrors]       = useState({});
  const [markingPaid, setMarkingPaid] = useState(null);
  const [payMethod, setPayMethod] = useState('');
  const [shareModal, setShareModal] = useState(null); // { url }
  const [sending, setSending] = useState(null); // invoiceId being published

  const filters = ['All', 'Pending', 'Paid', 'Overdue', 'Void'];
  const visible = filter === 'All' ? payments : payments.filter(p => p.status === filter);
  const sorted  = [...visible].sort((a, b) => new Date(b.issuedAt) - new Date(a.issuedAt));

  const totalPaid    = payments.filter(p => p.status === 'Paid').reduce((s, p) => s + lineTotal(p), 0);
  const totalPending = payments.filter(p => p.status === 'Pending' || p.status === 'Overdue').reduce((s, p) => s + lineTotal(p), 0);

  function validate(f) {
    const e = {};
    if (!f.customerName.trim()) e.customerName = 'Required';
    if (f.lineItems.some(l => !l.description.trim())) e.lineItems = 'All line items need a description';
    if (f.lineItems.some(l => isNaN(Number(l.amount)) || Number(l.amount) <= 0)) e.amounts = 'All amounts must be > 0';
    return e;
  }

  function openAdd() {
    setForm({ ...EMPTY_FORM, lineItems: [{ ...EMPTY_LINE }] });
    setEditing(null); setErrors({}); setShowForm(true);
  }
  function openEdit(p) {
    setForm({
      customerName:  p.customerName,
      customerEmail: p.customerEmail || '',
      customerPhone: p.customerPhone || '',
      paymentLink:   p.paymentLink || '',
      calloutId:     p.calloutId || '',
      lineItems:     p.lineItems.map(l => ({ ...l })),
      status:        p.status,
      method:        p.method || '',
    });
    setEditing(p.id); setErrors({}); setShowForm(true);
  }

  async function handleSend(p) {
    setSending(p.id);
    try {
      const token = await publishInvoice(p);
      const url = `${window.location.origin}${window.location.pathname}?invoice=${token}`;
      setShareModal({ url, email: p.customerEmail, phone: p.customerPhone, invoiceNum: p.invoiceNum });
    } finally {
      setSending(null);
    }
  }

  async function handleSave() {
    const e = validate(form);
    if (Object.keys(e).length) { setErrors(e); return; }
    const now   = new Date().toISOString();
    const items = form.lineItems.map(l => ({ description: l.description, amount: Number(l.amount) }));
    if (editing !== null) {
      const existing = payments.find(p => p.id === editing);
      await savePayment({
        ...existing,
        customerName:  form.customerName,
        customerEmail: form.customerEmail,
        customerPhone: form.customerPhone,
        paymentLink:   form.paymentLink,
        calloutId:     form.calloutId || null,
        lineItems:     items,
        status:        form.status,
        method:        form.method,
      });
    } else {
      const num = nextId(payments);
      await savePayment({
        id:            num,
        invoiceNum:    `INV-${String(num + 41).padStart(4, '0')}`,
        customerName:  form.customerName,
        customerEmail: form.customerEmail,
        customerPhone: form.customerPhone,
        paymentLink:   form.paymentLink,
        calloutId:     form.calloutId || null,
        lineItems:     items,
        status:        'Pending',
        method:        '',
        issuedAt:      now,
        paidAt:        null,
      });
    }
    setShowForm(false);
  }

  async function handleMarkPaid(id) {
    if (!payMethod) return;
    const p = payments.find(p => p.id === id);
    await savePayment({ ...p, status: 'Paid', method: payMethod, paidAt: new Date().toISOString() });
    setMarkingPaid(null);
    setPayMethod('');
  }

  async function handleVoid(id) {
    const p = payments.find(p => p.id === id);
    await savePayment({ ...p, status: 'Void' });
  }

  async function handleDelete(id) {
    await deletePayment(id);
    if (expanded === id) setExpanded(null);
  }

  function addLine() { setForm(f => ({ ...f, lineItems: [...f.lineItems, { ...EMPTY_LINE }] })); }
  function removeLine(i) { setForm(f => ({ ...f, lineItems: f.lineItems.filter((_, idx) => idx !== i) })); }
  function lineField(i, key, value) {
    setForm(f => {
      const items = [...f.lineItems];
      items[i] = { ...items[i], [key]: value };
      return { ...f, lineItems: items };
    });
  }

  return (
    <div className="p-4 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-gray-900">Payments</h1>
        <button
          className="flex items-center gap-1.5 bg-blue-700 text-white text-sm font-semibold px-3 py-2 rounded-xl"
          onClick={openAdd}
        >
          <Plus className="w-4 h-4" /> Invoice
        </button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white rounded-xl p-3 shadow-sm border border-gray-100">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-7 h-7 bg-green-50 rounded-lg flex items-center justify-center">
              <CheckCircle className="w-4 h-4 text-green-600" />
            </div>
            <span className="text-xs text-gray-500 font-medium">Collected</span>
          </div>
          <p className="text-xl font-bold text-gray-900">{fmtCurrency(totalPaid)}</p>
        </div>
        <div className="bg-white rounded-xl p-3 shadow-sm border border-gray-100">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-7 h-7 bg-amber-50 rounded-lg flex items-center justify-center">
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
            <span className="text-xs text-gray-500 font-medium">Outstanding</span>
          </div>
          <p className="text-xl font-bold text-gray-900">{fmtCurrency(totalPending)}</p>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {filters.map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`text-xs font-semibold px-3 py-1.5 rounded-full whitespace-nowrap ${
              filter === f ? 'bg-blue-700 text-white' : 'bg-white text-gray-600 border border-gray-200'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Invoice list */}
      <div className="space-y-3">
        {sorted.length === 0 && <p className="text-center text-gray-400 text-sm py-10">No invoices found.</p>}
        {sorted.map(p => {
          const s     = STATUS_STYLE[p.status] || STATUS_STYLE['Pending'];
          const total = lineTotal(p);
          const open  = expanded === p.id;
          return (
            <div key={p.id} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="p-3 cursor-pointer" onClick={() => setExpanded(open ? null : p.id)}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-mono font-semibold text-gray-500">{p.invoiceNum}</span>
                      <span className={`flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${s.bg} ${s.text}`}>
                        {s.icon} {p.status}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-gray-900 mt-1">{p.customerName}</p>
                    {(p.customerEmail || p.customerPhone) && (
                      <p className="text-xs text-gray-400 mt-0.5">
                        {[p.customerEmail, p.customerPhone].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    <p className="text-xs text-gray-400 mt-0.5">Issued: {fmtDate(p.issuedAt)}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-lg font-bold text-gray-900">{fmtCurrency(total)}</p>
                    {open ? <ChevronUp className="w-4 h-4 text-gray-400 ml-auto" /> : <ChevronDown className="w-4 h-4 text-gray-400 ml-auto" />}
                  </div>
                </div>
              </div>

              {open && (
                <div className="border-t border-gray-100 px-3 pb-3 space-y-3">
                  {/* Line items */}
                  <div className="pt-3 space-y-1.5">
                    {p.lineItems.map((l, i) => (
                      <div key={i} className="flex justify-between text-xs text-gray-600">
                        <span>{l.description}</span>
                        <span className="font-semibold">{fmtCurrency(l.amount)}</span>
                      </div>
                    ))}
                    <div className="flex justify-between text-sm font-bold text-gray-900 border-t border-gray-100 pt-1.5 mt-1.5">
                      <span>Total</span>
                      <span>{fmtCurrency(total)}</span>
                    </div>
                  </div>

                  {p.status === 'Paid' && (
                    <div className="flex items-center gap-2 text-xs text-green-700 bg-green-50 rounded-lg p-2">
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Paid {fmtDate(p.paidAt)} via {p.method}</span>
                    </div>
                  )}

                  {/* Payment link */}
                  {p.paymentLink && p.status !== 'Paid' && p.status !== 'Void' && (
                    <a
                      href={p.paymentLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 w-full bg-green-600 text-white font-bold py-3 rounded-xl text-sm"
                    >
                      <ExternalLink className="w-4 h-4" /> Pay {fmtCurrency(total)} Now
                    </a>
                  )}

                  {/* Mark paid inline */}
                  {(p.status === 'Pending' || p.status === 'Overdue') && (
                    markingPaid === p.id ? (
                      <div className="space-y-2">
                        <select
                          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-gray-50"
                          value={payMethod}
                          onChange={e => setPayMethod(e.target.value)}
                        >
                          <option value="">Select payment method...</option>
                          {METHODS.map(m => <option key={m}>{m}</option>)}
                        </select>
                        <div className="flex gap-2">
                          <button
                            className="flex-1 bg-green-600 text-white text-xs font-bold py-2 rounded-lg"
                            onClick={() => handleMarkPaid(p.id)}
                          >
                            Confirm Payment
                          </button>
                          <button className="text-xs text-gray-500 px-3" onClick={() => setMarkingPaid(null)}>
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        className="w-full bg-green-600 text-white text-xs font-bold py-2.5 rounded-lg"
                        onClick={() => { setMarkingPaid(p.id); setPayMethod(''); }}
                      >
                        Mark as Paid
                      </button>
                    )
                  )}

                  {/* Send Invoice */}
                  <button
                    className={`w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold ${sending === p.id ? 'bg-gray-100 text-gray-400' : 'bg-blue-700 text-white active:bg-blue-800'}`}
                    onClick={() => handleSend(p)}
                    disabled={sending === p.id}
                  >
                    <Send className="w-4 h-4" />
                    {sending === p.id ? 'Generating link…' : p.publicToken ? 'Resend Invoice' : 'Send Invoice to Customer'}
                  </button>

                  {/* Action buttons */}
                  <div className="flex gap-2 pt-1 border-t border-gray-100 flex-wrap">
                    <button className="flex-1 text-xs font-semibold text-blue-700 py-1.5 rounded-lg bg-blue-50" onClick={() => openEdit(p)}>
                      Edit
                    </button>
                    {p.customerEmail && (
                      <a
                        href={buildMailto(p)}
                        className="flex-1 flex items-center justify-center gap-1 text-xs font-semibold text-purple-700 py-1.5 rounded-lg bg-purple-50"
                      >
                        <Mail className="w-3.5 h-3.5" /> Email
                      </a>
                    )}
                    {p.status !== 'Void' && p.status !== 'Paid' && (
                      <button className="flex-1 text-xs font-semibold text-gray-600 py-1.5 rounded-lg bg-gray-100" onClick={() => handleVoid(p.id)}>
                        Void
                      </button>
                    )}
                    <button className="flex-1 text-xs font-semibold text-red-600 py-1.5 rounded-lg bg-red-50" onClick={() => handleDelete(p.id)}>
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Modal form */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-end" onClick={() => setShowForm(false)}>
          <div className="bg-white w-full rounded-t-2xl max-h-[92vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b border-gray-100 sticky top-0 bg-white">
              <h2 className="text-base font-bold text-gray-900">{editing ? 'Edit Invoice' : 'New Invoice'}</h2>
              <button onClick={() => setShowForm(false)}><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <div className="p-4 space-y-3">
              <FormField label="Customer Name *" error={errors.customerName}>
                <input className={inp(errors.customerName)} value={form.customerName} onChange={e => setForm(f => ({ ...f, customerName: e.target.value }))} placeholder="Company or person name" />
              </FormField>

              <div className="grid grid-cols-2 gap-3">
                <FormField label="Customer Email">
                  <input className={inp()} type="email" value={form.customerEmail} onChange={e => setForm(f => ({ ...f, customerEmail: e.target.value }))} placeholder="customer@example.com" />
                </FormField>
                <FormField label="Customer Phone">
                  <input className={inp()} type="tel" value={form.customerPhone} onChange={e => setForm(f => ({ ...f, customerPhone: e.target.value }))} placeholder="(555) 000-0000" />
                </FormField>
              </div>

              <FormField label="Payment Link (Stripe, PayPal, Square, etc.)">
                <input className={inp()} type="url" value={form.paymentLink} onChange={e => setForm(f => ({ ...f, paymentLink: e.target.value }))} placeholder="https://buy.stripe.com/..." />
              </FormField>

              <FormField label="Link to Callout (optional)">
                <select className={inp()} value={form.calloutId} onChange={e => {
                  const id = e.target.value;
                  const c  = callouts.find(c => String(c.id) === id);
                  setForm(f => ({ ...f, calloutId: id, customerName: c ? c.customerName : f.customerName }));
                }}>
                  <option value="">— None —</option>
                  {callouts.map(c => <option key={c.id} value={c.id}>#{c.id} – {c.customerName}</option>)}
                </select>
              </FormField>

              {/* Line items */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-gray-600">Line Items *</label>
                  <button className="text-xs text-blue-700 font-semibold" onClick={addLine}>+ Add Line</button>
                </div>
                {errors.lineItems && <p className="text-xs text-red-500 mb-1">{errors.lineItems}</p>}
                {errors.amounts   && <p className="text-xs text-red-500 mb-1">{errors.amounts}</p>}
                <div className="space-y-2">
                  {form.lineItems.map((l, i) => (
                    <div key={i} className="flex gap-2 items-start">
                      <input
                        className="flex-1 border border-gray-200 rounded-lg px-2 py-2 text-sm bg-gray-50 focus:outline-none focus:border-blue-400"
                        placeholder="Description"
                        value={l.description}
                        onChange={e => lineField(i, 'description', e.target.value)}
                      />
                      <input
                        className="w-24 border border-gray-200 rounded-lg px-2 py-2 text-sm bg-gray-50 text-right focus:outline-none focus:border-blue-400"
                        placeholder="$0.00"
                        type="number"
                        min="0"
                        step="0.01"
                        value={l.amount}
                        onChange={e => lineField(i, 'amount', e.target.value)}
                      />
                      {form.lineItems.length > 1 && (
                        <button onClick={() => removeLine(i)} className="mt-1.5">
                          <X className="w-4 h-4 text-gray-400" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <div className="flex justify-end mt-2 text-sm font-bold text-gray-700">
                  Total: {fmtCurrency(form.lineItems.reduce((s, l) => s + (Number(l.amount) || 0), 0))}
                </div>
              </div>

              {editing && (
                <FormField label="Status">
                  <select className={inp()} value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                    {['Pending', 'Paid', 'Overdue', 'Void'].map(s => <option key={s}>{s}</option>)}
                  </select>
                </FormField>
              )}

              <button className="w-full bg-blue-700 text-white font-bold py-3 rounded-xl mt-2" onClick={handleSave}>
                {editing ? 'Save Changes' : 'Create Invoice'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Share / Send modal */}
      {shareModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-end" onClick={() => setShareModal(null)}>
          <div className="bg-white w-full rounded-t-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <Send className="w-5 h-5 text-blue-700" />
                <h2 className="text-base font-bold text-gray-900">Invoice Ready to Send</h2>
              </div>
              <button onClick={() => setShareModal(null)}><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <div className="p-4 space-y-4">
              <p className="text-sm text-gray-600">
                Share this link with <span className="font-semibold">{shareModal.invoiceNum}</span>. The customer can view and pay the invoice without logging in.
              </p>

              {/* URL copy box */}
              <div className="flex gap-2">
                <input
                  className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-xs bg-gray-50 text-gray-700 font-mono"
                  value={shareModal.url}
                  readOnly
                  onFocus={e => e.target.select()}
                />
                <button
                  className="flex items-center gap-1 bg-gray-100 text-gray-700 text-xs font-semibold px-3 py-2 rounded-lg shrink-0"
                  onClick={() => { navigator.clipboard.writeText(shareModal.url); }}
                >
                  <Copy className="w-3.5 h-3.5" /> Copy
                </button>
              </div>

              {/* Email + Text buttons */}
              <div className="grid grid-cols-2 gap-2">
                {shareModal.email ? (
                  <a
                    href={`mailto:${shareModal.email}?subject=${encodeURIComponent(`Your Invoice ${shareModal.invoiceNum} – TruckPro Dispatch`)}&body=${encodeURIComponent(`Hi,\n\nPlease click the link below to view and pay your invoice:\n\n${shareModal.url}\n\nThank you!\n— TruckPro Dispatch`)}`}
                    className="flex items-center justify-center gap-2 bg-blue-700 text-white font-bold py-3 rounded-xl text-sm"
                  >
                    <Mail className="w-4 h-4" /> Email
                  </a>
                ) : (
                  <div className="flex items-center justify-center gap-2 bg-gray-100 text-gray-400 font-semibold py-3 rounded-xl text-sm">
                    <Mail className="w-4 h-4" /> No Email
                  </div>
                )}

                {shareModal.phone ? (
                  <a
                    href={`sms:${shareModal.phone}?body=${encodeURIComponent(`Hi! Here is your invoice ${shareModal.invoiceNum} from TruckPro Dispatch. View and pay here: ${shareModal.url}`)}`}
                    className="flex items-center justify-center gap-2 bg-green-600 text-white font-bold py-3 rounded-xl text-sm"
                  >
                    <MessageSquare className="w-4 h-4" /> Text
                  </a>
                ) : (
                  <div className="flex items-center justify-center gap-2 bg-gray-100 text-gray-400 font-semibold py-3 rounded-xl text-sm">
                    <MessageSquare className="w-4 h-4" /> No Phone
                  </div>
                )}
              </div>

              <a
                href={shareModal.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 w-full border border-gray-200 text-gray-700 font-semibold py-3 rounded-xl text-sm"
              >
                <ExternalLink className="w-4 h-4" /> Preview Invoice
              </a>
            </div>
          </div>
        </div>
      )}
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
