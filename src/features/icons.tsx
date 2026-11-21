import type { ReactNode, SVGProps } from 'react';

/** Small line icons drawn for this app (24×24, currentColor). No icon library, nothing fetched. */
type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 22, children, ...rest }: IconProps & { children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...rest}>
      {children}
    </svg>
  );
}

export const IconPaste = (p: IconProps) => (
  <Svg {...p}><rect x="5" y="4" width="14" height="17" rx="2.5" /><path d="M9 4.5V3.8A1.8 1.8 0 0 1 10.8 2h2.4A1.8 1.8 0 0 1 15 3.8v.7" /><path d="M8.5 10h7M8.5 13.5h7M8.5 17h4" /></Svg>
);
export const IconTemplate = (p: IconProps) => (
  <Svg {...p}><path d="M7 3h7l5 5v11.5A1.5 1.5 0 0 1 17.5 21h-10A1.5 1.5 0 0 1 6 19.5v-15A1.5 1.5 0 0 1 7.5 3z" /><path d="M14 3v5h5" /><path d="M9 12.5h2M9 16h2M13 12.5h3M13 16h3" /></Svg>
);
export const IconFolder = (p: IconProps) => (
  <Svg {...p}><path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h4.2l2 2h8.8A1.5 1.5 0 0 1 21 9.5v8A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5z" /></Svg>
);
export const IconBook = (p: IconProps) => (
  <Svg {...p}><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z" /><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z" /></Svg>
);
export const IconHome = (p: IconProps) => (
  <Svg {...p}><path d="M4 11 12 4l8 7" /><path d="M6 10v9.5h4.5V15h3v4.5H18V10" /></Svg>
);
export const IconSettings = (p: IconProps) => (
  <Svg {...p}><circle cx="12" cy="12" r="3" /><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" /></Svg>
);
export const IconPrinter = (p: IconProps) => (
  <Svg {...p}><path d="M7 8V3.5h10V8" /><rect x="3.5" y="8" width="17" height="8.5" rx="2" /><path d="M7 14h10v6.5H7z" /><path d="M17 11h.01" /></Svg>
);
export const IconCheck = (p: IconProps) => (<Svg {...p}><path d="m5 12.5 4.2 4.2L19 7" /></Svg>);
export const IconCheckCircle = (p: IconProps) => (<Svg {...p}><circle cx="12" cy="12" r="9" /><path d="m8 12.3 2.8 2.8L16.2 9.5" /></Svg>);
export const IconAlert = (p: IconProps) => (
  <Svg {...p}><path d="M10.3 4.2 2.9 17.5A2 2 0 0 0 4.6 20.5h14.8a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z" /><path d="M12 9.5v4M12 17h.01" /></Svg>
);
export const IconPeople = (p: IconProps) => (
  <Svg {...p}><circle cx="9" cy="8" r="3.2" /><path d="M3 19.5c.6-3.3 3-5.2 6-5.2s5.4 1.9 6 5.2" /><path d="M16 5.2a3 3 0 0 1 0 5.6M18 14.6c1.6.7 2.6 2.4 3 4.9" /></Svg>
);
export const IconPerson = (p: IconProps) => (
  <Svg {...p}><circle cx="12" cy="8" r="3.5" /><path d="M5 20c.8-3.8 3.6-6 7-6s6.2 2.2 7 6" /></Svg>
);
export const IconBuilding = (p: IconProps) => (
  <Svg {...p}><path d="M4 20.5V6.5L12 3l8 3.5v14" /><path d="M2.5 20.5h19" /><path d="M8 9.5h1.5M8 13h1.5M8 16.5h1.5M14.5 9.5H16M14.5 13H16M14.5 16.5H16" /></Svg>
);
export const IconShield = (p: IconProps) => (
  <Svg {...p}><path d="M12 3 4.5 6v5.5c0 4.3 3.1 8 7.5 9.5 4.4-1.5 7.5-5.2 7.5-9.5V6z" /><path d="m8.8 12 2.3 2.3 4.2-4.4" /></Svg>
);
export const IconOffline = (p: IconProps) => (
  <Svg {...p}><path d="M5 12.5a10 10 0 0 1 14 0" /><path d="M8.2 15.7a5.6 5.6 0 0 1 7.6 0" /><path d="M12 19h.01" /><path d="M3 3l18 18" /></Svg>
);
export const IconArrowRight = (p: IconProps) => (<Svg {...p}><path d="M5 12h14M13 6l6 6-6 6" /></Svg>);
export const IconExternal = (p: IconProps) => (
  <Svg {...p}><path d="M14 4h6v6" /><path d="M20 4 11 13" /><path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10" /></Svg>
);
export const IconCopy = (p: IconProps) => (
  <Svg {...p}><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8" /></Svg>
);
export const IconChat = (p: IconProps) => (
  <Svg {...p}><path d="M20 11.5a8 8 0 0 1-11.6 7.1L4 20l1.4-4.2A8 8 0 1 1 20 11.5z" /><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01" /></Svg>
);
export const IconDownload = (p: IconProps) => (<Svg {...p}><path d="M12 4v11M7 10l5 5 5-5" /><path d="M4.5 19.5h15" /></Svg>);
export const IconEdit = (p: IconProps) => (
  <Svg {...p}><path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17z" /><path d="m14.5 7.5 3 3" /></Svg>
);
export const IconSparkle = (p: IconProps) => (
  <Svg {...p}><path d="M12 3.5c.6 3.7 2.8 5.9 6.5 6.5-3.7.6-5.9 2.8-6.5 6.5-.6-3.7-2.8-5.9-6.5-6.5 3.7-.6 5.9-2.8 6.5-6.5z" /><path d="M18.5 15.5c.3 1.6 1.2 2.5 2.8 2.8-1.6.3-2.5 1.2-2.8 2.8-.3-1.6-1.2-2.5-2.8-2.8 1.6-.3 2.5-1.2 2.8-2.8z" /></Svg>
);
export const IconClock = (p: IconProps) => (<Svg {...p}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></Svg>);
export const IconSearch = (p: IconProps) => (<Svg {...p}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.3-4.3" /></Svg>);
export const IconPlus = (p: IconProps) => (<Svg {...p}><path d="M12 5v14M5 12h14" /></Svg>);
