import React from 'react';
import { Code2, Container, Database, Globe, LayoutGrid, Lock, Search, ShieldCheck } from 'lucide-react';

export const AboutPage: React.FC = () => {
  const categories = [
    { name: 'Web Security', items: 'SQL Injection, IDOR, JWT Forgery, Unsafe File Upload', icon: <Globe className="h-5 w-5 text-[#6554C0]" /> },
    { name: 'Cryptography', items: 'Caesar Shift, Repeating XOR, Monoalphabetic Substitution', icon: <Lock className="h-5 w-5 text-[#6554C0]" /> },
    { name: 'Digital Forensics', items: 'Access Log Triage, EXIF Image Metadata, File Investigation', icon: <Search className="h-5 w-5 text-[#6554C0]" /> },
    { name: 'Reverse Engineering', items: 'ELF Binary Analysis, Source-Code Logic Tracing', icon: <Code2 className="h-5 w-5 text-[#6554C0]" /> },
    { name: 'Miscellaneous', items: 'Layered Encodings, Constraint Logic Puzzles, Hidden Data', icon: <LayoutGrid className="h-5 w-5 text-[#6554C0]" /> },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 space-y-10">
      <div className="card-surface p-8">
        <h1 className="text-3xl font-bold text-[#25334A]">About AutoCTF</h1>
        <p className="mt-3 text-base text-[#5D6B82] leading-relaxed">
          AutoCTF is an intelligent multi-category Capture The Flag generation and hosting platform designed for colleges, academic cybersecurity clubs, and technical fests. It eliminates manual challenge setup overhead while keeping security, isolation, and fair scoring at the core.
        </p>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="rounded-xl border border-[#E5E9F2] bg-[#F4F6FA]/70 p-5">
            <h2 className="text-base font-bold text-[#25334A]">Our Mission</h2>
            <p className="mt-2 text-sm text-[#5D6B82] leading-relaxed">
              Empower faculty coordinators and student security clubs to run reproducible, cheat-resistant CTF events locally or on campus LANs without relying on fragile manual server scripts.
            </p>
          </div>
          <div className="rounded-xl border border-[#E5E9F2] bg-[#F4F6FA]/70 p-5">
            <h2 className="text-base font-bold text-[#25334A]">Controlled Generation</h2>
            <p className="mt-2 text-sm text-[#5D6B82] leading-relaxed">
              Instead of asking an LLM to invent arbitrary vulnerable code, AutoCTF uses audited parameterizable templates, automated quality checks, ML difficulty estimation, and mandatory organizer approval.
            </p>
          </div>
        </div>
      </div>

      <div>
        <h2 className="text-2xl font-bold text-[#25334A]">Supported CTF Categories</h2>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((c) => (
            <div key={c.name} className="card-surface p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F0EEFC]">
                {c.icon}
              </div>
              <h3 className="mt-3 font-semibold text-[#25334A]">{c.name}</h3>
              <p className="mt-1 text-sm text-[#5D6B82]">{c.items}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="card-surface p-8">
        <h2 className="text-xl font-bold text-[#25334A]">Platform Architecture Highlights</h2>
        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="flex items-start gap-3">
            <Container className="h-5 w-5 text-[#6554C0] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-[#25334A]">Restricted Docker Runner</h3>
              <p className="mt-1 text-xs text-[#5D6B82]">
                Non-root containers with CPU, RAM, PID limits and zero access to the primary PostgreSQL database.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="h-5 w-5 text-[#6554C0] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-[#25334A]">HMAC Dynamic Flags</h3>
              <p className="mt-1 text-xs text-[#5D6B82]">
                Unique flags injected at runtime per registration and verified server-side without exposing secrets.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Database className="h-5 w-5 text-[#6554C0] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-[#25334A]">PostgreSQL Relational Core</h3>
              <p className="mt-1 text-xs text-[#5D6B82]">
                24 normalized tables with UUID keys, unique solve constraints, and complete audit logging.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
