'use client';

import { useState } from 'react';
import { HeartHandshake, Phone, TriangleAlert, X } from 'lucide-react';
import type { EmergencySign } from '@/lib/emergency-signs';

const callLink =
  'inline-flex min-h-11 items-center gap-2 rounded-md bg-white px-4 text-base font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';

export function EmergencyBanner({ signs }: { signs: EmergencySign[] }) {
  // Dismissing hides only the signs seen so far, so a new one brings the banner back.
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  if (signs.every((sign) => dismissedIds.includes(sign.id))) return null;

  const medical = signs.filter((sign) => sign.kind === 'medical');
  const hasCrisis = signs.some((sign) => sign.kind === 'crisis');

  return (
    <div
      role="alert"
      className={`relative max-h-[65dvh] shrink-0 space-y-4 overflow-y-auto py-3 pl-4 pr-14 text-left text-white md:pl-6 ${
        medical.length > 0 ? 'bg-red-700' : 'bg-sky-900'
      }`}
    >
      {medical.length > 0 && (
        <div className="space-y-2">
          <p className="flex items-start gap-2 text-lg font-bold leading-snug">
            <TriangleAlert className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
            <span>
              <span lang="hi">आपातकाल हो सकता है</span> · Possible emergency
            </span>
          </p>
          <ul className="list-disc space-y-0.5 pl-8 font-semibold">
            {medical.map((sign) => (
              <li key={sign.id}>
                <span lang="hi">{sign.label.hi}</span> · {sign.label.en}
              </li>
            ))}
          </ul>
          <p>
            <span lang="hi">अभी 108 पर फ़ोन करें और क्लिनिक के कर्मचारी को बताएँ।</span>{' '}
            Call 108 now and tell the clinic staff.
          </p>
          <a href="tel:108" className={`${callLink} text-red-800`}>
            <Phone className="h-5 w-5" aria-hidden="true" />
            <span>
              108 <span lang="hi">पर फ़ोन करें</span> · Call 108
            </span>
          </a>
        </div>
      )}

      {hasCrisis && (
        <div className="space-y-2">
          <p className="flex items-start gap-2 text-lg font-bold leading-snug">
            <HeartHandshake className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
            <span>
              <span lang="hi">आप अकेले नहीं हैं</span> · You are not alone
            </span>
          </p>
          <a href="tel:14416" className={`${callLink} text-sky-950`}>
            <Phone className="h-5 w-5" aria-hidden="true" />
            Tele-MANAS 14416
          </a>
          <p>
            <span lang="hi">
              टेली-मानस पर अभी किसी से बात कर सकते हैं। यह मुफ़्त है, दिन-रात। पास बैठे
              कर्मचारी को भी बताएँ।
            </span>{' '}
            You can talk to someone at Tele-MANAS now, free, day or night. Please tell the
            clinic staff too.
          </p>
          {medical.length === 0 && (
            <p>
              <span lang="hi">जान को अभी ख़तरा हो तो</span> · If there is danger right now:{' '}
              <a
                href="tel:108"
                className="inline-flex min-h-11 items-center px-1 font-bold underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
              >
                108
              </a>
            </p>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => setDismissedIds(signs.map((sign) => sign.id))}
        className="absolute right-1 top-0 !mt-1 flex h-11 w-11 items-center justify-center rounded-md hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
        aria-label="Dismiss this warning"
        title="Dismiss"
      >
        <X className="h-6 w-6" aria-hidden="true" />
      </button>
    </div>
  );
}
