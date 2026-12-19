import React, { useCallback, useEffect, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
} from '@vis.gl/react-google-maps';
import { Crosshair, ExternalLink, MapPin, Play, ThumbsUp } from 'lucide-react';
import { resolveMediaEmbed } from '../lib/mediaUtils';
import {
  CATEGORY_META,
  DEFAULT_MAP_CENTER,
  DEFAULT_MAP_ZOOM,
  REPORT_CATEGORIES,
  REPORT_STATUS_LABELS,
  formatBengaliDate,
  safeExternalUrl,
  type CivicReport,
  type ReportCategory,
} from '../types/civic';
import { PlaceSearchInput, type SelectedPlaceResult } from './PlaceSearchInput';

interface FocusTarget {
  lat: number;
  lng: number;
  zoom: number;
  reportId?: string;
  nonce: number;
}

interface CivicMapExplorerProps {
  reports: CivicReport[];
  selectedCategory: ReportCategory | 'ALL';
  onSelectCategory: (cat: ReportCategory | 'ALL') => void;
  focusTarget: FocusTarget | null;
  votedIds: Record<string, boolean>;
  onUpvote: (reportId: string) => void;
  onOpenMedia: (report: CivicReport) => void;
  upvotingId: string | null;
  onJumpToReportForm: () => void;
}

function MapCameraController({ focusTarget }: { focusTarget: FocusTarget | null }) {
  const map = useMap();
  useEffect(() => {
    if (!map || !focusTarget) return;
    map.panTo({ lat: focusTarget.lat, lng: focusTarget.lng });
    map.setZoom(focusTarget.zoom);
  }, [map, focusTarget]);
  return null;
}

interface ReportMarkerProps {
  report: CivicReport;
  isSelected: boolean;
  onSelect: () => void;
  onClose: () => void;
  hasVoted: boolean;
  isUpvoting: boolean;
  onUpvote: (reportId: string) => void;
  onOpenMedia: (report: CivicReport) => void;
}

