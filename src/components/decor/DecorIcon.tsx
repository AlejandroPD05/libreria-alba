/** Icono de «Decorar»: una plantita en su maceta, con el mismo trazo que los de Icon.tsx. */
export function DecorIcon({ size = 17 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="icon"
    >
      <path d="M5.5 13.5h13M6.8 13.5l1.2 7h8l1.2-7M12 13.5V8.6M12 10.8c-4 0-6.4-2.4-6.4-6.4 4 0 6.4 2.4 6.4 6.4zM12 8.6c0-4 2.4-6.1 6.4-6.1 0 4-2.4 6.1-6.4 6.1z" />
    </svg>
  )
}
