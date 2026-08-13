import { Link } from "react-router-dom";
import { buttonVariants } from "@/components/ui/button";
import { LogoMark } from "../components/Icons";

export function NotFoundPage() {
  return (
    <main className="not-found-page">
      <LogoMark size={42} />
      <p className="eyebrow">ERRO 404</p>
      <h1>Esta página não existe</h1>
      <p>O endereço pode ter mudado ou ter sido digitado incorretamente.</p>
      <div className="not-found-actions">
        <Link to="/dashboard" className={buttonVariants()}>Ir para campanhas</Link>
        <Link to="/guest" className={buttonVariants({ variant: "outline" })}>Abrir mesa local</Link>
      </div>
    </main>
  );
}
