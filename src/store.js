import { db } from './firebase';
import {
  collection, doc, setDoc, getDoc, deleteDoc, getDocs, runTransaction,
} from 'firebase/firestore';

// ── Firestore mutations ────────────────────────────────────────────────────────

export async function saveCallout(c) {
  await setDoc(doc(db, 'callouts', String(c.id)), c);
}
export async function deleteCallout(id) {
  await deleteDoc(doc(db, 'callouts', String(id)));
}

export async function saveInventoryItem(item) {
  await setDoc(doc(db, 'inventory', String(item.id)), item);
}
export async function deleteInventoryItem(id) {
  await deleteDoc(doc(db, 'inventory', String(id)));
}

export async function savePayment(p) {
  await setDoc(doc(db, 'payments', String(p.id)), p);
}
export async function deletePayment(id) {
  await deleteDoc(doc(db, 'payments', String(id)));
}

// ── User profiles ──────────────────────────────────────────────────────────────

export async function getUserProfile(uid) {
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? snap.data() : null;
}

export async function saveUserProfile(uid, data) {
  await setDoc(doc(db, 'users', uid), data, { merge: true });
}

export async function getAllUserProfiles() {
  const snap = await getDocs(collection(db, 'users'));
  return snap.docs.map(d => d.data());
}

export async function publishInvoice(payment) {
  const token = Math.random().toString(36).slice(2) + Date.now().toString(36);
  await setDoc(doc(db, 'publicInvoices', token), {
    ...payment,
    publishedAt: new Date().toISOString(),
  });
  // Store the token back on the payment so we can link to it
  await setDoc(doc(db, 'payments', String(payment.id)), { ...payment, publicToken: token });
  return token;
}

export async function getPublicInvoice(token) {
  const snap = await getDoc(doc(db, 'publicInvoices', token));
  return snap.exists() ? snap.data() : null;
}

// ── Sequential WO numbers ──────────────────────────────────────────────────────

export async function getNextWoNumber() {
  const counterRef = doc(db, 'config', 'woCounter');
  let next;
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(counterRef);
    next = (snap.exists() ? snap.data().value : 3) + 1;
    tx.set(counterRef, { value: next });
  });
  const yy = String(new Date().getFullYear()).slice(-2);
  return `${yy}-${String(next).padStart(4, '0')}`;
}

// ── Seed data ──────────────────────────────────────────────────────────────────

const seedCallouts = [
  {
    id: 1,
    woNumber: '26-0001',
    customerName: 'Big Haul Logistics',
    phone: '(555) 201-4433',
    truckType: 'Semi – 18-Wheeler',
    location: 'I-40 MM 218, Amarillo TX',
    status: 'In Progress',
    priority: 'High',
    assignedTo: 'Jake Torres',
    scheduledAt: '2026-03-30T08:00',
    createdAt: '2026-03-30T07:12',
    laborHours: '2',
    milesDriven: '18',
    depositFee: '200',
    images: [],
    issues: [
      { serviceType: 'Tire Change / Flat Repair', serviceNeeded: 'Blown front tire – replace with 11R22.5', servicePerformed: 'Mounted and inflated new tire, torqued lugs to spec.' },
      { serviceType: 'Brake Line Repair', serviceNeeded: 'Brake line leak on rear axle', servicePerformed: '' },
    ],
    statusHistory: [
      { status: 'Scheduled',   changedAt: '2026-03-30T07:12', note: 'Work order created' },
      { status: 'In Progress', changedAt: '2026-03-30T08:02', note: 'Technician on site' },
    ],
  },
  {
    id: 2,
    woNumber: '26-0002',
    customerName: 'Southwest Freight Co.',
    phone: '(555) 388-9021',
    truckType: 'Box Truck',
    location: 'Hwy 60, Plainview TX',
    status: 'Scheduled',
    priority: 'Medium',
    assignedTo: 'Maria Reyes',
    scheduledAt: '2026-03-30T10:30',
    createdAt: '2026-03-30T08:45',
    laborHours: '',
    milesDriven: '',
    depositFee: '',
    images: [],
    issues: [
      { serviceType: 'Engine Overheating / Coolant', serviceNeeded: 'Engine overheating and coolant loss', servicePerformed: '' },
    ],
    statusHistory: [
      { status: 'Scheduled', changedAt: '2026-03-30T08:45', note: 'Work order created' },
    ],
  },
  {
    id: 3,
    woNumber: '26-0003',
    customerName: 'Lone Star Towing Inc.',
    phone: '(555) 774-5500',
    truckType: 'Flatbed',
    location: 'US-87 S, Canyon TX',
    status: 'Completed',
    priority: 'High',
    assignedTo: 'Jake Torres',
    scheduledAt: '2026-03-29T14:00',
    createdAt: '2026-03-29T13:20',
    laborHours: '4',
    milesDriven: '24',
    depositFee: '500',
    images: [],
    issues: [
      { serviceType: 'Rollover / Recovery Tow', serviceNeeded: 'Towing needed – rollover recovery', servicePerformed: 'Truck uprighted and towed to Amarillo yard. 4 hrs labor.' },
    ],
    statusHistory: [
      { status: 'Scheduled',   changedAt: '2026-03-29T13:20', note: 'Work order created' },
      { status: 'In Progress', changedAt: '2026-03-29T14:05', note: 'En route to scene' },
      { status: 'Completed',   changedAt: '2026-03-29T18:20', note: 'Truck recovered and delivered to yard' },
    ],
  },
];