function ReportMarker({
  report,
  isSelected,
  onSelect,
  onClose,
  hasVoted,
  isUpvoting,
  onUpvote,
  onOpenMedia,
}: ReportMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const meta = CATEGORY_META[report.category];
  const statusMeta = REPORT_STATUS_LABELS[report.status];
  const mediaHref = safeExternalUrl(report.mediaUrl);
  const coverEmbed = report.mediaUrl
    ? resolveMediaEmbed(
        report.mediaUrl,
        report.mediaType === 'none' ? undefined : report.mediaType,
      )
    : null;

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: report.lat, lng: report.lng }}
        onClick={onSelect}
        title={report.title}
        zIndex={isSelected ? 20 : 1}
      >
        <Pin
          background={meta.pinColor}
          borderColor={meta.pinBorder}
          glyphColor={meta.glyphColor}
          scale={isSelected ? 1.25 : 1}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={300} onCloseClick={onClose}>
          <div className="space-y-2 text-ink">
            {coverEmbed && (
              <button
                type="button"
                onClick={() => onOpenMedia(report)}
                className="w-full h-32 rounded-lg overflow-hidden bg-indigo-soft relative block border border-line cursor-pointer"
                aria-label="ছবি ও ভিডিও দেখুন"
              >
                {coverEmbed.thumbnailUrl ? (
                  <img
                    src={coverEmbed.thumbnailUrl}
                    alt={report.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : coverEmbed.kind === 'video' ? (
                  <video
                    src={coverEmbed.src}
                    preload="metadata"
                    muted
                    playsInline
                    className="w-full h-full object-cover bg-ink"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs font-semibold text-indigo-deep">
                    সংযুক্ত প্রমাণ দেখুন
                  </div>
                )}
                {(coverEmbed.kind === 'video' || coverEmbed.kind === 'youtube') && (
                  <div className="absolute inset-0 bg-ink/30 flex items-center justify-center">
                    <span className="w-9 h-9 rounded-full bg-white/90 text-indigo-deep flex items-center justify-center">
                      <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
                    </span>
                  </div>
                )}
              </button>
            )}

            <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
              <span className="font-semibold" style={{ color: meta.pinColor }}>
                {meta.shortLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span>{statusMeta.label}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{formatBengaliDate(report.createdAt)}</span>
            </div>

            <h4 className="font-display text-sm font-semibold text-indigo-deep leading-snug">
              {report.title}
            </h4>

            <p className="text-xs text-ink-muted leading-relaxed line-clamp-3">
              {report.details}
            </p>

            <div className="text-xs text-ink-subtle flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {report.area ? `${report.area}, ` : ''}
                {report.district}
              </span>
            </div>

            <div className="pt-2 border-t border-line flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={hasVoted || isUpvoting}
                onClick={() => onUpvote(report.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  hasVoted
                    ? 'bg-status-verified-bg text-status-verified cursor-default'
                    : 'bg-marigold text-indigo-deep hover:bg-marigold-hover'
                }`}
              >
                <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{hasVoted ? 'সমর্থিত' : 'আমারও এই সমস্যা'}</span>
                <span className="tabular-nums">({report.supportCount})</span>
              </button>

              {mediaHref && (
                <a
                  href={mediaHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-deep hover:underline whitespace-nowrap shrink-0"
                >
                  প্রমাণ
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export function CivicMapExplorer({
  reports,
  selectedCategory,
  onSelectCategory,
  focusTarget,
  votedIds,
  onUpvote,
  onOpenMedia,
  upvotingId,
  onJumpToReportForm,
}: CivicMapExplorerProps) {
  const apiStatus = useApiLoadingStatus();
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [searchTarget, setSearchTarget] = useState<FocusTarget | null>(null);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);

  useEffect(() => {
    if (focusTarget?.reportId) {
      setSelectedReportId(focusTarget.reportId);
    }
  }, [focusTarget]);

  const handlePlaceSelect = useCallback((place: SelectedPlaceResult) => {
    setGeoMessage(null);
    setSearchTarget({
      lat: place.lat,
      lng: place.lng,
      zoom: 14,
      nonce: Date.now(),
    });
  }, []);

  const handleUseCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoMessage('আপনার ব্রাউজারে লোকেশন সুবিধা নেই।');
      return;
    }
    setGeoMessage('অবস্থান নির্ণয় করা হচ্ছে…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoMessage(null);
        setSearchTarget({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          zoom: 14,
          nonce: Date.now(),
        });
      },
      () => {
        setGeoMessage('অবস্থান অনুমতি পাওয়া যায়নি। উপরের বক্সে এলাকার নাম লিখে খুঁজুন।');
      },
      { timeout: 8000 },
    );
  }, []);

  const activeCameraTarget = searchTarget && (!focusTarget || searchTarget.nonce > focusTarget.nonce)
    ? searchTarget
    : focusTarget;

  const hasMapError =
    apiStatus === APILoadingStatus.FAILED || apiStatus === APILoadingStatus.AUTH_FAILURE;

  return (
    <section id="map" className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-16">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-semibold text-indigo-mid mb-1">
            মানচিত্র ভিত্তিক নাগরিক প্রতিবেদন
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-indigo-deep">
            মানচিত্রে আপনার এলাকার সমস্যা দেখুন
          </h2>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
          <PlaceSearchInput
            onSelect={handlePlaceSelect}
            className="w-full sm:w-72"
            placeholder="কলকাতা, হাওড়া, শিলিগুড়ি খুঁজুন…"
          />
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            className="inline-flex items-center justify-center gap-2 h-11 px-4 bg-surface border border-line-strong text-indigo-deep text-sm font-semibold rounded-lg hover:bg-indigo-soft transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Crosshair className="w-4 h-4" aria-hidden="true" />
            আমার এলাকা
          </button>
        </div>
      </div>

      {geoMessage && (
        <p className="text-xs text-ink-muted mb-3">{geoMessage}</p>
      )}

      {/* Interactive Category Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-4" role="tablist" aria-label="বিভাগ অনুযায়ী ফিল্টার">
        <button
          type="button"
          role="tab"
          aria-selected={selectedCategory === 'ALL'}
          onClick={() => onSelectCategory('ALL')}
          className={`px-3.5 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            selectedCategory === 'ALL'
              ? 'bg-indigo-deep text-white'
              : 'bg-surface border border-line text-ink-muted hover:text-indigo-deep'
          }`}
        >
          সব বিভাগ
        </button>
        {REPORT_CATEGORIES.map((category) => {
          const meta = CATEGORY_META[category];
          const active = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectCategory(category)}
              className={`px-3.5 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-indigo-deep text-white'
                  : 'bg-surface border border-line text-ink-muted hover:text-indigo-deep'
              }`}
            >
              {meta.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Map Viewport (Explicit height prevents 0x0 collapse) */}
      <div className="relative bg-surface border border-line rounded-xl overflow-hidden shadow-sm">
        <div className="w-full h-[460px] sm:h-[520px] relative">
          {hasMapError ? (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-indigo-soft">
              <MapPin className="w-8 h-8 text-indigo-deep mb-3" aria-hidden="true" />
              <h3 className="font-display text-lg font-semibold text-indigo-deep mb-1">
                মানচিত্রটি এখন লোড করা যাচ্ছে না
              </h3>
              <p className="text-sm text-ink-muted max-w-md mb-4">
                গুগল ম্যাপস API কী বা ইন্টারনেট সংযোগ যাচাই করুন। নিচের রিপোর্ট তালিকা থেকেও সব যাচাইকৃত সমস্যা দেখতে ও সমর্থন করতে পারবেন।
              </p>
              <button
                type="button"
                onClick={onJumpToReportForm}
                className="px-4 py-2 bg-marigold text-indigo-deep text-sm font-semibold rounded-lg hover:bg-marigold-hover transition-colors cursor-pointer"
              >
                সমস্যা জানান
              </button>
            </div>
          ) : (
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={DEFAULT_MAP_CENTER}
              defaultZoom={DEFAULT_MAP_ZOOM}
              gestureHandling="cooperative"
              streetViewControl={false}
              mapTypeControl={false}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{ width: '100%', height: '100%' }}
              onClick={() => setSelectedReportId(null)}
            >
              <MapCameraController focusTarget={activeCameraTarget} />
              {reports.map((report) => (
                <ReportMarker
                  key={report.id}
                  report={report}
                  isSelected={selectedReportId === report.id}
                  onSelect={() => setSelectedReportId(report.id)}
                  onClose={() => setSelectedReportId(null)}
                  hasVoted={Boolean(votedIds[report.id])}
                  isUpvoting={upvotingId === report.id}
                  onUpvote={onUpvote}
                  onOpenMedia={onOpenMedia}
                />
              ))}
            </GoogleMap>
          )}
        </div>

        {/* Clean Unboxed Legend Footer Strip */}
        <div className="px-4 py-3 bg-surface border-t border-line flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {REPORT_CATEGORIES.map((category) => {
              const meta = CATEGORY_META[category];
              return (
                <span key={category} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span
                    className="w-2.5 h-2.5 rounded-full inline-block"
                    style={{ backgroundColor: meta.pinColor }}
                    aria-hidden="true"
                  />
                  <span>{meta.shortLabel}</span>
                </span>
              );
            })}
          </div>
          <span className="tabular-nums whitespace-nowrap">
            মানচিত্রে প্রদর্শিত রিপোর্ট: <strong className="text-indigo-deep">{reports.length}</strong>
          </span>
        </div>
      </div>
    </section>
  );
}
