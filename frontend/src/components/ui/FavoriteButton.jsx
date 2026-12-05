import { Heart } from "lucide-react";
import { useFavorito } from "@/hooks/useFavorito";

/** Coração de favoritar. pequeno: 32 px, para ir sobre fotos pequenas (cards em linha). */
export function FavoriteButton({
    tipo,
    referenciaId,
    pequeno = false,
    className = "",
}) {

    const {
        favoritado,
        loading,
        toggleFavorito,
    } = useFavorito(
        tipo,
        referenciaId
    );

    return (

        <button
            type="button"
            disabled={loading}
            aria-label={favoritado ? "Remover dos favoritos" : "Adicionar aos favoritos"}
            aria-pressed={favoritado}
            onClick={async (e) => {
                e.preventDefault();
                e.stopPropagation();

                await toggleFavorito();
            }}
            className={`
                ${pequeno ? "h-8 w-8" : "h-10 w-10"}
                rounded-full
                bg-white/90
                backdrop-blur-sm
                shadow-md
                flex
                items-center
                justify-center
                transition-all
                hover:scale-110
                active:scale-95
                disabled:opacity-60
                ${className}
            `}
        >

            <Heart
                aria-hidden="true"
                size={pequeno ? 17 : 22}
                className={`
                    transition-all
                    duration-300
                    ${loading ? "animate-pulse" : ""}
                    ${
                        favoritado
                            ? "fill-red-500 text-red-500"
                            : "text-gray-500"
                    }
                `}
            />

        </button>

    );

}