import React from 'react';
import { Heart, MapPin, ShieldCheck, ShieldAlert } from 'lucide-react';
import type { Property } from '../types';
import { formatINR, VERIFICATION_LABELS } from '../lib/api';

interface PropertyCardProps {
  property: Property;
  onOpen: (id: number) => void;
  onToggleFavourite?: (id: number) => void;
  onCompare?: (property: Property) => void;
}

export const PropertyCard: React.FC<PropertyCardProps> = ({
  property,
  onOpen,
  onToggleFavourite,
  onCompare,
}) => {
  const isVerified = property.verification_status === 'verified';

  return (
    <article className="group flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden transition-colors hover:border-slate-300 dark:hover:border-slate-700">
      <div className="relative aspect-[4/3] w-full bg-gradient-to-br from-slate-200 to-slate-100 dark:from-slate-800 dark:to-slate-900 overflow-hidden">
        {property.primary_image ? (
          <img
            src={property.primary_image}
            alt={property.title}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center text-slate-500 dark:text-slate-400">
            <MapPin className="h-8 w-8 mb-2 opacity-60" />
            <span className="text-xs font-medium">{property.property_type}</span>
          </div>
        )}
        {onToggleFavourite && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavourite(property.id);
            }}
            aria-label={property.is_favourite ? 'Remove from saved properties' : 'Save property'}
            className="absolute top-3 right-3 flex h-10 w-10 items-center justify-center rounded-lg bg-white/95 dark:bg-slate-900/95 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 transition-colors hover:text-teal-600 focus-visible:outline-2 focus-visible:outline-teal-600"
          >
            <Heart className={`h-4 w-4 ${property.is_favourite ? 'fill-teal-600 text-teal-600' : ''}`} />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5">
          <span className="truncate">
            {property.property_type} · {property.furnishing_status}
          </span>
          <span className="inline-flex items-center gap-1 shrink-0 font-medium text-slate-700 dark:text-slate-300">
            {isVerified ? (
              <ShieldCheck className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
            ) : (
              <ShieldAlert className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            )}
            <span>{VERIFICATION_LABELS[property.verification_status]}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={() => onOpen(property.id)}
          className="text-left focus-visible:outline-2 focus-visible:outline-teal-600 rounded"
        >
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 line-clamp-2 group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors">
            {property.title}
          </h3>
        </button>

        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 truncate">
          {property.locality}, {property.city} · {property.pin_code}
        </p>

        {(property.distance_km !== null && property.distance_km !== undefined) || property.nearest_hub_label ? (
          <p className="mt-1 text-xs font-medium text-teal-700 dark:text-teal-400 truncate">
            {property.distance_km !== null && property.distance_km !== undefined
              ? `${property.distance_km} km from selected point`
              : property.nearest_hub_label}
          </p>
        ) : property.landmark ? (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
            Near {property.landmark}
          </p>
        ) : null}

        <div className="mt-auto pt-4 border-t border-slate-100 dark:border-slate-800 flex items-end justify-between gap-2">
          <div>
            <div className="font-mono-nums text-lg font-bold text-slate-900 dark:text-white">
              {formatINR(property.monthly_rent)}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400"> / mo</span>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
              Deposit {formatINR(property.security_deposit)}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onCompare && (
              <button
                type="button"
                onClick={() => onCompare(property)}
                className="px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                Calculate Cost
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpen(property.id)}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-teal-600 rounded-lg hover:bg-slate-800 dark:hover:bg-teal-500 transition-colors whitespace-nowrap"
            >
              View Home
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
