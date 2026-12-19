import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { AlertCircle, CheckCircle2, Loader2, LogIn, ShieldCheck } from 'lucide-react';
import {
  DEFAULT_MAP_CENTER,
  REPORT_CATEGORIES,
  type ReportCategory,
} from '../types/civic';
import {
  OTHER_AREA_OPTION,
  WEST_BENGAL_DISTRICT_NAMES,
  WEST_BENGAL_LOCATIONS,
} from '../data/westBengalLocations';
import {
  submitReport,
  type DraftMediaAttachment,
} from '../lib/civicService';
import { LocationPickerMap } from './LocationPickerMap';
import { MediaUploader } from './MediaUploader';

interface ReportFormSectionProps {
  user: User | null;
  onSignIn: () => void;
  isSigningIn: boolean;
  onReportSubmitted: () => void;
}

export function ReportFormSection({
  user,
  onSignIn,
  isSigningIn,
  onReportSubmitted,
}: ReportFormSectionProps) {
  const [category, setCategory] = useState<ReportCategory | ''>('');
  const [title, setTitle] = useState('');
  const [district, setDistrict] = useState('');
  const [selectedArea, setSelectedArea] = useState('');
  const [customArea, setCustomArea] = useState('');
  const [details, setDetails] = useState('');
  const [mediaItems, setMediaItems] = useState<DraftMediaAttachment[]>([]);
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});

  const [lat, setLat] = useState(DEFAULT_MAP_CENTER.lat);
  const [lng, setLng] = useState(DEFAULT_MAP_CENTER.lng);
  const [locationLabel, setLocationLabel] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const districtData = district ? WEST_BENGAL_LOCATIONS[district] : null;
  const isOtherAreaSelected = selectedArea === OTHER_AREA_OPTION;

  const handleDistrictChange = (nextDistrict: string) => {
    setDistrict(nextDistrict);
    setSelectedArea('');
    setCustomArea('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!user) {
      setErrorMsg('রিপোর্ট জমা দিতে অনুগ্রহ করে প্রথমে Google অ্যাকাউন্ট দিয়ে সাইন ইন করুন।');
      return;
    }
    if (!category) {
      setErrorMsg('অনুগ্রহ করে একটি বিভাগ বেছে নিন।');
      return;
    }
    if (!district || !WEST_BENGAL_LOCATIONS[district]) {
      setErrorMsg('অনুগ্রহ করে তালিকা থেকে জেলা বেছে নিন।');
      return;
    }
    if (isOtherAreaSelected && customArea.trim().length < 2) {
      setErrorMsg('অনুগ্রহ করে ব্লক / থানা / পুরসভার নাম লিখুন।');
      return;
    }
    if (title.trim().length < 4) {
      setErrorMsg('সংক্ষিপ্ত শিরোনাম কমপক্ষে ৪ অক্ষরের হতে হবে।');
      return;
    }
    if (details.trim().length < 10) {
      setErrorMsg('ঘটনার বিবরণ কমপক্ষে ১০ অক্ষরের লিখুন।');
      return;
    }

    const resolvedArea = isOtherAreaSelected
      ? customArea.trim()
      : selectedArea.trim();

    setSubmitting(true);
    setUploadProgress({});
    try {
      await submitReport({
        category,
        title,
        district,
        area: resolvedArea,
        details,
        mediaItems,
        lat,
        lng,
        locationLabel: locationLabel || `${resolvedArea ? `${resolvedArea}, ` : ''}${district}`,
        realName: '',
        contactInfo: '',
        isAnonymous: true,
        onUploadProgress: (itemId, percent) => {
          setUploadProgress((prev) => ({ ...prev, [itemId]: percent }));
        },
      });

      // Clean up temporary blob preview URLs
      for (const item of mediaItems) {
        if (item.source === 'file' && item.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(item.previewUrl);
        }
      }

      setCategory('');
      setTitle('');
      setDistrict('');
      setSelectedArea('');
      setCustomArea('');
      setDetails('');
      setMediaItems([]);
      setUploadProgress({});
      setLocationLabel('');
      setLat(DEFAULT_MAP_CENTER.lat);
      setLng(DEFAULT_MAP_CENTER.lng);

      setSuccessMsg(
        'ধন্যবাদ! আপনার রিপোর্ট নিরাপদে জমা হয়েছে। যাচাই সম্পন্ন হলে এটি মানচিত্র ও সবার তালিকায় প্রকাশিত হবে।',
      );
      onReportSubmitted();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'রিপোর্ট জমা হয়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="report" className="max-w-4xl mx-auto px-4 sm:px-6 py-14 sm:py-16">
      <div className="mb-8">
        <p className="text-xs font-semibold text-indigo-mid mb-1">
          নাগরিক অভিযোগ ও তথ্য জমা
        </p>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-indigo-deep mb-2">
          আপনার সমস্যা জানান
        </h2>
        <p className="text-sm sm:text-base text-ink-muted max-w-2xl">
          সত্য ও প্রমাণযোগ্য তথ্য দিন। মানচিত্রে সঠিক অবস্থান চিহ্নিত করলে যাচাই প্রক্রিয়া দ্রুত সম্পন্ন হয়।
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-surface border border-line rounded-xl p-6 sm:p-8 shadow-sm space-y-6"
        noValidate
      >
        {/* Sign-in prompt strip if unauthenticated */}
        {!user && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg bg-indigo-soft border border-line">
            <div className="text-sm text-indigo-deep">
              <strong className="font-semibold">নিরাপদ জমার জন্য সাইন ইন করুন:</strong>{' '}
              <span className="text-ink-muted">
                ভুয়া তথ্য রোধে Google অ্যাকাউন্ট ব্যবহার করা হয়; আপনার নাম বা ফোন নম্বর প্রকাশ করা হয় না।
              </span>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-deep text-white text-sm font-semibold rounded-lg hover:bg-indigo-mid transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              {isSigningIn ? 'সাইন ইন হচ্ছে…' : 'Google দিয়ে সাইন ইন'}
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label htmlFor="report-category" className="block text-sm font-semibold text-indigo-deep mb-1.5">
              বিষয় <span className="text-status-danger">*</span>
            </label>
            <select
              id="report-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ReportCategory | '')}
              required
              className="w-full h-11 px-3 bg-surface border border-line-strong rounded-lg text-sm text-ink focus:outline-none focus:border-indigo-deep focus:ring-2 focus:ring-indigo-deep/15"
            >
              <option value="">বেছে নিন</option>
              {REPORT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="report-district" className="block text-sm font-semibold text-indigo-deep mb-1.5">
              জেলা <span className="text-status-danger">*</span>
            </label>
            <select
              id="report-district"
              value={district}
              onChange={(e) => handleDistrictChange(e.target.value)}
              required
              className="w-full h-11 px-3 bg-surface border border-line-strong rounded-lg text-sm text-ink focus:outline-none focus:border-indigo-deep focus:ring-2 focus:ring-indigo-deep/15"
            >
              <option value="">জেলা বেছে নিন</option>
              {WEST_BENGAL_DISTRICT_NAMES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label htmlFor="report-area" className="block text-sm font-semibold text-indigo-deep mb-1.5">
              ব্লক / থানা / পুরসভা
            </label>
            <select
              id="report-area"
              value={selectedArea}
              onChange={(e) => {
                setSelectedArea(e.target.value);
                if (e.target.value !== OTHER_AREA_OPTION) {
                  setCustomArea('');
                }
              }}
              disabled={!districtData}
              className="w-full h-11 px-3 bg-surface border border-line-strong rounded-lg text-sm text-ink disabled:bg-paper disabled:text-ink-subtle disabled:cursor-not-allowed focus:outline-none focus:border-indigo-deep focus:ring-2 focus:ring-indigo-deep/15"
            >
              {!districtData ? (
                <option value="">আগে জেলা বেছে নিন</option>
              ) : (
                <>
                  <option value="">বেছে নিন</option>
                  {districtData.blocks.length > 0 && (
                    <optgroup label="ব্লক (গ্রামীণ)">
                      {districtData.blocks.map((block) => (
                        <option key={`block-${block}`} value={`ব্লক: ${block}`}>
                          {block}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {districtData.policeStations.length > 0 && (
                    <optgroup label="থানা">
                      {districtData.policeStations.map((ps) => (
                        <option key={`ps-${ps}`} value={`থানা: ${ps}`}>
                          {ps}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {districtData.municipalities.length > 0 && (
                    <optgroup label="পুরসভা / পুরনিগম (শহর)">
                      {districtData.municipalities.map((muni) => (
                        <option key={`muni-${muni}`} value={`পুরসভা: ${muni}`}>
                          {muni}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <option value={OTHER_AREA_OPTION}>{OTHER_AREA_OPTION}</option>
                </>
              )}
            </select>
          </div>

          <div>
            <label htmlFor="report-title" className="block text-sm font-semibold text-indigo-deep mb-1.5">
              সমস্যার সংক্ষিপ্ত শিরোনাম <span className="text-status-danger">*</span>
            </label>
            <input
              id="report-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="যেমন: স্বাস্থ্যকেন্দ্রে রাতে ডাক্তার থাকেন না"
              maxLength={140}
              required
              className="w-full h-11 px-3.5 bg-surface border border-line-strong rounded-lg text-sm text-ink placeholder:text-ink-subtle focus:outline-none focus:border-indigo-deep focus:ring-2 focus:ring-indigo-deep/15"
            />
          </div>
        </div>

        {isOtherAreaSelected && (
          <div>
            <label htmlFor="report-custom-area" className="block text-sm font-semibold text-indigo-deep mb-1.5">
              ব্লক / থানা / পুরসভার নাম লিখুন <span className="text-status-danger">*</span>
            </label>
            <input
              id="report-custom-area"
              value={customArea}
              onChange={(e) => setCustomArea(e.target.value)}
              placeholder="আপনার ব্লক, থানা বা পুরসভার নাম লিখুন"
              maxLength={120}
              required
              className="w-full h-11 px-3.5 bg-surface border border-line-strong rounded-lg text-sm text-ink placeholder:text-ink-subtle focus:outline-none focus:border-indigo-deep focus:ring-2 focus:ring-indigo-deep/15"
            />
          </div>
        )}

        {/* Google Maps Location Picker */}
        <div className="pt-2 border-t border-line">
          <div className="mb-2">
            <span className="block text-sm font-semibold text-indigo-deep">
              মানচিত্রে অবস্থান চিহ্নিত করুন
            </span>
            <span className="text-xs text-ink-muted">
              অনুসন্ধান করুন, বর্তমান অবস্থান নিন, অথবা সরাসরি মানচিত্রে ক্লিক করে পিন বসান।
            </span>
          </div>
          <LocationPickerMap
            lat={lat}
            lng={lng}
            locationLabel={locationLabel}
            onChangeLocation={(loc) => {
              setLat(loc.lat);
              setLng(loc.lng);
              if (loc.label) setLocationLabel(loc.label);
            }}
          />
        </div>

        <div>
          <label htmlFor="report-details" className="block text-sm font-semibold text-indigo-deep mb-1.5">
            ঘটনার বিবরণ (তারিখ, স্থান, কী ঘটেছে) <span className="text-status-danger">*</span>
          </label>
          <textarea
            id="report-details"
            rows={5}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            maxLength={2000}
            required
            placeholder="সত্য ঘটনা সহজ ভাষায় লিখুন"
            className="w-full p-3.5 bg-surface border border-line-strong rounded-lg text-sm text-ink placeholder:text-ink-subtle focus:outline-none focus:border-indigo-deep focus:ring-2 focus:ring-indigo-deep/15 resize-y"
          />
          <div className="text-right text-xs text-ink-subtle mt-1 tabular-nums">
            {details.length} / 2000
          </div>
        </div>

        <div className="pt-2 border-t border-line">
          <MediaUploader
            items={mediaItems}
            onChange={setMediaItems}
            uploadProgress={uploadProgress}
            disabled={submitting}
          />
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-lg bg-status-danger-bg border border-status-danger/20 text-sm text-status-danger"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="flex items-start gap-2.5 p-3.5 rounded-lg bg-status-verified-bg border border-status-verified/20 text-sm text-status-verified"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
          <button
            type="submit"
            disabled={submitting || !user}
            className="inline-flex items-center justify-center gap-2 px-7 py-3 bg-marigold text-indigo-deep text-sm sm:text-base font-bold rounded-lg hover:bg-marigold-hover disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            {submitting ? 'জমা হচ্ছে…' : 'জমা দিন'}
          </button>

          <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
            <ShieldCheck className="w-4 h-4 text-status-verified shrink-0" aria-hidden="true" />
            কোনো ব্যক্তিগত নাম বা ফোন নম্বর চাওয়া বা প্রকাশ করা হয় না।
          </span>
        </div>

        <div className="bg-status-progress-bg border border-marigold/50 rounded-lg p-4 text-xs sm:text-sm text-ink leading-relaxed">
          কেবল সত্য ও প্রমাণযোগ্য তথ্য দিন। যাচাইয়ের পরই রিপোর্ট প্রকাশ হবে। যেকোনো সহায়তায় WhatsApp করুন:{' '}
          <a
            href="https://wa.me/918768853495"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold tabular-nums text-indigo-deep hover:underline"
          >
            8768853495
          </a>
        </div>
      </form>
    </section>
  );
}
