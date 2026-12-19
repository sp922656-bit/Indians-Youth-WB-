import React, { useCallback, useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  ArrowRight,
  ClipboardCheck,
  GraduationCap,
  HeartPulse,
  LogIn,
  LogOut,
  Scale,
  Shield,
} from 'lucide-react';
import {
  auth,
  googleProvider,
  isAdminUser,
  testConnection,
} from './lib/firebase';
import {
  deleteReportById,
  fetchAllReportsForAdmin,
  fetchMyReports,
  fetchPromises,
  fetchVerifiedReports,
  loadSampleCivicData,
  resolveReportWithNote,
  updateReportStatus,
  upvoteReport,
} from './lib/civicService';
import {
  CATEGORY_META,
  type CivicReport,
  type PromiseItem,
  type ReportCategory,
  type ReportStatus,
} from './types/civic';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CivicMapExplorer } from './components/CivicMapExplorer';
import { ReportsFeedSection } from './components/ReportsFeedSection';
import { ReportFormSection } from './components/ReportFormSection';
import { PromiseTrackerSection } from './components/PromiseTrackerSection';
import { MediaGalleryModal } from './components/MediaGalleryModal';
import { ResolutionHubSection } from './components/ResolutionHubSection';

const LOGO_IMG = '/assets/aistudio/IMG_20260530_133621_593_6267a5e4.webp';
const HERO_IMG = '/src/assets/images/hero_bengal_civic_1797641849775.jpg';
const HEALTH_IMG = '/src/assets/images/civic_health_clinic_1797641849752.jpg';
const SCHOOL_IMG = '/src/assets/images/civic_school_courtyard_1797641850271.jpg';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? '';

function getVoteStorageKey(uid: string): string {
  return `amak_votes_${uid}`;
}

