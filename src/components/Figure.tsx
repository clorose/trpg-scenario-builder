export function Figure({ src, caption }: { src?: string; caption?: string }) {
  if (!src) return null;
  return (
    <figure className="np-figure">
      <img src={src} alt={caption ?? ""} />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
