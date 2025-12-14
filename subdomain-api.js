// subdomain-api.js
const axios = require('axios');

// Konfigurasi Cloudflare diambil dari Environment Variables Vercel
const CLOUDFLARE_CONFIG = {
    "naell.cloud": { 
        zone: process.env.CF_ZONE_NAELLCLOUD,
        apitoken: process.env.CF_TOKEN_NAELLCLOUD
    }
    // Tambahkan domain lain sesuai konfigurasi di Vercel
};

// Fungsi Serverless utama
module.exports = async (req, res) => {
    // Set CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') { return res.status(200).send(); }
    if (req.method !== 'POST') { return res.status(405).json({ success: false, error: 'Method Not Allowed' }); }

    try {
        const { host, ip, tldnya } = req.body;

        if (!host || !ip || !tldnya) { return res.status(400).json({ success: false, error: "Host, IP, dan Domain wajib diisi." }); }

        const config = CLOUDFLARE_CONFIG[tldnya];
        if (!config || !config.apitoken || !config.zone) { 
            return res.status(500).json({ success: false, error: "Konfigurasi Cloudflare hilang di Variabel Lingkungan." });
        }

        const cleanHost = host.trim().toLowerCase().replace(/[^a-z0-9.-]/gi, "");
        const cleanIp = ip.trim().replace(/[^0-9.]/gi, "");
        const fullDomainName = `${cleanHost}.${tldnya}`;

        // Permintaan Cloudflare API
        const response = await axios.post(
            `https://api.cloudflare.com/client/v4/zones/${config.zone}/dns_records`,
            {
                type: "A",
                name: fullDomainName,
                content: cleanIp,
                ttl: 1,
                proxied: false
            },
            {
                headers: {
                    "Authorization": `Bearer ${config.apitoken}`,
                    "Content-Type": "application/json"
                }
            }
        );

        const cfResult = response.data;

        if (cfResult.success) {
            return res.status(200).json({
                success: true,
                name: cfResult.result?.name || fullDomainName,
                ip: cfResult.result?.content || cleanIp
            });
        } else {
            const errorMsg = cfResult.errors?.[0]?.message || "Gagal membuat subdomain di Cloudflare.";
            return res.status(400).json({ success: false, error: errorMsg });
        }

    } catch (e) {
        const errorMessage = e.response?.data?.errors?.[0]?.message || "Terjadi kesalahan pada Serverless Function.";
        return res.status(500).json({ success: false, error: errorMessage });
    }
};
