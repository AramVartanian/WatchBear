"use client";

import * as FlagIcons from 'country-flag-icons/react/3x2';
import type React from 'react';
import { getCountryName, getCountryCodeFromName } from '@/utils/countryMapping';

interface CountryFlagProps {
  countryCode: string | null | undefined;
  showName?: boolean;
  /** Accepted for API compatibility; the code is never rendered as text. */
  showCode?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export default function CountryFlag({
  countryCode,
  showName = true,
  size = 'md'
}: CountryFlagProps) {
  if (!countryCode) {
    return showName ? <span className="text-muted">Unknown</span> : null;
  }

  // Check if countryCode is a full name or a code
  let code: string;
  let countryName: string;

  if (countryCode.length === 2) {
    // It's a country code
    code = countryCode.toUpperCase();
    countryName = getCountryName(code);
  } else {
    // It's a country name, try to get the code
    const mappedCode = getCountryCodeFromName(countryCode);
    if (mappedCode) {
      code = mappedCode;
      countryName = countryCode;
    } else {
      // If we can't find a mapping, treat it as unknown but show the name
      return showName ? <span className="text-fg">{countryCode}</span> : null;
    }
  }

  // Get the flag component dynamically
  const FlagComponent = (FlagIcons as Record<string, React.ComponentType>)[code];

  const sizeClasses = {
    sm: 'w-4 h-3',
    md: 'w-5 h-4',
    lg: 'w-6 h-5',
  };

  return (
    <div className="flex items-center gap-2">
      {FlagComponent ? (
        <div
          className={`${sizeClasses[size]} rounded shadow-sm border border-line overflow-hidden`}
          title={countryName}
        >
          <FlagComponent />
        </div>
      ) : (
        <div className={`${sizeClasses[size]} bg-white/[0.06] rounded flex items-center justify-center text-xs text-muted`}>
          {code}
        </div>
      )}
      {showName && (
        <span className="text-fg">
          {countryName}
        </span>
      )}
    </div>
  );
}
