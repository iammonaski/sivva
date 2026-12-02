/** A pressed specimen between ruled pages, drawn in Sivva's ink and paper tokens. */
export function LectureNotebook() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 270 200"
      className="pointer-events-none h-full w-full text-primary"
    >
      <g
        transform="rotate(-10 135 105)"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path
          d="M36 48Q83 33 133 50Q178 33 232 44V162Q182 155 133 174Q85 157 36 167Z"
          className="fill-secondary"
        />
        <path
          d="M39 44Q87 31 133 47Q182 31 229 41V156Q184 149 133 168Q82 151 39 162Z"
          className="fill-surface"
        />
        <path
          d="M42 39Q88 27 133 44Q179 27 225 36V151Q178 144 133 163Q91 146 42 157Z"
          className="fill-surface"
        />
        <path
          d="M133 44V163M49 145Q91 136 126 150M141 150Q177 137 217 141"
          fill="none"
          opacity=".45"
        />
        <path
          d="M52 58Q80 51 105 56M52 69Q92 60 120 71M52 81Q88 73 120 83M52 93Q83 85 105 91M52 116Q89 109 119 118M52 128Q79 122 101 125"
          fill="none"
          opacity=".55"
        />
        <path d="M195 34l10-1v25l-5-3-5 5z" className="fill-secondary" />
        <g fill="none">
          <path d="M151 136q19-26 30-70" />
          <path
            d="M169 101q-20-5-17-23 15 4 17 23ZM177 82q-6-16 5-27 7 15-5 27ZM175 90q18-16 29-11-5 15-29 18ZM160 120q-15-5-15-19 13 3 15 19ZM163 114q12-16 28-13-7 14-28 16Z"
            className="fill-secondary/65"
          />
        </g>
      </g>
    </svg>
  );
}
