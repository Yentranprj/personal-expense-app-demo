import { useState } from 'react'
import { supabase } from '@/lib/supabase'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setIsLoading(true)

    try {
      if (mode === 'signin') {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
        if (signInError) throw signInError
      } else {
        const { error: signUpError } = await supabase.auth.signUp({ email, password })
        if (signUpError) throw signUpError
      }
      // AuthProvider's onAuthStateChange fires → session updates → LoginGate redirects to /
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[var(--surface-page)] flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-[var(--canvas)] rounded-xl shadow-sm border border-[var(--zinc-200)] p-8">
        <h1 className="text-2xl font-semibold text-[var(--zinc-900)] mb-2">
          {mode === 'signin' ? 'Sign in' : 'Create account'}
        </h1>
        <p className="text-sm text-[var(--zinc-500)] mb-6">
          {mode === 'signin' ? 'Personal expense tracker' : 'Set up your account'}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[var(--zinc-700)] mb-1" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full text-base border rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] border-[var(--zinc-300)] text-[var(--zinc-900)]"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--zinc-700)] mb-1" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className="w-full text-base border rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] border-[var(--zinc-300)] text-[var(--zinc-900)]"
              placeholder="••••••••"
            />
          </div>

          {error && (
            <p className="text-sm text-[var(--rose-600)] bg-[var(--rose-50)] border border-[var(--rose-200)] rounded-lg px-4 py-3" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-[var(--emerald-600)] hover:bg-[var(--emerald-500)] text-[var(--text-on-brand)] font-medium py-3 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] disabled:opacity-70 disabled:cursor-not-allowed"
          >
            {isLoading ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <p className="text-sm text-[var(--zinc-500)] text-center mt-6">
          {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
          <button
            type="button"
            onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(null) }}
            className="text-[var(--emerald-600)] hover:text-[var(--emerald-500)] font-medium"
          >
            {mode === 'signin' ? 'Create one' : 'Sign in'}
          </button>
        </p>
      </div>
    </div>
  )
}
