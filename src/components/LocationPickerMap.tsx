import React, { useCallback, useEffect } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  Map as GoogleMap,
  Pin,
  useApiLoadingStatus,
  useMap,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps';
import { Crosshair, MapPin } from 'lucide-react';
import { DEFAULT_MAP_CENTER } from '../types/civic';
import { PlaceSearchInput, type SelectedPlaceResult } from './PlaceSearchInput';

interface LocationPickerMapProps {
  lat: number;
  lng: number;
  locationLabel: string;
  onChangeLocation: (loc: { lat: number; lng: number; label?: string }) => void;
}

function PickerCameraSync({ lat, lng, trigger }: { lat: number; lng: number; trigger: number }) {
  const map = useMap();
  useEffect(() => {
    if (!map || trigger === 0) return;
    map.panTo({ lat, lng });
    map.setZoom(14);
  }, [map, lat, lng, trigger]);
  return null;
}

export function LocationPickerMap({
  lat,
  lng,
  locationLabel,
  onChangeLocation,
}: LocationPickerMapProps) {
  const apiStatus = useApiLoadingStatus();
  const [panTrigger, setPanTrigger] = React.useState(0);
  const [geoStatus, setGeoStatus] = React.useState<string | null>(null);

  const handleMapClick = useCallback(
    (event: MapMouseEvent) => {
      const clicked = event.detail.latLng;
      if (!clicked) return;
      onChangeLocation({
        lat: clicked.lat,
        lng: clicked.lng,
        label: `মানচিত্রে চিহ্নিত (${clicked.lat.toFixed(4)}, ${clicked.lng.toFixed(4)})`,
      });
    },
    [onChangeLocation],
  );

  const handlePlaceSelect = useCallback(
    (place: SelectedPlaceResult) => {
      setGeoStatus(null);
      onChangeLocation({
        lat: place.lat,
        lng: place.lng,
        label: place.formattedAddress || place.name,
      });
      setPanTrigger((t) => t + 1);
    },
    [onChangeLocation],
  );

  const handleCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoStatus('আপনার ব্রাউজারে লোকেশন সুবিধা নেই।');
      return;
    }
    setGeoStatus('অবস্থান নির্ণয় করা হচ্ছে…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoStatus(null);
        onChangeLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: `বর্তমান অবস্থান (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`,
        });
        setPanTrigger((t) => t + 1);
      },
      () => {
        setGeoStatus('লোকেশন অনুমতি পাওয়া যায়নি। ম্যাপে ক্লিক করে বা নাম লিখে স্থান বেছে নিন।');
      },
      { timeout: 8000 },
    );
  }, [onChangeLocation]);

  const hasError =
    apiStatus === APILoadingStatus.FAILED || apiStatus === APILoadingStatus.AUTH_FAILURE;

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2.5">
        <PlaceSearchInput
          onSelect={handlePlaceSelect}
          placeholder="ঘটনার এলাকা বা স্থানের নাম খুঁজুন…"
          ariaLabel="রিপোর্টের স্থান অনুসন্ধান"
          className="flex-1"
        />
        <button
          type="button"
          onClick={handleCurrentLocation}
          className="inline-flex items-center justify-center gap-2 h-11 px-4 bg-surface border border-line-strong text-indigo-deep text-sm font-semibold rounded-lg hover:bg-indigo-soft transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Crosshair className="w-4 h-4" aria-hidden="true" />
          বর্তমান অবস্থান
        </button>
      </div>

      {geoStatus && <p className="text-xs text-ink-muted">{geoStatus}</p>}

      <div className="w-full h-[260px] rounded-lg overflow-hidden border border-line relative bg-indigo-soft">
        {hasError ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-xs text-ink-muted">
            <MapPin className="w-6 h-6 text-indigo-deep mb-2" aria-hidden="true" />
            <span>মানচিত্র লোড হচ্ছে না। আপনি জেলা ও এলাকার নাম লিখে রিপোর্ট জমা দিতে পারেন।</span>
          </div>
        ) : (
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={{ lat: lat || DEFAULT_MAP_CENTER.lat, lng: lng || DEFAULT_MAP_CENTER.lng }}
            defaultZoom={11}
            gestureHandling="cooperative"
            streetViewControl={false}
            mapTypeControl={false}
            fullscreenControl={false}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            onClick={handleMapClick}
            style={{ width: '100%', height: '100%' }}
          >
            <PickerCameraSync lat={lat} lng={lng} trigger={panTrigger} />
            <AdvancedMarker position={{ lat, lng }} title="নির্বাচিত অবস্থান">
              <Pin background="#12326b" borderColor="#0a1f47" glyphColor="#ffc93c" />
            </AdvancedMarker>
          </GoogleMap>
        )}
      </div>

      <p className="text-xs text-ink-muted flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-semibold text-indigo-deep">নির্বাচিত অবস্থান:</span>
        <span>{locationLabel || 'মানচিত্রে ক্লিক করে সঠিক স্থান চিহ্নিত করুন'}</span>
        <span aria-hidden="true">·</span>
        <span className="tabular-nums text-ink-subtle">
          {lat.toFixed(4)}, {lng.toFixed(4)}
        </span>
      </p>
    </div>
  );
}
