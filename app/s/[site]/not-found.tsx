import { here, t } from "@/lib/vibevn/request-language";

// The site layout has set the request's language (loadSite) by now.
export default function NotFound() {
  const text = t();
  return (
    <main className="container empty">
      <h1>{text.notFoundTitle}</h1>
      <p>{text.notFoundText}</p>
      <p>
        <a className="button" href={here("/")}>
          {text.backHome}
        </a>
      </p>
    </main>
  );
}
