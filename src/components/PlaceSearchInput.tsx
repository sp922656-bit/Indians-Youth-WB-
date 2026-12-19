import React, { useCallback, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { Loader2, Search, X } from 'lucide-react';
import { useAutocompleteSuggestions } from '../hooks/useAutocompleteSuggestions';
import { isQuotaExceededError } from '../types/civic';

export interface SelectedPlaceResult {
  name: string;
  formattedAddress: string;
  lat: number;
  lng: number;
}

interface PlaceSearchInputProps {
  placeholder?: string;
  ariaLabel?: string;
  onSelect: (result: SelectedPlaceResult) => void;
  className?: string;
}

export function PlaceSearchInput({
  placeholder = 'এলাকা, থানা বা শহর খুঁজুন…',
  ariaLabel = 'মানচিত্রে স্থান অনুসন্ধান',
  onSelect,
  className = '',
}: PlaceSearchInputProps) {
  const placesLib = useMapsLibrary('places');
  const [inputValue, setInputValue] = useState('');
  const [isFetchingDetails, setIsFetchingDetails] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const { suggestions, isLoading, error, retry, resetSession } =
    useAutocompleteSuggestions(inputValue, {
      language: 'bn',
      region: 'IN',
      includedRegionCodes: ['in'],
    });

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      const place = suggestion.placePrediction.toPlace();
      setIsFetchingDetails(true);
      setDetailError(null);
      try {
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });
        const loc = place.location;
        if (!loc) {
          setDetailError('এই স্থানের মানচিত্র স্থানাঙ্ক পাওয়া যায়নি।');
          return;
        }
        const label =
          place.displayName ||
          suggestion.placePrediction.text?.text ||
          place.formattedAddress ||
          '';
        onSelect({
          name: label,
          formattedAddress: place.formattedAddress || label,
          lat: loc.lat(),
          lng: loc.lng(),
        });
        setInputValue(label);
        setIsOpen(false);
        resetSession();
      } catch (err) {
        if (isQuotaExceededError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setDetailError('স্থানের তথ্য আনা যায়নি। অনুগ্রহ করে ম্যাপে সরাসরি ক্লিক করুন।');
        console.error('Place fetchFields error:', err);
      } finally {
        setIsFetchingDetails(false);
      }
    },
    [placesLib, onSelect, resetSession],
  );

  const handleClear = () => {
    setInputValue('');
    setDetailError(null);
    setIsOpen(false);
    resetSession();
  };

  return (
    <div className={`relative ${className}`}>
      <div className="relative flex items-center">
        <Search
          className="w-4 h-4 text-ink-subtle absolute left-3 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="text"
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            setIsOpen(true);
            setDetailError(null);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder={placeholder}
          aria-label={ariaLabel}
          className="w-full h-11 pl-10 pr-10 bg-surface border border-line-strong rounded-lg text-sm text-ink placeholder:text-ink-subtle focus:outline-none focus:border-indigo-deep focus:ring-2 focus:ring-indigo-deep/15"
        />
        {(isLoading || isFetchingDetails) && (
          <Loader2
            className="w-4 h-4 text-indigo-deep animate-spin absolute right-3"
            aria-label="খোঁজা হচ্ছে"
          />
        )}
        {!isLoading && !isFetchingDetails && inputValue && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="অনুসন্ধান মুছুন"
            className="p-1.5 text-ink-subtle hover:text-ink absolute right-2 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {(error || detailError) && (
        <div
          role="alert"
          className="mt-1.5 flex items-center justify-between gap-2 text-xs text-status-danger bg-status-danger-bg border border-status-danger/20 rounded-md px-3 py-2"
        >
          <span>{detailError || 'স্থান অনুসন্ধানে সমস্যা হয়েছে।'}</span>
          {error && (
            <button
              type="button"
              onClick={retry}
              className="underline font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              আবার চেষ্টা করুন
            </button>
          )}
        </div>
      )}

      {isOpen && suggestions.length > 0 && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 top-full mt-1.5 bg-surface border border-line rounded-lg shadow-lg z-30 max-h-60 overflow-y-auto divide-y divide-line"
        >
          {suggestions.map((suggestion) => {
            const pred = suggestion.placePrediction;
            if (!pred) return null;
            return (
              <li key={pred.placeId || pred.text.text}>
                <button
                  type="button"
                  onClick={() => {
                    void handleSelectSuggestion(suggestion);
                  }}
                  className="w-full text-left px-3.5 py-2.5 text-sm text-ink hover:bg-indigo-soft transition-colors cursor-pointer"
                >
                  <div className="font-semibold text-indigo-deep truncate">
                    {pred.mainText?.text || pred.text.text}
                  </div>
                  {pred.secondaryText?.text && (
                    <div className="text-xs text-ink-muted truncate">
                      {pred.secondaryText.text}
                    </div>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
