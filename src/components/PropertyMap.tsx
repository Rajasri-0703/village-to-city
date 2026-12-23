import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Property } from '../types';

interface PropertyMapProps {
  properties: Property[];
  center?: [number, number];
  zoom?: number;
  heightClass?: string;
  selectedPropertyId?: number | null;
  onSelectProperty?: (property: Property) => void;
  onBoundsChange?: (boundsString: string) => void;
  userCoords?: [number, number] | null;
  pickerMode?: boolean;
  onPickLocation?: (lat: number, lng: number) => void;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const PropertyMap: React.FC<PropertyMapProps> = ({
  properties,
  center = [17.385, 78.4867],
  zoom = 5,
  heightClass = 'h-[480px]',
  selectedPropertyId,
  onSelectProperty,
  onBoundsChange,
  userCoords,
  pickerMode = false,
  onPickLocation,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const pickerMarkerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersLayerRef.current = layerGroup;

    if (pickerMode && onPickLocation) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        const { lat, lng } = e.latlng;
        if (pickerMarkerRef.current) {
          pickerMarkerRef.current.setLatLng([lat, lng]);
        } else {
          pickerMarkerRef.current = L.marker([lat, lng], {
            icon: L.divIcon({
              className: 'custom-picker-pin',
              html: `<div style="width:18px;height:18px;border-radius:9999px;background:#0d9488;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>`,
              iconSize: [18, 18],
              iconAnchor: [9, 9],
            }),
          }).addTo(map);
        }
        onPickLocation(Number(lat.toFixed(6)), Number(lng.toFixed(6)));
      });
    }

    if (onBoundsChange) {
      map.on('moveend', () => {
        const b = map.getBounds();
        onBoundsChange(
          `${b.getSouth().toFixed(4)},${b.getWest().toFixed(4)},${b.getNorth().toFixed(4)},${b.getEast().toFixed(4)}`
        );
      });
    }

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.setView(center, zoom, { animate: true });
  }, [center[0], center[1], zoom]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    if (userCoords) {
      const userMarker = L.circleMarker(userCoords, {
        radius: 8,
        color: '#0f172a',
        weight: 2,
        fillColor: '#0d9488',
        fillOpacity: 0.9,
      });
      userMarker.bindTooltip('Your Selected / Current Location', { direction: 'top' });
      userMarker.addTo(layer);
    }

    if (pickerMode) {
      if (pickerMarkerRef.current) {
        pickerMarkerRef.current.setLatLng(center);
      } else {
        pickerMarkerRef.current = L.marker(center, {
          icon: L.divIcon({
            className: 'custom-picker-pin',
            html: `<div style="width:18px;height:18px;border-radius:9999px;background:#0d9488;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>`,
            iconSize: [18, 18],
            iconAnchor: [9, 9],
          }),
        }).addTo(map);
      }
      return;
    }

    for (const prop of properties) {
      const isSelected = prop.id === selectedPropertyId;
      const rentK = prop.monthly_rent >= 1000 ? `₹${(prop.monthly_rent / 1000).toFixed(1).replace(/\.0$/, '')}k` : `₹${prop.monthly_rent}`;
      const icon = L.divIcon({
        className: 'ooru-rent-pin',
        html: `<div style="
          padding:4px 8px;
          border-radius:6px;
          font-family:'JetBrains Mono',monospace;
          font-size:12px;
          font-weight:600;
          white-space:nowrap;
          border:1px solid ${isSelected ? '#0d9488' : '#0f172a'};
          background:${isSelected ? '#0d9488' : '#0f172a'};
          color:#ffffff;
          box-shadow:0 2px 6px rgba(15,23,42,0.28);
        ">${escapeHtml(rentK)}</div>`,
        iconSize: [56, 26],
        iconAnchor: [28, 13],
      });

      const marker = L.marker([prop.latitude, prop.longitude], { icon });
      const popupHtml = `
        <div style="min-width:190px;font-family:'DM Sans',sans-serif;">
          <div style="font-weight:700;font-size:13px;color:#0f172a;margin-bottom:2px;">${escapeHtml(prop.title)}</div>
          <div style="font-size:12px;color:#475569;margin-bottom:4px;">${escapeHtml(prop.locality)}, ${escapeHtml(prop.city)}</div>
          <div style="font-size:13px;font-weight:700;color:#0d9488;">₹${prop.monthly_rent.toLocaleString('en-IN')}/mo</div>
        </div>
      `;
      marker.bindPopup(popupHtml);
      marker.on('click', () => {
        if (onSelectProperty) onSelectProperty(prop);
      });
      marker.addTo(layer);
    }
  }, [properties, selectedPropertyId, userCoords, pickerMode]);

  return (
    <div className={`relative w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 ${heightClass}`}>
      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
};
