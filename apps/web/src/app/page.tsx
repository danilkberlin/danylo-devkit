import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 px-4 py-16">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Danylo DevKit</h1>
        <p className="text-lg text-muted-foreground">
          Privacy-first developer tools that run in your browser.
        </p>
      </div>
      <div>
        <Button asChild>
          <a href="https://github.com/danilkberlin/danylo-devkit">View on GitHub</a>
        </Button>
      </div>
    </main>
  );
}
