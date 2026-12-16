/**
 * Ficha técnica para o cliente (linhas de utils/fichaTecnica): tabela de características,
 * níveis de garantia e os textos longos (ingredientes, modo de usar, o que está incluso).
 */
export function FichaTecnica({ linhas }) {
  const curtas = linhas.filter((linha) => !linha.tipo);
  const blocos = linhas.filter((linha) => linha.tipo);

  return (
    <div className="grid gap-5 md:grid-cols-2">
      {curtas.length > 0 && (
        <dl className="divide-y divide-gray-100 self-start overflow-hidden rounded-xl border border-gray-200 text-sm">
          {curtas.map((linha) => (
            <div key={linha.id} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 px-3 py-2.5">
              <dt className="text-gray-500">{linha.rotulo}</dt>
              <dd className="break-words font-medium text-gray-800">{linha.valor}</dd>
            </div>
          ))}
        </dl>
      )}

      {blocos.map((linha) =>
        linha.tipo === "niveis" ? (
          <div key={linha.id}>
            <h3 className="mb-1.5 text-sm font-bold text-gray-800">{linha.rotulo}</h3>
            <div className="overflow-hidden rounded-xl border border-gray-200">
              <table className="w-full text-sm">
                <tbody className="divide-y divide-gray-100">
                  {linha.itens.map((item) => (
                    <tr key={item.rotulo}>
                      <th scope="row" className="px-3 py-2 text-left font-normal text-gray-600">
                        {item.rotulo}
                      </th>
                      <td className="px-3 py-2 text-right font-semibold text-gray-800">{item.valor}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div key={linha.id}>
            <h3 className="mb-1 text-sm font-bold text-gray-800">{linha.rotulo}</h3>
            <p className="whitespace-pre-line break-words text-sm leading-relaxed text-gray-600">{linha.valor}</p>
          </div>
        )
      )}
    </div>
  );
}
