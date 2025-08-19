const express = require('express');
const router = express.Router();
const { db } = require('../db');


// Helper function tính toán định mức cho một sản phẩm
async function calculateDinhMucForProduct(maSanPham) {
    try {
        console.log('=== TÍNH TOÁN ĐỊNH MỨC CHO:', maSanPham, '===');
        
        // Lấy định mức chung từ bảng dinh_muc_chung_planning
        const dinhMucChung = await db.allAsync(
            `SELECT * FROM dinh_muc_chung_planning WHERE type = 'in'`
        );
        const dinhMucChungData = dinhMucChung[0] || {};
        console.log('Định mức chung có sẵn:', Object.keys(dinhMucChungData).length > 0);
        
        // Lấy tất cả dữ liệu từ bảng bao_cao_in_toc_do cho sản phẩm này
        const tocDoData = await db.allAsync(
            `SELECT may, thoi_gian_canh_may, toc_do, created_at
             FROM bao_cao_in_toc_do 
             WHERE ma_sp = ?`, 
            [maSanPham]
        );
        console.log(`Tìm thấy ${tocDoData.length} bản ghi tốc độ cho sản phẩm ${maSanPham}`);

        // Nhóm dữ liệu theo máy
        const dataByMachine = {};
        
        for (const record of tocDoData) {
            if (!record.may) continue;
            
            const machine = record.may.toLowerCase().trim();
            
            // Khởi tạo mảng cho máy nếu chưa có
            if (!dataByMachine[machine]) {
                dataByMachine[machine] = {
                    canhMayValues: [],
                    tocDoValues: []
                };
            }
            
            // Thêm thời gian canh máy (chỉ thêm nếu khác 0 và khác null)
            const canhMayValue = parseInt(record.thoi_gian_canh_may) || 0;
            if (canhMayValue > 0) {
                dataByMachine[machine].canhMayValues.push(canhMayValue);
                console.log(`Máy ${machine}: thêm thời gian canh máy ${canhMayValue}`);
            }
            
            // Thêm tốc độ (chỉ thêm nếu khác 0 và khác null)
            const tocDoValue = parseInt(record.toc_do) || 0;
            if (tocDoValue > 0) {
                dataByMachine[machine].tocDoValues.push(tocDoValue);
                console.log(`Máy ${machine}: thêm tốc độ ${tocDoValue}`);
            }
        }

        console.log('Dữ liệu nhóm theo máy:', JSON.stringify(dataByMachine, null, 2));

        // Hàm tính trung bình - SỬA LẠI ĐỂ TÍNH ĐÚNG
        function calculateAverage(values) {
            if (!values || values.length === 0) {
                return null;
            }
            
            const sum = values.reduce((acc, val) => acc + val, 0);
            const average = Math.round(sum / values.length);
            
            console.log(`Tính trung bình: [${values.join(', ')}] = ${sum} / ${values.length} = ${average}`);
            
            return average;
        }
        
        // Các máy cần xử lý
        const machines = ['6m1', '6m5', '6k1', '6k2', '2m', 'kts'];
        const result = {};
        
        // Xử lý từng máy
        machines.forEach(machine => {
            const machineData = dataByMachine[machine];
            let gioDoiMa = '';
            let tocDo = '';
            
            if (!machineData || machineData.canhMayValues.length === 0) {
                // Chưa có báo cáo nào cho máy này
                console.log(`Máy ${machine}: Chưa có báo cáo - sử dụng định mức chung`);
                
                // Kiểm tra mã sản phẩm trùng
                let isTrung = false;
                const match = maSanPham.match(/(\d+)$/);
                if (match) {
                    const num = parseInt(match[1], 10);
                    if (num > 1) isTrung = true;
                }
                const gioKey = isTrung ? `may_${machine}_gio_doi_ma_trung` : `may_${machine}_gio_doi_ma`;
                gioDoiMa = dinhMucChungData[gioKey] || '';
                
                if (machine === '2m' || machine === 'kts') {
                    // Máy 2M và KTS: để trống nếu chưa chạy
                    gioDoiMa = '';
                    tocDo = '';
                } else {
                    // Các máy khác: lấy từ định mức chung
                    tocDo = dinhMucChungData[`may_${machine}_toc_do`] || '';
                }
            } else {
                // Có báo cáo - tính trung bình
                const avgCanhMay = calculateAverage(machineData.canhMayValues);
                const avgTocDo = calculateAverage(machineData.tocDoValues);
                
                console.log(`Máy ${machine}: ${machineData.canhMayValues.length} báo cáo`);
                console.log(`  - Giá trị canh máy: [${machineData.canhMayValues.join(', ')}]`);
                console.log(`  - Trung bình canh máy: ${avgCanhMay}`);
                console.log(`  - Giá trị tốc độ: [${machineData.tocDoValues.join(', ')}]`);
                console.log(`  - Trung bình tốc độ: ${avgTocDo}`);
                
                // Nếu tính được trung bình thì dùng, không thì fallback
                if (avgCanhMay !== null) {
                    gioDoiMa = avgCanhMay.toString();
                } else if (machine !== '2m' && machine !== 'kts') {
                    let isTrung = false;
                    const match = maSanPham.match(/(\d+)$/);
                    if (match) {
                        const num = parseInt(match[1], 10);
                        if (num > 1) isTrung = true;
                    }
                    const gioKey = isTrung ? `may_${machine}_gio_doi_ma_trung` : `may_${machine}_gio_doi_ma`;
                    gioDoiMa = dinhMucChungData[gioKey] || '';
                }
                
                if (avgTocDo !== null) {
                    tocDo = avgTocDo.toString();
                } else if (machine !== '2m' && machine !== 'kts') {
                    tocDo = dinhMucChungData[`may_${machine}_toc_do`] || '';
                }
            }
            
            // Lưu kết quả
            result[`may_${machine}_gio_doi_ma`] = gioDoiMa;
            result[`may_${machine}_toc_do`] = tocDo;
        });
        
        console.log('Kết quả tính toán:', result);
        return result;
        
    } catch (error) {
        console.error('LỖI trong calculateDinhMucForProduct:', error);
        
        // Trả về giá trị trống nếu có lỗi
        return {
            may_6m1_gio_doi_ma: '', may_6m1_toc_do: '',
            may_6m5_gio_doi_ma: '', may_6m5_toc_do: '',
            may_6k1_gio_doi_ma: '', may_6k1_toc_do: '',
            may_6k2_gio_doi_ma: '', may_6k2_toc_do: '',
            may_2m_gio_doi_ma: '', may_2m_toc_do: '',
            may_kts_gio_doi_ma: '', may_kts_toc_do: ''
        };
    }
}




