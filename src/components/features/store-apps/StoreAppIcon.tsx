import clsx from "clsx";

/** App icon tile; falls back to the first letter of the name on a brand tile. */
export default function StoreAppIcon({
  url,
  name,
  className,
}: {
  url: string | null | undefined;
  name: string;
  className?: string;
}) {
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={name}
        loading="lazy"
        className={clsx("shrink-0 rounded-md border border-[#dfe6f2] bg-white object-cover", className)}
      />
    );
  }
  return (
    <div
      aria-hidden
      className={clsx(
        "shrink-0 rounded-md bg-gradient-to-br from-[#0b3d91] to-[#1b5fd0] text-white font-bold flex items-center justify-center uppercase",
        className,
      )}
    >
      {(name || "S").trim().charAt(0)}
    </div>
  );
}
