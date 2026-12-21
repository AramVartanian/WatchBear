'use client';

import { useState, useEffect } from 'react';
import { WB_THEME } from "@/components/watchbear/palette";
import { useNavigation } from '@/contexts/NavigationContext';
import { useRules as useRulesContext } from '@/contexts/RulesContext';
import { setRuleOverrides, clearRuleOverrides, type RuleParameterValue } from '@/lib/demoStore';

// ISO 3166-1 alpha-2 country codes
export const COUNTRIES = [
  { code: 'AF', name: 'Afghanistan' }, { code: 'AL', name: 'Albania' }, { code: 'DZ', name: 'Algeria' },
  { code: 'AD', name: 'Andorra' }, { code: 'AO', name: 'Angola' }, { code: 'AR', name: 'Argentina' },
  { code: 'AM', name: 'Armenia' }, { code: 'AU', name: 'Australia' }, { code: 'AT', name: 'Austria' },
  { code: 'AZ', name: 'Azerbaijan' }, { code: 'BS', name: 'Bahamas' }, { code: 'BH', name: 'Bahrain' },
  { code: 'BD', name: 'Bangladesh' }, { code: 'BB', name: 'Barbados' }, { code: 'BY', name: 'Belarus' },
  { code: 'BE', name: 'Belgium' }, { code: 'BZ', name: 'Belize' }, { code: 'BJ', name: 'Benin' },
  { code: 'BT', name: 'Bhutan' }, { code: 'BO', name: 'Bolivia' }, { code: 'BA', name: 'Bosnia and Herzegovina' },
  { code: 'BW', name: 'Botswana' }, { code: 'BR', name: 'Brazil' }, { code: 'BN', name: 'Brunei' },
  { code: 'BG', name: 'Bulgaria' }, { code: 'BF', name: 'Burkina Faso' }, { code: 'BI', name: 'Burundi' },
  { code: 'KH', name: 'Cambodia' }, { code: 'CM', name: 'Cameroon' }, { code: 'CA', name: 'Canada' },
  { code: 'CV', name: 'Cape Verde' }, { code: 'CF', name: 'Central African Republic' }, { code: 'TD', name: 'Chad' },
  { code: 'CL', name: 'Chile' }, { code: 'CN', name: 'China' }, { code: 'CO', name: 'Colombia' },
  { code: 'KM', name: 'Comoros' }, { code: 'CG', name: 'Congo' }, { code: 'CR', name: 'Costa Rica' },
  { code: 'HR', name: 'Croatia' }, { code: 'CU', name: 'Cuba' }, { code: 'CY', name: 'Cyprus' },
  { code: 'CZ', name: 'Czech Republic' }, { code: 'DK', name: 'Denmark' }, { code: 'DJ', name: 'Djibouti' },
  { code: 'DM', name: 'Dominica' }, { code: 'DO', name: 'Dominican Republic' }, { code: 'EC', name: 'Ecuador' },
  { code: 'EG', name: 'Egypt' }, { code: 'SV', name: 'El Salvador' }, { code: 'GQ', name: 'Equatorial Guinea' },
  { code: 'ER', name: 'Eritrea' }, { code: 'EE', name: 'Estonia' }, { code: 'ET', name: 'Ethiopia' },
  { code: 'FJ', name: 'Fiji' }, { code: 'FI', name: 'Finland' }, { code: 'FR', name: 'France' },
  { code: 'GA', name: 'Gabon' }, { code: 'GM', name: 'Gambia' }, { code: 'GE', name: 'Georgia' },
  { code: 'DE', name: 'Germany' }, { code: 'GH', name: 'Ghana' }, { code: 'GR', name: 'Greece' },
  { code: 'GD', name: 'Grenada' }, { code: 'GT', name: 'Guatemala' }, { code: 'GN', name: 'Guinea' },
  { code: 'GW', name: 'Guinea-Bissau' }, { code: 'GY', name: 'Guyana' }, { code: 'HT', name: 'Haiti' },
  { code: 'HN', name: 'Honduras' }, { code: 'HU', name: 'Hungary' }, { code: 'IS', name: 'Iceland' },
  { code: 'IN', name: 'India' }, { code: 'ID', name: 'Indonesia' }, { code: 'IR', name: 'Iran' },
  { code: 'IQ', name: 'Iraq' }, { code: 'IE', name: 'Ireland' }, { code: 'IL', name: 'Israel' },
  { code: 'IT', name: 'Italy' }, { code: 'JM', name: 'Jamaica' }, { code: 'JP', name: 'Japan' },
  { code: 'JO', name: 'Jordan' }, { code: 'KZ', name: 'Kazakhstan' }, { code: 'KE', name: 'Kenya' },
  { code: 'KI', name: 'Kiribati' }, { code: 'KP', name: 'North Korea' }, { code: 'KR', name: 'South Korea' },
  { code: 'KW', name: 'Kuwait' }, { code: 'KG', name: 'Kyrgyzstan' }, { code: 'LA', name: 'Laos' },
  { code: 'LV', name: 'Latvia' }, { code: 'LB', name: 'Lebanon' }, { code: 'LS', name: 'Lesotho' },
  { code: 'LR', name: 'Liberia' }, { code: 'LY', name: 'Libya' }, { code: 'LI', name: 'Liechtenstein' },
  { code: 'LT', name: 'Lithuania' }, { code: 'LU', name: 'Luxembourg' }, { code: 'MG', name: 'Madagascar' },
  { code: 'MW', name: 'Malawi' }, { code: 'MY', name: 'Malaysia' }, { code: 'MV', name: 'Maldives' },
  { code: 'ML', name: 'Mali' }, { code: 'MT', name: 'Malta' }, { code: 'MH', name: 'Marshall Islands' },
  { code: 'MR', name: 'Mauritania' }, { code: 'MU', name: 'Mauritius' }, { code: 'MX', name: 'Mexico' },
  { code: 'FM', name: 'Micronesia' }, { code: 'MD', name: 'Moldova' }, { code: 'MC', name: 'Monaco' },
  { code: 'MN', name: 'Mongolia' }, { code: 'ME', name: 'Montenegro' }, { code: 'MA', name: 'Morocco' },
  { code: 'MZ', name: 'Mozambique' }, { code: 'MM', name: 'Myanmar' }, { code: 'NA', name: 'Namibia' },
  { code: 'NR', name: 'Nauru' }, { code: 'NP', name: 'Nepal' }, { code: 'NL', name: 'Netherlands' },
  { code: 'NZ', name: 'New Zealand' }, { code: 'NI', name: 'Nicaragua' }, { code: 'NE', name: 'Niger' },
  { code: 'NG', name: 'Nigeria' }, { code: 'NO', name: 'Norway' }, { code: 'OM', name: 'Oman' },
  { code: 'PK', name: 'Pakistan' }, { code: 'PW', name: 'Palau' }, { code: 'PA', name: 'Panama' },
  { code: 'PG', name: 'Papua New Guinea' }, { code: 'PY', name: 'Paraguay' }, { code: 'PE', name: 'Peru' },
  { code: 'PH', name: 'Philippines' }, { code: 'PL', name: 'Poland' }, { code: 'PT', name: 'Portugal' },
  { code: 'QA', name: 'Qatar' }, { code: 'RO', name: 'Romania' }, { code: 'RU', name: 'Russia' },
  { code: 'RW', name: 'Rwanda' }, { code: 'KN', name: 'Saint Kitts and Nevis' }, { code: 'LC', name: 'Saint Lucia' },
  { code: 'VC', name: 'Saint Vincent' }, { code: 'WS', name: 'Samoa' }, { code: 'SM', name: 'San Marino' },
  { code: 'ST', name: 'Sao Tome' }, { code: 'SA', name: 'Saudi Arabia' }, { code: 'SN', name: 'Senegal' },
  { code: 'RS', name: 'Serbia' }, { code: 'SC', name: 'Seychelles' }, { code: 'SL', name: 'Sierra Leone' },
  { code: 'SG', name: 'Singapore' }, { code: 'SK', name: 'Slovakia' }, { code: 'SI', name: 'Slovenia' },
  { code: 'SB', name: 'Solomon Islands' }, { code: 'SO', name: 'Somalia' }, { code: 'ZA', name: 'South Africa' },
  { code: 'SS', name: 'South Sudan' }, { code: 'ES', name: 'Spain' }, { code: 'LK', name: 'Sri Lanka' },
  { code: 'SD', name: 'Sudan' }, { code: 'SR', name: 'Suriname' }, { code: 'SE', name: 'Sweden' },
  { code: 'CH', name: 'Switzerland' }, { code: 'SY', name: 'Syria' }, { code: 'TW', name: 'Taiwan' },
  { code: 'TJ', name: 'Tajikistan' }, { code: 'TZ', name: 'Tanzania' }, { code: 'TH', name: 'Thailand' },
  { code: 'TL', name: 'Timor-Leste' }, { code: 'TG', name: 'Togo' }, { code: 'TO', name: 'Tonga' },
  { code: 'TT', name: 'Trinidad and Tobago' }, { code: 'TN', name: 'Tunisia' }, { code: 'TR', name: 'Turkey' },
  { code: 'TM', name: 'Turkmenistan' }, { code: 'TV', name: 'Tuvalu' }, { code: 'UG', name: 'Uganda' },
  { code: 'UA', name: 'Ukraine' }, { code: 'AE', name: 'United Arab Emirates' }, { code: 'GB', name: 'United Kingdom' },
  { code: 'US', name: 'United States' }, { code: 'UY', name: 'Uruguay' }, { code: 'UZ', name: 'Uzbekistan' },
  { code: 'VU', name: 'Vanuatu' }, { code: 'VA', name: 'Vatican City' }, { code: 'VE', name: 'Venezuela' },
  { code: 'VN', name: 'Vietnam' }, { code: 'YE', name: 'Yemen' }, { code: 'ZM', name: 'Zambia' },
  { code: 'ZW', name: 'Zimbabwe' }
];

