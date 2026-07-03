import { HttpError, PageProps } from "fresh";
import Logo from "@/components/Logo.tsx";

export default function ErrorPage(props: PageProps) {
  const error = props.error;
  if (error instanceof HttpError && error.status === 404) {
    return (
      <div class="px-4 py-8 mx-auto">
        <div class="max-w-screen-md h-screen mx-auto flex flex-col items-center justify-center">
          <Logo size="large" />
          <h1 class="text-4xl font-bold">404 - Page not found</h1>
          <p class="my-4">The page you were looking for doesn't exist.</p>
          <a href="/" class="underline mt-5">
            Let's try home
          </a>
        </div>
      </div>
    );
  }

  return <h1>Internal Server Error</h1>;
}
