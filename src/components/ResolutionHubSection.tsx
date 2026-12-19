import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MapPin,
  MessageCircle,
  Phone,
} from 'lucide-react';
import {
  CATEGORY_META,
  formatBengaliDate,
  safeExternalUrl,
  type CivicReport,
} from '../types/civic';

interface ResolutionHubSectionProps {
  resolvedReports: CivicReport[];
  onFocusOnMap: (report: CivicReport) => void;
  onOpenMedia: (report: CivicReport) => void;
  onJumpToReportForm: () => void;
}

const RESOLUTION_STEPS = [
  {
    index: '০১',
    title: 'সমস্যা নথিভুক্তি',
    description:
      'মানচিত্রে অবস্থান চিহ্নিত করে সত্য বিবরণ, ছবি বা ভিডিও প্রমাণসহ রিপোর্ট জমা দিন।',
  },
  {
    index: '০২',
    title: 'তথ্য ও প্রমাণ যাচাই',
    description:
      'বাংলা নাগরিক মঞ্চ (Indians Youth WB)-এর স্বেচ্ছাসেবক দল তথ্য ও অবস্থান যাচাই করে সাধারণের জন্য প্রকাশ করেন।',
  },
  {
    index: '০৩',
    title: 'নাগরিক সমর্থন ও উপস্থাপন',
    description:
      'এলাকার অন্য বাসিন্দারা সমর্থন জানান এবং বিষয়টি সংশ্লিষ্ট দপ্তরের নজরে আনা হয়।',
  },
  {
    index: '০৪',
    title: 'সমাধান নিশ্চিতকরণ',
    description:
      'কাজ সম্পন্ন হলে সরকারি প্রমাণ বা নোটসহ তা সমাধানকৃত তালিকায় সবার সামনে তুলে ধরা হয়।',
  },
] as const;

