import { useState, useEffect } from 'react';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signOut as secondarySignOut, sendPasswordResetEmail } from 'firebase/auth';
import { collection, onSnapshot } from 'firebase/firestore';
import { Shield, UserPlus, X, ChevronDown, Mail } from 'lucide-react';
import { auth, db, firebaseConfig } from '../firebase';
import { saveUserProfile } from '../store';

function initials(name, email) {
  if (name && name.trim()) {
    return name.trim().split(/\s+/).map(w => w[0]).join('').toUpperCase().slice(0, 2);
  }
  return (email || '?').slice(0, 2).toUpperCase();
}

export default function AdminPanel({ currentUser }) {
  const [users, setUsers]         = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName]     = useState('');
  const [newEmail, setNewEmail]   = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole]     = useState('technician');
  const [creating, setCreating]   = useState(false);
  const [error, setError]         = useState('');
  const [success, setSuccess]     = useState('');

  // Real-time user list
  useEffect(() => {
    return onSnapshot(collection(db, 'users'), snap => {
      setUsers(
        snap.docs
          .map(d => d.data())
          .sort((a, b) => (a.displayName || a.email).localeCompare(b.displayName || b.email))
      );
    });
  }, []);

  async function handleCreateUser(e) {
    e.preventDefault();
    setCreating(true);
    setError('');
    setSuccess('');
    try {
      // Secondary Firebase app so current admin stays signed in
      const secondaryApp = initializeApp(firebaseConfig, 'admin-create-' + Date.now());
      const secondaryAuth = getAuth(secondaryApp);
      const cred = await createUserWithEmailAndPassword(secondaryAuth, newEmail, newPassword);
      await secondarySignOut(secondaryAuth);
      await deleteApp(secondaryApp);

      await saveUserProfile(cred.user.uid, {
        uid: cred.user.uid,
        email: newEmail,
        displayName: newName.trim(),
        role: newRole,
        active: true,
        createdAt: new Date().toISOString(),
      });

      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewRole('technician');
      setShowCreate(false);
      flash(setSuccess, `Account created for ${newEmail}`);
    } catch (err) {
      const MAP = {
        'auth/email-already-in-use': 'That email is already registered.',
        'auth/invalid-email':        'Please enter a valid email address.',
        'auth/weak-password':        'Password must be at least 6 characters.',
      };
      setError(MAP[err.code] || err.message || 'Failed to create account.');
    } finally {
      setCreating(false);
    }
  }

  async function toggleActive(u) {
    try {
      await saveUserProfile(u.uid, { active: !u.active });
      flash(setSuccess, u.active ? `${u.displayName || u.email} disabled.` : `${u.displayName || u.email} re-enabled.`);
    } catch {
      flash(setError, 'Failed to update account status.');
    }
  }

  async function changeRole(u, role) {
    try {
      await saveUserProfile(u.uid, { role });
    } catch {
      flash(setError, 'Failed to update role.');
    }
  }

  async function handleReset(email) {
    try {
      await sendPasswordResetEmail(auth, email);
      flash(setSuccess, `Reset email sent to ${email}`);
    } catch {
      flash(setError, 'Failed to send reset email.');
    }
  }

  function flash(setter, msg) {
    setter(msg);
    setTimeout(() => setter(''), 4000);
  }

  return (
    <div className="p-4 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 bg-indigo-700 rounded-xl flex items-center justify-center">
            <Shield className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 leading-tight">Admin Panel</h1>
            <p className="text-xs text-gray-500">{users.length} user{users.length !== 1 ? 's' : ''} total</p>
          </div>
        </div>
        <button
          onClick={() => { setShowCreate(v => !v); setError(''); }}
          className="flex items-center gap-1.5 bg-indigo-700 text-white text-xs font-bold px-3 py-2 rounded-xl active:opacity-80"
        >
          <UserPlus className="w-4 h-4" />
          Add User
        </button>
      </div>

      {/* Success / Error banners */}
      {success && (
        <div className="bg-green-50 border border-green-200 rounded-xl px-3 py-2">
          <p className="text-xs text-green-700 font-medium">{success}</p>
        </div>
      )}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-3 py-2 flex items-center justify-between gap-2">
          <p className="text-xs text-red-600">{error}</p>
          <button onClick={() => setError('')} className="shrink-0"><X className="w-3.5 h-3.5 text-red-400" /></button>
        </div>
      )}

      {/* Create user form */}
      {showCreate && (
        <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-gray-900">New Account</h2>
            <button onClick={() => { setShowCreate(false); setError(''); }} className="text-gray-400">
              <X className="w-4 h-4" />
            </button>
          </div>
          <form onSubmit={handleCreateUser} className="space-y-2.5">
            <Field label="Full Name">
              <input
                className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm bg-gray-50 focus:outline-none focus:border-indigo-400"
                placeholder="Jane Doe"
                value={newName}
                onChange={e => setNewName(e.target.value)}
                required
              />
            </Field>
            <Field label="Email">
              <input
                className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm bg-gray-50 focus:outline-none focus:border-indigo-400"
                type="email"
                placeholder="jane@company.com"
                value={newEmail}
                onChange={e => setNewEmail(e.target.value)}
                required
              />
            </Field>
            <Field label="Temporary Password">
              <input
                className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm bg-gray-50 focus:outline-none focus:border-indigo-400"
                type="password"
                placeholder="Min. 6 characters"
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                required
                minLength={6}
              />
            </Field>
            <Field label="Role">
              <select
                className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm bg-gray-50 focus:outline-none focus:border-indigo-400"
                value={newRole}
                onChange={e => setNewRole(e.target.value)}
              >
                <option value="technician">Technician</option>
                <option value="admin">Admin</option>
              </select>
            </Field>
            <button
              type="submit"
              disabled={creating}
              className="w-full bg-indigo-700 text-white font-bold py-2.5 rounded-xl text-sm disabled:opacity-60 mt-1"
            >
              {creating ? 'Creating account…' : 'Create Account'}
            </button>
          </form>
        </div>
      )}

      {/* User list */}
      <div className="space-y-2">
        {users.length === 0 && (
          <div className="text-center py-10">
            <p className="text-gray-400 text-sm">No users yet.</p>
            <p className="text-gray-400 text-xs mt-1">Tap "Add User" to create the first account.</p>
          </div>
        )}
        {users.map(u => (
          <UserCard
            key={u.uid}
            u={u}
            isSelf={u.uid === currentUser?.uid}
            onToggleActive={() => toggleActive(u)}
            onChangeRole={role => changeRole(u, role)}
            onReset={() => handleReset(u.email)}
          />
        ))}
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label className="text-xs font-semibold text-gray-600 mb-1 block">{label}</label>
      {children}
    </div>
  );
}

