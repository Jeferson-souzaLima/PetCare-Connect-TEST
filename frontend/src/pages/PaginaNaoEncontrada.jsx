import { Link } from "react-router-dom";
import { House, Search } from "lucide-react";
import { Footer } from "@/components/layout/Footer";

/** Endereço que não existe no site: mensagem simples e caminho de volta. */
export default function PaginaNaoEncontrada() {
  return (
    <div className="flex min-h-[calc(100vh-8rem)] flex-col bg-pc-fundo">
      <section className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="w-full max-w-md rounded-pc-card bg-white p-8 text-center shadow-pc-card">
          <img src="/images/pet-padrao.webp" alt="" width="96" height="96" className="mx-auto h-24 w-24 rounded-full object-cover" />
          <p className="mt-5 text-sm font-bold uppercase tracking-wide text-pc-verde-700">Erro 404</p>
          <h1 className="mt-1 text-2xl font-bold text-pc-texto">Página não encontrada</h1>
          <p className="mt-2 leading-relaxed text-pc-texto-suave">
            O endereço pode ter mudado ou estar digitado errado. Que tal voltar ao início?
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <Link
              to="/"
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-pc-pill bg-pc-verde-900 px-5 font-semibold text-white transition hover:bg-pc-verde-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40"
            >
              <House size={18} aria-hidden="true" />
              Voltar ao início
            </Link>
            <Link
              to="/busca"
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-pc-pill border-2 border-pc-verde-900/20 px-5 font-semibold text-pc-verde-900 transition hover:bg-pc-verde-900/5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pc-verde-700/40"
            >
              <Search size={18} aria-hidden="true" />
              Buscar produtos e serviços
            </Link>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
}