interface RuleParameter {
  label: string;
  value: string | number | string[];
  type: 'number' | 'text' | 'countries';
}

interface Rule {
  id: number;
  name: string;
  description: string;
  parameters: RuleParameter[];
}

// Turns ">=" and "<=" into symbols and glues the last word to a trailing symbol
// with a non-breaking space, so the symbol never wraps onto its own line.
const NON_BREAKING_SPACE = '\u00A0';
function formatParamLabel(label: string): string {
  const symbolized = label.replace(/>=/g, '≥').replace(/<=/g, '≤');
  return symbolized.replace(/ ([≥≤])$/, `${NON_BREAKING_SPACE}$1`);
}

// Helper to get flag emoji from country code
function getFlagEmoji(countryCode: string): string {
  const codePoints = countryCode
    .toUpperCase()
    .split('')
    .map(char => 127397 + char.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
}

// Country selector component
function CountrySelector({ value, onChange }: { value: string[]; onChange: (codes: string[]) => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredCountries = COUNTRIES.filter(
    c => c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
         c.code.toLowerCase().includes(searchQuery.toLowerCase())
  ).sort((a, b) => a.name.localeCompare(b.name));

  const toggleCountry = (code: string) => {
    if (value.includes(code)) {
      onChange(value.filter(c => c !== code));
    } else {
      onChange([...value, code]);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        title={value.join(', ')}
        className="w-32 pl-3 pr-2 py-1.5 border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-[#635BFF]/50 bg-white/[0.03] hover:bg-white/[0.06] hover:border-[#635BFF]/50 transition-colors text-left flex items-center justify-between text-fg"
      >
        <span className="truncate text-sm">
          {value.length === 0 ? 'None' : `${value.length} selected`}
        </span>
        <svg className={`w-4 h-4 ml-1 shrink-0 text-muted transition-transform ${isOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute right-0 z-50 mt-2 w-[400px] bg-[#0A0C1F] border border-[#635BFF]/25 rounded-xl shadow-2xl max-h-96 overflow-hidden flex flex-col">
          <div className="p-3 border-b border-line">
            <input
              type="text"
              placeholder="Search countries..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-3 py-2 border border-line rounded-lg bg-white/[0.03] text-fg placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-[#635BFF]/50 focus:border-[#635BFF]/50 text-sm transition-colors"
              onClick={(e) => e.stopPropagation()}
            />
            <div className="mt-2 flex gap-2">
              <button
                onClick={(e) => { e.stopPropagation(); onChange(COUNTRIES.map(c => c.code)); }}
                className="text-xs px-3 py-1.5 rounded-lg border border-[#635BFF]/40 text-[#C7D2FE] hover:bg-[#635BFF]/15 hover:border-[#635BFF]/60 active:scale-95 font-medium transition-all"
              >
                Select All
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); onChange([]); }}
                className="text-xs px-3 py-1.5 rounded-lg border border-line text-fg hover:bg-white/[0.06] active:scale-95 font-medium transition-all"
              >
                Clear All
              </button>
            </div>
          </div>
          <div className="overflow-y-auto max-h-64">
            {filteredCountries.map(country => {
              const isChecked = value.includes(country.code);
              return (
                <div
                  key={country.code}
                  onClick={() => toggleCountry(country.code)}
                  className={`px-3 py-2.5 cursor-pointer flex items-center gap-3 transition-colors ${
                    isChecked ? 'bg-[#635BFF]/15 hover:bg-[#635BFF]/30' : 'hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="relative flex items-center justify-center">
                    <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${
                      isChecked
                        ? 'bg-[#635BFF] border-[#635BFF]'
                        : 'bg-white/[0.03] border-line'
                    }`}>
                      {isChecked && (
                        <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </div>
                  </div>
                  <span className="text-lg mr-1">{getFlagEmoji(country.code)}</span>
                  <span className="text-sm font-medium">{country.name}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Rules() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [originalRules, setOriginalRules] = useState<Rule[]>([]);
  const [showResetWarning, setShowResetWarning] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const {
    hasUnsavedChanges,
    setHasUnsavedChanges,
    showNavigationWarning,
    setShowNavigationWarning,
    setPendingNavigation,
  } = useNavigation();

  // Import refreshRules to update global context after saving
  const { rules: contextRules, isLoading: rulesLoading } = useRulesContext();

  // Start from the rules the app is using (server rules plus this browser's saved changes).
  // Copied once, as soon as the rules have loaded (adjusted during render, not in an effect).
  const [hasLoadedRules, setHasLoadedRules] = useState(false);
  if (!hasLoadedRules && !rulesLoading) {
    setHasLoadedRules(true);
    setRules(JSON.parse(JSON.stringify(contextRules)));
    setOriginalRules(JSON.parse(JSON.stringify(contextRules)));
  }

  // Track unsaved changes
  useEffect(() => {
    setHasUnsavedChanges(JSON.stringify(rules) !== JSON.stringify(originalRules));
  }, [rules, originalRules, setHasUnsavedChanges]);

  // Warn on page leave
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = '';
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const handleParameterChange = (ruleId: number, paramIndex: number, newValue: string | number | string[]) => {
    setRules(rules.map(rule => {
      if (rule.id === ruleId) {
        const newParameters = [...rule.parameters];
        const param = newParameters[paramIndex];

        if (param.type === 'number') {
          newParameters[paramIndex] = { ...param, value: typeof newValue === 'string' ? parseFloat(newValue) || 0 : newValue };
        } else {
          newParameters[paramIndex] = { ...param, value: newValue };
        }

        return { ...rule, parameters: newParameters };
      }
      return rule;
    }));
  };

  // Show a single confirmation toast (bottom-center). Re-arms cleanly if called
  // in quick succession.
  const showConfirm = (message: string) => {
    setToastMessage(message);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 2600);
  };

  const handleSave = async () => {
    // Demo mode: parameters are saved in this browser only.
    const overrides: Record<string, RuleParameterValue[]> = {};
    for (const rule of rules) {
      overrides[String(rule.id)] = rule.parameters.map((param) => param.value);
    }
    setRuleOverrides(overrides);
    setOriginalRules(JSON.parse(JSON.stringify(rules)));
    showConfirm('Changes saved in this browser');
  };

  const handleDiscard = () => {
    setRules(JSON.parse(JSON.stringify(originalRules)));
    showConfirm('Changes discarded');
  };

  const handleReset = () => {
    setShowResetWarning(true);
  };

  const confirmReset = async () => {
    // Reset to hardcoded defaults
    const defaultRules: Rule[] = [
      {
        id: 1,
        name: 'Large Value Transactions',
        description: 'Transaction absolute amount above a pre-defined threshold (e.g. CHF 10k)',
        parameters: [{ label: 'Transaction absolute amount ≥', value: 100000, type: 'number' }],
      },
      {
        id: 2,
        name: 'High Risk Jurisdictions',
        description: 'Transaction to/from high-risk countries',
        parameters: [
          { label: 'Transaction absolute amount ≥', value: 10000, type: 'number' },
          { label: 'High-risk countries', value: ['AF', 'BY', 'KP', 'MM', 'RU', 'SY', 'YE', 'ZW'], type: 'countries' },
        ],
      },
      {
        id: 3,
        name: 'Smurfing',
        description: 'Multiple transactions for the same client below the reporting threshold e.g. CHF 10k within a short period e.g. 7 days',
        parameters: [
          { label: 'Total Transaction amount ≥', value: 10000, type: 'number' },
          { label: 'Number of transactions to same client ≥', value: 10, type: 'number' },
          { label: 'Within X day', value: 7, type: 'number' },
        ],
      },
      {
        id: 4,
        name: 'Pass-Through',
        description: 'Incoming turnover volume similar to outgoing volume for the same client within a short period',
        parameters: [
          { label: 'Credit / Debit turnover ≥', value: 50000, type: 'number' },
          { label: 'Discrepancy of Credit/Debit in % ≤', value: 10, type: 'number' },
          { label: 'Within X day ≤', value: 7, type: 'number' },
        ],
      },
      {
        id: 5,
        name: 'Unusual Transaction Patterns',
        description: 'Transactions that deviate from a customer\'s normal pattern of activity',
        parameters: [
          { label: 'Credit & Debit turnover ≥', value: 100000, type: 'number' },
          { label: 'Compute average of last X months', value: 6, type: 'number' },
          { label: 'Higher relative turnover to average in %', value: 50, type: 'number' },
        ],
      },
    ];

    clearRuleOverrides();
    setRules(defaultRules);
    setOriginalRules(JSON.parse(JSON.stringify(defaultRules)));
    setHasUnsavedChanges(false);
    setShowResetWarning(false);
    showConfirm('Rules reset to defaults');
  };

  return (
    <div style={WB_THEME} className="dark min-h-screen bg-bg text-fg p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold">Rules Configuration</h1>
          <p className="text-sm text-muted mt-1">
            Configure detection rules and parameters for AML monitoring
          </p>
        </div>
        <button
          onClick={handleReset}
          className="px-4 py-2 bg-white/[0.04] border border-line text-fg rounded-lg hover:bg-white/[0.08] hover:border-[#635BFF]/50 hover:text-[#C7D2FE] active:scale-95 focus:outline-none focus:ring-2 focus:ring-[#635BFF]/40 transition-all flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Reset to Defaults
        </button>
      </div>

      <div className="bg-[#07091A] rounded-lg border border-line">
        <table className="w-full">
          <thead className="border-b border-line bg-white/[0.02]">
            <tr>
              <th className="px-6 py-4 text-left mono-label text-muted">Rule Name</th>
              <th className="px-6 py-4 text-left mono-label text-muted">Description</th>
              <th className="px-6 py-4 text-left mono-label text-muted">Parameters</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[color:var(--line)]">
            {rules.map((rule) => (
              <tr key={rule.id} className="hover:bg-[#635BFF]/15 transition-colors">
                <td className="px-6 py-6 align-top">
                  <div className="font-semibold text-fg">{rule.name}</div>
                </td>
                <td className="px-6 py-6 align-top">
                  <div className="text-sm text-fg max-w-md">{rule.description}</div>
                </td>
                <td className="px-6 py-6 align-top">
                  <div className="space-y-3">
                    {rule.parameters.map((param, paramIndex) => (
                      <div key={paramIndex} className="flex items-start gap-3">
                        <label className="text-sm text-fg w-[280px] pt-2 text-right pr-4 text-balance">
                          {formatParamLabel(param.label)}
                        </label>
                        <div>
                          {param.type === 'countries' ? (
                            <CountrySelector
                              value={Array.isArray(param.value) ? param.value : []}
                              onChange={(codes) => handleParameterChange(rule.id, paramIndex, codes)}
                            />
                          ) : (
                            <input
                              type={param.type}
                              value={param.value as string | number}
                              onChange={(e) => handleParameterChange(rule.id, paramIndex, e.target.value)}
                              className="px-3 py-1.5 border border-line rounded-lg text-fg bg-white/[0.03] transition-colors hover:border-[#635BFF]/50 hover:bg-white/[0.05] focus:outline-none focus:ring-2 focus:ring-[#635BFF]/50 focus:border-[#635BFF]/60 w-32 [color-scheme:dark]"
                            />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="p-6 border-t border-line bg-white/[0.02] flex justify-end items-center rounded-b-lg">
          <div className="flex gap-3">
            <button
              onClick={handleDiscard}
              disabled={!hasUnsavedChanges}
              className={`px-4 py-2 border border-line text-fg rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-[#635BFF]/40 ${
                hasUnsavedChanges ? 'hover:bg-white/[0.06] hover:border-[#635BFF]/50' : 'opacity-50 cursor-not-allowed'
              }`}
            >
              Discard Changes
            </button>
            <button
              onClick={handleSave}
              disabled={!hasUnsavedChanges}
              className={`px-6 py-2 text-white rounded-lg transition-opacity focus:outline-none focus:ring-2 focus:ring-[#635BFF]/50 focus:ring-offset-2 focus:ring-offset-transparent ${
                hasUnsavedChanges ? 'hover:opacity-90' : 'opacity-50 cursor-not-allowed'
              }`}
              style={{ background: 'linear-gradient(90deg, #635BFF, #9E7AFF)' }}
            >
              Save Changes
            </button>
          </div>
        </div>
      </div>

      {/* Unsaved Changes Warning (bottom center), hidden while a toast shows */}
      {hasUnsavedChanges && !showToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-[#0A0C1F] border-2 border-amber-400/60 text-fg pl-4 pr-6 py-3.5 rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.5),0_0_24px_rgba(251,191,36,0.12)] flex items-center gap-3 z-50 animate-slide-up">
          <span className="flex items-center justify-center w-7 h-7 rounded-full bg-amber-400/15 border border-amber-400/40">
            <svg className="w-4 h-4 text-amber-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </span>
          <span className="text-sm font-medium">You have unsaved changes</span>
        </div>
      )}

      {/* Toast Notification */}
      {showToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-[#0A0C1F] border-2 border-emerald-400/50 text-fg pl-4 pr-6 py-3.5 rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.5),0_0_24px_rgba(52,211,153,0.15)] flex items-center gap-3 animate-slide-up z-[60]">
          <span className="flex items-center justify-center w-7 h-7 rounded-full bg-emerald-400/15 border border-emerald-400/40">
            <svg className="w-4 h-4 text-emerald-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
            </svg>
          </span>
          <span className="font-medium text-sm">{toastMessage}</span>
        </div>
      )}

      {/* Navigation Warning Modal */}
      {showNavigationWarning && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-[#0A0C1F] border border-[#635BFF]/30 rounded-2xl shadow-[0_20px_70px_rgba(0,0,0,0.6),0_0_40px_rgba(99,91,255,0.15)] max-w-md w-full mx-4 p-6 animate-scale-in">
            <h3 className="text-lg font-bold text-fg mb-2">Unsaved Changes</h3>
            <p className="text-muted mb-6">
              You have unsaved changes. Do you want to discard or save them before leaving?
            </p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={() => {
                  // Discard, confirm, and STAY on the page. Clear the queued
                  // navigation so the next click leaves cleanly.
                  setRules(JSON.parse(JSON.stringify(originalRules)));
                  setHasUnsavedChanges(false);
                  setShowNavigationWarning(false);
                  setPendingNavigation(null);
                  showConfirm('Changes discarded');
                }}
                className="px-6 py-2 border border-line text-fg rounded-lg hover:bg-white/[0.06] hover:border-[#635BFF]/50 active:scale-95 transition-all"
              >
                Discard Changes
              </button>
              <button
                onClick={async () => {
                  await handleSave();
                  setShowNavigationWarning(false);
                  setPendingNavigation(null);
                }}
                className="px-6 py-2 text-white rounded-lg hover:opacity-90 hover:shadow-[0_4px_20px_rgba(99,91,255,0.4)] active:scale-95 transition-all"
                style={{ background: 'linear-gradient(90deg, #635BFF, #9E7AFF)' }}
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Warning Modal */}
      {showResetWarning && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-[#0A0C1F] border border-[#635BFF]/30 rounded-2xl shadow-[0_20px_70px_rgba(0,0,0,0.6),0_0_40px_rgba(99,91,255,0.15)] max-w-md w-full mx-4 p-6 animate-scale-in">
            <h3 className="text-lg font-bold text-fg mb-2">Reset to Defaults</h3>
            <p className="text-muted mb-6">
              Are you sure you want to reset all rules to default values? This will save the defaults immediately.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowResetWarning(false)}
                className="px-4 py-2 border border-line text-fg rounded-lg hover:bg-white/[0.06] hover:border-[#635BFF]/50 active:scale-95 transition-all"
              >
                Cancel
              </button>
              <button
                onClick={confirmReset}
                className="px-4 py-2 text-white rounded-lg hover:opacity-90 hover:shadow-[0_4px_20px_rgba(99,91,255,0.4)] active:scale-95 transition-all"
                style={{ background: 'linear-gradient(90deg, #635BFF, #9E7AFF)' }}
              >
                Reset to Defaults
              </button>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        @keyframes slide-up {
          from { transform: translateY(120%); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        .animate-slide-up { animation: slide-up 0.35s cubic-bezier(0.16, 1, 0.3, 1); }
        @keyframes fade-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .animate-fade-in { animation: fade-in 0.2s ease-out; }
        @keyframes scale-in {
          from { transform: scale(0.94) translateY(8px); opacity: 0; }
          to { transform: scale(1) translateY(0); opacity: 1; }
        }
        .animate-scale-in { animation: scale-in 0.28s cubic-bezier(0.16, 1, 0.3, 1); }
      `}</style>
    </div>
  );
}
