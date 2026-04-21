import { useState, useEffect } from 'react';
import { Truck, CheckCircle, Clock, ExternalLink, AlertCircle, ClipboardList, Wrench, AlertTriangle } from 'lucide-react';
import { getPublicInvoice } from '../store';
import { fmtCurrency, fmtDate } from '../store';

export default function PublicInvoice({ token }) {
  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    getPublicInvoice(token).then(data => {
      if (data) setInvoice(data);
      else setNotFound(true);
      setLoading(false);
    });
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-svh bg-slate-100 flex items-center justify-center">
        <div className="w-10 h-10 bg-blue-700 rounded-xl flex items-center justify-center animate-pulse">
          <Truck className="w-6 h-6 text-white" />
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="min-h-svh bg-slate-100 flex items-center justify-center p-6">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-3" />
          <p className="text-gray-700 font-semibold">Invoice not found</p>
          <p className="text-sm text-gray-400 mt-1">This link may be invalid or expired.</p>
        </div>
      </div>
    );
  }

  const total = invoice.lineItems.reduce((s, l) => s + Number(l.amount), 0);
  const isPaid = invoice.status === 'Paid';

  return (
    <div className="min-h-svh bg-slate-100 flex flex-col items-center py-8 px-4">
      <div className="w-full max-w-md space-y-4">

        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-700 rounded-xl flex items-center justify-center shrink-0">
            <Truck className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-base font-bold text-gray-900 leading-tight">TruckPro Dispatch</h1>
            <p className="text-xs text-gray-500">Mobile Repair &amp; Towing</p>
          </div>
        </div>

        {/* Invoice card */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          {/* Status banner */}
          {isPaid ? (
            <div className="bg-green-600 px-4 py-2.5 flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-white" />
              <span className="text-sm font-bold text-white">Paid — Thank you!</span>
            </div>
          ) : (
            <div className="bg-amber-500 px-4 py-2.5 flex items-center gap-2">
              <Clock className="w-4 h-4 text-white" />
              <span className="text-sm font-bold text-white">Payment Due</span>
            </div>
          )}

          <div className="p-5 space-y-5">
            {/* Invoice meta */}
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs text-gray-400 font-medium">Invoice</p>
                <p className="text-lg font-bold text-gray-900 font-mono">{invoice.invoiceNum}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-400 font-medium">Date</p>
                <p className="text-sm font-semibold text-gray-700">{fmtDate(invoice.issuedAt)}</p>
              </div>
            </div>

            <div>
              <p className="text-xs text-gray-400 font-medium mb-0.5">Bill To</p>
              <p className="text-sm font-bold text-gray-900">{invoice.customerName}</p>
            </div>

            {/* Line items */}
            <div>
              <div className="border-t border-gray-100 pt-4 space-y-2">
                {invoice.lineItems.map((l, i) => (
                  <div key={i} className="flex justify-between text-sm text-gray-600">
                    <span className="flex-1 pr-4">{l.description}</span>
                    <span className="font-semibold shrink-0">{fmtCurrency(l.amount)}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between text-base font-bold text-gray-900 border-t border-gray-200 pt-3 mt-3">
                <span>Total Due</span>
                <span>{fmtCurrency(total)}</span>
              </div>
            </div>

            {/* Work order notes */}
            {invoice.woNotes && invoice.woNotes.length > 0 && (
              <div className="border-t border-gray-100 pt-4 space-y-3">
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Work Order Notes</p>
                {invoice.woNotes.map((n, i) => (
                  <div key={i} className="space-y-2">
                    {n.serviceType && (
                      <span className="inline-block text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                        {n.serviceType}
                      </span>
                    )}
                    {n.serviceNeeded && (
                      <div className="flex items-start gap-2">
                        <ClipboardList className="w-3.5 h-3.5 text-amber-500 mt-0.5 shrink-0" />
                        <div>
                          <p className="text-xs font-semibold text-amber-700">Service Needed</p>
                          <p className="text-xs text-gray-600 mt-0.5">{n.serviceNeeded}</p>
                        </div>
                      </div>
                    )}
                    {n.servicePerformed && (
                      <div className="flex items-start gap-2">
                        <Wrench className="w-3.5 h-3.5 text-green-600 mt-0.5 shrink-0" />
                        <div>
                          <p className="text-xs font-semibold text-green-700">Service Performed</p>
                          <p className="text-xs text-gray-600 mt-0.5">{n.servicePerformed}</p>
                        </div>
                      </div>
                    )}
                    {n.serviceDeclined && (
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 text-orange-500 mt-0.5 shrink-0" />
                        <div>
                          <p className="text-xs font-semibold text-orange-600">Recommended but Declined</p>
                          <p className="text-xs text-orange-700 mt-0.5">{n.serviceDeclined}</p>
                        </div>
                      </div>
                    )}
                    {i < invoice.woNotes.length - 1 && <div className="border-t border-dashed border-gray-100" />}
                  </div>
                ))}
              </div>
            )}

            {/* Paid info */}
            {isPaid && (
              <div className="bg-green-50 rounded-xl p-3 text-xs text-green-700 font-medium">
                Payment received {fmtDate(invoice.paidAt)}{invoice.method ? ` via ${invoice.method}` : ''}.
              </div>
            )}

            {/* Pay Now button */}
            {!isPaid && invoice.paymentLink && (
              <a
                href={invoice.paymentLink}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 w-full bg-blue-700 text-white font-bold py-4 rounded-xl text-base active:bg-blue-800"
              >
                Pay {fmtCurrency(total)} Now
                <ExternalLink className="w-4 h-4" />
              </a>
            )}

            {!isPaid && !invoice.paymentLink && (
              <div className="text-center text-sm text-gray-400 py-2">
                Contact us to arrange payment.
              </div>
            )}
          </div>
        </div>

        <p className="text-center text-xs text-gray-400">
          Questions? Reply to your invoice email or call us directly.
        </p>
      </div>
    </div>
  );
}
