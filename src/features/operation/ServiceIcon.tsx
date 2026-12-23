import { Sparkles } from "lucide-react";
import { getServiceIconKey, type ServiceIconKey } from "./serviceIcons";

type ServiceIconProps = {
  name: string;
  size?: number;
  framed?: boolean;
  className?: string;
};

function renderServiceSvg(key: ServiceIconKey, size: number) {
  switch (key) {
    case "corte-masculino":
      return (
        <svg
          aria-hidden="true"
          fill="none"
          focusable="false"
          height={size}
          viewBox="0 0 48 48"
          width={size}
        >
          <path
            d="M20.5 11.2 V14.2 M27.5 11.2 V14.2"
            stroke="var(--dc-icon-green-md)"
            strokeLinecap="round"
            strokeWidth="2"
          />
          <rect
            fill="var(--dc-icon-green)"
            height="5.4"
            rx="2.7"
            width="12.4"
            x="17.8"
            y="6.2"
          />
          <rect
            fill="var(--dc-icon-sage)"
            height="8.5"
            rx="1.2"
            stroke="var(--dc-icon-green)"
            strokeWidth="1.3"
            width="5"
            x="21.5"
            y="31.5"
          />
          <path
            d="M13.5 41.4 C13.5 39.8 18.2 39 24 39 C29.8 39 34.5 39.8 34.5 41.4 C34.5 42.1 33.9 42.5 33.1 42.5 H14.9 C14.1 42.5 13.5 42.1 13.5 41.4 Z"
            fill="var(--dc-icon-green-dk)"
          />
          <path
            d="M15.2 35.6 H32.8"
            stroke="var(--dc-icon-green-md)"
            strokeLinecap="round"
            strokeWidth="2.2"
          />
          <rect
            fill="var(--dc-icon-green)"
            height="13.4"
            rx="4.2"
            width="19"
            x="14.5"
            y="13.6"
          />
          <path
            d="M18.6 16.6 V23.8 M24 16.2 V24 M29.4 16.6 V23.8"
            stroke="var(--dc-icon-cut)"
            strokeLinecap="round"
            strokeWidth="1.35"
          />
          <rect
            fill="var(--dc-icon-green-dk)"
            height="6.4"
            rx="3"
            stroke="var(--dc-icon-cut)"
            strokeWidth="1.3"
            width="23"
            x="12.5"
            y="25.6"
          />
          <path
            d="M10.8 20.5 H13.8 C14.4 20.5 14.8 20.9 14.8 21.5 V27.4 M37.2 20.5 H34.2 C33.6 20.5 33.2 20.9 33.2 21.5 V27.4"
            stroke="var(--dc-icon-green-md)"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2.5"
          />
        </svg>
      );

    case "cabelo-barba":
      return (
        <svg
          aria-hidden="true"
          fill="none"
          focusable="false"
          height={size}
          viewBox="0 0 48 48"
          width={size}
        >
          <path
            d="M12 41.5 C13 36.2 17.4 33.6 24 33.6 C30.6 33.6 35 36.2 36 41.5 C36 42.2 35.4 42.8 34.6 42.8 H13.4 C12.6 42.8 12 42.2 12 41.5 Z"
            fill="var(--dc-icon-green-dk)"
          />
          <circle cx="24" cy="39.2" fill="var(--dc-icon-sage)" r="1.9" />
          <path
            d="M14.2 18.5 V25.2 C14.2 31.8 18.6 36.6 24 38.2 C29.4 36.6 33.8 31.8 33.8 25.2 V18.5 C33.8 13.2 29.4 9.8 24 9.8 C18.6 9.8 14.2 13.2 14.2 18.5 Z"
            fill="var(--dc-icon-sage)"
          />
          <path
            d="M12.6 20.5 C11.8 13.8 14.8 7.8 21.8 6.2 C27.4 5 33 6.8 35.8 10.6 C37.2 12.6 36.7 16.2 35.2 20.5 C34.5 17.6 33.6 15.8 32.3 15 C28.4 16.1 22.8 16.1 17.6 14.5 C15.3 15.3 13.8 17.2 12.6 20.5 Z"
            fill="var(--dc-icon-green)"
          />
          <path
            d="M17.8 11.2 C22.2 9.5 27.6 9.7 31.6 11.6"
            stroke="var(--dc-icon-cut)"
            strokeLinecap="round"
            strokeWidth="1.25"
          />
          <path
            d="M13.8 23.6 C13.8 31.8 18.2 37.2 24 39.4 C29.8 37.2 34.2 31.8 34.2 23.6 C32.6 26 30.6 27.5 28.2 27.8 C26.6 26.2 25.1 25.9 24 26.9 C22.9 25.9 21.4 26.2 19.8 27.8 C17.4 27.5 15.4 26 13.8 23.6 Z"
            fill="var(--dc-icon-green)"
          />
          <path
            d="M20.6 31 C22.4 32 25.6 32 27.4 31"
            stroke="var(--dc-icon-cut)"
            strokeLinecap="round"
            strokeWidth="2"
          />
        </svg>
      );

    case "barba":
      return (
        <svg
          aria-hidden="true"
          fill="none"
          focusable="false"
          height={size}
          viewBox="0 0 48 48"
          width={size}
        >
          <path
            d="M9.5 13 C9.5 26 15.4 36.5 24 41.4 C32.6 36.5 38.5 26 38.5 13 C36 17.2 33 19.6 29.4 20 C27.4 17.8 25.4 17.5 24 19 C22.6 17.5 20.6 17.8 18.6 20 C15 19.6 12 17.2 9.5 13 Z"
            fill="var(--dc-icon-green)"
          />
          <path
            d="M14.2 24.5 C15.2 30 18.4 34.4 22 37 M18.6 29.8 C19.4 32.8 21 35 22.8 36.6 M33.8 24.5 C32.8 30 29.6 34.4 26 37 M29.4 29.8 C28.6 32.8 27 35 25.2 36.6"
            stroke="var(--dc-icon-cut)"
            strokeLinecap="round"
            strokeWidth="1.35"
          />
          <path
            d="M24 17.6 C21.4 14.3 17.2 14.5 14.7 17.2 C12.9 19.2 10.6 19.6 8.6 18.4 C9.9 22.7 15.1 24.2 19.7 22.5 C21.5 21.8 23 20.8 24 19.6 C25 20.8 26.5 21.8 28.3 22.5 C32.9 24.2 38.1 22.7 39.4 18.4 C37.4 19.6 35.1 19.2 33.3 17.2 C30.8 14.5 26.6 14.3 24 17.6 Z"
            fill="var(--dc-icon-green-dk)"
            stroke="var(--dc-icon-cut)"
            strokeWidth="1.4"
          />
          <path
            d="M19.8 26.2 C22 27.4 26 27.4 28.2 26.2"
            stroke="var(--dc-icon-cut)"
            strokeLinecap="round"
            strokeWidth="2.1"
          />
          <path
            d="M10.5 11.2 C13.2 15.4 16 17.4 19 17.8 M37.5 11.2 C34.8 15.4 32 17.4 29 17.8"
            stroke="var(--dc-icon-green-md)"
            strokeLinecap="round"
            strokeWidth="1.6"
          />
        </svg>
      );

    case "corte-infantil":
      return (
        <svg
          aria-hidden="true"
          fill="none"
          focusable="false"
          height={size}
          viewBox="0 0 48 48"
          width={size}
        >
          <path
            d="M11 40.5 C11.6 34.6 16.6 31.2 24 31.2 C31.4 31.2 36.4 34.6 37 40.5 C37.1 41.5 36.3 42.3 35.3 42.3 H12.7 C11.7 42.3 10.9 41.5 11 40.5 Z"
            fill="var(--dc-icon-green)"
          />
          <path
            d="M18.2 33.2 L16 41.2 M24 33.4 V41.2 M29.8 33.2 L32 41.2"
            stroke="var(--dc-icon-cut)"
            strokeLinecap="round"
            strokeWidth="1.5"
          />
          <path
            d="M19.2 31.3 C21 33.5 27 33.5 28.8 31.3"
            stroke="var(--dc-icon-green-dk)"
            strokeLinecap="round"
            strokeWidth="2.4"
          />
          <path
            d="M15.8 20.5 C15.8 26.2 19.4 30.3 24 30.3 C28.6 30.3 32.2 26.2 32.2 20.5 C32.2 15.8 28.6 12.6 24 12.6 C19.4 12.6 15.8 15.8 15.8 20.5 Z"
            fill="var(--dc-icon-sage)"
          />
          <path
            d="M14.3 20.6 C13.5 15.1 16.6 8.8 22.8 8.1 C24.6 7.9 26.3 8.4 27.8 9.5 C29.8 8.5 32 9.4 33.2 11.3 C34.7 13.6 34.7 17.2 33.7 20.7 C31.6 19.2 29.4 17.4 27.3 15 C24.8 18.2 19.7 20 14.3 20.6 Z"
            fill="var(--dc-icon-green-dk)"
          />
          <circle cx="20.7" cy="22.4" fill="var(--dc-icon-ink)" r="1.25" />
          <circle cx="27.3" cy="22.4" fill="var(--dc-icon-ink)" r="1.25" />
          <path
            d="M21.2 25.7 C22.7 27.1 25.3 27.1 26.8 25.7"
            stroke="var(--dc-icon-ink)"
            strokeLinecap="round"
            strokeWidth="1.6"
          />
          <path
            d="M38 8 L39.2 10.6 L42 11 L39.9 12.9 L40.5 15.6 L38 14.2 L35.5 15.6 L36.1 12.9 L34 11 L36.8 10.6 Z"
            fill="var(--dc-icon-green-md)"
          />
        </svg>
      );

    case "maquina-barba":
      return (
        <svg
          aria-hidden="true"
          fill="none"
          focusable="false"
          height={size}
          viewBox="0 0 48 48"
          width={size}
        >
          <path
            d="M7.5 14.5 C7.5 25.5 12.2 34.4 19.5 38.6 C24.8 35.5 28.4 30 30.2 22.8 C27.8 20.6 25.6 20 23.6 20.2 C22 18.6 20.5 18.4 19.5 19.4 C18.5 18.4 17 18.6 15.4 20.2 C12.4 19.9 9.8 18 7.5 14.5 Z"
            fill="var(--dc-icon-green)"
          />
          <path
            d="M19.5 18.4 C17.5 15.8 14.2 16 12.2 18.1 C10.8 19.6 9 19.9 7.4 19 C8.4 22.4 12.6 23.6 16.2 22.2 C17.6 21.7 18.7 20.9 19.5 20 C20.3 20.9 21.4 21.7 22.8 22.2 C25.6 23.3 28.6 22.7 30.2 20.8 C28.6 20.4 27.4 19.4 26.2 18.1 C24.4 16 21.5 15.8 19.5 18.4 Z"
            fill="var(--dc-icon-green-dk)"
            stroke="var(--dc-icon-cut)"
            strokeWidth="1.35"
          />
          <path
            d="M16 25.6 C17.8 26.6 21.2 26.6 23 25.6"
            stroke="var(--dc-icon-cut)"
            strokeLinecap="round"
            strokeWidth="2"
          />
          <g transform="rotate(26 33 26)">
            <path
              d="M27 14.5 V11.4 M29.5 14.5 V11.4 M32 14.5 V11.4 M34.5 14.5 V11.4 M37 14.5 V11.4"
              stroke="var(--dc-icon-green-md)"
              strokeLinecap="round"
              strokeWidth="1.6"
            />
            <rect
              fill="var(--dc-icon-sage)"
              height="3.6"
              rx="1.2"
              stroke="var(--dc-icon-green-dk)"
              strokeWidth="1.2"
              width="13.6"
              x="25.2"
              y="13.8"
            />
            <path
              d="M28.2 17.4 H35.8 L34.8 20 H29.2 Z"
              fill="var(--dc-icon-green-md)"
            />
            <path
              d="M27.4 20 H36.6 C37.2 24 36.8 30.2 35.8 35.8 C35.3 38 33.6 39.4 31.4 39.4 H32.6 C30.4 39.4 28.7 38 28.2 35.8 C27.2 30.2 26.8 24 27.4 20 Z"
              fill="var(--dc-icon-green-dk)"
              stroke="var(--dc-icon-cut)"
              strokeWidth="1.3"
            />
            <rect
              fill="var(--dc-icon-sage)"
              height="5"
              rx="1.3"
              width="2.6"
              x="30.7"
              y="24.2"
            />
            <circle cx="32" cy="32.2" fill="var(--dc-icon-green-md)" r="1.15" />
          </g>
          <path
            d="M27.2 7.4 L28 9.4 L30 10.2 L28 11 L27.2 13 L26.4 11 L24.4 10.2 L26.4 9.4 Z"
            fill="var(--dc-icon-green-md)"
          />
        </svg>
      );

    case "sobrancelha":
      return (
        <svg
          aria-hidden="true"
          fill="none"
          focusable="false"
          height={size}
          viewBox="0 0 48 48"
          width={size}
        >
          <path
            d="M7.4 17.6 C12.4 10.2 21.6 8.2 31.8 11.2 C34.8 12.1 37.4 13.7 39 15.3 C34.2 14.9 28.8 14.7 23 15.7 C17.6 16.6 12.8 18.7 9.4 19.3 C8.1 19.5 6.9 18.6 7.4 17.6 Z"
            fill="var(--dc-icon-green-dk)"
          />
          <path
            d="M12.5 21.4 C19.5 19 26.8 18.6 34 19.6"
            stroke="var(--dc-icon-green-md)"
            strokeDasharray="2.4 2.4"
            strokeLinecap="round"
            strokeWidth="1.5"
          />
          <path
            d="M22.4 26.6 L38.8 21.5 C39.9 21.2 40.8 22.1 40.4 23.2 L38.8 27.8 C38.5 28.7 37.7 29.4 36.8 29.7 L23.8 32.4 Z"
            fill="var(--dc-icon-sage)"
            stroke="var(--dc-icon-green-dk)"
            strokeLinejoin="round"
            strokeWidth="1.35"
          />
          <path
            d="M23.5 29 L11.4 39.4 C9.6 40.8 7.2 39.6 7.6 37.3 C7.9 35.9 9 34.7 10.3 33.8 L21.8 26.8 Z"
            fill="var(--dc-icon-green)"
            stroke="var(--dc-icon-cut)"
            strokeWidth="1.2"
          />
          <circle cx="23.2" cy="28.8" fill="var(--dc-icon-green-md)" r="2.3" />
          <circle cx="23.2" cy="28.8" fill="var(--dc-icon-cut)" r="0.85" />
        </svg>
      );
  }
}

export function ServiceIcon({
  name,
  size = 38,
  framed = false,
  className = "",
}: ServiceIconProps) {
  const key = getServiceIconKey(name);

  const glyph = key ? (
    renderServiceSvg(key, size)
  ) : (
    <Sparkles
      aria-hidden="true"
      className="text-[var(--dc-brand-text)]"
      size={Math.round(size * 0.78)}
      strokeWidth={1.8}
    />
  );

  if (framed) {
    return (
      <span
        className={`inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[var(--dc-brand-border)] bg-[var(--dc-brand-soft)] transition-transform duration-150 group-hover:scale-105 ${className}`}
      >
        {glyph}
      </span>
    );
  }

  return className ? (
    <span className={`inline-flex shrink-0 items-center justify-center ${className}`}>
      {glyph}
    </span>
  ) : (
    glyph
  );
}