const seedInventory = [
  { id: 1, partName: 'Semi Truck Tire 11R22.5', partNumber: 'TRE-1122', category: 'Tires', quantity: 8, minStock: 4, unitCost: 380, supplier: 'Goodyear Commercial' },
  { id: 2, partName: 'Engine Coolant – 1 gal', partNumber: 'COO-001', category: 'Fluids', quantity: 24, minStock: 10, unitCost: 18, supplier: 'Prestone Fleet' },
  { id: 3, partName: 'Brake Shoe Set (rear)', partNumber: 'BRK-RS4', category: 'Brakes', quantity: 3, minStock: 5, unitCost: 145, supplier: 'Bendix Heavy Duty' },
  { id: 4, partName: 'Air Filter – Peterbilt 389', partNumber: 'AF-PTB389', category: 'Filters', quantity: 6, minStock: 3, unitCost: 62, supplier: 'Donaldson Co.' },
  { id: 5, partName: 'Serpentine Belt', partNumber: 'BLT-SRB8', category: 'Engine', quantity: 4, minStock: 2, unitCost: 55, supplier: 'Gates Corp' },
  { id: 6, partName: 'Fuel Filter', partNumber: 'FF-D300', category: 'Filters', quantity: 9, minStock: 4, unitCost: 28, supplier: 'Fleetguard' },
  { id: 7, partName: 'Brake Line – 3/16" x 25ft', partNumber: 'BRK-LN25', category: 'Brakes', quantity: 2, minStock: 3, unitCost: 34, supplier: 'Weatherhead' },
  { id: 8, partName: 'LED Headlight Assembly', partNumber: 'LGT-HD7', category: 'Electrical', quantity: 5, minStock: 2, unitCost: 210, supplier: 'Truck-Lite' },
];

const seedPayments = [
  {
    id: 1,
    invoiceNum: 'INV-0041',
    customerName: 'Lone Star Towing Inc.',
    customerEmail: '',
    calloutId: 3,
    lineItems: [
      { description: 'Labor – 4 hrs @ $285/hr', amount: 1140 },
      { description: 'Rollover Tow Fee', amount: 750 },
      { description: 'Mileage – 24 mi @ $3/mi', amount: 72 },
    ],
    status: 'Paid',
    method: 'Credit Card',
    issuedAt: '2026-03-29T17:00',
    paidAt: '2026-03-29T17:18',
  },
  {
    id: 2,
    invoiceNum: 'INV-0042',
    customerName: 'Big Haul Logistics',
    customerEmail: '',
    calloutId: 1,
    lineItems: [
      { description: 'Labor – 2 hrs @ $285/hr', amount: 570 },
      { description: 'Semi Truck Tire 11R22.5 (x1)', amount: 380 },
      { description: 'Brake Line Repair', amount: 195 },
      { description: 'Mileage – 18 mi @ $3/mi', amount: 54 },
    ],
    status: 'Pending',
    method: '',
    issuedAt: '2026-03-30T09:30',
    paidAt: null,
  },
];

export async function seedIfEmpty() {
  const snap = await getDocs(collection(db, 'callouts'));
  if (!snap.empty) return;
  for (const c of seedCallouts) await setDoc(doc(db, 'callouts', String(c.id)), c);
  for (const i of seedInventory) await setDoc(doc(db, 'inventory', String(i.id)), i);
  for (const p of seedPayments) await setDoc(doc(db, 'payments', String(p.id)), p);
  await setDoc(doc(db, 'config', 'woCounter'), { value: 3 });
}

// ── Utilities ──────────────────────────────────────────────────────────────────

export function nextId(list) {
  return list.length > 0 ? Math.max(...list.map(i => i.id)) + 1 : 1;
}

export function fmtCurrency(n) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
}

export function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: 'numeric', minute: '2-digit',
  });
}

export function fmtDateShort(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', {
    month: 'short', day: 'numeric',
    hour: 'numeric', minute: '2-digit',
  });
}
