const multer = require('multer');
const path = require('path');

/*
 * Recebe UMA planilha .xlsx (campo "planilha", até 2 MB) na memória, para a importação
 * do catálogo. O conteúdo é conferido depois (é mesmo um .xlsx? tamanho descompactado?).
 */
const TAMANHO_MAXIMO = 2 * 1024 * 1024;
// Navegadores e o Google Planilhas às vezes mandam o .xlsx como binário genérico ou zip.
const TIPOS_ACEITOS = new Set([
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/octet-stream',
    'application/zip'
]);

const SO_XLSX = 'Envie a planilha em formato .xlsx (Excel).';

const MENSAGENS = {
    LIMIT_FILE_SIZE: 'A planilha deve ter no máximo 2 MB.',
    LIMIT_FILE_COUNT: 'Envie uma planilha por vez.',
    LIMIT_UNEXPECTED_FILE: 'Envie a planilha no campo "planilha".'
};

const receber = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: TAMANHO_MAXIMO, files: 1 },
    fileFilter: (_req, arquivo, cb) => {
        const ehXlsx = path.extname(arquivo.originalname).toLowerCase() === '.xlsx' && TIPOS_ACEITOS.has(arquivo.mimetype);
        if (ehXlsx) return cb(null, true);
        const recusado = new Error(SO_XLSX);
        recusado.formatoRecusado = true;
        return cb(recusado);
    }
}).single('planilha');

module.exports = function uploadPlanilha(req, res, next) {
    receber(req, res, (erro) => {
        if (erro instanceof multer.MulterError) {
            return res.status(400).json({ mensagem: MENSAGENS[erro.code] || 'Não foi possível receber a planilha.' });
        }
        if (erro?.formatoRecusado) return res.status(400).json({ mensagem: SO_XLSX });
        if (erro) return next(erro);
        if (!req.file) return res.status(400).json({ mensagem: 'Escolha a planilha (.xlsx) para enviar.' });
        return next();
    });
};
