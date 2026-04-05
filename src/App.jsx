import { useState, useEffect } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, onSnapshot } from 'firebase/firestore';
import { LayoutDashboard, Wrench, Package, DollarSign, Truck } from 'lucide-react';
import { auth, db } from './firebase';
import { seedIfEmpty } from './store';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import Callouts from './components/Callouts';
import Inventory from './components/Inventory';
import Payments from './components/Payments';
import PublicInvoice from './components/PublicInvoice';
import './App.css';

// Check for public invoice link before anything else
const invoiceToken = new URLSearchParams(window.location.search).get('invoice');

const TABS = [
  { id: 'dashboard', label: 'Home',      icon: LayoutDashboard },
  { id: 'callouts',  label: 'Call Outs', icon: Wrench },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'payments',  label: 'Payments',  icon: DollarSign },
];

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
  const [user, setUser]           = useState(undefined); // undefined = checking auth
  const [callouts, setCallouts]   = useState([]);
  const [inventory, setInventory] = useState([]);
  const [payments, setPayments]   = useState([]);
  const [dataReady, setDataReady] = useState(false);
  const [tab, setTab]             = useState('dashboard');

  // Auth listener
  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (!u) setDataReady(false);
    });
  }, []);

  // Firestore listeners (only when signed in)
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

  // Public invoice — no auth needed
  if (invoiceToken) return <PublicInvoice token={invoiceToken} />;

  if (user === undefined || (user && !dataReady)) return <LoadingScreen />;
  if (!user) return <Login />;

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
          />
        )}
        {tab === 'callouts'  && <Callouts  callouts={callouts} />}
        {tab === 'inventory' && <Inventory inventory={inventory} />}
        {tab === 'payments'  && <Payments  payments={payments} callouts={callouts} />}
      </div>

      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-lg bg-white border-t border-gray-200 z-40 safe-area-pb">
        <div className="flex">
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                className={`flex-1 flex flex-col items-center justify-center py-2.5 gap-0.5 transition-colors ${
                  active ? 'text-blue-700' : 'text-gray-400'
                }`}
                onClick={() => setTab(id)}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.5]' : 'stroke-2'}`} />
                <span className={`text-[10px] font-semibold ${active ? 'text-blue-700' : 'text-gray-400'}`}>
                  {label}
                </span>
                {active && (
                  <span
                    className="absolute bottom-0 h-0.5 bg-blue-700"
                    style={{
                      width: `${100 / TABS.length}%`,
                      left: `${(TABS.findIndex(t => t.id === id)) * (100 / TABS.length)}%`,
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
