"use client";
import { useAdminLogin } from "@/features/auth/service/auth";
import { Loader2 } from "lucide-react";
import { Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import Logo from "../../public/zuimi-logo.svg";
import { useAdminAuth } from "@/features/dashboard/context/admin-auth-context";

export default function Page() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [challenge, setChallenge] = useState("");
  const [otp, setOtp] = useState("");
  const adminLogin = useAdminLogin();
  const { isAuthenticated, handleAuthenticate } = useAdminAuth();

  const router = useRouter();

  const loading = adminLogin.isPending;
  const isDisabled = loading || (challenge ? !/^\d{6}$/.test(otp) : !email || !password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    adminLogin.mutate(
      challenge ? { challenge_token: challenge, otp } : { email, password },
      {
        onSuccess: (data) => {
          if ("requires_2fa" in data) {
            setChallenge(data.challenge_token);
            setPassword("");
            toast("Check your email for the verification code.");
            return;
          }
          toast("Login Successful");
          handleAuthenticate(data.user);
          router.push("/admin");
        },
        onError: () => toast.error("Login failed. Check your credentials or code and try again."),
      },
    );
  };

  useEffect(() => {
    if (isAuthenticated) {
      router.replace("/admin");
    }
  }, [isAuthenticated, router]);

  const inputClass =
    "h-12 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-4 text-base text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500";

  return (
    <main className="grid min-h-dvh place-items-center bg-[radial-gradient(ellipse_at_30%_110%,#382751,transparent),linear-gradient(#161427,#161427)] p-4">
      <section
        aria-labelledby="admin-login-title"
        className="w-full min-w-0 max-w-md rounded-3xl bg-white p-6 text-slate-900 shadow-2xl sm:p-10"
      >
        <Image src={Logo} alt="Zuimi" priority className="mb-8 h-auto w-28" />
        <h1 id="admin-login-title" className="text-3xl font-semibold tracking-tight">
          Admin Login
        </h1>
        <p className="mt-2 mb-6 text-slate-600">
          {challenge ? "Enter the six-digit code sent to your work email." : "Sign in to your workspace with your Zuimi account."}
        </p>
        <form onSubmit={handleSubmit} className="space-y-5">
          {challenge ? (
            <div className="space-y-3">
              <label className="mb-1 block text-sm font-medium" htmlFor="admin-otp">
                Email verification code
              </label>
              <input
                id="admin-otp"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                className={inputClass}
              />
              <button
                type="button"
                onClick={() => { setChallenge(""); setOtp(""); }}
                className="min-h-11 text-indigo-700 hover:underline"
              >
                Back to login
              </button>
            </div>
          ) : (
            <>
              <div>
                <label htmlFor="admin-email" className="mb-1 mb-1 block text-sm font-medium">Admin Email</label>
                <div className="relative">
                  <Mail aria-hidden size={18} className="pointer-events-none absolute left-4 text-slate-500 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-email"
                    value={email}
                    type="email"
                    autoComplete="username"
                    autoCapitalize="none"
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@zuimi.com.ng"
                    className={`${inputClass} pl-11`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="admin-password" className="mb-1 mb-1 block text-sm font-medium">Password</label>
                <div className="relative">
                  <LockKeyhole aria-hidden size={18} className="pointer-events-none absolute left-4 text-slate-500 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-password"
                    value={password}
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className={`${inputClass} pr-12 pl-11`}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 flex w-12 cursor-pointer items-center justify-center rounded-xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-400"
                  >
                    {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
              </div>

              <div className="flex justify-end">
                <Link href="/forget-password" className="inline-flex min-h-11 items-center text-indigo-700 hover:underline">
                  Forgot Password?
                </Link>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={isDisabled}
            aria-busy={loading}
            className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center rounded-xl bg-[#5f49e3] px-3 py-2 text-center text-base font-medium text-white hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? <Loader2 aria-label="Loading" className="h-4 w-4 animate-spin" /> : challenge ? "Verify code" : "Login to Admin Portal"}
          </button>
        </form>
      </section>
    </main>
  );
}
