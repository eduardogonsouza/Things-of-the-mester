import { Link } from "react-router-dom";
import { buttonVariants } from "@/components/ui/button";
import { LogoMark } from "../components/Icons";

export function NotFoundPage() {
  return (
    <main className="grain flex min-h-dvh flex-col items-center justify-center gap-6 bg-ink-950 px-6 text-center">
      <LogoMark size={34} className="text-paper" />
      <div className="flex flex-col gap-3">
        <p className="numeral text-4xl text-tally-500">404</p>
        <h1 className="font-cond text-2xl font-bold tracking-[0.02em] text-paper uppercase">
          Esta página não existe
        </h1>
        <p className="max-w-[44ch] text-sm text-ink-300">
          O endereço pode ter mudado ou ter sido digitado incorretamente.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Link to="/campaigns" className={buttonVariants({ variant: "tally" })}>
          Ir para campanhas
        </Link>
        <Link to="/guest" className={buttonVariants({ variant: "outline" })}>
          Abrir mesa local
        </Link>
      </div>
    </main>
  );
}
