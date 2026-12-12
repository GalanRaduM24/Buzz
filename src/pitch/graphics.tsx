export function Mark({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 32 32"
      width="32"
      height="32"
      aria-hidden="true"
    >
      <path
        d="M5 19v-6m5 10V9m6 18V5m6 18V9m5 10v-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="square"
      />
    </svg>
  );
}

export function Wordmark() {
  return (
    <>
      <span className="p-mark">
        <Mark />
      </span>
      <span className="p-wordmark">
        hitlab<span>.</span>
      </span>
    </>
  );
}

export function Wave({ className = "" }: { className?: string }) {
  const values = [
    5, 9, 6, 12, 17, 7, 11, 24, 13, 30, 43, 26, 13, 34, 48, 23, 12, 29, 38, 17,
    11, 21, 28, 12, 8, 15, 11, 5, 8, 4, 6,
  ];
  return (
    <svg
      className={`p-wave ${className}`}
      viewBox="0 0 160 52"
      fill="none"
      aria-hidden="true"
    >
      {values.map((height, i) => (
        <path
          key={i}
          style={{ "--wave-index": i } as React.CSSProperties}
          d={`M${5 + i * 5} ${26 - height / 2}v${height}`}
          stroke="currentColor"
        />
      ))}
    </svg>
  );
}

export function Reticle() {
  return (
    <svg
      className="p-reticle"
      viewBox="0 0 760 690"
      fill="none"
      aria-hidden="true"
    >
      <g stroke="currentColor">
        <circle cx="380" cy="345" r="318" opacity=".19" />
        <circle cx="380" cy="345" r="279" opacity=".28" strokeDasharray="1 9" />
        <circle cx="380" cy="345" r="221" opacity=".22" />
        <circle cx="380" cy="345" r="102" opacity=".32" />
        <path
          d="M18 345h724M380 3v684M145 110l470 470M145 580l470-470"
          opacity=".22"
        />
        <path
          d="M380 27a318 318 0 0 1 255 128m-517 366a318 318 0 0 0 105 93"
          opacity=".8"
        />
        <path d="M374 27h12m-6-6v12m312 312h12m-6-6v12m-324 312h12m-6-6v12m-324-324h12m-6-6v12" />
      </g>
    </svg>
  );
}

export function RecordFallback() {
  return (
    <svg className="p-record-fallback" viewBox="0 0 500 500" aria-hidden="true">
      <defs>
        <linearGradient id="p-metal" x2="1" y2="1">
          <stop stopColor="#613724" />
          <stop offset=".28" stopColor="#e9b879" />
          <stop offset=".51" stopColor="#73452d" />
          <stop offset=".72" stopColor="#f1c36d" />
          <stop offset="1" stopColor="#683e2a" />
        </linearGradient>
        <radialGradient id="p-vinyl">
          <stop stopColor="#1c1714" />
          <stop offset=".66" stopColor="#4a3e34" />
          <stop offset="1" stopColor="#171513" />
        </radialGradient>
      </defs>
      <g transform="translate(250 250) rotate(-23) scale(.91 .77) translate(-250 -250)">
        <circle
          cx="250"
          cy="266"
          r="218"
          fill="#40281c"
          stroke="url(#p-metal)"
          strokeWidth="6"
        />
        <circle
          cx="250"
          cy="250"
          r="218"
          fill="url(#p-vinyl)"
          stroke="url(#p-metal)"
          strokeWidth="12"
        />
        <circle
          cx="250"
          cy="250"
          r="205"
          fill="none"
          stroke="#f1c36d"
          strokeDasharray="1 7"
          opacity=".65"
        />
        {Array.from({ length: 33 }, (_, i) => (
          <circle
            key={i}
            cx="250"
            cy="250"
            r={86 + i * 3.5}
            fill="none"
            stroke="#f4ba82"
            opacity={0.06 + (i % 5) * 0.02}
          />
        ))}
        <circle
          cx="250"
          cy="250"
          r="78"
          fill="#9c422b"
          stroke="url(#p-metal)"
          strokeWidth="9"
        />
        <circle
          cx="250"
          cy="250"
          r="59"
          fill="#321b16"
          stroke="#e39561"
          strokeWidth="2"
        />
        <circle cx="250" cy="250" r="45" fill="#1e1713" stroke="#a25133" />
        <path
          d="M227 250h7l4-12 6 25 6-37 6 43 6-30 4 11h7"
          fill="none"
          stroke="#f1c36d"
          strokeWidth="2"
        />
      </g>
    </svg>
  );
}

export function Exchange() {
  return (
    <div className="p-exchange">
      <svg viewBox="0 0 500 410" fill="none" aria-hidden="true">
        <defs>
          <marker
            id="p-arrow"
            markerWidth="7"
            markerHeight="7"
            refX="5"
            refY="3"
            orient="auto"
            markerUnits="strokeWidth"
          >
            <path d="m1 0 5 3-5 3" fill="none" stroke="currentColor" />
          </marker>
        </defs>
        <ellipse
          cx="250"
          cy="225"
          rx="183"
          ry="153"
          stroke="currentColor"
          strokeDasharray="1 7"
        />
        <path
          data-draw
          pathLength="1"
          d="M82 287C25 159 126 80 218 75"
          stroke="currentColor"
          markerEnd="url(#p-arrow)"
        />
        <path
          data-draw
          pathLength="1"
          d="M281 75c112 10 183 97 136 208"
          stroke="currentColor"
          markerEnd="url(#p-arrow)"
        />
        <path
          data-draw
          pathLength="1"
          d="M383 327c-60 69-192 69-265 0"
          stroke="currentColor"
          markerEnd="url(#p-arrow)"
        />
        <circle cx="250" cy="225" r="85" stroke="currentColor" opacity=".22" />
        <circle cx="250" cy="225" r="114" stroke="currentColor" opacity=".15" />
      </svg>
      <span className="p-exchange-top">HitLab</span>
      <span className="p-exchange-left">Creators</span>
      <span className="p-exchange-right">Participants</span>
      <span className="p-exchange-center">
        <Mark />
      </span>
    </div>
  );
}
