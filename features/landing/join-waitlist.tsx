"use client";
import { ChevronRight } from "lucide-react";

import React, { useState } from "react";
import { useSubcribeToWaitlist } from "../dashboard/service/subscribers";
import toast from "react-hot-toast";

const JoinWaitlist: React.FC = () => {
  const subscribe = useSubcribeToWaitlist();
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.firstName.trim() || !form.lastName.trim() || !form.email.trim()) {
      toast.error("All fields are required");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(form.email)) {
      toast.error("Please enter a valid email");
      return;
    }
    subscribe.mutate(
      {
        email: form.email,
        last_name: form.lastName,
        first_name: form.firstName,
      },
      {
        onSuccess: () => {
          toast.success("Successfully joined waitlist 🎉");
          setForm({
            firstName: "",
            lastName: "",
            email: "",
          });
        },
        onError: (err: any) => {
          const message =
            err?.response?.data?.error ||
            err?.response?.data?.message ||
            "Something went wrong";

          toast.error(message);
        },
      },
    );
  };

  return (
    <section className="bg-white/5 px-[var(--gutter)] py-16" id="contact">
      <div className="mx-auto max-w-xl text-center">
        <h2 className="text-3xl font-bold">Join the waitlist</h2>
        <p className="mb-8 mt-3 text-white/75">Get film announcements and early access updates from Zuimi.</p>
        <form className="space-y-5" onSubmit={handleSubmit}>
          <div className="grid sm:grid-cols-2 gap-4">
            <input
              name="firstName"
              value={form.firstName}
              onChange={handleChange}
              type="text"
              aria-label="First Name" placeholder="First Name"
              className="w-full bg-transparent border rounded-lg border-white/30 px-4 py-3 outline-none focus:border-[#ffba5b] transition"
              required
            />

            <input
              name="lastName"
              value={form.lastName}
              onChange={handleChange}
              type="text"
              aria-label="Last Name" placeholder="Last Name"
              className="w-full bg-transparent border rounded-lg border-white/30 px-4 py-3 outline-none focus:border-[#ffba5b] transition"
              required
            />
          </div>

          <input
            name="email"
            value={form.email}
            onChange={handleChange}
            type="email"
            aria-label="Email address" placeholder="Email address"
            className="w-full bg-transparent border rounded-lg border-white/30 px-4 py-3 outline-none focus:border-[#ffba5b] transition"
            required
          />

          <button
            type="submit"
            disabled={subscribe.isPending}
            className="group flex w-full cursor-pointer items-center justify-center rounded-full bg-[#ffba5b] py-3 font-bold text-black disabled:opacity-50"
          >
            {subscribe.isPending ? "Joining..." : "Join the Waitlist"}

            <ChevronRight className="group-hover:translate-x-1 duration-300 transition-transform size-6" />
          </button>
        </form>

        {/* Footer text */}
        <p className="text-white text-sm mt-6">
          No spam, unsubscribe anytime. We respect your privacy.
        </p>
      </div>
    </section>
  );
};

export default JoinWaitlist;
