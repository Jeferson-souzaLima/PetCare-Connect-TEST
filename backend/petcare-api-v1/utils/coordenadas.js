/**
 * Latitude e longitude válidas como números ({ lat, lng }), ou null quando faltam
 * ou estão fora da faixa (-90..90, -180..180).
 */
function coordenadasValidas(latitude, longitude) {
    if (latitude === undefined || longitude === undefined || latitude === "" || longitude === "") return null;
    const lat = Number(latitude);
    const lng = Number(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        return null;
    }
    return { lat, lng };
}

module.exports = { coordenadasValidas };
