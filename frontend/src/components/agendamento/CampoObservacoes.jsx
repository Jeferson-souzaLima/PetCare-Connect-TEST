/** Observações sobre o pet, dentro do card da revisão. */
export default function CampoObservacoes({ observacoes, setObservacoes }) {
  return (
    <label className="mt-4 block border-t border-gray-100 pt-4 text-sm font-semibold text-gray-700">
      Observações <span className="font-normal text-gray-500">(opcional)</span>
      <textarea
        className="mt-2 min-h-[88px] w-full resize-y rounded-xl border border-gray-300 bg-white p-3 font-normal outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100"
        placeholder="Alguma informação importante sobre o seu pet?"
        value={observacoes}
        onChange={(e) => setObservacoes(e.target.value)}
      />
    </label>
  );
}