function UserCard({ u, isSelf, onToggleActive, onChangeRole, onReset }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className={`bg-white rounded-2xl border shadow-sm overflow-hidden transition-opacity ${
      u.active ? 'border-gray-100' : 'border-red-100 opacity-70'
    }`}>
      {/* Summary row */}
      <button
        className="w-full text-left p-4 flex items-center gap-3"
        onClick={() => setExpanded(v => !v)}
      >
        {/* Avatar */}
        <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${
          u.role === 'admin' ? 'bg-indigo-100 text-indigo-700' : 'bg-blue-100 text-blue-700'
        }`}>
          {initials(u.displayName, u.email)}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-sm font-semibold text-gray-900 truncate">
              {u.displayName || u.email}
            </span>
            {isSelf && (
              <span className="text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded font-semibold">
                You
              </span>
            )}
          </div>
          <p className="text-xs text-gray-500 truncate">{u.email}</p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
            u.role === 'admin'
              ? 'bg-indigo-100 text-indigo-700'
              : 'bg-blue-100 text-blue-700'
          }`}>
            {u.role === 'admin' ? 'Admin' : 'Tech'}
          </span>
          {!u.active && (
            <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-semibold">
              Off
            </span>
          )}
          <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {/* Expanded controls */}
      {expanded && (
        <div className="border-t border-gray-100 bg-gray-50 px-4 py-3 space-y-3">
          {/* Role */}
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-600">Role</span>
            <div className="flex rounded-lg border border-gray-200 overflow-hidden bg-white">
              {['technician', 'admin'].map(r => (
                <button
                  key={r}
                  disabled={isSelf}
                  onClick={() => onChangeRole(r)}
                  className={`px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed ${
                    u.role === r
                      ? r === 'admin'
                        ? 'bg-indigo-700 text-white'
                        : 'bg-blue-700 text-white'
                      : 'text-gray-500 hover:bg-gray-50'
                  }`}
                >
                  {r === 'admin' ? 'Admin' : 'Technician'}
                </button>
              ))}
            </div>
          </div>

          {/* Active / Disable */}
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-600">Status</span>
            <button
              onClick={onToggleActive}
              disabled={isSelf}
              className={`text-xs font-bold px-3 py-1.5 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                u.active
                  ? 'bg-red-50 text-red-600 hover:bg-red-100'
                  : 'bg-green-50 text-green-700 hover:bg-green-100'
              }`}
            >
              {u.active ? 'Disable Account' : 'Re-enable Account'}
            </button>
          </div>

          {/* Password reset */}
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-600">Password</span>
            <button
              onClick={onReset}
              className="flex items-center gap-1.5 text-xs font-semibold text-blue-600 bg-blue-50 px-3 py-1.5 rounded-lg hover:bg-blue-100"
            >
              <Mail className="w-3.5 h-3.5" />
              Send Reset Email
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
