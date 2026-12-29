const base = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" };
const I = (paths) => function Icon(props) {
  return <svg {...base} {...props}>{paths}</svg>;
};

export const IconGallery = I(<><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></>);
export const IconTrend = I(<><path d="m3 17 6-6 4 4 8-8" /><path d="M15 7h6v6" /></>);
export const IconStar = I(<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />);
export const IconSpark = I(<><path d="M12 3v4M12 17v4M3 12h4M17 12h4" /><path d="m6 6 2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" /></>);
export const IconBookmark = I(<path d="M6 4h12v17l-6-4-6 4z" />);
export const IconSearch = I(<><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>);
export const IconEye = I(<><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>);
export const IconUsers = I(<><circle cx="9" cy="8" r="4" /><path d="M2 21a7 7 0 0 1 14 0" /><path d="M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3" /></>);
export const IconCake = I(<><path d="M4 21V12h16v9" /><path d="M2 21h20M4 16c2 1.5 4 1.5 6 0s4-1.5 6 0 4 1.5 4 0" /><path d="M12 8v4M12 4.5v.5" /></>);
export const IconRuler = I(<><rect x="2" y="8" width="20" height="8" rx="2" transform="rotate(-45 12 12)" /><path d="m9 9 2 2M12 6l2 2M6 12l2 2" /></>);
export const IconImages = I(<><rect x="3" y="3" width="14" height="14" rx="2" /><path d="M21 7v12a2 2 0 0 1-2 2H7" /></>);
export const IconDice = I(<><rect x="3" y="3" width="18" height="18" rx="4" /><circle cx="8.5" cy="8.5" r="1" fill="currentColor" /><circle cx="15.5" cy="15.5" r="1" fill="currentColor" /><circle cx="12" cy="12" r="1" fill="currentColor" /></>);
export const IconCrown = I(<path d="m3 7 4.5 4L12 4l4.5 7L21 7l-2 12H5z" />);
export const IconX = I(<path d="M6 6l12 12M18 6 6 18" />);
export function IconTelegram(props) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M21.9 4.3 18.8 19c-.2 1-.9 1.3-1.7.8l-4.7-3.5-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.8 8.8-8c.4-.3-.1-.5-.6-.2L6.7 12.8 2 11.4c-1-.3-1-1 .2-1.5L20.6 2.8c.9-.3 1.6.2 1.3 1.5z" />
    </svg>
  );
}
export function IconPatreon(props) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" {...props}>
      <circle cx="14.5" cy="9.5" r="6.5" />
      <rect x="3" y="3" width="3.6" height="18" rx="0.6" />
    </svg>
  );
}
export function IconFanvue(props) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M8 20V8a4 4 0 0 1 4-4h5" />
      <path d="M8 12h7" />
    </svg>
  );
}
export function IconTiktok(props) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M16.2 2h-3.5v13.4a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.3a6.2 6.2 0 1 0 5.3 6.1V8.7a7.8 7.8 0 0 0 4.3 1.3V6.5a4.4 4.4 0 0 1-4.3-4.5z" />
    </svg>
  );
}
export const IconInstagram = I(<><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17" cy="7" r="1" fill="currentColor" stroke="none" /></>);
