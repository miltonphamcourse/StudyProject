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
    `SELECT may, tg_chay_may, toc_do, created_at
     FROM bao_cao_in_toc_do 
     WHERE ma_sp = ? AND tg_chay_may IS NOT NULL AND tg_chay_may != '' AND tg_chay_may != '0'`, 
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
    
    // Thêm thời gian canh máy (chỉ thêm nếu khác 0)
    const canhMayValue = parseInt(record.tg_chay_may) || 0;
    if (canhMayValue > 0) {
        dataByMachine[machine].canhMayValues.push(canhMayValue);
        console.log(`Máy ${machine}: thêm thời gian canh máy ${canhMayValue}`);
    }
    
    // Thêm tốc độ (chỉ thêm nếu khác 0)
    const tocDoValue = parseInt(record.toc_do) || 0;
    if (tocDoValue > 0) {
        dataByMachine[machine].tocDoValues.push(tocDoValue);
        console.log(`Máy ${machine}: thêm tốc độ ${tocDoValue}`);
    }
}

console.log('Dữ liệu nhóm theo máy:', dataByMachine);

let maxCreatedAt = null;
for (const record of tocDoData) {
    if (!maxCreatedAt || record.created_at > maxCreatedAt) {
        maxCreatedAt = record.created_at;
    }
}
result.ngay_phu = maxCreatedAt || '';
        
        // Hàm tính trung bình (chỉ tính các giá trị > 0)
