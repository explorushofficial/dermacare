"use client";

import React, { useState } from "react";
import { CheckCircle2, Mail, MapPin, Phone } from "lucide-react";
import { z } from "zod";

const ContactSchema = z.object({
  fullName: z.string().min(2, "Please enter your name"),
  mobile: z.string().min(10, "Please enter a valid 10-digit phone number"),
  email: z.string().email("Please enter a valid email address"),
  concern: z.string().min(5, "Please briefly describe your enquiry"),
});

export function ContactSection() {
  const [form, setForm] = useState({
    fullName: "",
    mobile: "",
    email: "",
    concern: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = ContactSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check your inputs");
      setSubmitted(false);
      return;
    }
    setError(null);
    setSubmitted(true);
    setForm({ fullName: "", mobile: "", email: "", concern: "" });
  };

  return (
    <section className="bg-white py-16 sm:py-20">
      <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1F4D3A]">
            Get in Touch
          </p>
          <h2 className="text-[28px] font-semibold tracking-tight text-[#1F2421] sm:text-[32px]">
            Questions before booking?
          </h2>
          <p className="text-[14.5px] leading-relaxed text-[#5E6661]">
            Reach our patient care desk for appointment help, clinic branch
            directions, or clinic onboarding enquiries.
          </p>

          <div className="space-y-3 pt-2 text-[13.5px] text-[#1F2421]">
            <div className="flex items-center gap-3">
              <Phone className="h-4 w-4 text-[#1F4D3A]" />
              <span>+91 80 4123 8890 (Demo Clinic Desk)</span>
            </div>
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 text-[#1F4D3A]" />
              <span>care@dermacare.example.in</span>
            </div>
            <div className="flex items-center gap-3">
              <MapPin className="h-4 w-4 text-[#1F4D3A]" />
              <span>Indiranagar, Bengaluru</span>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-[16px] border border-[#E6E2D9] bg-[#FAF8F4] p-6 shadow-card lg:col-span-7 space-y-4"
        >
          {error && (
            <div className="rounded-[10px] border border-[#E4BFBF] bg-[#F8EAEA] px-3.5 py-2.5 text-xs text-[#8F3737]">
              {error}
            </div>
          )}

          {submitted && (
            <div className="flex items-start gap-2 rounded-[10px] border border-[#BBE0CD] bg-[#E5F3EC] px-3.5 py-2.5 text-xs text-[#236247]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Enquiry validated. Outbound messaging/email providers are not
                configured yet in this environment, so no external message was
                dispatched.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                Full Name
              </label>
              <input
                type="text"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Your name"
                className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-white px-3 text-sm focus:border-[#1F4D3A] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                Mobile Number
              </label>
              <input
                type="tel"
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                placeholder="+91 98765 43210"
                className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-white px-3 text-sm focus:border-[#1F4D3A] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1F2421]">
              Email Address
            </label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.in"
              className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-white px-3 text-sm focus:border-[#1F4D3A] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1F2421]">
              How can we help?
            </label>
            <textarea
              rows={3}
              value={form.concern}
              onChange={(e) => setForm({ ...form, concern: e.target.value })}
              placeholder="Skin or hair consultation question, clinic enquiry..."
              className="mt-1 w-full rounded-[10px] border border-[#E6E2D9] bg-white p-3 text-sm focus:border-[#1F4D3A] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="rounded-[10px] bg-[#1F4D3A] px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#183D2E] hover:shadow-elevated"
          >
            Send Enquiry
          </button>
        </form>
      </div>
    </section>
  );
}
