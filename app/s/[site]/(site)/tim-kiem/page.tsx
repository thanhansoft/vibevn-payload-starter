// The search page of Vietnamese (/tim-kiem); the other
// language's address sends here (components/search-page).
import {
  searchMetadata,
  searchPage,
  type SearchProps,
} from "@/components/search-page";

// Results depend on the query: rendered per request, never cached as a page.
export const dynamic = "force-dynamic";

export const generateMetadata = searchMetadata;

export default function SearchPage(props: SearchProps) {
  return searchPage(props, "/tim-kiem");
}
