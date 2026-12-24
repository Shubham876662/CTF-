import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight } from 'lucide-react';
import { AutoCTFLogo } from '../../components/Logo';
import { useAutoCTF } from '../../store/AutoCTFContext';

export const LoginPage: React.FC = () => {
  const { login } = useAutoCTF();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await login(email, password);
      if (!res.ok) {
        setError(res.error || 'Login failed');
        return;
      }
      navigate(
        res.role === 'developer'
          ? '/developer'
          : res.role === 'admin' || res.role === 'organizer'
          ? '/admin'
          : '/player'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12">
      <div className="card-surface w-full max-w-md p-8">
        <div className="text-center">
          <AutoCTFLogo size="lg" />
          <h1 className="mt-5 text-2xl font-bold text-[#25334A]">Welcome back</h1>
          <p className="mt-1.5 text-sm text-[#5D6B82]">Sign in to access your AutoCTF workspace</p>
        </div>

        {error && (
          <div className="mt-5 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#25334A] mb-1.5">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@college.edu"
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#25334A] mb-1.5">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="input-field"
            />
          </div>
          <button type="submit" className="btn-primary w-full" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Log in'} <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#5D6B82]">
          New to AutoCTF?{' '}
          <Link to="/register" className="font-semibold text-[#6554C0] hover:underline">
            Get Started
          </Link>
        </p>
      </div>
    </div>
  );
};

export const RegisterPage: React.FC = () => {
  const { registerAccount } = useAutoCTF();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [organization, setOrganization] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'player' | 'organizer'>('player');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await registerAccount({ fullName, email, password, organization, role });
      if (!res.ok) {
        setError(res.error || 'Registration failed');
        return;
      }
      navigate(role === 'organizer' ? '/admin' : '/player');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12">
      <div className="card-surface w-full max-w-md p-8">
        <div className="text-center">
          <AutoCTFLogo size="lg" />
          <h1 className="mt-5 text-2xl font-bold text-[#25334A]">Create your account</h1>
          <p className="mt-1.5 text-sm text-[#5D6B82]">Join competitions or host your campus CTF</p>
        </div>

        {error && (
          <div className="mt-5 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#25334A] mb-1.5">Account Role</label>
            <div className="grid grid-cols-2 gap-2.5">
              {(['player', 'organizer'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`rounded-lg border px-3 py-2 text-sm font-medium capitalize transition-colors ${
                    role === r
                      ? 'border-[#6554C0] bg-[#F0EEFC] text-[#6554C0]'
                      : 'border-[#D8DFEB] bg-white text-[#5D6B82]'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#25334A] mb-1.5">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Riya Patel"
              className="input-field"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#25334A] mb-1.5">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="riya@college.edu"
              className="input-field"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#25334A] mb-1.5">College / Organization</label>
            <input
              type="text"
              required
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              placeholder="NIT Surat Cyber Club"
              className="input-field"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#25334A] mb-1.5">Password</label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="input-field"
            />
          </div>
          {role === 'organizer' && (
            <p className="text-xs text-[#5D6B82]">
              Organizer accounts are created as players. Admin privileges require approval by a
              platform administrator.
            </p>
          )}
          <button type="submit" className="btn-primary w-full" disabled={submitting}>
            {submitting ? 'Creating account…' : 'Create Account'} <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#5D6B82]">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-[#6554C0] hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
};
