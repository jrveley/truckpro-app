import { useState, useEffect } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, doc, onSnapshot, getDocs } from 'firebase/firestore';
import { LayoutDashboard, Wrench, Package, DollarSign, Shield, Truck } from 'lucide-react';
import { auth, db } from './firebase';
import { seedIfEmpty, saveUserProfile } from './store';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import Callouts from './components/Callouts';
import Inventory from './components/Inventory';
import Payments from './components/Payments';
import PublicInvoice from './components/PublicInvoice';
import AdminPanel from './components/AdminPanel';
import './App.css';

// Public invoice links bypass auth entirely
const invoiceToken = new URLSearchParams(window.location.search).get('invoice');

const BASE_TABS = [
  { id: 'dashboard', label: 'Home',      icon: LayoutDashboard },
  { id: 'callouts',  label: 'Call Outs', icon: Wrench },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'payments',  label: 'Payments',  icon: DollarSign },
];
const ADMIN_TAB = { id: 'admin', label: 'Admin', icon: Shield };

function LoadingScreen() {
  return (
    <div className="min-h-svh bg-slate-100 flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-12 h-12 bg-blue-700 rounded-xl flex items-center justify-center animate-pulse">
          <Truck className="w-7 h-7 text-white" />
        </div>
        <p className="text-sm text-gray-500 font-medium">Loading…</p>
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser]               = useState(undefined); // undefined = auth not checked yet
  const [userProfile, setUserProfile] = useState(null);
  const [authError, setAuthError]     = useState('');
  const [callouts, setCallouts]       = useState([]);
  const [inventory, setInventory]     = useState([]);
  const [payments, setPayments]       = useState([]);
  const [dataReady, setDataReady]     = useState(false);
  const [tab, setTab]                 = useState('dashboard');
  const [pendingInvoiceCallout, setPendingInvoiceCallout] = useState(null);

  // ── Auth state ────────────────────────────────────────────────────────────────
  useEffect(() => {
    return onAuthStateChanged(auth, u => {
      setUser(u ?? null);
      if (!u) {
        setUserProfile(null);
        setDataReady(false);
      }
    });
  }, []);

  // ── User profile (real-time) — also handles first-login bootstrap ─────────────
  useEffect(() => {
    if (!user) return;

    return onSnapshot(doc(db, 'users', user.uid), async snap => {
      if (!snap.exists()) {
        // First login for this account — create profile.
        // The very first user in the system becomes admin automatically.
        const allSnap = await getDocs(collection(db, 'users'));
        const hasAdmin = allSnap.docs.some(d => d.data().role === 'admin');
        await saveUserProfile(user.uid, {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName || user.email.split('@')[0],
          role: hasAdmin ? 'technician' : 'admin',
          active: true,
          createdAt: new Date().toISOString(),
        });
        return; // onSnapshot fires again once the doc is written
      }

      const profile = snap.data();

      if (!profile.active) {
        // Disabled accounts are signed out immediately (even mid-session)
        setAuthError('Your account has been disabled. Contact your administrator.');
        signOut(auth);
        return;
      }

      setUserProfile(profile);
    });
  }, [user]);

  // ── Firestore data listeners ──────────────────────────────────────────────────
  useEffect(() => {
    if (!user) return;
    setDataReady(false);

    const loaded = { c: false, i: false, p: false };
    const check = () => { if (loaded.c && loaded.i && loaded.p) setDataReady(true); };

    const unsubs = [
      onSnapshot(collection(db, 'callouts'), snap => {
        setCallouts(snap.docs.map(d => d.data()));
        loaded.c = true; check();
      }),
      onSnapshot(collection(db, 'inventory'), snap => {
        setInventory(snap.docs.map(d => d.data()));
        loaded.i = true; check();
      }),
      onSnapshot(collection(db, 'payments'), snap => {
        setPayments(snap.docs.map(d => d.data()));
        loaded.p = true; check();
      }),
    ];

    seedIfEmpty();
    return () => unsubs.forEach(u => u());
  }, [user]);

  // ── Routing ───────────────────────────────────────────────────────────────────
  if (invoiceToken) return <PublicInvoice token={invoiceToken} />;
  if (user === undefined) return <LoadingScreen />;
  if (!user) return <Login initialError={authError} />;
  if (!userProfile || !dataReady) return <LoadingScreen />;

  const isAdmin = userProfile.role === 'admin';
  const TABS = isAdmin ? [...BASE_TABS, ADMIN_TAB] : BASE_TABS;

  return (
    <div className="flex flex-col min-h-svh bg-slate-100 max-w-lg mx-auto relative">
      <div className="flex-1 overflow-y-auto pb-20">
        {tab === 'dashboard' && (
          <Dashboard
            callouts={callouts}
            inventory={inventory}
            payments={payments}
            onNav={setTab}
            onLogout={() => signOut(auth)}
            userProfile={userProfile}
          />
        )}
        {tab === 'callouts'  && (
          <Callouts
            callouts={callouts}
            onCreateInvoice={c => { setPendingInvoiceCallout(c); setTab('payments'); }}
          />
        )}
        {tab === 'inventory' && <Inventory inventory={inventory} />}
        {tab === 'payments'  && (
          <Payments
            payments={payments}
            callouts={callouts}
            pendingInvoiceCallout={pendingInvoiceCallout}
            onClearPendingInvoice={() => setPendingInvoiceCallout(null)}
          />
        )}
        {tab === 'admin' && isAdmin && <AdminPanel currentUser={user} />}
      </div>

      {/* Bottom nav */}
      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-lg bg-white border-t border-gray-200 z-40">
        <div className="flex">
          {TABS.map(({ id, label, icon: Icon }, idx) => {
            const active = tab === id;
            return (
              <button
                key={id}
                className={`flex-1 flex flex-col items-center justify-center py-2.5 gap-0.5 transition-colors relative ${
                  active ? 'text-blue-700' : 'text-gray-400'
                }`}
                onClick={() => setTab(id)}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.5]' : 'stroke-2'}`} />
                <span className={`text-[10px] font-semibold ${active ? 'text-blue-700' : 'text-gray-400'}`}>
                  {label}
                </span>
                {active && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-700" />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