function loadLocalVotes(uid: string | undefined): Record<string, boolean> {
  if (!uid) return {};
  try {
    const raw = window.localStorage.getItem(getVoteStorageKey(uid));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function saveLocalVote(uid: string, reportId: string): void {
  try {
    const current = loadLocalVotes(uid);
    current[reportId] = true;
    window.localStorage.setItem(getVoteStorageKey(uid), JSON.stringify(current));
  } catch {
    // Ignore storage quota errors
  }
}

function AppContent() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [publicReports, setPublicReports] = useState<CivicReport[]>([]);
  const [myReports, setMyReports] = useState<CivicReport[]>([]);
  const [adminReports, setAdminReports] = useState<CivicReport[]>([]);
  const [promises, setPromises] = useState<PromiseItem[]>([]);

  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<ReportCategory | 'ALL'>('ALL');
  const [focusTarget, setFocusTarget] = useState<{
    lat: number;
    lng: number;
    zoom: number;
    reportId?: string;
    nonce: number;
  } | null>(null);

  const [votedIds, setVotedIds] = useState<Record<string, boolean>>({});
  const [upvotingId, setUpvotingId] = useState<string | null>(null);
  const [loadingSamples, setLoadingSamples] = useState(false);
  const [galleryReport, setGalleryReport] = useState<CivicReport | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [healthImgFailed, setHealthImgFailed] = useState(false);
  const [schoolImgFailed, setSchoolImgFailed] = useState(false);

  const admin = isAdminUser(user);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3500);
  }, []);

  // Listen for Google Maps quota exceeded event (Demo/GHP key Tier 1/2 defense)
  useEffect(() => {
    const handleQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  // Startup Firestore connection check & Auth listener
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setVotedIds(loadLocalVotes(nextUser?.uid));
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const refreshPublicData = useCallback(async () => {
    setDataError(null);
    try {
      const [reportsData, promisesData] = await Promise.all([
        fetchVerifiedReports(),
        fetchPromises(),
      ]);
      setPublicReports(reportsData);
      setPromises(promisesData);
    } catch {
      setDataError('তথ্য লোড করতে সমস্যা হয়েছে। অনুগ্রহ করে ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।');
    } finally {
      setLoadingData(false);
    }
  }, []);

  const refreshUserScopedData = useCallback(async (activeUser: User | null) => {
    if (!activeUser) {
      setMyReports([]);
      setAdminReports([]);
      return;
    }
    try {
      const mine = await fetchMyReports(activeUser.uid);
      setMyReports(mine);
      if (isAdminUser(activeUser)) {
        const all = await fetchAllReportsForAdmin();
        setAdminReports(all);
      } else {
        setAdminReports([]);
      }
    } catch {
      // Errors logged via handleFirestoreError
    }
  }, []);

  useEffect(() => {
    void refreshPublicData();
  }, [refreshPublicData]);

  useEffect(() => {
    if (!authReady) return;
    void refreshUserScopedData(user);
  }, [authReady, user, refreshUserScopedData]);

  const handleSignIn = useCallback(async () => {
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('সফলভাবে সাইন ইন হয়েছে।');
    } catch {
      showToast('সাইন ইন সম্পন্ন হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setIsSigningIn(false);
    }
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    try {
      await signOut(auth);
      showToast('সাইন আউট সম্পন্ন হয়েছে।');
    } catch {
      showToast('সাইন আউট করতে সমস্যা হয়েছে।');
    }
  }, [showToast]);

  const handleUpvote = useCallback(
    async (reportId: string) => {
      if (!user) {
        showToast('সমর্থন জানাতে অনুগ্রহ করে আগে Google দিয়ে সাইন ইন করুন।');
        return;
      }
      setUpvotingId(reportId);
      try {
        const result = await upvoteReport(reportId);
        saveLocalVote(user.uid, reportId);
        setVotedIds((prev) => ({ ...prev, [reportId]: true }));
        if (result === 'added') {
          setPublicReports((prev) =>
            prev.map((r) =>
              r.id === reportId ? { ...r, supportCount: r.supportCount + 1 } : r,
            ),
          );
          setAdminReports((prev) =>
            prev.map((r) =>
              r.id === reportId ? { ...r, supportCount: r.supportCount + 1 } : r,
            ),
          );
          showToast('ধন্যবাদ! আপনার সমর্থন যুক্ত হয়েছে।');
        } else {
          showToast('আপনি আগেই এই সমস্যায় সমর্থন জানিয়েছেন।');
        }
      } catch {
        showToast('সমর্থন যুক্ত করা যায়নি। আবার চেষ্টা করুন।');
      } finally {
        setUpvotingId(null);
      }
    },
    [user, showToast],
  );

  const handleFocusOnMap = useCallback((report: CivicReport) => {
    setFocusTarget({
      lat: report.lat,
      lng: report.lng,
      zoom: 14,
      reportId: report.id,
      nonce: Date.now(),
    });
    const el = document.getElementById('map');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleJumpToSection = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleCategoryPick = useCallback(
    (cat: ReportCategory) => {
      setSelectedCategory(cat);
      handleJumpToSection('map');
    },
    [handleJumpToSection],
  );

  const handleAdminUpdateStatus = useCallback(
    async (reportId: string, status: ReportStatus) => {
      try {
        await updateReportStatus(reportId, status);
        await Promise.all([refreshPublicData(), refreshUserScopedData(user)]);
        showToast('রিপোর্টের অবস্থা হালনাগাদ করা হয়েছে।');
      } catch {
        showToast('অবস্থা পরিবর্তন করা যায়নি।');
      }
    },
    [refreshPublicData, refreshUserScopedData, user, showToast],
  );

  const handleAdminResolve = useCallback(
    async (reportId: string, note: string, sourceUrl: string) => {
      await resolveReportWithNote(reportId, note, sourceUrl);
      await Promise.all([refreshPublicData(), refreshUserScopedData(user)]);
      showToast('রিপোর্টটি সমাধান হিসেবে প্রকাশ করা হয়েছে।');
    },
    [refreshPublicData, refreshUserScopedData, user, showToast],
  );

  const handleDeleteReport = useCallback(
    async (reportId: string) => {
      try {
        await deleteReportById(reportId);
        await Promise.all([refreshPublicData(), refreshUserScopedData(user)]);
        showToast('রিপোর্ট মুছে ফেলা হয়েছে।');
      } catch {
        showToast('রিপোর্ট মুছে ফেলা যায়নি।');
      }
    },
    [refreshPublicData, refreshUserScopedData, user, showToast],
  );

  const handleLoadSamples = useCallback(async () => {
    setLoadingSamples(true);
    try {
      const { addedCount } = await loadSampleCivicData();
      await Promise.all([refreshPublicData(), refreshUserScopedData(user)]);
      showToast(
        addedCount > 0
          ? 'নমুনা রিপোর্ট ও প্রতিশ্রুতি সফলভাবে লোড হয়েছে।'
          : 'নমুনা তথ্য আগেই লোড করা আছে।',
      );
    } catch {
      showToast('নমুনা তথ্য লোড করতে সমস্যা হয়েছে।');
    } finally {
      setLoadingSamples(false);
    }
  }, [refreshPublicData, refreshUserScopedData, user, showToast]);

  const filteredMapReports =
    selectedCategory === 'ALL'
      ? publicReports
      : publicReports.filter((r) => r.category === selectedCategory);

  const resolvedReports = publicReports.filter((r) => r.status === 'resolved');
  const totalSupports = publicReports.reduce((sum, r) => sum + (r.supportCount || 0), 0);
  const activePromisesCount = promises.filter((p) => p.status !== 'completed').length;

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      {/* Demo/GHP Google Maps Quota Banner */}
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="bg-indigo-deep text-white sticky top-0 z-40 border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 font-display text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            <img
              src={LOGO_IMG}
              alt="Indians Youth WB লোগো"
              className="w-10 h-10 rounded-full object-cover bg-black shrink-0"
            />
            <span className="truncate max-w-[175px] sm:max-w-none">
              সমস্যার সমাধান · বাংলা নাগরিক মঞ্চ
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-white/85">
            <a href="#map" className="hover:text-marigold transition-colors whitespace-nowrap shrink-0">
              ম্যাপ
            </a>
            <a href="#solutions" className="hover:text-marigold transition-colors whitespace-nowrap shrink-0">
              সমাধান
            </a>
            <a href="#reports" className="hover:text-marigold transition-colors whitespace-nowrap shrink-0">
              রিপোর্টসমূহ
            </a>
            <a href="#tracker" className="hover:text-marigold transition-colors whitespace-nowrap shrink-0">
              প্রতিশ্রুতি
            </a>
          </nav>

          <button
            type="button"
            onClick={() => handleJumpToSection('report')}
            className="px-4 py-2 bg-marigold text-indigo-deep text-sm font-bold rounded-lg hover:bg-marigold-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            সমস্যা জানান
          </button>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Editorial Hero Split */}
        <section className="bg-indigo-deep text-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
              <div className="inline-flex items-center gap-3">
                <img
                  src={LOGO_IMG}
                  alt="Indians Youth WB"
                  className="w-11 h-11 rounded-full object-cover bg-black shrink-0"
                />
                <p className="text-sm font-semibold text-marigold">
                  বাংলা নাগরিক মঞ্চ পশ্চিমবঙ্গ · Indians Youth WB
                </p>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold leading-[1.2] text-white">
                সমস্যার সমাধান — আপনার এলাকায়, আপনার কণ্ঠে
              </h1>
              <p className="text-base sm:text-lg text-white/85 leading-relaxed max-w-xl">
                স্বাস্থ্য, শিক্ষা, আইনশৃঙ্খলা ও দুর্নীতির তথ্য ছবি, ভিডিও ও গুগল ম্যাপ অবস্থানসহ জানান। যাচাইকৃত রিপোর্ট ও সমাধানের অগ্রগতি সবার সামনে তুলে ধরা হয়।
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => handleJumpToSection('report')}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-marigold text-indigo-deep text-base font-bold rounded-lg hover:bg-marigold-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  সমস্যা জানান
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <a
                  href="#map"
                  className="text-sm font-semibold text-white/90 hover:text-marigold underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
                >
                  মানচিত্রে দেখুন
                </a>
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col">
              <div className="w-full h-64 sm:h-80 lg:h-full min-h-[280px] rounded-xl overflow-hidden bg-indigo-mid/40 border border-white/15 relative">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMG}
                    alt="পশ্চিমবঙ্গের একটি পাড়ার প্রাত্যহিক নাগরিক জীবন"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-indigo-mid to-indigo-deep flex items-center justify-center p-6 text-center text-white/80 text-sm">
                    পশ্চিমবঙ্গ নাগরিক উদ্যোগ
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Full-Width 4-Column Operational Summary & Account Strip */}
        <section className="bg-surface border-b border-line">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6 items-center">
            <div>
              <div className="text-xs text-ink-muted">যাচাইকৃত রিপোর্ট</div>
              <div className="font-display text-2xl font-bold text-indigo-deep tabular-nums">
                {publicReports.length}
              </div>
            </div>
            <div>
              <div className="text-xs text-ink-muted">মোট নাগরিক সমর্থন</div>
              <div className="font-display text-2xl font-bold text-indigo-deep tabular-nums">
                {totalSupports}
              </div>
            </div>
            <div>
              <div className="text-xs text-ink-muted">চলমান প্রতিশ্রুতি</div>
              <div className="font-display text-2xl font-bold text-indigo-deep tabular-nums">
                {activePromisesCount}
              </div>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <div className="text-xs text-ink-muted">WhatsApp নাম্বার</div>
                <a
                  href="https://wa.me/918768853495"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-display text-xl sm:text-2xl font-bold text-indigo-deep hover:text-status-verified transition-colors tabular-nums whitespace-nowrap"
                >
                  8768853495
                </a>
              </div>
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    void handleSignOut();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-indigo-deep border border-line-strong rounded-md hover:bg-indigo-soft whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  লগআউট
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    void handleSignIn();
                  }}
                  disabled={isSigningIn}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-deep border border-line-strong rounded-md hover:bg-indigo-soft whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  সাইন ইন
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Interactive Google Maps Civic Atlas */}
        <CivicMapExplorer
          reports={filteredMapReports}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          focusTarget={focusTarget}
          votedIds={votedIds}
          onUpvote={(id) => {
            void handleUpvote(id);
          }}
          onOpenMedia={(report) => setGalleryReport(report)}
          upvotingId={upvotingId}
          onJumpToReportForm={() => handleJumpToSection('report')}
        />

        {/* Editorial Categories Section */}
        <section id="cats" className="bg-surface border-y border-line py-14 sm:py-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="mb-8">
              <p className="text-xs font-semibold text-indigo-mid mb-1">
                বিষয়ভিত্তিক নাগরিক মঞ্চ
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-indigo-deep">
                বিভাগসমূহ
              </h2>
            </div>

            {/* Featured visual pair for Health & Education */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <button
                type="button"
                onClick={() => handleCategoryPick('স্বাস্থ্য ব্যবস্থা')}
                className="group text-left bg-paper border border-line rounded-xl overflow-hidden hover:border-indigo-deep/40 transition-colors cursor-pointer"
              >
                <div className="aspect-[4/3] w-full bg-indigo-soft overflow-hidden">
                  {!healthImgFailed ? (
                    <img
                      src={HEALTH_IMG}
                      alt="পশ্চিমবঙ্গের একটি গ্রামীণ স্বাস্থ্যকেন্দ্রের আঙিনা"
                      referrerPolicy="no-referrer"
                      onError={() => setHealthImgFailed(true)}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <HeartPulse className="w-10 h-10 text-indigo-deep/40" aria-hidden="true" />
                    </div>
                  )}
                </div>
                <div className="p-6">
                  <h3 className="font-display text-xl font-bold text-indigo-deep mb-1.5">
                    স্বাস্থ্য ব্যবস্থা
                  </h3>
                  <p className="text-sm text-ink-muted">
                    {CATEGORY_META['স্বাস্থ্য ব্যবস্থা'].description}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleCategoryPick('শিক্ষা ব্যবস্থা')}
                className="group text-left bg-paper border border-line rounded-xl overflow-hidden hover:border-indigo-deep/40 transition-colors cursor-pointer"
              >
                <div className="aspect-[4/3] w-full bg-indigo-soft overflow-hidden">
                  {!schoolImgFailed ? (
                    <img
                      src={SCHOOL_IMG}
                      alt="পশ্চিমবঙ্গের একটি প্রাথমিক বিদ্যালয়ের বারান্দা ও প্রাঙ্গণ"
                      referrerPolicy="no-referrer"
                      onError={() => setSchoolImgFailed(true)}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <GraduationCap className="w-10 h-10 text-indigo-deep/40" aria-hidden="true" />
                    </div>
                  )}
                </div>
                <div className="p-6">
                  <h3 className="font-display text-xl font-bold text-indigo-deep mb-1.5">
                    শিক্ষা ব্যবস্থা
                  </h3>
                  <p className="text-sm text-ink-muted">
                    {CATEGORY_META['শিক্ষা ব্যবস্থা'].description}
                  </p>
                </div>
              </button>
            </div>

            {/* Secondary typographic trio */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <button
                type="button"
                onClick={() => handleCategoryPick('আইনশৃঙ্খলা')}
                className="text-left bg-paper border border-line rounded-xl p-6 hover:border-indigo-deep/40 transition-colors cursor-pointer"
              >
                <Shield className="w-5 h-5 text-indigo-deep mb-3" aria-hidden="true" />
                <h3 className="font-display text-lg font-bold text-indigo-deep mb-1.5">
                  আইনশৃঙ্খলা
                </h3>
                <p className="text-sm text-ink-muted">
                  {CATEGORY_META['আইনশৃঙ্খলা'].description}
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleCategoryPick('দুর্নীতি ও সরকারি ভুল')}
                className="text-left bg-paper border border-line rounded-xl p-6 hover:border-indigo-deep/40 transition-colors cursor-pointer"
              >
                <Scale className="w-5 h-5 text-indigo-deep mb-3" aria-hidden="true" />
                <h3 className="font-display text-lg font-bold text-indigo-deep mb-1.5">
                  দুর্নীতি ও সরকারি ভুল
                </h3>
                <p className="text-sm text-ink-muted">
                  {CATEGORY_META['দুর্নীতি ও সরকারি ভুল'].description}
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleJumpToSection('tracker')}
                className="text-left bg-paper border border-line rounded-xl p-6 hover:border-indigo-deep/40 transition-colors cursor-pointer"
              >
                <ClipboardCheck className="w-5 h-5 text-indigo-deep mb-3" aria-hidden="true" />
                <h3 className="font-display text-lg font-bold text-indigo-deep mb-1.5">
                  প্রতিশ্রুতি ট্র্যাকার
                </h3>
                <p className="text-sm text-ink-muted">
                  সরকারের প্রতিশ্রুতি কতটা পূরণ হলো
                </p>
              </button>
            </div>
          </div>
        </section>

        {/* Verified Reports Feed */}
        <ReportsFeedSection
          publicReports={publicReports}
          myReports={myReports}
          adminReports={adminReports}
          loading={loadingData}
          error={dataError}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          user={user}
          isAdmin={admin}
          votedIds={votedIds}
          upvotingId={upvotingId}
          onUpvote={(id) => {
            void handleUpvote(id);
          }}
          onFocusOnMap={handleFocusOnMap}
          onOpenMedia={(report) => setGalleryReport(report)}
          onAdminUpdateStatus={(id, status) => {
            void handleAdminUpdateStatus(id, status);
          }}
          onAdminResolve={handleAdminResolve}
          onDeleteReport={(id) => {
            void handleDeleteReport(id);
          }}
          onLoadSamples={() => {
            void handleLoadSamples();
          }}
          loadingSamples={loadingSamples}
          onJumpToForm={() => handleJumpToSection('report')}
        />

        {/* Problem Resolution Hub */}
        <ResolutionHubSection
          resolvedReports={resolvedReports}
          onFocusOnMap={handleFocusOnMap}
          onOpenMedia={(report) => setGalleryReport(report)}
          onJumpToReportForm={() => handleJumpToSection('report')}
        />

        {/* Citizen Report Submission Form with Google Maps Picker */}
        <div className="bg-surface border-t border-line">
          <ReportFormSection
            user={user}
            onSignIn={() => {
              void handleSignIn();
            }}
            isSigningIn={isSigningIn}
            onReportSubmitted={() => {
              void Promise.all([refreshPublicData(), refreshUserScopedData(user)]);
            }}
          />
        </div>

        {/* Public Promise Tracker */}
        <PromiseTrackerSection
          promises={promises}
          loading={loadingData}
          isAdmin={admin}
          onRefresh={() => {
            void refreshPublicData();
          }}
        />
      </main>

      {/* Clean Civic Footer */}
      <footer className="bg-indigo-deep text-white/90 py-10 px-4 sm:px-6 text-center text-sm space-y-2">
        <img
          src={LOGO_IMG}
          alt="Indians Youth WB লোগো"
          className="w-14 h-14 rounded-full object-cover bg-black mx-auto mb-3"
        />
        <p className="font-semibold text-white">
          © 2026 সমস্যার সমাধান বাংলা নাগরিক মঞ্চ পশ্চিমবঙ্গ · Indians Youth WB — একটি নিরপেক্ষ নাগরিক উদ্যোগ
        </p>
        <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <span>
            WhatsApp:{' '}
            <a
              href="https://wa.me/918768853495"
              target="_blank"
              rel="noopener noreferrer"
              className="text-marigold font-semibold hover:underline tabular-nums"
            >
              8768853495
            </a>
          </span>
          <span aria-hidden="true" className="text-white/40">·</span>
          <span>
            যোগাযোগ:{' '}
            <a
              href="mailto:indiansyouthwb@gmail.com"
              className="text-marigold hover:underline"
            >
              indiansyouthwb@gmail.com
            </a>
          </span>
        </p>
        <p className="text-xs text-white/70 pt-2">
          এই অ্যাপটি Google Maps Platform ব্যবহার করে ·{' '}
          <a
            href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-white"
          >
            Google Maps শর্তাবলী
          </a>{' '}
          ও{' '}
          <a
            href="https://policies.google.com/privacy?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-white"
          >
            গোপনীয়তা নীতি
          </a>{' '}
          প্রযোজ্য।
        </p>
      </footer>

      {/* Media Lightbox Gallery Modal */}
      {galleryReport && (
        <MediaGalleryModal
          report={galleryReport}
          onClose={() => setGalleryReport(null)}
        />
      )}

      {/* Non-blocking Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-indigo-deep text-white px-4 py-3 rounded-lg shadow-lg text-sm font-medium border border-white/15 max-w-sm"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <APIProvider
        apiKey={MAPS_API_KEY}
        language="bn"
        region="IN"
        libraries={['places', 'marker']}
      >
        <AppContent />
      </APIProvider>
    </ErrorBoundary>
  );
}
