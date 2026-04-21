import { useState } from 'react';
import { signInWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../firebase';
import { Truck, ArrowLeft } from 'lucide-react';

const ERROR_MESSAGES = {
  'auth/user-not-found':      'No account found with that email.',
  'auth/wrong-password':      'Incorrect password.',
  'auth/invalid-credential':  'Incorrect email or password.',
  'auth/invalid-email':       'Please enter a valid email address.',
  'auth/too-many-requests':   'Too many attempts. Please try again later.',
  'auth/user-disabled':       'This account has been disabled. Contact your administrator.',
};

export default function Login({ initialError = '' }) {
  const [mode, setMode]         = useState('login'); // 'login' | 'reset'
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [error, setError]       = useState(initialError);
  const [resetSent, setResetSent] = useState(false);
  const [loading, setLoading]   = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      setError(ERROR_MESSAGES[err.code] || 'Sign in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleReset(e) {
    e.preventDefault();
    if (!email.trim()) { setError('Enter your email address above first.'); return; }
    setError('');
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email);
      setResetSent(true);
    } catch (err) {
      setError(ERROR_MESSAGES[err.code] || 'Could not send reset email.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-svh bg-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex items-center gap-3 justify-center mb-8">
          <div className="w-12 h-12 bg-blue-700 rounded-xl flex items-center justify-center">
            <Truck className="w-7 h-7 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">TruckPro Dispatch</h1>
            <p className="text-xs text-gray-500">Mobile Repair &amp; Towing</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          {mode === 'login' ? (
            <>
              <h2 className="text-base font-bold text-gray-900 mb-4">Sign In</h2>
              <form onSubmit={handleLogin} className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block">Email</label>
                  <input
                    className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm bg-gray-50 focus:outline-none focus:border-blue-400"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block">Password</label>
                  <input
                    className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm bg-gray-50 focus:outline-none focus:border-blue-400"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                  />
                </div>
                {error && (
                  <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    <p className="text-xs text-red-600">{error}</p>
                  </div>
                )}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-blue-700 text-white font-bold py-3 rounded-xl mt-1 disabled:opacity-60"
                >
                  {loading ? 'Signing in…' : 'Sign In'}
                </button>
                <button
                  type="button"
                  className="w-full text-xs text-blue-600 font-medium py-1"
                  onClick={() => { setMode('reset'); setError(''); setResetSent(false); }}
                >
                  Forgot password?
                </button>
              </form>
            </>
          ) : (
            <>
              <button
                className="flex items-center gap-1 text-xs text-gray-500 mb-4"
                onClick={() => { setMode('login'); setError(''); setResetSent(false); }}
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to sign in
              </button>
              <h2 className="text-base font-bold text-gray-900 mb-1">Reset Password</h2>
              <p className="text-xs text-gray-500 mb-4">
                Enter your email and we'll send you a reset link.
              </p>
              {resetSent ? (
                <div className="bg-green-50 border border-green-200 rounded-lg px-3 py-3 text-center">
                  <p className="text-sm font-semibold text-green-700">Reset email sent!</p>
                  <p className="text-xs text-green-600 mt-1">Check your inbox and follow the link.</p>
                </div>
              ) : (
                <form onSubmit={handleReset} className="space-y-3">
                  <input
                    className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm bg-gray-50 focus:outline-none focus:border-blue-400"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                  />
                  {error && <p className="text-xs text-red-500">{error}</p>}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-blue-700 text-white font-bold py-3 rounded-xl disabled:opacity-60"
                  >
                    {loading ? 'Sending…' : 'Send Reset Link'}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
