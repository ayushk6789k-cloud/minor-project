import { useState } from 'react';
import { useStore } from '@/context/StoreContext';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { loginSchema, registerSchema, forgotPasswordSchema } from '@/lib/validation';

type AuthMode = 'login' | 'register' | 'forgot';

export function AuthPage() {
  const { setView, notify, refreshProfile } = useStore();
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!isSupabaseConfigured || !supabase) {
      setFeedback({
        type: 'error',
        text: 'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file to enable live sign-in and account registration.',
      });
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const parsed = loginSchema.safeParse({ email, password });
        if (!parsed.success) {
          setFeedback({ type: 'error', text: parsed.error.issues[0].message });
          return;
        }
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          setFeedback({ type: 'error', text: error.message });
          return;
        }
        await refreshProfile();
        notify('Welcome back to Craftora.', 'success');
        setView('home');
      } else if (mode === 'register') {
        const parsed = registerSchema.safeParse({ full_name: fullName, email, password });
        if (!parsed.success) {
          setFeedback({ type: 'error', text: parsed.error.issues[0].message });
          return;
        }
        // Role is strictly enforced as 'customer' by the PostgreSQL trigger — never sent by frontend.
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName.trim() },
            emailRedirectTo: window.location.origin,
          },
        });
        if (error) {
          setFeedback({ type: 'error', text: error.message });
          return;
        }
        setFeedback({
          type: 'success',
          text: 'Account created. Please check your email inbox to verify your address before signing in.',
        });
      } else {
        const parsed = forgotPasswordSchema.safeParse({ email });
        if (!parsed.success) {
          setFeedback({ type: 'error', text: parsed.error.issues[0].message });
          return;
        }
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin,
        });
        if (error) {
          setFeedback({ type: 'error', text: error.message });
          return;
        }
        setFeedback({
          type: 'success',
          text: 'Password reset link sent to your email address.',
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="max-w-lg mx-auto px-4 py-16 min-h-[75vh]">
      <div className="p-8 sm:p-10 bg-[#FAF7F2] border border-[#E4DACD] rounded-sm space-y-6">
        <div className="text-center space-y-2">
          <h1 className="font-serif-display text-4xl font-medium text-[#2B1E17]">
            {mode === 'login' ? 'Sign In' : mode === 'register' ? 'Create Account' : 'Reset Password'}
          </h1>
          <p className="text-xs text-[#78665A]">
            {mode === 'login'
              ? 'Access your orders, wishlist, and addresses.'
              : mode === 'register'
              ? 'Join Craftora as a customer. Want to sell? Apply after signing up.'
              : 'Receive a secure Supabase password recovery link.'}
          </p>
        </div>

        {!isSupabaseConfigured && (
          <div className="p-4 bg-[#F4EFE4] border border-[#9E7B3B]/40 rounded-sm text-xs text-[#5E4D42] leading-relaxed">
            Live authentication requires Supabase keys in <code className="font-mono">.env</code> (<code className="font-mono">VITE_SUPABASE_URL</code> and <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>). See <code className="font-mono">README.md</code> for setup instructions.
          </div>
        )}

        {feedback && (
          <div
            className={`p-3.5 text-xs rounded-sm border ${
              feedback.type === 'error'
                ? 'bg-[#FDF2F2] border-[#9A2A2A]/30 text-[#9A2A2A]'
                : 'bg-[#F0F7F3] border-[#2F5D46]/30 text-[#2F5D46]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-medium text-[#2B1E17] mb-1.5">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Priya Sharma"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm focus:border-[#6B2737] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-[#2B1E17] mb-1.5">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm focus:border-[#6B2737] focus:outline-none"
            />
          </div>

          {mode !== 'forgot' && (
            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-[#2B1E17] mb-1.5">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Min 8 chars, 1 uppercase & 1 number' : '••••••••'}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm focus:border-[#6B2737] focus:outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-[#6B2737] text-[#FAF7F2] text-sm font-medium rounded-sm hover:bg-[#541E2B] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In'
              : mode === 'register'
              ? 'Create Customer Account'
              : 'Send Recovery Email'}
          </button>
        </form>

        <div className="pt-4 border-t border-[#E4DACD] flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E4D42]">
          {mode === 'login' ? (
            <>
              <button onClick={() => { setMode('register'); setFeedback(null); }} className="hover:text-[#6B2737] cursor-pointer">
                Need an account? Register
              </button>
              <button onClick={() => { setMode('forgot'); setFeedback(null); }} className="hover:text-[#6B2737] cursor-pointer">
                Forgot password?
              </button>
            </>
          ) : (
            <button onClick={() => { setMode('login'); setFeedback(null); }} className="hover:text-[#6B2737] cursor-pointer">
              Back to Sign In
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