function calculateAverage(values) {
    if (!values || values.length === 0) {
        return null;
    }
    
    // Lọc chỉ lấy giá trị số > 0
    const validValues = values.filter(v => {
        const num = parseInt(v);
        return !isNaN(num) && num > 0;
    });
    
    if (validValues.length === 0) {
        return null;
    }
    
    const sum = validValues.reduce((acc, val) => acc + parseInt(val), 0);
    const average = Math.round(sum / validValues.length);
    
    console.log(`Tính trung bình: [${validValues.join(', ')}] = ${sum} / ${validValues.length} = ${average}`);
    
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
                    // gioDoiMa = dinhMucChungData[`may_${machine}_gio_doi_ma`] || '';
                    tocDo = dinhMucChungData[`may_${machine}_toc_do`] || '';
                }
            } else {
                // Có báo cáo - tính trung bình
                const avgCanhMay = calculateAverage(machineData.canhMayValues);
                const avgTocDo = calculateAverage(machineData.tocDoValues);
                
                console.log(`Máy ${machine}: ${machineData.canhMayValues.length} báo cáo, trung bình canh máy: ${avgCanhMay}, tốc độ: ${avgTocDo}`);
                
                // Nếu tính được trung bình thì dùng, không thì fallback
                if (avgCanhMay !== null) {
                    gioDoiMa = avgCanhMay;
                } else if (machine !== '2m' && machine !== 'kts') {
                    gioDoiMa = dinhMucChungData[`may_${machine}_gio_doi_ma`] || '';
                }
                
                if (avgTocDo !== null) {
                    tocDo = avgTocDo;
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
            `SELECT MAX(created_at) as latest_date 
             FROM bao_cao_in_toc_do 
             WHERE ma_sp = ?`,
            [maSanPham]
        );
        return latest?.latest_date || '';
    } catch (error) {
        console.error('Lỗi lấy ngày phụ:', error);
        return '';
    }
}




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

        // Query lấy danh sách mã sản phẩm với phân trang - dùng template string để tránh lỗi bind parameter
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

        // Lấy tất cả mã sản phẩm trong page này
        const maSanPhamList = rows.map(row => row.ma_sp);
        
        // Batch query để lấy tất cả dữ liệu tốc độ cho page này
        let tocDoData = [];
        if (maSanPhamList.length > 0) {
            const placeholders = maSanPhamList.map(() => '?').join(',');
            const tocDoQuery = `
                SELECT ma_sp, may, 
                       AVG(CAST(tg_chay_may AS DECIMAL(10,2))) as avg_canh_may,
                       AVG(CAST(toc_do AS DECIMAL(10,2))) as avg_toc_do
                FROM bao_cao_in_toc_do
                WHERE ma_sp IN (${placeholders})
                GROUP BY ma_sp, may
            `;
            
            try {
                tocDoData = await db.allAsync(tocDoQuery, maSanPhamList);
            } catch (error) {
                console.error('Lỗi khi lấy dữ liệu tốc độ:', error);
                tocDoData = [];
            }
        }

        // Tạo map để tra cứu nhanh
        const tocDoMap = {};
        tocDoData.forEach(item => {
            if (!tocDoMap[item.ma_sp]) {
                tocDoMap[item.ma_sp] = {};
            }
            const machine = item.may ? item.may.toLowerCase().trim() : '';
            if (machine) {
                tocDoMap[item.ma_sp][machine] = {
                    canh_may: item.avg_canh_may ? Math.round(item.avg_canh_may) : 0,
                    toc_do: item.avg_toc_do ? Math.round(item.avg_toc_do) : 0
                };
            }
        });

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

        // Xử lý từng record với dữ liệu đã có
        const processedRows = rows.map(async row => {
            const maSp = row.ma_sp;
            const productData = tocDoMap[maSp] || {};
            
            const machines = ['6m1', '6m5', '6k1', '6k2', '2m', 'kts'];
            const result = {
                ma_sp: maSp || '',
                khach_hang: row.khach_hang || '',
                so_con: row.so_con || '',
                so_mau: row.so_mau || '',
                kho: row.kho || '',
                dai_giay: row.dai_giay || '',
                phu_keo: row.phu_keo || '',
                ngay_phu: row.ngay_phu || '2025-05-08',
                loai_giay: row.ma_giay_1 || ''
            };
            
            // Gán giá trị cho từng máy
            machines.forEach(machine => {
                const machineData = productData[machine];
                
                if (machineData && (machineData.canh_may > 0 || machineData.toc_do > 0)) {
                    result[`may_${machine}_gio_doi_ma`] = machineData.canh_may || '60';
                    result[`may_${machine}_toc_do`] = machineData.toc_do || '7000';
                } else if (machine !== '2m' && machine !== 'kts') {
                    // Fallback về định mức chung cho máy không phải 2m, kts
                    result[`may_${machine}_gio_doi_ma`] = dinhMucChungData[`may_${machine}_gio_doi_ma`] || '60';
                    result[`may_${machine}_toc_do`] = dinhMucChungData[`may_${machine}_toc_do`] || '7000';
                } else {
                    // Máy 2m và kts để trống nếu không có dữ liệu
                    result[`may_${machine}_gio_doi_ma`] = '';
                    result[`may_${machine}_toc_do`] = '';
                }
            });


            const ngayPhu = await getLatestNgayPhu(maSanPham);
const row = chiTiet || { ma_san_pham: maSanPham, ...calculated };
row.ngay_phu = ngayPhu;
return row;

        });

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

        // Lấy tất cả báo cáo của sản phẩm này, sắp xếp theo ngày tạo
        const baoCaoChiTiet = await db.allAsync(
            `SELECT 
                id,
                may,
                thoi_gian_canh_may,
                toc_do,
                created_at,
                thoi_gian_bat_dau,
                thanh_pham_in
             FROM bao_cao_in 
             WHERE ma_sp = ? AND may IS NOT NULL
             ORDER BY created_at DESC`,
            [maSanPham]
        );
        
        // Trả về dữ liệu dưới dạng JSON
        res.json({
            success: true,
            data: baoCaoChiTiet
        });

    } catch (error) {
        console.error('Lỗi khi lấy báo cáo chi tiết:', error);
        res.status(500).json({ error: 'Lỗi server khi lấy báo cáo chi tiết: ' + error.message });
    }
});








module.exports = router;
module.exports.calculateDinhMucForProduct = calculateDinhMucForProduct;