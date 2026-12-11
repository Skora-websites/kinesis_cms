import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import { useApp } from '../lib/AppContext'
import { Button, Input } from '../components/ui'

export default function Login() {
  const { signIn } = useApp()
  const navigate = useNavigate()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')

  const onSubmit = (e) => {
    e.preventDefault()
    if (!identifier.trim() || !password.trim()) {
      setError('Enter your mobile or email and your password.')
      return
    }
    setError('')
    navigate('/', { replace: true })
    signIn()
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* Left: wordmark and positioning */}
      <div className="relative flex flex-col justify-between px-6 pb-10 pt-8 sm:px-10 lg:px-16 lg:pb-14 lg:pt-12">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-ink text-white">
            <span className="dot-num text-[17px] leading-none">K</span>
          </span>
          <span className="text-[14px] font-semibold tracking-[-0.01em]">Kinesis Physiocare</span>
        </div>

        <div className="mt-16 max-w-[520px] lg:mt-0">
          <h1 className="text-[38px] font-light leading-[1.04] tracking-[-0.035em] sm:text-[46px] lg:text-[52px]">
            One patient record,
            <br />
            across every clinic.
          </h1>
          <p className="mt-5 max-w-[380px] text-[14px] leading-relaxed text-muted">
            Appointments, doctor visits, physiotherapy sessions and payments for the whole chain —
            in one place.
          </p>
          <p className="mt-6 text-[13px] text-muted">
            Noida <span className="px-1.5 text-[#C0C0C6]">·</span> Ghaziabad
            <span className="px-1.5 text-[#C0C0C6]">·</span> Delhi
          </p>
        </div>

        {/* Faint measuring scale — the goniometer reference */}
        <div aria-hidden="true" className="mt-14 hidden lg:block">
          <div className="flex items-end gap-[10px] opacity-[0.28]">
            {Array.from({ length: 42 }).map((_, i) => (
              <span
                key={i}
                className="w-px bg-ink"
                style={{ height: i % 6 === 0 ? 22 : i % 3 === 0 ? 14 : 8 }}
              />
            ))}
          </div>
          <div className="mt-3 flex w-[calc(100%-8px)] justify-between text-[11px] text-muted">
            <span>0°</span>
            <span>45°</span>
            <span>90°</span>
            <span>135°</span>
          </div>
        </div>
      </div>

      {/* Right: form card */}
      <div className="flex items-center justify-center px-6 pb-12 sm:px-10 lg:pb-0 lg:pr-16">
        <div className="w-full max-w-[420px] rounded-[24px] border border-line bg-white p-7 shadow-card sm:p-8">
          <h2 className="text-[22px] font-medium tracking-[-0.02em]">Sign in</h2>
          <p className="mt-1.5 text-[13px] text-muted">Use your clinic mobile number or work email.</p>

          <form className="mt-7 space-y-4" onSubmit={onSubmit} noValidate>
            <div className="space-y-1.5">
              <label htmlFor="identifier" className="block text-[13px] font-medium text-muted">
                Mobile or email
              </label>
              <Input
                id="identifier"
                name="identifier"
                autoComplete="username"
                placeholder="+91 98100 00000"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                aria-invalid={Boolean(error) && !identifier.trim()}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="password" className="block text-[13px] font-medium text-muted">
                Password
              </label>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={show ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-12"
                  aria-invalid={Boolean(error) && !password.trim()}
                />
                <button
                  type="button"
                  onClick={() => setShow((v) => !v)}
                  aria-label={show ? 'Hide password' : 'Show password'}
                  className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-muted transition-colors hover:bg-[#F1F1F4] hover:text-ink"
                >
                  {show ? (
                    <EyeOff size={17} strokeWidth={1.5} aria-hidden="true" />
                  ) : (
                    <Eye size={17} strokeWidth={1.5} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div aria-live="polite" className="min-h-[18px]">
              {error ? <p className="text-[12.5px] text-[#9A2B2B]">{error}</p> : null}
            </div>

            <Button type="submit" variant="primary" className="w-full" rightIcon={ArrowRight}>
              Sign in
            </Button>
          </form>

          <p className="mt-5 text-[12px] leading-relaxed text-muted">
            Demo build. Any mobile, email and password opens the prototype.
          </p>
        </div>
      </div>
    </div>
  )
}
