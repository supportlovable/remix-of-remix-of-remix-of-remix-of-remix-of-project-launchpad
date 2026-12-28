import { Link } from "@tanstack/react-router";
import { providerName, type PItem } from "@/lib/providers/types";
import { PosterFrame, PosterText } from "@/components/youku/PosterCard";

export function ProviderCard({ item }: { item: PItem }) {
  return (
    <Link
      to="/p/$provider/$id"
      params={{ provider: item.provider, id: item.id }}
      aria-label={item.title}
      className="group block w-full"
    >
      <PosterFrame
        src={item.poster}
        alt={item.title}
        eager={false}
        tag={{ label: providerName(item.provider) }}
        info={[item.type === "series" ? "Series" : "Movie", item.year].filter(Boolean).join(" · ")}
      />
      <PosterText title={item.title} />
    </Link>
  );
}

export const providerGrid =
  "poster-grid";
