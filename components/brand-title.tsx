import { type Brand, subtitleWithoutName } from "@/lib/home-seo";

// The about block's heading on the home page: the business name as H1 in
// the template's h2 look (.as-h2), the block's old title under it without
// the name.
export function BrandTitle({
  brand,
  title,
  className,
}: {
  brand: Brand;
  title: string;
  className?: string | undefined;
}) {
  const sub = subtitleWithoutName(title, brand.names);
  return (
    <>
      <h1 className={className ? `as-h2 ${className}` : "as-h2"}>{brand.name}</h1>
      {sub && <p className="brand-subtitle">{sub}</p>}
    </>
  );
}
