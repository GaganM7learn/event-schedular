import React, { useEffect, useId, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Lock } from 'lucide-react';
import { formatZodErrors } from '../../../shared/validation/common';
import { hostLoginSchema } from '../../../shared/validation/registrationSchema';
import { useHostAuth } from '../../auth/AuthContext';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { appConfig } from '../../config/env';
import { extractErrorMessage } from '../../utils/errorUtils';

export const HostLoginPage: React.FC = () => {
  const { isAuthenticatedHost, sessionNotice, clearSessionNotice, login } = useHostAuth();
  const navigate = useNavigate();
  const passwordInputId = useId();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticatedHost) {
      navigate('/host', { replace: true });
    }
  }, [isAuthenticatedHost, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    clearSessionNotice();

    const parsed = hostLoginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setFieldErrors(formatZodErrors(parsed.error));
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      await login(parsed.data.email, parsed.data.password);
      navigate('/host', { replace: true });
    } catch (err) {
      setAuthError(extractErrorMessage(err, 'Invalid host email or password.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#dff4f7] text-[#0f3d46] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-[#f7feff] border border-[#c5e8ee] rounded-2xl p-6 sm:p-8 shadow-[0_8px_24px_rgba(15,61,70,0.08)]">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#2d82c9] hover:underline mb-5"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Event Calendar
        </Link>

        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-[#0d4b56] text-white flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#0f3d46]">Host Sign In</h1>
            <p className="text-xs sm:text-sm text-[#4b747d]">
              Authorized event administrators only
            </p>
          </div>
        </div>

        {!appConfig.isSupabaseConfigured && (
          <Alert variant="warning" className="mb-4">
            Supabase environment variables are not configured yet. Configure `.env` before signing in.
          </Alert>
        )}

        {sessionNotice && !authError && (
          <Alert variant="warning" className="mb-4">
            {sessionNotice}
          </Alert>
        )}

        {authError && (
          <Alert variant="error" className="mb-4">
            {authError}
          </Alert>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Input
            label="Host Email"
            type="email"
            required
            autoComplete="email"
            placeholder="host@university.edu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldErrors.email?.[0]}
            disabled={isSubmitting}
          />

          <div className="space-y-1.5">
            <label
              htmlFor={passwordInputId}
              className="block text-xs sm:text-sm font-medium text-[#0f3d46]"
            >
              Password<span className="text-[#c0392b] ml-0.5">*</span>
            </label>
            <div className="relative">
              <input
                id={passwordInputId}
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.password?.[0])}
                className={`w-full h-10 pl-3 pr-10 rounded-xl bg-white border text-sm text-[#0f3d46] placeholder:text-[#7da3ab] transition-colors focus:outline-none focus:ring-2 focus:ring-[#13c5c5]/60 ${
                  fieldErrors.password?.[0]
                    ? 'border-[#d64545] focus:border-[#d64545]'
                    : 'border-[#bfe3ea] focus:border-[#13c5c5]'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                disabled={isSubmitting}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#4b747d] hover:text-[#0f3d46] hover:bg-[#e7f7fa] transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#13c5c5] cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {fieldErrors.password?.[0] && (
              <p className="text-xs text-[#c0392b]" role="alert">
                {fieldErrors.password[0]}
              </p>
            )}
          </div>

          <Button
            type="submit"
            variant="turquoise"
            size="lg"
            isLoading={isSubmitting}
            disabled={!appConfig.isSupabaseConfigured}
            className="w-full"
          >
            {isSubmitting ? 'Signing In...' : 'Sign In to Host Portal'}
          </Button>
        </form>
      </div>
    </div>
  );
};