async function getLatestNgayPhu(maSanPham) {
    try {
        const latest = await db.getAsync(
            `SELECT ngay_phu 
             FROM bao_cao_in 
             WHERE ma_sp = ? 
             ORDER BY created_at DESC 
             LIMIT 1`,
            [maSanPham]
        );
        return latest?.ngay_phu || '';
    } catch (error) {
        console.error('Lỗi lấy ngày phụ:', error);
        return '';
    }
}




// Lấy định mức chi tiết của công đoạn in với pagination
// Lấy định mức chi tiết của công đoạn in với pagination
router.get('/list', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 50;
        const offset = (page - 1) * limit;

        // Tạo bảng định mức chi tiết nếu chưa có
        await db.runAsync(`
            CREATE TABLE IF NOT EXISTS dinh_muc_chi_tiet_in (
                id VARCHAR(255) PRIMARY KEY,
                ma_san_pham VARCHAR(255) UNIQUE NOT NULL,
                may_6m1_gio_doi_ma VARCHAR(50),
                may_6m1_toc_do VARCHAR(50),
                may_6m5_gio_doi_ma VARCHAR(50),
                may_6m5_toc_do VARCHAR(50),
                may_6k1_gio_doi_ma VARCHAR(50),
                may_6k1_toc_do VARCHAR(50),
                may_6k2_gio_doi_ma VARCHAR(50),
                may_6k2_toc_do VARCHAR(50),
                may_2m_gio_doi_ma VARCHAR(50),
                may_2m_toc_do VARCHAR(50),
                may_kts_gio_doi_ma VARCHAR(50),
                may_kts_toc_do VARCHAR(50),
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Đếm tổng số sản phẩm
        const countQuery = `SELECT COUNT(DISTINCT ma_sp) as total FROM bao_cao_in WHERE ma_sp IS NOT NULL`;
        const countResult = await db.getAsync(countQuery);
        const total = countResult.total || 0;
        const totalPages = Math.ceil(total / limit);

        // Query lấy danh sách mã sản phẩm với phân trang
        const query = `
            SELECT DISTINCT b1.ma_sp, 
                   b1.khach_hang, 
                   b1.so_con, 
                   b1.so_mau, 
                   b1.kho, 
                   b1.dai_giay, 
                   b1.phu_keo, 
                   b1.ngay_phu, 
                   b1.ma_giay_1
            FROM bao_cao_in b1
            WHERE b1.ma_sp IS NOT NULL 
            AND b1.created_at = (
                SELECT MAX(created_at) 
                FROM bao_cao_in b2 
                WHERE b2.ma_sp = b1.ma_sp
            )
            ORDER BY b1.ma_sp
            LIMIT ${limit} OFFSET ${offset}
        `;
        
        const rows = await db.allAsync(query);
        
        console.log(`Query result: ${rows.length} rows in page ${page}`);

        // Nếu không có dữ liệu, trả về kết quả rỗng
        if (rows.length === 0) {
            return res.json({
                data: [],
                page: page,
                limit: limit,
                total: total,
                totalPages: totalPages
            });
        }

        // Lấy định mức chung một lần
        let dinhMucChungData = {};
        try {
            const dinhMucChung = await db.allAsync(
                `SELECT * FROM dinh_muc_chung_planning WHERE type = 'in'`
            );
            dinhMucChungData = dinhMucChung[0] || {};
        } catch (error) {
            console.error('Lỗi khi lấy định mức chung:', error);
        }

        // Xử lý từng sản phẩm với async/await
        const processedRows = [];
        for (const row of rows) {
            const maSp = row.ma_sp;
            
            // Tính toán định mức cho sản phẩm này
            const dinhMucData = await calculateDinhMucForProduct(maSp);
            
            // Lấy ngày phụ mới nhất
            const ngayPhu = await getLatestNgayPhu(maSp);
            
            const result = {
                ma_sp: maSp || '',
                khach_hang: row.khach_hang || '',
                so_con: row.so_con || '',
                so_mau: row.so_mau || '',
                kho: row.kho || '',
                dai_giay: row.dai_giay || '',
                phu_keo: row.phu_keo || '',
                ngay_phu: ngayPhu || '2025-05-08',
                loai_giay: row.ma_giay_1 || '',
                ...dinhMucData // Spread tất cả dữ liệu định mức đã tính toán
            };
            
            processedRows.push(result);
        }

        res.json({
            data: processedRows,
            page: page,
            limit: limit,
            total: total,
            totalPages: totalPages
        });
    } catch (error) {
        console.error('Lỗi khi lấy định mức chi tiết in:', error);
        res.status(500).json({ error: 'Lỗi server khi lấy định mức chi tiết in: ' + error.message });
    }
});


// Cập nhật định mức cho một sản phẩm cụ thể
router.put('/:maSanPham', async (req, res) => {
    try {
        const { maSanPham } = req.params;
        const {
            may_6m1_gio_doi_ma, may_6m1_toc_do,
            may_6m5_gio_doi_ma, may_6m5_toc_do,
            may_6k1_gio_doi_ma, may_6k1_toc_do,
            may_6k2_gio_doi_ma, may_6k2_toc_do,
            may_2m_gio_doi_ma, may_2m_toc_do,
            may_kts_gio_doi_ma, may_kts_toc_do
        } = req.body;
        
        // Tạo bảng định mức chi tiết in nếu chưa có
        await db.runAsync(`
            CREATE TABLE IF NOT EXISTS dinh_muc_chi_tiet_in (
                id VARCHAR(255) PRIMARY KEY,
                ma_san_pham VARCHAR(255) UNIQUE NOT NULL,
                may_6m1_gio_doi_ma VARCHAR(50),
                may_6m1_toc_do VARCHAR(50),
                may_6m5_gio_doi_ma VARCHAR(50),
                may_6m5_toc_do VARCHAR(50),
                may_6k1_gio_doi_ma VARCHAR(50),
                may_6k1_toc_do VARCHAR(50),
                may_6k2_gio_doi_ma VARCHAR(50),
                may_6k2_toc_do VARCHAR(50),
                may_2m_gio_doi_ma VARCHAR(50),
                may_2m_toc_do VARCHAR(50),
                may_kts_gio_doi_ma VARCHAR(50),
                may_kts_toc_do VARCHAR(50),
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);
        
        const now = new Date().toISOString();
        const id = Date.now().toString() + Math.random().toString(36).substr(2, 9);
        
        // Thử update trước
        const updateResult = await db.runAsync(`
            UPDATE dinh_muc_chi_tiet_in 
            SET may_6m1_gio_doi_ma = ?, may_6m1_toc_do = ?,
                may_6m5_gio_doi_ma = ?, may_6m5_toc_do = ?,
                may_6k1_gio_doi_ma = ?, may_6k1_toc_do = ?,
                may_6k2_gio_doi_ma = ?, may_6k2_toc_do = ?,
                may_2m_gio_doi_ma = ?, may_2m_toc_do = ?,
                may_kts_gio_doi_ma = ?, may_kts_toc_do = ?,
                updated_at = ?
            WHERE ma_san_pham = ?
        `, [
            may_6m1_gio_doi_ma, may_6m1_toc_do,
            may_6m5_gio_doi_ma, may_6m5_toc_do,
            may_6k1_gio_doi_ma, may_6k1_toc_do,
            may_6k2_gio_doi_ma, may_6k2_toc_do,
            may_2m_gio_doi_ma, may_2m_toc_do,
            may_kts_gio_doi_ma, may_kts_toc_do,
            now, maSanPham
        ]);
        
        // Nếu không có row nào được update, thực hiện insert
        if (updateResult.changes === 0) {
            await db.runAsync(`
                INSERT INTO dinh_muc_chi_tiet_in 
                (id, ma_san_pham, may_6m1_gio_doi_ma, may_6m1_toc_do,
                 may_6m5_gio_doi_ma, may_6m5_toc_do, may_6k1_gio_doi_ma, may_6k1_toc_do,
                 may_6k2_gio_doi_ma, may_6k2_toc_do, may_2m_gio_doi_ma, may_2m_toc_do,
                 may_kts_gio_doi_ma, may_kts_toc_do, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                id, maSanPham,
                may_6m1_gio_doi_ma, may_6m1_toc_do,
                may_6m5_gio_doi_ma, may_6m5_toc_do,
                may_6k1_gio_doi_ma, may_6k1_toc_do,
                may_6k2_gio_doi_ma, may_6k2_toc_do,
                may_2m_gio_doi_ma, may_2m_toc_do,
                may_kts_gio_doi_ma, may_kts_toc_do,
                now, now
            ]);
        }
        
        res.json({ success: true, message: 'Đã cập nhật định mức thành công' });
    } catch (error) {
        console.error('Lỗi khi cập nhật định mức chi tiết in:', error);
        res.status(500).json({ error: 'Lỗi server khi cập nhật định mức: ' + error.message });
    }
});




// Lấy danh sách báo cáo chi tiết cho một sản phẩm cụ thể
router.get('/details/:maSanPham', async (req, res) => {
    try {
        const { maSanPham } = req.params;

        if (!maSanPham) {
            return res.status(400).json({ error: 'Thiếu mã sản phẩm' });
        }

        console.log('Đang lấy chi tiết cho mã sản phẩm:', maSanPham);

        // Lấy TẤT CẢ dữ liệu, kể cả null và 0
        const tocDoData = await db.allAsync(
            `SELECT 
                id,
                ma_sp,
                may, 
                thoi_gian_canh_may, 
                toc_do,
                thoi_gian_bat_dau,
                created_at
             FROM bao_cao_in_toc_do 
             WHERE ma_sp = ? 
             ORDER BY created_at DESC`,
            [maSanPham]
        );
        
        console.log(`Tìm thấy ${tocDoData.length} bản ghi cho ${maSanPham}`);
        
        // Log chi tiết từng record
        tocDoData.forEach((record, index) => {
            console.log(`Record ${index + 1}:`, {
                may: record.may,
                thoi_gian_canh_may: record.thoi_gian_canh_may,
                toc_do: record.toc_do
            });
        });
        
        // Lấy ngày phụ từ bảng bao_cao_in
        const ngayPhuData = await db.getAsync(
            `SELECT ngay_phu 
             FROM bao_cao_in 
             WHERE ma_sp = ? 
             ORDER BY created_at DESC 
             LIMIT 1`,
            [maSanPham]
        );
        
        // Gắn ngày phụ vào mỗi record, GIỮ NGUYÊN GIÁ TRỊ 0 và null
        const result = tocDoData.map(item => ({
            ...item,
            ngay_phu: ngayPhuData?.ngay_phu || item.thoi_gian_bat_dau || '2025-06-25',
            // Chuyển đổi giá trị nhưng giữ nguyên 0
            thoi_gian_canh_may: item.thoi_gian_canh_may !== null ? item.thoi_gian_canh_may : 0,
            toc_do: item.toc_do !== null ? item.toc_do : 0
        }));
        
        // Trả về dữ liệu
        res.json({
            success: true,
            data: result
        });

    } catch (error) {
        console.error('Lỗi khi lấy báo cáo chi tiết:', error);
        res.status(500).json({ error: 'Lỗi server khi lấy báo cáo chi tiết: ' + error.message });
    }
});








module.exports = router;
module.exports.calculateDinhMucForProduct = calculateDinhMucForProduct;