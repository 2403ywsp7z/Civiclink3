import React from 'react';
import { ArrowRight, ArrowUpRight, ClipboardCheck, ExternalLink, FileText, ShieldCheck } from 'lucide-react';

const PORTAL_URL = 'https://aaplesarkar.mahaonline.gov.in/en/Login/';
const SERVICES_URL = 'https://aaplesarkar.mahaonline.gov.in/en/CommonForm/CitizenServices_RTS';

export const AapleSarkarPage: React.FC = () => (
  <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
    <section className="rounded-3xl border border-primary/20 bg-gradient-to-br from-card via-primary/5 to-card p-6 shadow-xl sm:p-10">
      <p className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-primary">
        <ShieldCheck className="h-4 w-4" /> Government of Maharashtra portal
      </p>
      <div className="mt-5 grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-fg sm:text-4xl">Aaple Sarkar services</h1>
          <p className="mt-4 max-w-3xl text-sm leading-7 text-fg-secondary sm:text-base">
            Find Maharashtra’s notified online public services and continue on the official Aaple Sarkar portal. Check the portal to confirm which service applies to your request.
          </p>
        </div>
        <a href={PORTAL_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-fg shadow-lg transition hover:bg-primary-hover">
          Open official portal <ExternalLink className="h-4 w-4" />
        </a>
      </div>
    </section>

    <section className="mt-8 grid gap-5 md:grid-cols-2">
      <article className="rounded-2xl border border-line bg-card p-6 shadow-lg">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><FileText className="h-5 w-5" /></span>
        <h2 className="mt-4 text-lg font-bold text-fg">Find a notified service</h2>
        <p className="mt-2 text-sm leading-6 text-fg-secondary">Browse the services listed by the Maharashtra portal and check their eligibility, documents, and process there.</p>
        <a href={SERVICES_URL} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-primary hover:underline">Browse official services <ArrowUpRight className="h-4 w-4" /></a>
      </article>
      <article className="rounded-2xl border border-line bg-card p-6 shadow-lg">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-success/10 text-success"><ClipboardCheck className="h-5 w-5" /></span>
        <h2 className="mt-4 text-lg font-bold text-fg">Track an Aaple Sarkar application</h2>
        <p className="mt-2 text-sm leading-6 text-fg-secondary">Use the application ID issued by Aaple Sarkar to check that application on its official portal.</p>
        <a href={PORTAL_URL} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-primary hover:underline">Go to Aaple Sarkar <ArrowUpRight className="h-4 w-4" /></a>
      </article>
    </section>

    <section className="mt-8 rounded-2xl border border-warning/30 bg-warning/10 p-5 sm:p-6">
      <h2 className="font-bold text-fg">Aaple Sarkar and CivicLink are separate</h2>
      <p className="mt-2 text-sm leading-6 text-fg-secondary">This page only links to official information. It does not send your details to Aaple Sarkar. A CivicLink complaint reference and an Aaple Sarkar application ID belong to separate systems and cannot be used interchangeably.</p>
      <a href={PORTAL_URL} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-card px-4 text-sm font-semibold text-fg hover:bg-card-muted">Continue on the official site <ArrowRight className="h-4 w-4" /></a>
    </section>
  </main>
);

export default AapleSarkarPage;
