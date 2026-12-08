/** Distância em km, em linha reta (haversine), entre dois pontos { latitude, longitude }. */
function distanciaLinhaRetaKm(origem, destino) {
    const radianos = (graus) => graus * Math.PI / 180;
    const raioTerra = 6371;
    const dLat = radianos(destino.latitude - origem.latitude);
    const dLng = radianos(destino.longitude - origem.longitude);
    const a = Math.sin(dLat / 2) ** 2
        + Math.cos(radianos(origem.latitude)) * Math.cos(radianos(destino.latitude)) * Math.sin(dLng / 2) ** 2;

    return raioTerra * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

module.exports = { distanciaLinhaRetaKm };
