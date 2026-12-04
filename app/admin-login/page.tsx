"use client";
import { useAdminLogin } from "@/features/auth/service/auth";
import { Loader2 } from "lucide-react";
import { Inter } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import visibilityOn from "../../public/eye-icon.svg";
import lock from "../../public/lock.svg";
import mail from "../../public/outline-email.svg";
import visibilityOff from "../../public/visibility-off.svg";
import Logo from "../../public/Zuimi Logo.svg";
import { useAdminAuth } from "@/features/dashboard/context/admin-auth-context";

const inter = Inter({
  subsets: ["latin"],
});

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
    "h-12 w-full min-w-0 rounded-xl border border-white/20 bg-white/10 px-4 text-base text-white placeholder:text-gray-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400";

  return (
    <main className={`${inter.className} min-h-dvh bg-gradient-to-t from-[#101727] to-black px-4 pt-6 pb-8 sm:px-8 sm:pt-10 lg:px-[90px] lg:pt-[52px]`}>
      <Image
        src={Logo}
        alt="Zuimi"
        priority
        className="h-auto w-32 sm:w-[167px]"
      />

      <section
        aria-labelledby="admin-login-title"
        className="mx-auto mt-10 w-full max-w-[834px] sm:mt-16"
      >
        <h1 id="admin-login-title" className="mb-6 text-center text-2xl font-bold text-white sm:mb-8 sm:text-[32px]">
          Admin Login
        </h1>

        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-3xl border border-white/20 bg-[#EFEDED0D] p-4 sm:space-y-6 sm:p-8 lg:p-[41px]"
        >
          {challenge ? (
            <div className="space-y-3">
              <label className="block text-white" htmlFor="admin-otp">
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
                className="min-h-11 text-indigo-300 hover:underline"
              >
                Back to login
              </button>
            </div>
          ) : (
            <>
              <div>
                <label htmlFor="admin-email" className="mb-1 block text-white">Admin Email</label>
                <div className="relative">
                  <Image src={mail} alt="" width={20} height={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2" />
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
                <label htmlFor="admin-password" className="mb-1 block text-white">Password</label>
                <div className="relative">
                  <Image src={lock} alt="" width={20} height={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2" />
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
                    <Image src={showPassword ? visibilityOff : visibilityOn} alt="" width={20} height={20} />
                  </button>
                </div>
              </div>

              <div className="flex justify-end">
                <Link href="/forget-password" className="inline-flex min-h-11 items-center text-indigo-300 hover:underline">
                  Forgot Password?
                </Link>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={isDisabled}
            aria-busy={loading}
            className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center rounded-md bg-[#1684EF] px-3 py-2 text-center text-base font-medium text-white hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60 sm:text-lg"
          >
            {loading ? <Loader2 aria-label="Loading" className="h-4 w-4 animate-spin" /> : challenge ? "Verify code" : "Login to Admin Portal"}
          </button>
        </form>
      </section>
    </main>
  );
}
