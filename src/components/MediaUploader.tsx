import React, { useCallback, useRef, useState } from 'react';
import {
  Camera,
  Film,
  Link2,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  detectKindFromUrl,
  formatFileSize,
  MAX_MEDIA_ITEMS,
  resolveMediaEmbed,
  validateUploadFile,
} from '../lib/mediaUtils';
import type { DraftMediaAttachment } from '../lib/civicService';
import { safeExternalUrl } from '../types/civic';

interface MediaUploaderProps {
  items: DraftMediaAttachment[];
  onChange: (next: DraftMediaAttachment[]) => void;
  uploadProgress: Record<string, number>;
  disabled?: boolean;
}

export function MediaUploader({
  items,
  onChange,
  uploadProgress,
  disabled = false,
}: MediaUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [linkInput, setLinkInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const remainingSlots = MAX_MEDIA_ITEMS - items.length;

  const addFiles = useCallback(
    (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) return;
      setErrorMsg(null);
      const next: DraftMediaAttachment[] = [...items];

      for (const file of Array.from(fileList)) {
        if (next.length >= MAX_MEDIA_ITEMS) {
          setErrorMsg(`একটি রিপোর্টে সর্বোচ্চ ${MAX_MEDIA_ITEMS}টি ছবি বা ভিডিও যুক্ত করা যাবে।`);
          break;
        }
        const check = validateUploadFile(file);
        if (!check.valid || !check.kind) {
          setErrorMsg(check.error || 'অসমর্থিত ফাইল।');
          continue;
        }
        const id = `draft_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const previewUrl = URL.createObjectURL(file);
        next.push({
          id,
          source: 'file',
          kind: check.kind,
          caption: '',
          file,
          previewUrl,
        });
      }
      onChange(next);
      if (fileInputRef.current) fileInputRef.current.value = '';
    },
    [items, onChange],
  );

  const handleAddLink = () => {
    setErrorMsg(null);
    if (items.length >= MAX_MEDIA_ITEMS) {
      setErrorMsg(`একটি রিপোর্টে সর্বোচ্চ ${MAX_MEDIA_ITEMS}টি ছবি বা ভিডিও যুক্ত করা যাবে।`);
      return;
    }
    const safeUrl = safeExternalUrl(linkInput);
    if (!safeUrl) {
      setErrorMsg('অনুগ্রহ করে https:// দিয়ে শুরু হওয়া সঠিক লিংক লিখুন।');
      return;
    }
    const kind = detectKindFromUrl(safeUrl);
    const id = `link_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const resolved = resolveMediaEmbed(safeUrl, kind);
    onChange([
      ...items,
      {
        id,
        source: 'link',
        kind,
        caption: '',
        previewUrl: resolved?.thumbnailUrl || safeUrl,
        externalUrl: safeUrl,
      },
    ]);
    setLinkInput('');
  };

  const handleRemove = (id: string) => {
    const target = items.find((item) => item.id === id);
    if (target?.source === 'file' && target.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(target.previewUrl);
    }
    onChange(items.filter((item) => item.id !== id));
  };

  const handleCaptionChange = (id: string, caption: string) => {
    onChange(
      items.map((item) =>
        item.id === id ? { ...item, caption: caption.slice(0, 160) } : item,
      ),
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <span className="block text-sm font-semibold text-indigo-deep">
            ছবি ও ভিডিও যোগ করুন (ঐচ্ছিক)
          </span>
          <span className="text-xs text-ink-muted">
            সর্বোচ্চ {MAX_MEDIA_ITEMS}টি · ছবি (JPG/PNG/WebP, ১০ MB পর্যন্ত) বা ভিডিও (MP4/WebM/MOV, ২৫ MB পর্যন্ত)
          </span>
        </div>
        <span className="text-xs font-semibold text-indigo-mid tabular-nums">
          {items.length} / {MAX_MEDIA_ITEMS} যুক্ত হয়েছে
        </span>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled && remainingSlots > 0) setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          if (!disabled && remainingSlots > 0) {
            addFiles(e.dataTransfer.files);
          }
        }}
        className={`border border-dashed rounded-xl p-6 text-center transition-colors ${
          dragActive
            ? 'border-indigo-deep bg-indigo-soft'
            : 'border-line-strong bg-paper/60'
        } ${remainingSlots <= 0 || disabled ? 'opacity-60' : ''}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          multiple
          disabled={disabled || remainingSlots <= 0}
          onChange={(e) => addFiles(e.target.files)}
          className="hidden"
          id="report-media-upload"
        />

        <div className="flex flex-col items-center gap-3">
          <div className="inline-flex items-center gap-2 text-indigo-deep">
            <Camera className="w-5 h-5" aria-hidden="true" />
            <Film className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="text-sm text-ink">
            এখানে ছবি বা ভিডিও টেনে আনুন অথবা ডিভাইস থেকে নির্বাচন করুন
          </p>
          <button
            type="button"
            disabled={disabled || remainingSlots <= 0}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-surface border border-line-strong rounded-lg text-sm font-semibold text-indigo-deep hover:bg-indigo-soft disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            ফটো / ভিডিও নির্বাচন করুন
          </button>
        </div>
      </div>

      {/* Optional External Link Adder (YouTube / Google Drive / Direct HTTPS) */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Link2
            className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="url"
            value={linkInput}
            disabled={disabled || remainingSlots <= 0}
            onChange={(e) => setLinkInput(e.target.value)}
            placeholder="অথবা YouTube, Google Drive বা সরাসরি ছবির/ভিডিওর লিংক (https://…)"
            className="w-full h-11 pl-10 pr-3.5 bg-surface border border-line-strong rounded-lg text-sm text-ink placeholder:text-ink-subtle focus:outline-none focus:border-indigo-deep focus:ring-2 focus:ring-indigo-deep/15"
          />
        </div>
        <button
          type="button"
          disabled={disabled || remainingSlots <= 0 || !linkInput.trim()}
          onClick={handleAddLink}
          className="inline-flex items-center justify-center gap-1.5 h-11 px-4 bg-surface border border-line-strong text-indigo-deep text-sm font-semibold rounded-lg hover:bg-indigo-soft disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          লিংক যোগ করুন
        </button>
      </div>

      {errorMsg && (
        <p role="alert" className="text-xs text-status-danger bg-status-danger-bg border border-status-danger/20 rounded-lg px-3 py-2">
          {errorMsg}
        </p>
      )}

      {/* Preview Grid */}
      {items.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {items.map((item, idx) => {
            const progress = uploadProgress[item.id];
            const isUploading = typeof progress === 'number' && progress < 100;
            const resolved =
              item.source === 'link' && item.externalUrl
                ? resolveMediaEmbed(item.externalUrl, item.kind)
                : null;

            return (
              <div
                key={item.id}
                className="bg-surface border border-line rounded-xl overflow-hidden"
              >
                <div className="aspect-video w-full bg-indigo-soft relative overflow-hidden">
                  {item.kind === 'image' && (item.source === 'file' || resolved?.thumbnailUrl) ? (
                    <img
                      src={item.source === 'file' ? item.previewUrl : resolved?.thumbnailUrl || ''}
                      alt={item.caption || `সংযুক্ত ছবি ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : item.kind === 'video' && item.source === 'file' ? (
                    <video
                      src={item.previewUrl}
                      controls
                      playsInline
                      preload="metadata"
                      className="w-full h-full object-cover bg-black"
                    />
                  ) : resolved?.kind === 'youtube' && resolved.thumbnailUrl ? (
                    <div className="w-full h-full relative">
                      <img
                        src={resolved.thumbnailUrl}
                        alt="YouTube ভিডিও প্রিভিউ"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                        <Film className="w-8 h-8 text-white" aria-hidden="true" />
                      </div>
                    </div>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-xs text-ink-muted">
                      <Link2 className="w-6 h-6 text-indigo-deep mb-1.5" aria-hidden="true" />
                      <span className="truncate max-w-full">
                        {item.externalUrl || 'সংযুক্ত মিডিয়া'}
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleRemove(item.id)}
                    aria-label="ছবি বা ভিডিও সরান"
                    className="absolute top-2 right-2 p-1.5 bg-ink/75 text-white rounded-md hover:bg-status-danger transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>

                  {isUploading && (
                    <div className="absolute inset-x-0 bottom-0 bg-indigo-deep/85 text-white px-3 py-1.5 text-xs flex items-center justify-between gap-2">
                      <span>আপলোড হচ্ছে…</span>
                      <span className="tabular-nums font-semibold">{progress}%</span>
                    </div>
                  )}
                </div>

                <div className="p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs text-ink-muted">
                    <span className="font-semibold text-indigo-deep">
                      {idx === 0 ? 'প্রধান প্রচ্ছদ · ' : ''}
                      {item.kind === 'image'
                        ? 'ছবি'
                        : item.kind === 'video'
                          ? 'ভিডিও'
                          : 'লিংক'}
                    </span>
                    <span className="tabular-nums">
                      {item.file ? formatFileSize(item.file.size) : 'বহিঃস্থ লিংক'}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={item.caption}
                    disabled={disabled}
                    onChange={(e) => handleCaptionChange(item.id, e.target.value)}
                    placeholder="ছোট বিবরণ / ক্যাপশন (ঐচ্ছিক)"
                    maxLength={160}
                    className="w-full h-9 px-2.5 bg-paper border border-line rounded-md text-xs text-ink placeholder:text-ink-subtle focus:outline-none focus:border-indigo-deep"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
