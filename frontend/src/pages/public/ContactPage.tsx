import React, { useState } from 'react';
import { CheckCircle2, Mail, MapPin, Phone, Send } from 'lucide-react';
import { useAutoCTF } from '../../store/AutoCTFContext';
import { EnquiryType } from '../../types/database';

export const ContactPage: React.FC = () => {
  const { submitContactEnquiry } = useAutoCTF();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [organization, setOrganization] = useState('');
  const [phone, setPhone] = useState('');
  const [enquiryType, setEnquiryType] = useState<EnquiryType>('General Enquiry');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = submitContactEnquiry({
      full_name: fullName,
      email,
      organization,
      phone: phone.trim() || undefined,
      enquiry_type: enquiryType,
      subject,
      message,
    });
    if (!res.ok) {
      setError(res.error || 'Please check your input.');
      return;
    }
    setSubmitted(true);
    setFullName('');
    setEmail('');
    setOrganization('');
    setPhone('');
    setSubject('');
    setMessage('');
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="text-center max-w-xl mx-auto">
        <h1 className="text-3xl font-bold text-ink">Contact Us</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Have questions about hosting a college CTF, campus LAN deployment, or Pro/College plans? Reach out below.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card-surface p-6 space-y-5 h-fit">
          <h2 className="text-base font-bold text-ink">Organizer Support</h2>
          <div className="flex items-start gap-3 text-sm text-ink-muted">
            <Mail className="h-4 w-4 text-brand-ink mt-1 shrink-0" />
            <div>
              <div className="font-medium text-ink">Email</div>
              <div>support@autoctf.io</div>
            </div>
          </div>
          <div className="flex items-start gap-3 text-sm text-ink-muted">
            <Phone className="h-4 w-4 text-brand-ink mt-1 shrink-0" />
            <div>
              <div className="font-medium text-ink">Campus Desk</div>
              <div>+91 20 4852 1900</div>
            </div>
          </div>
          <div className="flex items-start gap-3 text-sm text-ink-muted">
            <MapPin className="h-4 w-4 text-brand-ink mt-1 shrink-0" />
            <div>
              <div className="font-medium text-ink">Deployment</div>
              <div>Localhost &amp; Controlled College LAN</div>
            </div>
          </div>
        </div>

        <div className="card-surface lg:col-span-2 p-6 sm:p-8">
          {submitted && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-4 text-sm text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Enquiry submitted successfully</div>
                <div className="text-xs mt-0.5">
                  Your message has been logged to the database and is visible in Admin &rarr; Contact Enquiries.
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="mb-5 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-3.5 text-sm text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-ink mb-1.5">Full Name *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Prof. Anjali Deshmukh"
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink mb-1.5">Email *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="anjali@college.edu.in"
                  className="input-field"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-ink mb-1.5">
                  College / Organization *
                </label>
                <input
                  type="text"
                  required
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  placeholder="Pune Institute of Computer Tech"
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink mb-1.5">
                  Phone Number (Optional)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="input-field"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-ink mb-1.5">Enquiry Type *</label>
                <select
                  value={enquiryType}
                  onChange={(e) => setEnquiryType(e.target.value as EnquiryType)}
                  className="input-field"
                >
                  <option value="General Enquiry">General Enquiry</option>
                  <option value="Host a CTF">Host a CTF</option>
                  <option value="Pricing">Pricing</option>
                  <option value="Technical Support">Technical Support</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-ink mb-1.5">Subject *</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Campus CTF hosting enquiry"
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-ink mb-1.5">Message *</label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us about your expected participant count, dates, or technical requirements..."
                className="input-field"
              />
            </div>

            <button type="submit" className="btn-primary">
              <Send className="h-4 w-4" /> Send Enquiry
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
