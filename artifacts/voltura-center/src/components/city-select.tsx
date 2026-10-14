import { useEffect, useState } from 'react';
import { LIBYAN_CITIES, OTHER_CITY, useLang } from '@/lib/i18n';
import { inputCls } from '@/lib/util';

/** Listed cities are stored by their Arabic name; a custom city is stored exactly as typed. */
export function listedCity(value: string): [string, string] | undefined {
  const v = value.trim().toLowerCase();
  return LIBYAN_CITIES.find(([ar, en]) => ar === value.trim() || en.toLowerCase() === v);
}
export function cityLabel(value: string, lang: 'ar' | 'en'): string {
  const hit = listedCity(value);
  return hit ? hit[lang === 'ar' ? 0 : 1] : value;
}

/** Dropdown of major Libyan cities plus an "Other / Type your city" option that reveals a free-text field. */
export function CitySelect({ value, onChange, testId = 'city' }: { value: string; onChange: (city: string) => void; testId?: string }) {
  const { t, lang } = useLang();
  const hit = listedCity(value);
  const [other, setOther] = useState(!!value && !hit);
  useEffect(() => { if (value && !hit) setOther(true); }, [value, hit]);
  const selected = other ? OTHER_CITY : hit ? hit[0] : '';
  return (
    <div className="space-y-2">
      <select
        className={`${inputCls} cursor-pointer`}
        value={selected}
        onChange={(e) => {
          if (e.target.value === OTHER_CITY) { setOther(true); onChange(''); }
          else { setOther(false); onChange(e.target.value); }
        }}
        data-testid={`select-${testId}`}
      >
        <option value="">{t('اختر المدينة', 'Select your city')}</option>
        {LIBYAN_CITIES.map(([ar, en]) => <option key={ar} value={ar}>{lang === 'ar' ? ar : en}</option>)}
        <option value={OTHER_CITY}>{t('أخرى / اكتب مدينتك', 'Other / Type your city')}</option>
      </select>
      {other && (
        <input
          className={inputCls}
          value={value}
          maxLength={60}
          autoFocus
          onChange={(e) => onChange(e.target.value)}
          placeholder={t('اكتب اسم مدينتك', 'Type your city name')}
          data-testid={`input-${testId}-custom`}
        />
      )}
    </div>
  );
}
