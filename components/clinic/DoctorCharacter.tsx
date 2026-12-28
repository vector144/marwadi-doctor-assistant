'use client';

import { useEffect, useRef } from 'react';
import type { AgentVisualizerState } from 'agora-agent-uikit';

const STATUS: Record<AgentVisualizerState, { hi: string; en: string }> = {
  'not-joined': { hi: 'धापू आ री है', en: 'Joining' },
  joining: { hi: 'जुड़ री है', en: 'Connecting' },
  ambient: { hi: 'धापू तैयार है', en: 'Ready' },
  listening: { hi: 'धापू सुण री है', en: 'Listening' },
  analyzing: { hi: 'धापू सोच री है', en: 'Thinking' },
  talking: { hi: 'धापू बोल री है', en: 'Speaking' },
  disconnected: { hi: 'कनेक्शन टूट ग्यो', en: 'Disconnected' },
};

type DoctorCharacterProps = {
  state: AgentVisualizerState;
  /** Loudness of the assistant's audio right now, 0 to 1. */
  getLevel: () => number;
};

// Dhapu, drawn in a jharokha arch. The mouth follows the real audio, not the
// agent state, because state events arrive slightly before or after the sound.
export function DoctorCharacter({ state, getLevel }: DoctorCharacterProps) {
  const openMouth = useRef<SVGGElement>(null);
  const smile = useRef<SVGGElement>(null);
  const status = STATUS[state];

  useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let open = 0;
    let peak = 0.05;
    const draw = () => {
      const level = getLevel();
      // Track sizes differ between voices, so measure against the recent peak.
      peak = Math.max(level, peak * 0.997, 0.05);
      const target = Math.min(1, Math.max(0, (level / peak - 0.12) / 0.7));
      open += (target - open) * (target > open ? 0.55 : 0.3);
      const shown = still ? (open > 0.1 ? 0.5 : 0) : open;
      openMouth.current?.setAttribute(
        'transform',
        `translate(200 235) scale(${1.02 - shown * 0.14} ${0.3 + shown * 0.75})`,
      );
      openMouth.current?.setAttribute('opacity', shown > 0.08 ? '1' : '0');
      smile.current?.setAttribute('opacity', shown > 0.08 ? '0' : '1');
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [getLevel]);

  return (
    <div className="dhapu" data-state={state}>
      <svg viewBox="0 0 400 460" preserveAspectRatio="xMidYMax meet" role="img" aria-label={`Dhapu, the doctor's AI assistant. ${status.en}`}>
        <defs>
          <pattern id="dhapu-bandhani" width="20" height="20" patternUnits="userSpaceOnUse">
            <rect width="20" height="20" fill="#dd9630" />
            <g fill="none" stroke="#fff1d2" strokeWidth="1.6">
              <circle cx="5" cy="5" r="2" />
              <circle cx="15" cy="15" r="2" />
            </g>
          </pattern>
          <linearGradient id="dhapu-skin" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#dfab80" />
            <stop offset="1" stopColor="#c98d5f" />
          </linearGradient>
          <linearGradient id="dhapu-coat" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#fff" />
            <stop offset="1" stopColor="#e9f0ec" />
          </linearGradient>
          <clipPath id="dhapu-arch">
            <path d="M20 460V170C20 96 70 70 110 48C146 30 180 28 200 6C220 28 254 30 290 48C330 70 380 96 380 170V460Z" />
          </clipPath>
          <clipPath id="dhapu-eyes">
            <path d="M158 176C163 164 182 162 189 175C182 183 166 184 158 176ZM242 176C237 164 218 162 211 175C218 183 234 184 242 176Z" />
          </clipPath>
        </defs>

        <g clipPath="url(#dhapu-arch)">
          {/* The clinic wall again, inside the arch */}
          <rect width="400" height="460" fill="#eaf2ed" />
          <rect y="300" width="400" height="160" fill="#b8d6c5" />
          <rect y="296" width="400" height="5" fill="#12543b" />

          <g className="dhapu-figure">
            <g className="dhapu-head">
              {/* Odhani falling behind the shoulders, with its shaded inside */}
              <path d="M200 44C134 44 98 92 102 164C105 226 96 280 56 356H344C304 280 295 226 298 164C302 92 266 44 200 44Z" fill="url(#dhapu-bandhani)" />
              <path d="M200 44C134 44 98 92 102 164C105 226 96 280 56 356H78C110 286 116 226 113 168C110 102 144 58 200 44ZM282 130C290 210 292 270 322 356H344C304 280 295 226 298 164C300 130 292 96 274 76C280 92 281 112 282 130Z" fill="#8f5312" opacity=".22" />
              <path d="M112 356C126 300 130 250 129 196C127 126 150 74 200 74C250 74 273 126 271 196C270 250 274 300 288 356Z" fill="#a8671c" />
              <path d="M142 262C140 292 134 318 126 346M258 262C260 292 266 318 274 346" fill="none" stroke="#83490f" strokeWidth="3" strokeLinecap="round" opacity=".6" />
              {/* Hair tied back, then the neck */}
              <path d="M134 150C130 214 144 262 178 286H222C256 262 270 214 266 150Z" fill="#261915" />
              <path d="M176 236V290C176 300 162 308 146 316L200 366L254 316C238 308 224 300 224 290V236Z" fill="#c08558" />
              <path d="M176 252C186 270 214 270 224 252V276C212 290 188 290 176 276Z" fill="#96603a" opacity=".55" />
              {/* Ears, face */}
              <ellipse cx="139" cy="186" rx="7" ry="13" fill="#c08558" />
              <ellipse cx="261" cy="186" rx="7" ry="13" fill="#b87c50" />
              <path d="M140 170C138 118 162 92 200 92C238 92 262 118 260 170C260 208 250 234 232 250C220 261 210 266 200 266C190 266 180 261 168 250C150 234 140 208 140 170Z" fill="url(#dhapu-skin)" />
              <path d="M260 170C260 208 250 234 232 250C220 261 210 266 200 266C228 250 245 220 247 176C248 146 243 128 232 112C252 122 261 142 260 170Z" fill="#a96d43" opacity=".28" />
              <ellipse cx="160" cy="208" rx="14" ry="9" fill="#d8674f" opacity=".2" />
              <ellipse cx="240" cy="208" rx="14" ry="9" fill="#d8674f" opacity=".2" />
              {/* Hair, parted in the middle, with a small borla */}
              <path d="M200 70C158 70 131 102 131 158C131 172 133 183 138 190C140 158 156 130 200 109C244 130 260 158 262 190C267 183 269 172 269 158C269 102 242 70 200 70Z" fill="#261915" />
              <path d="M194 84C168 92 148 112 141 146M196 97C176 105 160 120 150 140M206 84C232 92 252 112 259 146M204 97C224 105 240 120 250 140" fill="none" stroke="#5a4034" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M200 76V104" stroke="#d6a128" strokeWidth="2.6" />
              <circle cx="200" cy="111" r="6.5" fill="#e0ad35" stroke="#9b6d12" strokeWidth="1.4" />
              <circle cx="198" cy="109" r="1.8" fill="#fff1c4" />
              <circle cx="200" cy="146" r="3.8" fill="#8b1e2f" />
              {/* Odhani's green edge with a gota thread */}
              <g fill="none">
                <path d="M112 356C126 300 130 250 129 196C127 126 150 74 200 74C250 74 273 126 271 196C270 250 274 300 288 356" stroke="#12543b" strokeWidth="11" />
                <path d="M112 356C126 300 130 250 129 196C127 126 150 74 200 74C250 74 273 126 271 196C270 250 274 300 288 356" stroke="#f3dca4" strokeWidth="2.2" strokeDasharray="6 4" />
              </g>
              {/* Jhumka earrings */}
              <g fill="#e0ad35" stroke="#9b6d12" strokeWidth="1.2">
                <circle cx="139" cy="200" r="4" />
                <path d="M129 220C130 208 148 208 149 220Z" />
                <circle cx="139" cy="225" r="2.8" />
                <circle cx="261" cy="200" r="4" />
                <path d="M251 220C252 208 270 208 271 220Z" />
                <circle cx="261" cy="225" r="2.8" />
              </g>
              <g className="dhapu-brows" fill="#261915">
                <path d="M151 158C160 145 180 143 193 151C180 149 164 151 151 158Z" />
                <path d="M249 158C240 145 220 143 207 151C220 149 236 151 249 158Z" />
              </g>
              <path d="M160 163C168 157 180 157 188 163M240 163C232 157 220 157 212 163" fill="none" stroke="#a66b42" strokeWidth="1.6" strokeLinecap="round" />
              <g className="dhapu-eyes">
                <path d="M158 176C163 164 182 162 189 175C182 183 166 184 158 176ZM242 176C237 164 218 162 211 175C218 183 234 184 242 176Z" fill="#fffdf9" />
                <g clipPath="url(#dhapu-eyes)">
                  <g className="dhapu-pupils">
                    <circle cx="174" cy="173" r="7.6" fill="#55321e" />
                    <circle cx="226" cy="173" r="7.6" fill="#55321e" />
                    <circle cx="174" cy="173" r="3.8" fill="#140b08" />
                    <circle cx="226" cy="173" r="3.8" fill="#140b08" />
                    <circle cx="176.5" cy="170" r="2" fill="#fff" />
                    <circle cx="228.5" cy="170" r="2" fill="#fff" />
                  </g>
                </g>
                <path d="M152 174L157 177C163 162 183 160 190 175M248 174L243 177C237 162 217 160 210 175" fill="none" stroke="#261915" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M161 180C168 185 180 185 187 178M239 180C232 185 220 185 213 178" fill="none" stroke="#8a5535" strokeWidth="1.3" strokeLinecap="round" />
              </g>
              <path d="M194 182C193 194 190 201 188 208C187 216 194 216 200 218C206 216 213 216 212 208" fill="none" stroke="#a1663e" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="187" cy="211" r="2.3" fill="#f0c24a" />
              <g ref={smile}>
                <path d="M177 231C186 227 194 224 200 227C206 224 214 227 223 231C216 243 207 246 200 246C193 246 184 243 177 231Z" fill="#bb6450" />
                <path d="M177 231C186 227 194 224 200 227C206 224 214 227 223 231C212 236 188 236 177 231Z" fill="#a54e40" />
                <path d="M173 229C184 237 216 237 227 229" fill="none" stroke="#742d26" strokeWidth="2.2" strokeLinecap="round" />
              </g>
              <g ref={openMouth} opacity="0" transform="translate(200 235) scale(1 .3)">
                <path d="M-23-2C-14-11-5-13 0-10C5-13 14-11 23-2C16 12 7 15 0 15C-7 15-16 12-23-2Z" fill="#b45a49" />
                <path d="M-18-2C-10-7-4-7 0-6C4-7 10-7 18-2C12 8 6 10 0 10C-6 10-12 8-18-2Z" fill="#4a1316" />
                <path d="M-14-3.6C-8-6.6-4-6.6 0-5.6C4-6.6 8-6.6 14-3.6C8 0-8 0-14-3.6Z" fill="#fff" />
                <path d="M-8 6C-4 2 4 2 8 6C4 9.5-4 9.5-8 6Z" fill="#cc6b68" />
              </g>
            </g>

            {/* White coat over a green kurta */}
            <path d="M8 474C10 398 40 360 94 341C122 331 142 322 156 304L200 360L244 304C258 322 278 331 306 341C360 360 390 398 392 474Z" fill="url(#dhapu-coat)" stroke="#b7c6be" strokeWidth="2" />
            <path d="M150 312C168 344 232 344 250 312L262 330L206 430H194L138 330Z" fill="#1b6a4c" />
            <path d="M150 312C168 344 232 344 250 312" fill="none" stroke="#f3dca4" strokeWidth="3.5" strokeDasharray="5 3" />
            <g fill="#fff" stroke="#b7c6be" strokeWidth="2" strokeLinejoin="round">
              <path d="M154 300L116 336L142 350L132 364L194 440L198 424L148 330Z" />
              <path d="M246 300L284 336L258 350L268 364L206 440L202 424L252 330Z" />
            </g>
            <path d="M78 474C80 440 76 418 66 402M322 474C320 440 324 418 334 402" fill="none" stroke="#b7c6be" strokeWidth="2.5" strokeLinecap="round" />
            {/* Stethoscope round the neck */}
            <g fill="none" stroke="#25332e" strokeLinecap="round" strokeLinejoin="round">
              <path d="M152 306C130 324 124 344 128 368M248 306C270 322 276 338 273 354" strokeWidth="7" />
              <path d="M273 354L264 378M273 354L281 377" strokeWidth="4" />
              <circle cx="129" cy="378" r="13" fill="#d3ddd8" strokeWidth="4" />
            </g>
            <circle cx="129" cy="378" r="6" fill="#f2f6f4" />
            <circle cx="263" cy="380" r="3.8" fill="#25332e" />
            <circle cx="282" cy="379" r="3.8" fill="#25332e" />
            {/* The badge says she is an AI assistant */}
            <rect x="294" y="364" width="44" height="25" rx="4" fill="#12543b" />
            <text x="316" y="382.5" textAnchor="middle" fontSize="17" fontWeight="700" fill="#fff">AI</text>

            {/* Hands holding the clipboard */}
            <g fill="url(#dhapu-coat)" stroke="#b7c6be" strokeWidth="2">
              <path d="M22 480C44 446 78 426 110 416L124 462L88 484Z" />
              <path d="M378 480C356 446 322 426 290 416L276 462L312 484Z" />
            </g>
            <path d="M110 414C120 408 134 408 142 412V462H122C112 450 108 432 110 414ZM290 414C280 408 266 408 258 412V462H278C288 450 292 432 290 414Z" fill="#c98d5f" />
            <rect x="130" y="398" width="140" height="84" rx="7" fill="#8a5a34" />
            <rect x="137" y="405" width="126" height="80" rx="4" fill="#a06b40" />
            <path d="M178 398C178 390 184 387 190 387H210C216 387 222 390 222 398V407H178Z" fill="#cfd9d4" stroke="#6f7d76" strokeWidth="2" />
            <path d="M193 420H207V431H218V445H207V456H193V445H182V431H193Z" fill="#fff" />
            <g fill="#d69c6e" stroke="#a1663e" strokeWidth="1.5">
              <rect x="120" y="409" width="33" height="12.5" rx="6.2" />
              <rect x="119" y="421" width="37" height="12.5" rx="6.2" />
              <rect x="120" y="433" width="36" height="12.5" rx="6.2" />
              <rect x="122" y="445" width="31" height="12" rx="6" />
              <rect x="247" y="409" width="33" height="12.5" rx="6.2" />
              <rect x="244" y="421" width="37" height="12.5" rx="6.2" />
              <rect x="244" y="433" width="36" height="12.5" rx="6.2" />
              <rect x="247" y="445" width="31" height="12" rx="6" />
            </g>
          </g>
        </g>

        <path d="M20 460V170C20 96 70 70 110 48C146 30 180 28 200 6C220 28 254 30 290 48C330 70 380 96 380 170V460" fill="none" stroke="#12543b" strokeWidth="9" strokeLinejoin="round" />

        <g className="dhapu-hearing" fill="none" stroke="#12543b" strokeWidth="6" strokeLinecap="round">
          <path d="M318 160q9 14 0 28" />
          <path d="M332 150q15 24 0 48" />
          <path d="M346 140q21 34 0 68" />
        </g>
        <g className="dhapu-thinking" fill="#12543b">
          <circle cx="308" cy="118" r="6.5" />
          <circle cx="326" cy="118" r="6.5" />
          <circle cx="344" cy="118" r="6.5" />
        </g>
      </svg>
      <p className="dhapu-status">
        <span lang="hi">{status.hi}</span> <span className="dhapu-status-en">{status.en}</span>
      </p>
    </div>
  );
}
