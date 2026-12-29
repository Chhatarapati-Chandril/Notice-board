// An original architectural study, not a depiction of the institute's buildings.
export default function CampusDrawing() {
  const bays = [0, 1, 2, 3, 4, 5, 6, 7];
  return (
    <svg
      className="campus-drawing"
      viewBox="0 0 405 172"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <pattern
          id="campus-hatch"
          width="4"
          height="4"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="m-1 1 2-2m-1 5 4-4m-1 5 2-2"
            fill="none"
            stroke="currentColor"
            strokeWidth=".6"
          />
        </pattern>
      </defs>
      <g stroke="currentColor" fill="none" strokeLinejoin="round">
        <g opacity=".19" strokeWidth=".6" strokeDasharray="3 4">
          <path d="M0 45h405M0 131h405M31 9v152M330 8v153M379 12v147" />
        </g>
        <path d="M21 136h373m-360-4h349m-341-5h332" opacity=".75" />
        <path
          d="M40 90 108 65l219-28 45 38-232 28z"
          fill="var(--campus-paper)"
          strokeWidth="1.5"
        />
        <path
          d="m45 89 64-21 217-27 39 32-225 27z"
          fill="url(#campus-hatch)"
          opacity=".8"
        />
        <path
          d="m37 91 103 15 235-29v6l-235 30L37 97z"
          fill="var(--campus-paper)"
          strokeWidth="1.4"
        />
        <path d="m42 98 96 15v13l-96-1z" fill="url(#campus-hatch)" />
        <path
          d="m141 112 228-28v41l-228 2z"
          fill="url(#campus-hatch)"
          opacity=".75"
        />
        {bays.map((i) => {
          let x = 141 + i * 29,
            t = 111 - i * 3.55;
          return (
            <g key={i}>
              <path
                d={`M${x} 127V${t}l4-.45V127Z`}
                fill="var(--campus-paper)"
              />
              <path
                d={`M${x + 7} 125v${t - 119}l14-1.7V125`}
                strokeWidth=".7"
              />
            </g>
          );
        })}
        <path
          d="M143 75V45l49-6v30m-51-22 53-6v-5l-53 6zm6-7V29l38-5v12"
          fill="var(--campus-paper)"
        />
        <path
          d="m151 32 29-3m-28 6 29-4m-29 7 29-4m-34 15 40-5m-40 9 40-5m-40 9 40-5"
          strokeWidth=".7"
        />
        <path d="M18 146h370M18 143v5m370-5v5" strokeWidth=".65" opacity=".6" />
        <path
          d="M4 136h10m-5-5v10M388 26h10m-5-5v10"
          stroke="var(--campus-rust)"
          strokeWidth="1"
        />
      </g>
    </svg>
  );
}
