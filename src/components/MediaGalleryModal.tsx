import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Link2,
  Loader2,
  X,
} from 'lucide-react';
import { fetchReportMedia } from '../lib/civicService';
import { resolveMediaEmbed } from '../lib/mediaUtils';
import type { CivicReport, ReportMediaItem } from '../types/civic';

interface MediaGalleryModalProps {
  report: CivicReport;
  onClose: () => void;
}

export function MediaGalleryModal({ report, onClose }: MediaGalleryModalProps) {
  const [items, setItems] = useState<ReportMediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const fetched = await fetchReportMedia(report.id);
        if (!active) return;
        if (fetched.length > 0) {
          setItems(fetched);
        } else if (report.mediaUrl) {
          // Backwards-compatible fallback for older reports with only cover mediaUrl
          setItems([
            {
              id: 'cover',
              kind:
                report.mediaType === 'image' || report.mediaType === 'video'
                  ? report.mediaType
                  : 'link',
              url: report.mediaUrl,
              caption: '',
              mimeType: '',
              storagePath: '',
              authorUid: report.authorUid,
              createdAt: report.createdAt,
            },
          ]);
        }
      } catch {
        if (!active) return;
        if (report.mediaUrl) {
          setItems([
            {
              id: 'cover',
              kind:
                report.mediaType === 'image' || report.mediaType === 'video'
                  ? report.mediaType
                  : 'link',
              url: report.mediaUrl,
              caption: '',
              mimeType: '',
              storagePath: '',
              authorUid: report.authorUid,
              createdAt: report.createdAt,
            },
          ]);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [report]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && items.length > 1) {
        setActiveIndex((i) => (i + 1) % items.length);
      }
      if (e.key === 'ArrowLeft' && items.length > 1) {
        setActiveIndex((i) => (i - 1 + items.length) % items.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [items.length, onClose]);

  const currentItem = items[activeIndex];
  const resolved = currentItem
    ? resolveMediaEmbed(currentItem.url, currentItem.kind)
    : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/85 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${report.title} — ছবি ও ভিডিও`}
      onClick={onClose}
    >
      <div
        className="bg-surface border border-line rounded-xl max-w-4xl w-full overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-line flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-ink-muted mb-0.5">
              {report.area ? `${report.area}, ` : ''}
              {report.district}
              {items.length > 1 ? ` · ${activeIndex + 1} / ${items.length}` : ''}
            </p>
            <h3 className="font-display text-base sm:text-lg font-semibold text-indigo-deep truncate">
              {report.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="p-2 text-ink-subtle hover:text-ink rounded-lg hover:bg-paper transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Viewer Stage */}
        <div className="relative bg-ink flex-1 min-h-[300px] sm:min-h-[420px] flex items-center justify-center overflow-hidden">
          {loading ? (
            <div className="flex items-center gap-2 text-white/80 text-sm">
              <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
              ছবি ও ভিডিও লোড হচ্ছে…
            </div>
          ) : !resolved ? (
            <div className="text-white/80 text-sm p-6 text-center">
              এই রিপোর্টে প্রদর্শনের মতো কোনো ছবি বা ভিডিও পাওয়া যায়নি।
            </div>
          ) : resolved.kind === 'image' ? (
            <img
              src={resolved.src}
              alt={currentItem?.caption || report.title}
              referrerPolicy="no-referrer"
              className="max-h-[65vh] w-auto max-w-full object-contain"
            />
          ) : resolved.kind === 'video' ? (
            <video
              key={resolved.src}
              src={resolved.src}
              controls
              playsInline
              preload="metadata"
              className="max-h-[65vh] w-full max-w-full bg-black"
            />
          ) : resolved.kind === 'youtube' || resolved.kind === 'drive' ? (
            <iframe
              key={resolved.src}
              src={resolved.src}
              title={currentItem?.caption || report.title}
              className="w-full h-[60vh] max-h-[460px] bg-black border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              sandbox="allow-scripts allow-same-origin allow-presentation"
            />
          ) : (
            <div className="text-center p-8 text-white space-y-4">
              <Link2 className="w-8 h-8 mx-auto text-marigold" aria-hidden="true" />
              <p className="text-sm text-white/85">
                এই প্রমাণটি একটি বহিঃস্থ ওয়েব লিংক হিসেবে সংযুক্ত আছে।
              </p>
              <a
                href={resolved.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-marigold text-indigo-deep font-bold text-sm rounded-lg hover:bg-marigold-hover"
              >
                নতুন ট্যাবে খুলুন
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          )}

          {items.length > 1 && (
            <>
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((i) => (i - 1 + items.length) % items.length)
                }
                aria-label="আগেরটি"
                className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 bg-black/60 text-white rounded-full hover:bg-black/80 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setActiveIndex((i) => (i + 1) % items.length)}
                aria-label="পরেরটি"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 bg-black/60 text-white rounded-full hover:bg-black/80 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}
        </div>

        {/* Footer: Caption + Thumbnails + Open link */}
        <div className="px-5 py-3.5 bg-surface border-t border-line space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink">
              {currentItem?.caption || 'সংযুক্ত প্রমাণ'}
            </p>
            {resolved && (
              <a
                href={resolved.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-deep hover:underline whitespace-nowrap shrink-0"
              >
                মূল ফাইল খুলুন
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </div>

          {items.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {items.map((item, idx) => {
                const thumb = resolveMediaEmbed(item.url, item.kind);
                const selected = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`w-20 h-12 rounded-md overflow-hidden border-2 shrink-0 relative cursor-pointer ${
                      selected ? 'border-indigo-deep' : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    {thumb?.thumbnailUrl ? (
                      <img
                        src={thumb.thumbnailUrl}
                        alt={item.caption || `মিডিয়া ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-indigo-soft flex items-center justify-center text-indigo-deep">
                        {item.kind === 'video' ? (
                          <Film className="w-4 h-4" />
                        ) : item.kind === 'image' ? (
                          <ImageIcon className="w-4 h-4" />
                        ) : (
                          <Link2 className="w-4 h-4" />
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
