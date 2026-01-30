// Chuoi AI Pro - License Validation API
// Deploy this to Vercel for server-side license validation

const LICENSE_SECRET = process.env.LICENSE_SECRET || "CHUOI2024PRO";
const LICENSE_PREFIX = "BANANA";

module.exports = (req, res) => {
    // Enable CORS
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
        return res.status(200).end();
    }

    if (req.method !== "POST") {
        return res.status(405).json({ error: "Method not allowed" });
    }

    try {
        const { licenseKey, deviceId } = req.body;

        if (!licenseKey || !deviceId) {
            return res.status(400).json({
                valid: false,
                message: "Missing licenseKey or deviceId"
            });
        }

        const result = validateLicense(licenseKey, deviceId);
        return res.status(200).json(result);

    } catch (error) {
        return res.status(500).json({
            valid: false,
            message: "Server error: " + error.message
        });
    }
};

function validateLicense(licenseKey, deviceId) {
    const parts = licenseKey.trim().toUpperCase().split("-");

    if (parts.length !== 4 || parts[0] !== LICENSE_PREFIX) {
        return { valid: false, message: "Định dạng mã không đúng" };
    }

    const licenseDevId = parts[1];
    const providedChecksum = parts[2];
    const dateStr = parts[3];

    if (dateStr.length !== 8) {
        return { valid: false, message: "Ngày hết hạn không hợp lệ" };
    }

    const shortDevId = deviceId.replace(/[^A-Z0-9]/gi, '').substring(0, 12).toUpperCase();

    if (licenseDevId !== shortDevId) {
        return {
            valid: false,
            message: "License không dùng cho thiết bị này! (Mã: " + shortDevId + ")"
        };
    }

    const day = parseInt(dateStr.substring(0, 2));
    const month = parseInt(dateStr.substring(2, 4)) - 1;
    const year = parseInt(dateStr.substring(4, 8));
    const expiryDate = new Date(year, month, day, 23, 59, 59);

    let hash = 0;
    const combined = licenseDevId + dateStr + LICENSE_SECRET;
    for (let i = 0; i < combined.length; i++) {
        hash = ((hash << 5) - hash) + combined.charCodeAt(i);
        hash = hash & hash;
    }
    hash = Math.abs(hash);
    const expectedChecksum = hash.toString(16).toUpperCase().padStart(6, '0').substring(0, 6);

    if (expectedChecksum !== providedChecksum) {
        return { valid: false, message: "Mã license không chính xác" };
    }

    const now = new Date();
    if (expiryDate < now) {
        return {
            valid: false,
            message: "Mã license đã hết hạn (" + day + "/" + (month + 1) + "/" + year + ")",
            expired: true
        };
    }

    return {
        valid: true,
        message: "License hợp lệ đến " + day + "/" + (month + 1) + "/" + year,
        expiryDate: expiryDate.toISOString()
    };
}