export function ResolutionHubSection({
  resolvedReports,
  onFocusOnMap,
  onOpenMedia,
  onJumpToReportForm,
}: ResolutionHubSectionProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText('8768853495');
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <section
      id="solutions"
      className="bg-surface border-y border-line py-14 sm:py-16"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-12">
        {/* Section Heading */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-indigo-mid mb-1">
              বাংলা নাগরিক মঞ্চ পশ্চিমবঙ্গ · Indians Youth WB
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-indigo-deep mb-2">
              সমস্যার সমাধান
            </h2>
            <p className="text-sm sm:text-base text-ink-muted leading-relaxed">
              অভিযোগ জমা দেওয়াই শেষ নয় — যাচাই, নাগরিক সমর্থন এবং প্রমাণভিত্তিক অনুসরণের মাধ্যমে প্রতিটি সমস্যা সমাধানের দিকে এগিয়ে নিয়ে যাওয়াই আমাদের লক্ষ্য।
            </p>
          </div>
          <button
            type="button"
            onClick={onJumpToReportForm}
            className="px-5 py-2.5 bg-marigold text-indigo-deep text-sm font-bold rounded-lg hover:bg-marigold-hover transition-colors whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer"
          >
            নতুন সমস্যা জানান
          </button>
        </div>

        {/* 4-Step Editorial Resolution Process */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-2 border-t border-line">
          {RESOLUTION_STEPS.map((step) => (
            <div key={step.index} className="pt-4 space-y-2">
              <div className="font-display text-sm font-bold text-indigo-mid tabular-nums">
                {step.index}
              </div>
              <h3 className="font-display text-lg font-semibold text-indigo-deep">
                {step.title}
              </h3>
              <p className="text-sm text-ink-muted leading-relaxed">
                {step.description}
              </p>
            </div>
          ))}
        </div>

        {/* Live Resolved Reports Showcase */}
        <div className="pt-4 border-t border-line">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-6">
            <h3 className="font-display text-xl font-bold text-indigo-deep">
              সমাধানকৃত সমস্যার রেকর্ড
            </h3>
            <span className="text-xs text-ink-muted tabular-nums">
              মোট সমাধান হয়েছে: <strong className="text-status-verified">{resolvedReports.length}</strong>
            </span>
          </div>

          {resolvedReports.length === 0 ? (
            <div className="bg-paper border border-line rounded-xl p-8 text-center">
              <CheckCircle2
                className="w-7 h-7 text-status-verified mx-auto mb-3"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-indigo-deep mb-1">
                সমাধান হওয়া সমস্যাগুলো এখানে সংরক্ষিত থাকবে
              </p>
              <p className="text-xs sm:text-sm text-ink-muted max-w-lg mx-auto">
                কোনো যাচাইকৃত রিপোর্টের সমাধান সম্পন্ন হলে অ্যাডমিন সমাধানের বিবরণ ও প্রমাণসহ সেটি এখানে প্রকাশ করবেন।
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {resolvedReports.map((report) => {
                const catMeta = CATEGORY_META[report.category];
                const proofUrl = report.resolutionSourceUrl
                  ? safeExternalUrl(report.resolutionSourceUrl)
                  : null;
                return (
                  <article
                    key={report.id}
                    className="bg-paper border border-line rounded-xl p-6 space-y-3"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                      <span className="font-semibold text-status-verified">
                        সমাধান হয়েছে
                      </span>
                      <span aria-hidden="true">·</span>
                      <span style={{ color: catMeta.pinColor }} className="font-semibold">
                        {catMeta.shortLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {formatBengaliDate(report.resolvedAt || report.updatedAt)}
                      </span>
                    </div>

                    <h4 className="font-display text-lg font-semibold text-indigo-deep leading-snug">
                      {report.title}
                    </h4>

                    <div className="text-xs text-ink-subtle flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {report.area ? `${report.area}, ` : ''}
                        {report.district}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {report.supportCount} জন সমর্থন করেছেন
                      </span>
                    </div>

                    {report.resolutionNote ? (
                      <p className="text-sm text-ink leading-relaxed bg-surface border border-line rounded-lg p-3.5">
                        <strong className="font-semibold text-indigo-deep">সমাধানের বিবরণ: </strong>
                        {report.resolutionNote}
                      </p>
                    ) : (
                      <p className="text-sm text-ink-muted leading-relaxed line-clamp-2">
                        {report.details}
                      </p>
                    )}

                    <div className="pt-2 flex flex-wrap items-center gap-4 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => onFocusOnMap(report)}
                        className="text-indigo-deep hover:underline cursor-pointer"
                      >
                        মানচিত্রে অবস্থান
                      </button>
                      {report.mediaUrl && (
                        <button
                          type="button"
                          onClick={() => onOpenMedia(report)}
                          className="text-indigo-deep hover:underline cursor-pointer"
                        >
                          ছবি/ভিডিও দেখুন
                        </button>
                      )}
                      {proofUrl && (
                        <a
                          href={proofUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-status-verified hover:underline"
                        >
                          সমাধানের প্রমাণ
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Direct WhatsApp & Platform Contact Number */}
        <div className="bg-paper border border-line rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-indigo-mid">
              WhatsApp নাম্বার · বাংলা নাগরিক মঞ্চ পশ্চিমবঙ্গ
            </p>
            <a
              href="https://wa.me/918768853495"
              target="_blank"
              rel="noopener noreferrer"
              className="font-display text-2xl font-bold text-indigo-deep hover:text-status-verified transition-colors tabular-nums inline-block"
            >
              8768853495
            </a>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href="https://wa.me/918768853495"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-status-verified text-white text-sm font-semibold rounded-lg hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              WhatsApp
            </a>
            <a
              href="tel:+918768853495"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-deep text-white text-sm font-semibold rounded-lg hover:bg-indigo-mid transition-colors whitespace-nowrap"
            >
              <Phone className="w-4 h-4" aria-hidden="true" />
              কল করুন
            </a>
            <button
              type="button"
              onClick={() => {
                void handleCopy();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-surface border border-line-strong text-indigo-deep text-sm font-semibold rounded-lg hover:bg-indigo-soft transition-colors whitespace-nowrap cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-status-verified" aria-hidden="true" />
                  কপি হয়েছে
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  কপি
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
